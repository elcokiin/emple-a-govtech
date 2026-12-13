import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { crearClaudeCiudadanoLive, crearClaudeEvaluadorLive } from "./claude.ts";
import { JuezDemoLive, JuezNoDisponibleLive } from "./juez.ts";
import { RepositorioIntentosMemoriaLive } from "./intentos-memoria.ts";
import { MockCiudadanoLive } from "./mock-ciudadano.ts";
import { MockEvaluadorLive } from "./mock-evaluador.ts";
import { SimuladorServicioLive } from "./motor.ts";
import {
  CacheAudioLive,
  MockVozLive,
  TranscriptorNoopLive,
  crearElevenLabsVozLive,
} from "./voz.ts";

/*
 * The simulator needs only the catalog from its caller. Every other dependency has a real variant
 * (Claude, ElevenLabs) and an offline one; the layer picks the real variant when the environment
 * has the credential and the deterministic one otherwise, so local development and tests never
 * depend on the network.
 */

const variableDeEntorno = (nombre: string) =>
  Config.String(nombre).pipe(
    Config.withDefault(""),
    Effect.orElseSucceed(() => ""),
  );

const opcional = (nombre: string) =>
  Effect.map(variableDeEntorno(nombre), (valor) => (valor.length === 0 ? undefined : valor));

const servicioCiudadano = Layer.unwrap(
  Effect.gen(function* () {
    const apiKey = yield* variableDeEntorno("ANTHROPIC_API_KEY");
    if (apiKey.length === 0) return MockCiudadanoLive;
    const modeloCiudadano = yield* opcional("ANTHROPIC_MODELO_CIUDADANO");
    return crearClaudeCiudadanoLive({ apiKey, modeloCiudadano });
  }),
);

const servicioEvaluador = Layer.unwrap(
  Effect.gen(function* () {
    const apiKey = yield* variableDeEntorno("ANTHROPIC_API_KEY");
    if (apiKey.length === 0) return MockEvaluadorLive;
    const modeloEvaluador = yield* opcional("ANTHROPIC_MODELO_EVALUADOR");
    return crearClaudeEvaluadorLive({ apiKey, modeloEvaluador });
  }),
);

/*
 * There is no real judge yet: sending transcripts to an external service needs the team's approval.
 * By default the result goes out as «review not available». `JUEZ_DEMO=1` turns on the
 * demonstration judge for a local demo; its results are marked as demonstration data.
 */
const servicioJuez = Layer.unwrap(
  Effect.gen(function* () {
    const demo = yield* variableDeEntorno("JUEZ_DEMO");
    return demo === "1" ? JuezDemoLive : JuezNoDisponibleLive;
  }),
);

const servicioVoz = Layer.unwrap(
  Effect.gen(function* () {
    const apiKey = yield* variableDeEntorno("ELEVENLABS_API_KEY");
    if (apiKey.length === 0) return MockVozLive;
    const vozId = yield* variableDeEntorno("ELEVENLABS_VOZ_ID");
    return crearElevenLabsVozLive({ apiKey, vozId: vozId.length === 0 ? null : vozId });
  }),
);

const infraestructuraCompartida = Layer.mergeAll(
  RepositorioIntentosMemoriaLive,
  CacheAudioLive,
  TranscriptorNoopLive,
);

const dependenciasDeProduccion = Layer.mergeAll(
  infraestructuraCompartida,
  servicioCiudadano,
  servicioEvaluador,
  servicioJuez,
  servicioVoz,
);

const dependenciasDePrueba = Layer.mergeAll(
  infraestructuraCompartida,
  MockCiudadanoLive,
  MockEvaluadorLive,
  MockVozLive,
);

/** Full simulator: real providers when their key exists, deterministic ones otherwise. */
export const SimuladorLive = SimuladorServicioLive.pipe(Layer.provide(dependenciasDeProduccion));

/** Deterministic simulator for tests: no network, no credentials, demonstration judge. */
export const SimuladorMockLive = SimuladorServicioLive.pipe(
  Layer.provide(Layer.merge(dependenciasDePrueba, JuezDemoLive)),
);

/** Same as `SimuladorMockLive` but with no judge, like production without a provider. */
export const SimuladorMockSinJuezLive = SimuladorServicioLive.pipe(
  Layer.provide(Layer.merge(dependenciasDePrueba, JuezNoDisponibleLive)),
);
