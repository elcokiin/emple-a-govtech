import {
  type BorradorAdaptacion,
  type DiapositivaAdaptada,
  type EjemploEntidad,
  type FormatoExportacion,
  MAX_CONTENIDOS_SESION,
  type Modalidad,
  type OrigenAdaptacion,
  type ProveedorIa,
  type ProveedorPersonalizacion,
} from "@govtech/domain/catalogo";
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

/** Editable draft of one material's entity personalization inside the session wizard. */
export interface BorradorEditable {
  readonly contenidoId: string;
  readonly formatoExportacion: FormatoExportacion;
  readonly tituloAdaptado: string;
  readonly resumenContextual: string;
  readonly ejemplosEntidad: ReadonlyArray<EjemploEntidad>;
  readonly notasPracticas: ReadonlyArray<string>;
  readonly diapositivas: ReadonlyArray<DiapositivaAdaptada>;
  readonly fuenteOficial: string;
  readonly origen: OrigenAdaptacion;
  readonly extractoOriginalUsado: boolean;
  readonly proveedorIa: ProveedorIa | null;
}

export interface PreferenciaFormato {
  readonly contenidoId: string;
  readonly formato: FormatoExportacion;
}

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
  readonly adaptaciones: ReadonlyArray<BorradorEditable>;
  readonly formatos: ReadonlyArray<PreferenciaFormato>;
  readonly proveedorPersonalizacion: ProveedorPersonalizacion;
  readonly personalizandoId: string | null;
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
    }
  | {
      readonly type: "elegirFormato";
      readonly contenidoId: string;
      readonly formato: FormatoExportacion;
    }
  | { readonly type: "elegirProveedor"; readonly proveedor: ProveedorPersonalizacion }
  | { readonly type: "iniciarPersonalizacion"; readonly contenidoId: string }
  | { readonly type: "terminarPersonalizacion" }
  | { readonly type: "guardarBorrador"; readonly borrador: BorradorAdaptacion }
  | { readonly type: "quitarBorrador"; readonly contenidoId: string }
  | {
      readonly type: "editarBorrador";
      readonly contenidoId: string;
      readonly campo: "tituloAdaptado" | "resumenContextual";
      readonly valor: string;
    }
  | {
      readonly type: "editarEjemplo";
      readonly contenidoId: string;
      readonly indice: number;
      readonly campo: "situacion" | "aplicacion";
      readonly valor: string;
    }
  | {
      readonly type: "editarNota";
      readonly contenidoId: string;
      readonly indice: number;
      readonly valor: string;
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
export const faltaEnContenidoSesion = (contexto: NuevaSesionContext): ReadonlyArray<string> => [
  ...(contexto.modalidad === "virtual_asincronica" && contexto.contenidoIds.length === 0
    ? ["Marca al menos un contenido"]
    : []),
  ...contexto.adaptaciones
    .filter((item) => contexto.contenidoIds.includes(item.contenidoId))
    .flatMap((item) =>
      lleno(item.tituloAdaptado) && lleno(item.resumenContextual)
        ? []
        : ["Completa el título y el resumen de cada material personalizado"],
    ),
];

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

/** Confirmed entity adaptations in the wire shape of `DatosAdaptacion`, for selected content only. */
export const adaptacionesDeLaSesion = (contexto: NuevaSesionContext) =>
  contexto.adaptaciones
    .filter((item) => contexto.contenidoIds.includes(item.contenidoId))
    .map((item) => ({
      contenidoId: item.contenidoId,
      formatoExportacion: item.formatoExportacion,
      tituloAdaptado: item.tituloAdaptado.trim(),
      resumenContextual: item.resumenContextual.trim(),
      ejemplosEntidad: item.ejemplosEntidad
        .map((ejemplo) => ({
          situacion: ejemplo.situacion.trim(),
          aplicacion: ejemplo.aplicacion.trim(),
        }))
        .filter((ejemplo) => ejemplo.situacion !== "" && ejemplo.aplicacion !== ""),
      notasPracticas: item.notasPracticas.map((nota) => nota.trim()).filter((nota) => nota !== ""),
      diapositivas: item.diapositivas,
      origen: item.origen,
    }));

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
  adaptaciones: [],
  formatos: [],
  proveedorPersonalizacion: "auto",
  personalizandoId: null,
};

/** Selected export format for a content id, if the leader picked one. */
export const formatoElegidoPara = (
  contexto: NuevaSesionContext,
  contenidoId: string,
): FormatoExportacion | undefined =>
  contexto.formatos.find((item) => item.contenidoId === contenidoId)?.formato;

const guardarFormato = (
  formatos: ReadonlyArray<PreferenciaFormato>,
  contenidoId: string,
  formato: FormatoExportacion,
): ReadonlyArray<PreferenciaFormato> => [
  ...formatos.filter((item) => item.contenidoId !== contenidoId),
  { contenidoId, formato },
];

const alternar = (ids: ReadonlyArray<string>, id: string): ReadonlyArray<string> => {
  if (ids.includes(id)) {
    return ids.filter((otro) => otro !== id);
  }
  return ids.length >= MAX_CONTENIDOS_SESION ? ids : [...ids, id];
};

const actualizarBorrador = (
  lista: ReadonlyArray<BorradorEditable>,
  contenidoId: string,
  cambio: (actual: BorradorEditable) => BorradorEditable,
): ReadonlyArray<BorradorEditable> =>
  lista.map((item) => (item.contenidoId === contenidoId ? cambio(item) : item));

const aEditable = (borrador: BorradorAdaptacion): BorradorEditable => ({
  contenidoId: borrador.contenidoId,
  formatoExportacion: borrador.formatoExportacion,
  tituloAdaptado: borrador.tituloAdaptado,
  resumenContextual: borrador.resumenContextual,
  ejemplosEntidad: borrador.ejemplosEntidad,
  notasPracticas: borrador.notasPracticas,
  diapositivas: borrador.diapositivas,
  fuenteOficial: borrador.fuenteOficial,
  origen: borrador.origen,
  extractoOriginalUsado: borrador.extractoOriginalUsado,
  proveedorIa: borrador.proveedorIa,
});

/**
 * The session wizard: modality → when and where → content (and optional entity personalization of
 * PDF/PPTX/DOCX materials). Every field lives in this machine, so the form needs no React state.
 */
export const nuevaSesionMachine = setup<NuevaSesionContext, NuevaSesionEvent>({}).createMachine({
  id: "nuevaSesion",
  initial: "modalidad",
  context: INICIAL,
  on: {
    modalidad: { actions: assign(({ event }) => ({ modalidad: event.modalidad })) },
    texto: { actions: assign(({ event }) => ({ [event.campo]: event.valor })) },
    contenido: {
      actions: assign(({ context, event }) => {
        const siguientes = alternar(context.contenidoIds, event.id);
        return {
          contenidoIds: siguientes,
          adaptaciones: context.adaptaciones.filter((item) =>
            siguientes.includes(item.contenidoId),
          ),
        };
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
        adaptaciones: [],
      })),
    },
    elegirFormato: {
      actions: assign(({ context, event }) => ({
        formatos: guardarFormato(context.formatos, event.contenidoId, event.formato),
        adaptaciones: actualizarBorrador(context.adaptaciones, event.contenidoId, (item) => ({
          ...item,
          formatoExportacion: event.formato,
        })),
      })),
    },
    elegirProveedor: {
      actions: assign(({ event }) => ({ proveedorPersonalizacion: event.proveedor })),
    },
    iniciarPersonalizacion: {
      actions: assign(({ event }) => ({ personalizandoId: event.contenidoId })),
    },
    terminarPersonalizacion: {
      actions: assign(() => ({ personalizandoId: null })),
    },
    guardarBorrador: {
      actions: assign(({ context, event }) => {
        const editable = aEditable(event.borrador);
        const existe = context.adaptaciones.some(
          (item) => item.contenidoId === editable.contenidoId,
        );
        return {
          personalizandoId: null,
          formatos: guardarFormato(
            context.formatos,
            editable.contenidoId,
            editable.formatoExportacion,
          ),
          adaptaciones: existe
            ? actualizarBorrador(context.adaptaciones, editable.contenidoId, () => editable)
            : [...context.adaptaciones, editable],
        };
      }),
    },
    quitarBorrador: {
      actions: assign(({ context, event }) => ({
        adaptaciones: context.adaptaciones.filter((item) => item.contenidoId !== event.contenidoId),
      })),
    },
    editarBorrador: {
      actions: assign(({ context, event }) => ({
        adaptaciones: actualizarBorrador(context.adaptaciones, event.contenidoId, (item) => ({
          ...item,
          [event.campo]: event.valor,
        })),
      })),
    },
    editarEjemplo: {
      actions: assign(({ context, event }) => ({
        adaptaciones: actualizarBorrador(context.adaptaciones, event.contenidoId, (item) => ({
          ...item,
          ejemplosEntidad: item.ejemplosEntidad.map((ejemplo, indice) =>
            indice === event.indice ? { ...ejemplo, [event.campo]: event.valor } : ejemplo,
          ),
        })),
      })),
    },
    editarNota: {
      actions: assign(({ context, event }) => ({
        adaptaciones: actualizarBorrador(context.adaptaciones, event.contenidoId, (item) => ({
          ...item,
          notasPracticas: item.notasPracticas.map((nota, indice) =>
            indice === event.indice ? event.valor : nota,
          ),
        })),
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
