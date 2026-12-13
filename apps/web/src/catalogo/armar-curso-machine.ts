import {
  type CodigoCompetencia,
  CodigoContenido,
  MAX_DURACION_CURSO_MIN,
  MAX_LECCIONES_CURSO,
  POBLACION_OBJETIVO_2026,
} from "@govtech/domain/catalogo";
import * as Schema from "effect/Schema";
import { assign, setup } from "xstate";

export type CampoCurso =
  | "codigo"
  | "titulo"
  | "descripcion"
  | "objetivo"
  | "fuenteRef"
  | "duracionMin";

export interface Leccion {
  readonly contenidoId: string;
  readonly titulo: string;
}

export interface ArmarCursoContext {
  readonly tema: string;
  readonly subtemaId: string;
  readonly ciclo: 1 | 2 | 3;
  readonly competencias: ReadonlyArray<typeof CodigoCompetencia.Type>;
  readonly codigo: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly objetivo: string;
  readonly fuenteRef: string;
  readonly duracionMin: string;
  readonly lecciones: ReadonlyArray<Leccion>;
}

export type ArmarCursoEvent =
  | { readonly type: "tema"; readonly tema: string }
  | { readonly type: "subtema"; readonly subtemaId: string; readonly ciclo: 1 | 2 | 3 }
  | { readonly type: "competencia"; readonly codigo: typeof CodigoCompetencia.Type }
  | { readonly type: "texto"; readonly campo: CampoCurso; readonly valor: string }
  | { readonly type: "agregar"; readonly leccion: Leccion }
  | { readonly type: "quitar"; readonly indice: number }
  | { readonly type: "mover"; readonly indice: number; readonly hacia: -1 | 1 }
  | { readonly type: "reiniciar" };

const lleno = (texto: string) => texto.trim() !== "";
const esCodigo = Schema.is(CodigoContenido);

/** What is still missing, in plain words (scope §3.7: 2 hours and 12 lessons at most). */
export const faltaEnCurso = (c: ArmarCursoContext): ReadonlyArray<string> => {
  const duracion = Number(c.duracionMin);
  return [
    ...(lleno(c.subtemaId) ? [] : ["Elige el tema y el subtema"]),
    ...(c.competencias.length > 0 ? [] : ["Marca al menos una competencia"]),
    ...(esCodigo(c.codigo.trim()) ? [] : ["El código debe tener la forma CUR-0100"]),
    ...(lleno(c.titulo) ? [] : ["Escribe un título"]),
    ...(lleno(c.descripcion) ? [] : ["Escribe una descripción corta"]),
    ...(lleno(c.objetivo) ? [] : ["Escribe el objetivo de aprendizaje"]),
    ...(lleno(c.fuenteRef) ? [] : ["Escribe la fuente o el autor"]),
    ...(Number.isInteger(duracion) && duracion > 0 && duracion <= MAX_DURACION_CURSO_MIN
      ? []
      : ["La duración va de 1 a 120 minutos"]),
    ...(c.lecciones.length > 0 ? [] : ["Agrega al menos una lección"]),
  ];
};

const INICIAL: ArmarCursoContext = {
  tema: "",
  subtemaId: "",
  ciclo: 1,
  competencias: [],
  codigo: "",
  titulo: "",
  descripcion: "",
  objetivo: "",
  fuenteRef: "",
  duracionMin: "",
  lecciones: [],
};

/** The course draft (`DatosContenido`) in the contract's wire shape. */
export const datosDelCurso = (c: ArmarCursoContext) => {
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
      tipo: "curso",
      objetivoAprendizaje: c.objetivo.trim(),
      criterioFinalizacion: "todas_las_lecciones",
      lecciones: c.lecciones.map((leccion, indice) => ({
        orden: indice + 1,
        titulo: leccion.titulo,
        contenidoId: leccion.contenidoId,
        obligatoria: true,
      })),
      pesoPin: null,
    },
    fuenteRef: c.fuenteRef.trim(),
    duracionMin: Number(c.duracionMin),
    horasEquivalentes: null,
    revisarAntesDe: null,
  };
};

const mover = (lista: ReadonlyArray<Leccion>, indice: number, hacia: -1 | 1) => {
  const destino = indice + hacia;
  const actual = lista[indice];
  const otra = lista[destino];
  if (actual === undefined || otra === undefined) {
    return lista;
  }
  return lista.map((leccion, posicion) => {
    if (posicion === indice) {
      return otra;
    }
    return posicion === destino ? actual : leccion;
  });
};

const armarCursoSetup = setup<ArmarCursoContext, ArmarCursoEvent>({});

/** Builds a micro-course from published content: an ordered list of up to 12 lessons. */
export const armarCursoMachine = armarCursoSetup.createMachine({
  id: "armarCurso",
  initial: "editando",
  context: INICIAL,
  states: {
    editando: {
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
        texto: { actions: assign(({ event }) => ({ [event.campo]: event.valor })) },
        agregar: {
          actions: assign({
            lecciones: ({ context, event }) =>
              context.lecciones.length >= MAX_LECCIONES_CURSO ||
              context.lecciones.some((leccion) => leccion.contenidoId === event.leccion.contenidoId)
                ? context.lecciones
                : [...context.lecciones, event.leccion],
          }),
        },
        quitar: {
          actions: assign({
            lecciones: ({ context, event }) =>
              context.lecciones.filter((_, indice) => indice !== event.indice),
          }),
        },
        mover: {
          actions: assign({
            lecciones: ({ context, event }) => mover(context.lecciones, event.indice, event.hacia),
          }),
        },
        reiniciar: { actions: assign(() => INICIAL) },
      },
    },
  },
});
