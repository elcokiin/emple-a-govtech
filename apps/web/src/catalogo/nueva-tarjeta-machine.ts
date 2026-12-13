import {
  CodigoCompetencia,
  CodigoContenido,
  MAX_CARACTERES_ENUNCIADO,
  POBLACION_OBJETIVO_2026,
} from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { assign, setup } from "xstate";

/** Longest explanation a card accepts (the contract checks it again). */
export const MAX_EXPLICACION = 280;
export const MAX_OPCIONES = 4;

export type CampoTexto =
  | "codigo"
  | "titulo"
  | "descripcion"
  | "subtemaId"
  | "enunciado"
  | "explicacion"
  | "fuenteRef";

export interface NuevaTarjetaContext {
  readonly tema: string;
  readonly subtemaId: string;
  readonly ciclo: 1 | 2 | 3;
  readonly competencias: ReadonlyArray<typeof CodigoCompetencia.Type>;
  readonly codigo: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly enunciado: string;
  readonly opciones: ReadonlyArray<string>;
  readonly correcta: number;
  readonly explicacion: string;
  readonly fuenteRef: string;
}

export type PasoTarjeta = "clasificacion" | "contenido" | "revision";

export type NuevaTarjetaEvent =
  | { readonly type: "tema"; readonly tema: string }
  | { readonly type: "subtema"; readonly subtemaId: string; readonly ciclo: 1 | 2 | 3 }
  | { readonly type: "competencia"; readonly codigo: typeof CodigoCompetencia.Type }
  | { readonly type: "texto"; readonly campo: CampoTexto; readonly valor: string }
  | { readonly type: "opcion"; readonly indice: number; readonly valor: string }
  | { readonly type: "agregarOpcion" }
  | { readonly type: "correcta"; readonly indice: number }
  | { readonly type: "siguiente" }
  | { readonly type: "atras" }
  | { readonly type: "irA"; readonly paso: PasoTarjeta }
  | { readonly type: "reiniciar" };

const esCodigo = Schema.is(CodigoContenido);
const lleno = (texto: string) => texto.trim() !== "";

/** What is still missing on the classification step, in plain words. */
export const faltaEnClasificacion = (contexto: NuevaTarjetaContext): ReadonlyArray<string> => [
  ...(lleno(contexto.tema) ? [] : ["Elige un tema"]),
  ...(lleno(contexto.subtemaId) ? [] : ["Elige un subtema"]),
  ...(contexto.competencias.length > 0 ? [] : ["Marca al menos una competencia"]),
];

/** What is still missing on the content step, in plain words. */
export const faltaEnContenido = (contexto: NuevaTarjetaContext): ReadonlyArray<string> => {
  const opciones = contexto.opciones.filter(lleno);
  return [
    ...(esCodigo(contexto.codigo.trim()) ? [] : ["El código debe tener la forma T-0100"]),
    ...(lleno(contexto.titulo) ? [] : ["Escribe un título"]),
    ...(lleno(contexto.descripcion) ? [] : ["Escribe una descripción corta"]),
    ...(lleno(contexto.enunciado) ? [] : ["Escribe la pregunta"]),
    ...(contexto.enunciado.length <= MAX_CARACTERES_ENUNCIADO ? [] : ["La pregunta es muy larga"]),
    ...(opciones.length >= 2 ? [] : ["Escribe al menos dos opciones"]),
    ...(lleno(contexto.opciones[contexto.correcta] ?? "") ? [] : ["Marca la respuesta correcta"]),
    ...(lleno(contexto.explicacion) ? [] : ["Escribe la explicación"]),
    ...(contexto.explicacion.length <= MAX_EXPLICACION
      ? []
      : ["La explicación pasa de 280 caracteres"]),
    ...(lleno(contexto.fuenteRef)
      ? []
      : ["Cita la fuente (por ejemplo, Manual V3, Cap. III §2.7, p. 60)"]),
  ];
};

const INICIAL: NuevaTarjetaContext = {
  tema: "",
  subtemaId: "",
  ciclo: 1,
  competencias: [],
  codigo: "",
  titulo: "",
  descripcion: "",
  enunciado: "",
  opciones: ["", ""],
  correcta: 0,
  explicacion: "",
  fuenteRef: "",
};

/**
 * The payload of `POST /catalogo/consola/contenidos` for this card, in the contract's wire shape.
 * Empty options are dropped and the correct answer keeps pointing at the same text.
 */
export const datosDeLaTarjeta = (contexto: NuevaTarjetaContext) => {
  const opciones = contexto.opciones
    .map((texto, indice) => ({ texto: texto.trim(), indice }))
    .filter((opcion) => opcion.texto !== "")
    .map((opcion, posicion) => ({ ...opcion, id: String.fromCharCode(97 + posicion) }));
  const correcta = opciones.find((opcion) => opcion.indice === contexto.correcta);
  const peso = Math.round((1 / Math.max(1, contexto.competencias.length)) * 100) / 100;
  return {
    codigo: contexto.codigo.trim(),
    titulo: contexto.titulo.trim(),
    descripcion: contexto.descripcion.trim(),
    clasificacion: {
      tema: contexto.tema,
      subtemaId: contexto.subtemaId,
      ciclo: contexto.ciclo,
      temasRelacionados: [],
      competencias: contexto.competencias.map((competencia) => ({ competencia, peso })),
      modalidades: ["virtual_asincronica"],
      poblacionObjetivo: POBLACION_OBJETIVO_2026,
      canales: [],
      roles: [],
    },
    cuerpo: {
      tipo: "tarjeta",
      protocoloCodigo: null,
      formato: "opcion",
      enunciado: contexto.enunciado.trim(),
      opciones: opciones.map(({ id, texto }) => ({ id, texto })),
      correctas: correcta === undefined ? [] : [correcta.id],
      explicacion: contexto.explicacion.trim(),
      mediaUrl: null,
    },
    fuenteRef: contexto.fuenteRef.trim(),
    duracionMin: 1,
    horasEquivalentes: null,
    revisarAntesDe: null,
  };
};

const nuevaTarjetaSetup = setup<NuevaTarjetaContext, NuevaTarjetaEvent>({});

/**
 * The card wizard: classification → content → review. Every field lives in this machine, so the
 * form needs no React state, and each step only moves forward when it is complete.
 */
export const nuevaTarjetaMachine = nuevaTarjetaSetup.createMachine({
  id: "nuevaTarjeta",
  initial: "clasificacion",
  context: INICIAL,
  on: {
    tema: {
      actions: assign(({ event }) => ({ tema: event.tema, subtemaId: "", ciclo: 1 as const })),
    },
    subtema: {
      actions: assign(({ event }) => ({ subtemaId: event.subtemaId, ciclo: event.ciclo })),
    },
    competencia: {
      actions: assign({
        competencias: ({ context, event }) =>
          context.competencias.includes(event.codigo)
            ? context.competencias.filter((codigo) => codigo !== event.codigo)
            : context.competencias.length >= 3
              ? context.competencias
              : [...context.competencias, event.codigo],
      }),
    },
    texto: {
      actions: assign(({ event }) => ({ [event.campo]: event.valor })),
    },
    opcion: {
      actions: assign({
        opciones: ({ context, event }) =>
          context.opciones.map((texto, indice) => (indice === event.indice ? event.valor : texto)),
      }),
    },
    agregarOpcion: {
      actions: assign({
        opciones: ({ context }) =>
          context.opciones.length >= MAX_OPCIONES ? context.opciones : [...context.opciones, ""],
      }),
    },
    correcta: {
      actions: assign({ correcta: ({ event }) => event.indice }),
    },
    reiniciar: {
      target: ".clasificacion",
      actions: assign(() => INICIAL),
    },
  },
  states: {
    clasificacion: {
      on: {
        siguiente: {
          target: "contenido",
          guard: ({ context }) => faltaEnClasificacion(context).length === 0,
        },
      },
    },
    contenido: {
      on: {
        atras: "clasificacion",
        irA: [{ target: "clasificacion", guard: ({ event }) => event.paso === "clasificacion" }],
        siguiente: {
          target: "revision",
          guard: ({ context }) => faltaEnContenido(context).length === 0,
        },
      },
    },
    revision: {
      on: {
        atras: "contenido",
        irA: [
          { target: "clasificacion", guard: ({ event }) => event.paso === "clasificacion" },
          { target: "contenido", guard: ({ event }) => event.paso === "contenido" },
        ],
      },
    },
  },
});
