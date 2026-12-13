import { IntentoCerrado, IntentoNoEncontrado } from "@govtech/domain/simulador";
import type { EmocionCiudadano, EvaluacionIa, MensajePractica } from "@govtech/domain/simulador";
import type { Resultado } from "@govtech/juez";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import { RepositorioIntentos } from "./servicios.ts";
import type { IntentoGuardado } from "./servicios.ts";

/*
 * Attempts in process memory, grouped by owner. That grouping is the privacy rule: looking up an
 * attempt under another person's id simply finds nothing, so the motor answers
 * `IntentoNoEncontrado` and never reveals that the attempt exists.
 */

type IntentosPorPersona = ReadonlyMap<string, IntentoGuardado>;

const copiar = (intentos: IntentosPorPersona): Map<string, IntentoGuardado> => new Map(intentos);

const listarDe = (
  estado: ReadonlyMap<string, IntentosPorPersona>,
  usuarioId: string,
): IntentosPorPersona => estado.get(usuarioId) ?? new Map();

const buscar = (
  estado: ReadonlyMap<string, IntentosPorPersona>,
  usuarioId: string,
  id: string,
): IntentoGuardado | undefined => listarDe(estado, usuarioId).get(id);

const escribir = (
  estado: ReadonlyMap<string, IntentosPorPersona>,
  usuarioId: string,
  intento: IntentoGuardado,
): ReadonlyMap<string, IntentosPorPersona> => {
  const propios = copiar(listarDe(estado, usuarioId));
  propios.set(intento.id, intento);
  const siguiente = new Map(estado);
  siguiente.set(usuarioId, propios);
  return siguiente;
};

/** In-memory, private-per-person attempts. The deterministic test double. */
export const RepositorioIntentosMemoriaLive = Layer.effect(
  RepositorioIntentos,
  Effect.gen(function* () {
    const estado = yield* Ref.make<ReadonlyMap<string, IntentosPorPersona>>(new Map());

    const crear = (usuarioId: string, intento: IntentoGuardado) =>
      Ref.update(estado, (actual) => escribir(actual, usuarioId, intento));

    const obtener = (
      usuarioId: string,
      id: string,
    ): Effect.Effect<IntentoGuardado, IntentoNoEncontrado> =>
      Effect.gen(function* () {
        const intento = buscar(yield* Ref.get(estado), usuarioId, id);
        if (intento === undefined) {
          return yield* new IntentoNoEncontrado({ id });
        }
        return intento;
      });

    const listar = (usuarioId: string): Effect.Effect<ReadonlyArray<IntentoGuardado>> =>
      Effect.map(Ref.get(estado), (actual) =>
        [...listarDe(actual, usuarioId).values()].toSorted((a, b) =>
          b.creadoEn.localeCompare(a.creadoEn),
        ),
      );

    const agregarMensajes = (
      usuarioId: string,
      id: string,
      mensajes: ReadonlyArray<MensajePractica>,
      emocion: EmocionCiudadano,
    ): Effect.Effect<IntentoGuardado, IntentoNoEncontrado | IntentoCerrado> =>
      Effect.gen(function* () {
        const actual = yield* Ref.get(estado);
        const intento = buscar(actual, usuarioId, id);
        if (intento === undefined) {
          return yield* new IntentoNoEncontrado({ id });
        }
        if (intento.estado !== "en_curso") {
          return yield* new IntentoCerrado({ id, estado: intento.estado });
        }
        const actualizado: IntentoGuardado = {
          ...intento,
          mensajes: [...intento.mensajes, ...mensajes],
          emocionMaxima: emocion > intento.emocionMaxima ? emocion : intento.emocionMaxima,
          actualizadoEn: new Date().toISOString(),
        };
        yield* Ref.set(estado, escribir(actual, usuarioId, actualizado));
        return actualizado;
      });

    const guardarEvaluacion = (
      usuarioId: string,
      id: string,
      evaluacion: EvaluacionIa | null,
      resultadoServidor: Resultado | null,
    ): Effect.Effect<IntentoGuardado, IntentoNoEncontrado> =>
      Effect.gen(function* () {
        const actual = yield* Ref.get(estado);
        const intento = buscar(actual, usuarioId, id);
        if (intento === undefined) {
          return yield* new IntentoNoEncontrado({ id });
        }
        const actualizado: IntentoGuardado = {
          ...intento,
          estado: "evaluado",
          evaluacion,
          resultadoServidor,
          actualizadoEn: new Date().toISOString(),
        };
        yield* Ref.set(estado, escribir(actual, usuarioId, actualizado));
        return actualizado;
      });

    return RepositorioIntentos.of({
      crear,
      obtener,
      listar,
      agregarMensajes,
      guardarEvaluacion,
    });
  }),
);
