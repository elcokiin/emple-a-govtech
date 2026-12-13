export { construirCasoSimulador } from "./catalogo-adaptador.ts";
export { SimuladorLive, SimuladorMockLive, SimuladorMockSinJuezLive } from "./capa.ts";
export {
  MAX_TURNOS_CIUDADANO,
  crearClaudeCiudadanoLive,
  crearClaudeEvaluadorLive,
} from "./claude.ts";
export type { ConfigClaude } from "./claude.ts";
export { emocionAjustada, guionParaCaso } from "./guiones.ts";
export type { GuionCaso, LineaGuion } from "./guiones.ts";
export { RepositorioIntentosMemoriaLive } from "./intentos-memoria.ts";
export {
  EMOCION_TENSA,
  JuezDePractica,
  JuezDemoLive,
  JuezNoDisponible,
  JuezNoDisponibleLive,
  casoImplicaNegativa,
  contextoDe,
  juicioDeDemostracion,
} from "./juez.ts";
export type { EntradaJuez, VeredictoJuez } from "./juez.ts";
export { MockCiudadanoLive } from "./mock-ciudadano.ts";
export { MODELO_MOCK, MockEvaluadorLive } from "./mock-evaluador.ts";
export { SimuladorServicio, SimuladorServicioLive } from "./motor.ts";
export {
  CacheAudio,
  EvaluadorPractica,
  ProveedorVoz,
  RepositorioIntentos,
  SimuladorCiudadano,
  TranscriptorVoz,
} from "./servicios.ts";
export type {
  AudioSintetizado,
  EntradaCiudadano,
  EntradaEvaluador,
  EntradaSesionVoz,
  IntentoGuardado,
  RespuestaCiudadano,
  ResultadoEvaluador,
} from "./servicios.ts";
export {
  AUDIO_MAX_BYTES,
  AUDIO_MAX_ITEM_BYTES,
  AUDIO_MAX_ITEMS,
  AUDIO_TTL_MS,
  CacheAudioLive,
  MockVozLive,
  TranscriptorNoopLive,
  crearCacheAudioLive,
  crearElevenLabsVozLive,
} from "./voz.ts";
export type { ConfigElevenLabs, OpcionesCacheAudio } from "./voz.ts";
