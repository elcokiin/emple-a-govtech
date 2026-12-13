import {
  type CodigoCompetencia,
  CodigoContenido,
  MIME_POR_FORMATO,
  POBLACION_OBJETIVO_2026,
  type TipoPermiso,
  urlYouTube,
} from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { assign, setup } from "xstate";

export type TipoMaterial = "video" | "presentacion" | "documento" | "enlace";

/** File types accepted per material kind (the contract checks them again). */
export const MIMES_POR_TIPO = {
  video: [],
  enlace: [],
  presentacion: [MIME_POR_FORMATO.pdf, MIME_POR_FORMATO.pptx],
  documento: [MIME_POR_FORMATO.pdf, MIME_POR_FORMATO.docx],
} satisfies { readonly [Tipo in TipoMaterial]: ReadonlyArray<string> };

export const MIMES_EVIDENCIA = ["application/pdf", "image/png", "image/jpeg"] as const;

export type CampoMaterial =
  | "codigo"
  | "titulo"
  | "descripcion"
  | "fuenteRef"
  | "duracionMin"
  | "url"
  | "transcripcion"
  | "autorFuente"
  | "titular"
  | "otorgadoPor"
  | "licencia"
  | "vigenteHasta";

export interface NuevoMaterialContext {
  readonly tipo: TipoMaterial;
  readonly tema: string;
  readonly subtemaId: string;
  readonly ciclo: 1 | 2 | 3;
  readonly competencias: ReadonlyArray<typeof CodigoCompetencia.Type>;
  readonly codigo: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly fuenteRef: string;
  readonly duracionMin: string;
  readonly url: string;
  readonly transcripcion: string;
  readonly autorFuente: string;
  readonly archivo: File | null;
  readonly tipoPermiso: typeof TipoPermiso.Type;
  readonly titular: string;
  readonly otorgadoPor: string;
  readonly licencia: string;
  readonly vigenteHasta: string;
  readonly evidencia: File | null;
  readonly declaracion: boolean;
}

export type PasoMaterial = "datos" | "material" | "permiso" | "revision";

export type NuevoMaterialEvent =
  | { readonly type: "tipo"; readonly tipo: TipoMaterial }
  | { readonly type: "tema"; readonly tema: string }
  | { readonly type: "subtema"; readonly subtemaId: string; readonly ciclo: 1 | 2 | 3 }
  | { readonly type: "competencia"; readonly codigo: typeof CodigoCompetencia.Type }
  | { readonly type: "texto"; readonly campo: CampoMaterial; readonly valor: string }
  | { readonly type: "archivo"; readonly archivo: File | null }
  | { readonly type: "tipoPermiso"; readonly tipoPermiso: typeof TipoPermiso.Type }
  | { readonly type: "evidencia"; readonly evidencia: File | null }
  | { readonly type: "declaracion"; readonly aceptada: boolean }
  | { readonly type: "siguiente" }
  | { readonly type: "atras" }
  | { readonly type: "irA"; readonly paso: PasoMaterial }
  | { readonly type: "reiniciar" };

const lleno = (texto: string) => texto.trim() !== "";
const esCodigo = Schema.is(CodigoContenido);
const MB = 1_048_576;
const LIMITE_MB = { presentacion: 50, documento: 30 } as const;

export const faltaEnDatos = (c: NuevoMaterialContext): ReadonlyArray<string> => {
  const duracion = Number(c.duracionMin);
  return [
    ...(lleno(c.subtemaId) ? [] : ["Elige el tema y el subtema"]),
    ...(c.competencias.length > 0 ? [] : ["Marca al menos una competencia"]),
    ...(esCodigo(c.codigo.trim()) ? [] : ["El código debe tener la forma V-0100"]),
    ...(lleno(c.titulo) ? [] : ["Escribe un título"]),
    ...(lleno(c.descripcion) ? [] : ["Escribe una descripción corta"]),
    ...(lleno(c.fuenteRef) ? [] : ["Escribe la fuente o el autor"]),
    ...(Number.isInteger(duracion) && duracion > 0 ? [] : ["Escribe la duración en minutos"]),
  ];
};

export const faltaEnMaterial = (c: NuevoMaterialContext): ReadonlyArray<string> => {
  if (c.tipo === "video") {
    return [
      ...(urlYouTube(c.url.trim()) === undefined ? ["Pega un enlace de YouTube válido"] : []),
      ...(lleno(c.transcripcion) ? [] : ["Escribe la transcripción (accesibilidad)"]),
      ...(lleno(c.autorFuente) ? [] : ["Escribe el autor del video"]),
    ];
  }
  if (c.tipo === "enlace") {
    return [
      ...(/^https:\/\/\S+$/u.test(c.url.trim()) ? [] : ["El enlace debe empezar por https://"]),
      ...(lleno(c.autorFuente) ? [] : ["Escribe quién publica el recurso"]),
    ];
  }
  const mimes: ReadonlyArray<string> = MIMES_POR_TIPO[c.tipo];
  return [
    ...(c.archivo === null ? ["Elige el archivo"] : []),
    ...(c.archivo !== null && !mimes.includes(c.archivo.type)
      ? ["Ese tipo de archivo no aplica: usa PDF o el formato de Office indicado"]
      : []),
    ...(c.archivo !== null && c.archivo.size > LIMITE_MB[c.tipo] * MB
      ? [`El archivo pasa de ${LIMITE_MB[c.tipo]} MB`]
      : []),
    ...(lleno(c.autorFuente) ? [] : ["Escribe el autor del archivo"]),
  ];
};

export const faltaEnPermiso = (c: NuevoMaterialContext): ReadonlyArray<string> => [
  ...(lleno(c.titular) ? [] : ["Escribe el titular del permiso"]),
  ...(lleno(c.otorgadoPor) ? [] : ["Escribe quién otorga el permiso"]),
  ...(lleno(c.licencia) ? [] : ["Escribe la licencia o las condiciones"]),
  ...(c.evidencia === null ? ["Adjunta la evidencia del permiso"] : []),
  ...(c.evidencia !== null && !MIMES_EVIDENCIA.some((mime) => mime === c.evidencia?.type)
    ? ["La evidencia debe ser PDF, PNG o JPG"]
    : []),
  ...(c.evidencia !== null && c.evidencia.size > 5 * MB ? ["La evidencia pasa de 5 MB"] : []),
  ...(c.declaracion ? [] : ["Acepta la declaración del responsable"]),
];

const INICIAL: NuevoMaterialContext = {
  tipo: "video",
  tema: "",
  subtemaId: "",
  ciclo: 1,
  competencias: [],
  codigo: "",
  titulo: "",
  descripcion: "",
  fuenteRef: "",
  duracionMin: "",
  url: "",
  transcripcion: "",
  autorFuente: "",
  archivo: null,
  tipoPermiso: "plataforma_externa",
  titular: "",
  otorgadoPor: "",
  licencia: "",
  vigenteHasta: "",
  evidencia: null,
  declaracion: false,
};

const formatoDe = (c: NuevoMaterialContext): string => {
  if (c.tipo === "video" || c.tipo === "enlace") {
    return "url";
  }
  if (c.archivo?.type === MIME_POR_FORMATO.pptx) {
    return "pptx";
  }
  if (c.archivo?.type === MIME_POR_FORMATO.docx) {
    return "docx";
  }
  return "pdf";
};

const urlExternaDe = (c: NuevoMaterialContext): string | null => {
  if (c.tipo === "video") {
    return urlYouTube(c.url.trim()) ?? null;
  }
  return c.tipo === "enlace" ? c.url.trim() : null;
};

/** The draft payload (`DatosContenido`) in the contract's wire shape. */
export const datosDelMaterial = (c: NuevoMaterialContext) => {
  const peso = Math.round((1 / Math.max(1, c.competencias.length)) * 100) / 100;
  return {
    codigo: c.codigo.trim(),
    titulo: c.titulo.trim(),
    descripcion: c.descripcion.trim(),
    clasificacion: {
      tema: c.tema,
      subtemaId: c.subtemaId,
      ciclo: c.ciclo,
      temasRelacionados: [],
      competencias: c.competencias.map((competencia) => ({ competencia, peso })),
      modalidades: ["virtual_asincronica"],
      poblacionObjetivo: POBLACION_OBJETIVO_2026,
      canales: [],
      roles: [],
    },
    cuerpo: {
      tipo: c.tipo,
      formato: formatoDe(c),
      proveedorVideo: c.tipo === "video" ? "youtube" : null,
      urlExterna: urlExternaDe(c),
      autorFuente: c.autorFuente.trim(),
      permiteDescarga: false,
      transcripcion: lleno(c.transcripcion) ? c.transcripcion.trim() : null,
      textoAlternativo: null,
      personasIdentificables: c.tipoPermiso === "autorizacion_imagen",
    },
    fuenteRef: c.fuenteRef.trim(),
    duracionMin: Number(c.duracionMin),
    horasEquivalentes: null,
    revisarAntesDe: null,
  };
};

/** The permit payload (`NuevoPermiso`) except the evidence id, which exists after the upload. */
export const permisoDelMaterial = (c: NuevoMaterialContext, hoy: string) => ({
  tipo: c.tipoPermiso,
  titular: c.titular.trim(),
  otorgadoPor: c.otorgadoPor.trim(),
  alcance: ["mostrar"],
  licenciaCondiciones: c.licencia.trim(),
  declaracionAceptada: true,
  otorgadoEn: hoy,
  vigenteHasta: lleno(c.vigenteHasta) ? c.vigenteHasta : null,
});

const nuevoMaterialSetup = setup<NuevoMaterialContext, NuevoMaterialEvent>({});

/**
 * The material wizard: data → material → permit → review (scope §3.7, the console's 5 steps folded
 * into 4). Every field, files included, lives in this machine.
 */
export const nuevoMaterialMachine = nuevoMaterialSetup.createMachine({
  id: "nuevoMaterial",
  initial: "datos",
  context: INICIAL,
  on: {
    tipo: { actions: assign(({ event }) => ({ tipo: event.tipo, archivo: null, url: "" })) },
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
    texto: { actions: assign(({ event }) => ({ [event.campo]: event.valor })) },
    archivo: { actions: assign(({ event }) => ({ archivo: event.archivo })) },
    tipoPermiso: { actions: assign(({ event }) => ({ tipoPermiso: event.tipoPermiso })) },
    evidencia: { actions: assign(({ event }) => ({ evidencia: event.evidencia })) },
    declaracion: { actions: assign(({ event }) => ({ declaracion: event.aceptada })) },
    reiniciar: { target: ".datos", actions: assign(() => INICIAL) },
  },
  states: {
    datos: {
      on: {
        siguiente: {
          target: "material",
          guard: ({ context }) => faltaEnDatos(context).length === 0,
        },
      },
    },
    material: {
      on: {
        atras: "datos",
        irA: [{ target: "datos", guard: ({ event }) => event.paso === "datos" }],
        siguiente: {
          target: "permiso",
          guard: ({ context }) => faltaEnMaterial(context).length === 0,
        },
      },
    },
    permiso: {
      on: {
        atras: "material",
        irA: [
          { target: "datos", guard: ({ event }) => event.paso === "datos" },
          { target: "material", guard: ({ event }) => event.paso === "material" },
        ],
        siguiente: {
          target: "revision",
          guard: ({ context }) => faltaEnPermiso(context).length === 0,
        },
      },
    },
    revision: {
      on: {
        atras: "permiso",
        irA: [
          { target: "datos", guard: ({ event }) => event.paso === "datos" },
          { target: "material", guard: ({ event }) => event.paso === "material" },
          { target: "permiso", guard: ({ event }) => event.paso === "permiso" },
        ],
      },
    },
  },
});
