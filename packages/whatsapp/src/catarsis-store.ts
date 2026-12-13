import {
  type AnalisisSentimientoCatarsis,
  type CanalInteraccionWhatsapp,
  type OrigenAnalisisSentimiento,
  type RegistroCatarsis,
  TTL_PENDIENTE_CATARSIS_MS,
  type TipoAudioWhatsapp,
  construirRegistroCatarsis,
} from "@govtech/domain/catarsis";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

/** Input recorded when a WhatsApp audio transcript arrives before user consent. */
export interface EntradaNuevaCatarsis {
  readonly mensajeWhatsappId?: string | undefined;
  readonly identidadWhatsapp: string;
  readonly telefono?: string | undefined;
  readonly transcripcion: string;
  readonly datosOcultos: number;
}

/** Result of storing a pending voice catharsis: `creado: false` marks a duplicate webhook retry. */
export interface ResultadoGuardarCatarsis {
  readonly registro: RegistroCatarsis;
  readonly creado: boolean;
}

/** PII-redacted WhatsApp interaction (audio transcript or text conversation) stored for indicators. */
export interface EntradaInteraccionWhatsapp {
  readonly mensajeWhatsappId?: string | undefined;
  readonly identidadWhatsapp: string;
  readonly telefono?: string | undefined;
  readonly canal: CanalInteraccionWhatsapp;
  readonly tipoInteraccion: TipoAudioWhatsapp;
  readonly mensajeSeguro: string;
  readonly respuestaAsistente?: string | undefined;
  readonly datosOcultos: number;
  readonly rutaJev?: string | undefined;
  readonly fuentesJev?: ReadonlyArray<string> | undefined;
  readonly confianzaClasificacion?: number | undefined;
  readonly origenClasificacion?: OrigenAnalisisSentimiento | undefined;
  readonly modeloClasificacion?: string | undefined;
}

/** Stored WhatsApp interaction returned by the in-memory store for inspection in tests. */
export interface RegistroInteraccionWhatsapp extends EntradaInteraccionWhatsapp {
  readonly id: string;
  readonly cuidadorId: string | null;
  readonly entidadCodigo: string | null;
  readonly recibidoEn: string;
}

/** Result of persisting a WhatsApp interaction (`creado: false` marks an idempotent retry). */
export interface ResultadoGuardarInteraccion {
  readonly id: string;
  readonly creado: boolean;
}

/**
 * Persistence contract for WhatsApp voice catharsis entries, remembered per-user consent, and
 * PII-redacted WhatsApp interaction logs. Local dev and unit tests use the in-memory store;
 * PostgreSQL (`CatarsisServicio`) backs the main server.
 */
export interface AlmacenCatarsis {
  /** Stores a PII-redacted transcript as `pendiente` (idempotent on `mensajeWhatsappId`). */
  readonly guardarPendiente: (
    entrada: EntradaNuevaCatarsis,
  ) => Effect.Effect<ResultadoGuardarCatarsis>;
  /** Returns the most recent `pendiente` catharsis awaiting consent for this WhatsApp identity. */
  readonly obtenerPendiente: (
    identidadWhatsapp: string,
  ) => Effect.Effect<Option.Option<RegistroCatarsis>>;
  /** Returns true when this WhatsApp identity (or phone) already granted consent previously. */
  readonly tieneConsentimientoAutorizado: (
    identidadWhatsapp: string,
    telefono?: string,
  ) => Effect.Effect<boolean>;
  /** Persists the user's consent preference so future voice catharses do not re-prompt. */
  readonly registrarConsentimiento: (
    identidadWhatsapp: string,
    telefono: string | undefined,
    autorizado: boolean,
  ) => Effect.Effect<void>;
  /** Stores a PII-redacted WhatsApp interaction (audio transcript or text) for aggregated analytics. */
  readonly registrarInteraccion: (
    entrada: EntradaInteraccionWhatsapp,
  ) => Effect.Effect<ResultadoGuardarInteraccion>;
  /** Marks a pending catharsis as authorized and attaches the Jev sentiment analysis. */
  readonly autorizar: (
    id: string,
    analisis: AnalisisSentimientoCatarsis,
  ) => Effect.Effect<Option.Option<RegistroCatarsis>>;
  /** Marks a pending catharsis as private/declined so it is excluded from analytics. */
  readonly rechazar: (id: string) => Effect.Effect<Option.Option<RegistroCatarsis>>;
}

export class CatarsisStore extends Context.Service<CatarsisStore, AlmacenCatarsis>()(
  "@govtech/whatsapp/CatarsisStore",
) {}

/**
 * In-memory `CatarsisStore` for standalone API runs and tests. Optionally accepts a map of
 * phone -> `{ cuidadorId, entidadCodigo }` to exercise server/entity linking without SQL.
 */
export function crearAlmacenCatarsisMemoria(
  vinculos?: ReadonlyMap<
    string,
    { readonly cuidadorId: string; readonly entidadCodigo: string | null }
  >,
  ahora: () => number = () => Date.now(),
): AlmacenCatarsis & {
  readonly todos: () => ReadonlyArray<RegistroCatarsis>;
  readonly interacciones: () => ReadonlyArray<RegistroInteraccionWhatsapp>;
} {
  const registros: Array<RegistroCatarsis> = [];
  const interaccionesGuardadas: Array<RegistroInteraccionWhatsapp> = [];
  const consentimientos = new Map<
    string,
    { readonly telefono: string | undefined; readonly autorizado: boolean }
  >();

  /** Purges unanswered pending transcripts older than 24h (Ley 1581 de 2012). */
  const depurarExpiradas = () => {
    const limite = ahora() - TTL_PENDIENTE_CATARSIS_MS;
    for (let indice = registros.length - 1; indice >= 0; indice -= 1) {
      const item = registros[indice];
      if (
        item !== undefined &&
        item.estadoConsentimiento === "pendiente" &&
        !item.esDemo &&
        Date.parse(item.recibidoEn) < limite
      ) {
        registros.splice(indice, 1);
      }
    }
  };

  const actualizarPendiente = (
    id: string,
    transformar: (actual: RegistroCatarsis) => RegistroCatarsis,
  ): Option.Option<RegistroCatarsis> => {
    depurarExpiradas();
    const indice = registros.findIndex((item) => item.id === id);
    if (indice < 0) {
      return Option.none();
    }
    const actual = registros[indice];
    if (actual === undefined) {
      return Option.none();
    }
    if (actual.estadoConsentimiento !== "pendiente") {
      return Option.some(actual);
    }
    const siguiente = transformar(actual);
    registros[indice] = siguiente;
    return Option.some(siguiente);
  };

  return {
    guardarPendiente: (entrada) =>
      Effect.sync(() => {
        depurarExpiradas();
        if (entrada.mensajeWhatsappId !== undefined) {
          const existente = registros.find(
            (item) => item.mensajeWhatsappId === entrada.mensajeWhatsappId,
          );
          if (existente !== undefined) {
            return { registro: existente, creado: false };
          }
        }
        const vinculo =
          entrada.telefono === undefined ? undefined : vinculos?.get(entrada.telefono);
        const creado = construirRegistroCatarsis({
          id: crypto.randomUUID(),
          mensajeWhatsappId: entrada.mensajeWhatsappId,
          identidadWhatsapp: entrada.identidadWhatsapp,
          telefono: entrada.telefono,
          cuidadorId: vinculo?.cuidadorId ?? null,
          entidadCodigo: vinculo?.entidadCodigo ?? null,
          transcripcion: entrada.transcripcion,
          datosOcultos: entrada.datosOcultos,
          estadoConsentimiento: "pendiente",
          analisis: null,
          recibidoEn: new Date(ahora()).toISOString(),
          consentidoEn: null,
        });
        registros.push(creado);
        return { registro: creado, creado: true };
      }),

    obtenerPendiente: (identidadWhatsapp) =>
      Effect.sync(() => {
        depurarExpiradas();
        for (let indice = registros.length - 1; indice >= 0; indice -= 1) {
          const item = registros[indice];
          if (
            item !== undefined &&
            item.identidadWhatsapp === identidadWhatsapp &&
            item.estadoConsentimiento === "pendiente"
          ) {
            return Option.some(item);
          }
        }
        return Option.none();
      }),

    tieneConsentimientoAutorizado: (identidadWhatsapp, telefono) =>
      Effect.sync(() => {
        const directo = consentimientos.get(identidadWhatsapp);
        if (directo?.autorizado === true) {
          return true;
        }
        if (telefono !== undefined) {
          for (const item of consentimientos.values()) {
            if (item.telefono === telefono && item.autorizado) {
              return true;
            }
          }
        }
        return false;
      }),

    registrarConsentimiento: (identidadWhatsapp, telefono, autorizado) =>
      Effect.sync(() => {
        const previo = consentimientos.get(identidadWhatsapp);
        consentimientos.set(identidadWhatsapp, {
          telefono: telefono ?? previo?.telefono,
          autorizado,
        });
      }),

    registrarInteraccion: (entrada) =>
      Effect.sync(() => {
        if (entrada.mensajeWhatsappId !== undefined) {
          const existente = interaccionesGuardadas.find(
            (item) => item.mensajeWhatsappId === entrada.mensajeWhatsappId,
          );
          if (existente !== undefined) {
            return { id: existente.id, creado: false };
          }
        }
        const vinculo =
          entrada.telefono === undefined ? undefined : vinculos?.get(entrada.telefono);
        const id = crypto.randomUUID();
        interaccionesGuardadas.push({
          ...entrada,
          id,
          cuidadorId: vinculo?.cuidadorId ?? null,
          entidadCodigo: vinculo?.entidadCodigo ?? null,
          recibidoEn: new Date(ahora()).toISOString(),
        });
        return { id, creado: true };
      }),

    autorizar: (id, analisis) =>
      Effect.sync(() =>
        actualizarPendiente(id, (actual) => {
          consentimientos.set(actual.identidadWhatsapp, {
            telefono: actual.telefono,
            autorizado: true,
          });
          return construirRegistroCatarsis({
            id: actual.id,
            mensajeWhatsappId: actual.mensajeWhatsappId,
            identidadWhatsapp: actual.identidadWhatsapp,
            telefono: actual.telefono,
            cuidadorId: actual.cuidadorId,
            entidadCodigo: actual.entidadCodigo,
            transcripcion: actual.transcripcion,
            datosOcultos: actual.datosOcultos,
            estadoConsentimiento: "autorizado",
            analisis,
            recibidoEn: actual.recibidoEn,
            consentidoEn: new Date(ahora()).toISOString(),
          });
        }),
      ),

    rechazar: (id) =>
      Effect.sync(() =>
        actualizarPendiente(id, (actual) =>
          construirRegistroCatarsis({
            id: actual.id,
            mensajeWhatsappId: actual.mensajeWhatsappId,
            identidadWhatsapp: actual.identidadWhatsapp,
            telefono: actual.telefono,
            cuidadorId: actual.cuidadorId,
            entidadCodigo: actual.entidadCodigo,
            transcripcion: actual.transcripcion,
            datosOcultos: actual.datosOcultos,
            estadoConsentimiento: "rechazado",
            analisis: null,
            recibidoEn: actual.recibidoEn,
            consentidoEn: new Date(ahora()).toISOString(),
          }),
        ),
      ),

    todos: () => [...registros],
    interacciones: () => [...interaccionesGuardadas],
  };
}

/** Process-local in-memory `CatarsisStore` layer. */
export const CatarsisStoreMemoriaLive: Layer.Layer<CatarsisStore> = Layer.sync(CatarsisStore, () =>
  crearAlmacenCatarsisMemoria(),
);
