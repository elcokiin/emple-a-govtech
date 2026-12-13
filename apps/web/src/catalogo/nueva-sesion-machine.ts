import { MAX_CONTENIDOS_SESION, type Modalidad } from "@govtech/domain/catalogo";
import { assign, setup } from "xstate";

export type CampoSesion =
  | "titulo"
  | "descripcion"
  | "tema"
  | "fecha"
  | "horaInicio"
  | "horaFin"
  | "lugar"
  | "enlace"
  | "cupo"
  | "desde"
  | "hasta";

export interface NuevaSesionContext {
  readonly modalidad: Modalidad | "";
  readonly titulo: string;
  readonly descripcion: string;
  readonly tema: string;
  readonly fecha: string;
  readonly horaInicio: string;
  readonly horaFin: string;
  readonly lugar: string;
  readonly enlace: string;
  readonly cupo: string;
  readonly desde: string;
  readonly hasta: string;
  readonly contenidoIds: ReadonlyArray<string>;
}

export type PasoSesion = "modalidad" | "agenda" | "contenido";

export type NuevaSesionEvent =
  | { readonly type: "modalidad"; readonly modalidad: Modalidad }
  | { readonly type: "texto"; readonly campo: CampoSesion; readonly valor: string }
  | { readonly type: "contenido"; readonly id: string }
  | { readonly type: "siguiente" }
  | { readonly type: "atras" }
  | { readonly type: "irA"; readonly paso: PasoSesion }
  | { readonly type: "reiniciar" }
  | {
      readonly type: "aplicarPropuesta";
      readonly modalidad: Modalidad;
      readonly titulo: string;
      readonly descripcion: string;
      readonly tema: string;
      readonly contenidoIds: ReadonlyArray<string>;
    };

const lleno = (texto: string) => texto.trim() !== "";

/** What is still missing on the modality step, in plain words. */
export const faltaEnModalidad = (contexto: NuevaSesionContext): ReadonlyArray<string> =>
  contexto.modalidad === "" ? ["Elige una modalidad"] : [];

const faltaEnHorario = (contexto: NuevaSesionContext): ReadonlyArray<string> => [
  ...(lleno(contexto.fecha) ? [] : ["Elige la fecha"]),
  ...(lleno(contexto.horaInicio) ? [] : ["Elige la hora de inicio"]),
  ...(lleno(contexto.horaFin) ? [] : ["Elige la hora de fin"]),
  ...(!lleno(contexto.horaInicio) ||
  contexto.horaFin > contexto.horaInicio ||
  !lleno(contexto.horaFin)
    ? []
    : ["La hora de fin debe ser después de la de inicio"]),
  ...(Number.isInteger(Number(contexto.cupo)) && Number(contexto.cupo) > 0
    ? []
    : ["Escribe cuántos cupos hay"]),
  ...(contexto.modalidad === "presencial" && !lleno(contexto.lugar) ? ["Escribe el lugar"] : []),
  ...(contexto.modalidad === "virtual_sincronica" && !contexto.enlace.startsWith("https://")
    ? ["Escribe el enlace; empieza por https://"]
    : []),
];

const faltaEnVentana = (contexto: NuevaSesionContext): ReadonlyArray<string> => [
  ...(lleno(contexto.desde) ? [] : ["Elige desde cuándo está disponible"]),
  ...(lleno(contexto.hasta) ? [] : ["Elige hasta cuándo está disponible"]),
  ...(!lleno(contexto.desde) || !lleno(contexto.hasta) || contexto.hasta >= contexto.desde
    ? []
    : ["La fecha final debe ser después de la inicial"]),
];

/** What is still missing on the "when and where" step. */
export const faltaEnAgenda = (contexto: NuevaSesionContext): ReadonlyArray<string> => [
  ...(lleno(contexto.titulo) ? [] : ["Escribe un título"]),
  ...(lleno(contexto.tema) ? [] : ["Elige un tema"]),
  ...(contexto.modalidad === "virtual_asincronica"
    ? faltaEnVentana(contexto)
    : faltaEnHorario(contexto)),
];

/** Self-study needs at least one content; live sessions can go without. */
export const faltaEnContenidoSesion = (contexto: NuevaSesionContext): ReadonlyArray<string> =>
  contexto.modalidad === "virtual_asincronica" && contexto.contenidoIds.length === 0
    ? ["Marca al menos un contenido"]
    : [];

/** A date and time typed in Bogotá (UTC-5 all year), as an instant in UTC. */
const instante = (fecha: string, hora: string) => {
  const valor = new Date(`${fecha}T${hora}:00-05:00`);
  return Number.isNaN(valor.getTime()) ? "" : valor.toISOString();
};

const agendaDe = (contexto: NuevaSesionContext) => {
  if (contexto.modalidad === "virtual_asincronica") {
    return {
      modalidad: contexto.modalidad,
      disponibleDesde: contexto.desde,
      disponibleHasta: contexto.hasta,
    };
  }
  const comunes = {
    modalidad: contexto.modalidad,
    inicio: instante(contexto.fecha, contexto.horaInicio),
    fin: instante(contexto.fecha, contexto.horaFin),
    cupo: Number(contexto.cupo),
  };
  return contexto.modalidad === "presencial"
    ? { ...comunes, lugar: contexto.lugar.trim() }
    : { ...comunes, enlace: contexto.enlace.trim() };
};

/** The payload of `POST /catalogo/consola/sesiones`, in the contract's wire shape. */
export const datosDeLaSesion = (contexto: NuevaSesionContext) => ({
  titulo: contexto.titulo.trim(),
  descripcion: contexto.descripcion.trim(),
  tema: contexto.tema,
  agenda: agendaDe(contexto),
  contenidoIds: contexto.contenidoIds,
});

const INICIAL: NuevaSesionContext = {
  modalidad: "",
  titulo: "",
  descripcion: "",
  tema: "",
  fecha: "",
  horaInicio: "",
  horaFin: "",
  lugar: "",
  enlace: "",
  cupo: "",
  desde: "",
  hasta: "",
  contenidoIds: [],
};

const alternar = (ids: ReadonlyArray<string>, id: string): ReadonlyArray<string> => {
  if (ids.includes(id)) {
    return ids.filter((otro) => otro !== id);
  }
  return ids.length >= MAX_CONTENIDOS_SESION ? ids : [...ids, id];
};

/**
 * The session wizard: modality → when and where → content. Every field lives in this machine, so
 * the form needs no React state, and each step only moves forward when it is complete.
 */
export const nuevaSesionMachine = setup<NuevaSesionContext, NuevaSesionEvent>({}).createMachine({
  id: "nuevaSesion",
  initial: "modalidad",
  context: INICIAL,
  on: {
    modalidad: { actions: assign(({ event }) => ({ modalidad: event.modalidad })) },
    texto: { actions: assign(({ event }) => ({ [event.campo]: event.valor })) },
    contenido: {
      actions: assign({
        contenidoIds: ({ context, event }) => alternar(context.contenidoIds, event.id),
      }),
    },
    reiniciar: { target: ".modalidad", actions: assign(() => INICIAL) },
    /** A recommendation fills title, topic and content; the person still sets when and where. */
    aplicarPropuesta: {
      target: ".agenda",
      actions: assign(({ event }) => ({
        modalidad: event.modalidad,
        titulo: event.titulo,
        descripcion: event.descripcion,
        tema: event.tema,
        contenidoIds: event.contenidoIds.slice(0, MAX_CONTENIDOS_SESION),
      })),
    },
  },
  states: {
    modalidad: {
      on: {
        siguiente: {
          target: "agenda",
          guard: ({ context }) => faltaEnModalidad(context).length === 0,
        },
      },
    },
    agenda: {
      on: {
        atras: "modalidad",
        irA: [{ target: "modalidad", guard: ({ event }) => event.paso === "modalidad" }],
        siguiente: {
          target: "contenido",
          guard: ({ context }) => faltaEnAgenda(context).length === 0,
        },
      },
    },
    contenido: {
      on: {
        atras: "agenda",
        irA: [
          { target: "modalidad", guard: ({ event }) => event.paso === "modalidad" },
          { target: "agenda", guard: ({ event }) => event.paso === "agenda" },
        ],
      },
    },
  },
});
