import { ContenidoRepo } from "@govtech/catalogo";
import { simuladorRoutes } from "@govtech/domain/routes";
import {
  CasoSimuladorNoEncontrado,
  IntentoCerrado,
  MAX_MENSAJES_PRACTICA,
  PracticaLlena,
  PracticaVacia,
  marcaTranscurrida,
} from "@govtech/domain/simulador";
import type {
  AudioAjeno,
  AudioNoEncontrado,
  BanderaIa,
  CasoSimulador,
  ConsultaSesionVoz,
  EvaluacionIa,
  EvaluadorNoDisponible,
  FiltroCasosSimulador,
  IntentoNoEncontrado,
  IntentoPractica,
  MensajePractica,
  ModoPractica,
  ResumenIntento,
  RespuestaDetalleIntento,
  RespuestaIniciarPractica,
  RespuestaTerminarPractica,
  RespuestaTranscripcionVoz,
  RespuestaTurnoPractica,
  RolMensaje,
  SesionVoz,
  SolicitudIniciarPractica,
  SolicitudTranscripcionVoz,
  SolicitudTurnoPractica,
  VozNoDisponible,
} from "@govtech/domain/simulador";
import { Juicio, armarResultado } from "@govtech/juez";
import type { Resultado } from "@govtech/juez";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { construirCasoSimulador } from "./catalogo-adaptador.ts";
import { JuezDePractica, contextoDe } from "./juez.ts";
import {
  CacheAudio,
  EvaluadorPractica,
  ProveedorVoz,
  RepositorioIntentos,
  SimuladorCiudadano,
  TranscriptorVoz,
} from "./servicios.ts";
import type { IntentoGuardado } from "./servicios.ts";

/*
 * The simulator service: it reads cases from the published catalog, runs the conversation with the
 * simulated citizen and asks the evaluator for a proposal when the person finishes. An attempt
 * belongs to one person: every read goes through the owner, and someone else's id is simply
 * «not found».
 */

/**
 * Judgment placeholder for «judge not available»: in that mode `armarResultado` ignores every
 * answer, so these values are never read.
 */
const sinJuicio = new Juicio({
  reconoce: "dudoso",
  responde: "dudoso",
  explicaMotivo: "dudoso",
  daOpcion: "dudoso",
  siguientePaso: 0,
  terminoSinExplicar: "dudoso",
  compruebaDudas: "dudoso",
  irrespeto: "dudoso",
  datoSinRespaldo: "dudoso",
  cumplioProtocolo: "dudoso",
  cometioError: "dudoso",
});

/** Catalog failures are infrastructure, not part of the contract: they become a 500 upstream. */
const sinInfraestructura = <A, E extends { readonly _tag: string }>(efecto: Effect.Effect<A, E>) =>
  efecto.pipe(Effect.catchTags({ SqlError: Effect.die, SchemaError: Effect.die }));

const unicos = <T>(valores: ReadonlyArray<T>): ReadonlyArray<T> => [...new Set(valores)];

const mensaje = (
  rol: RolMensaje,
  texto: string,
  creadoEn: string,
  marcaTiempo: string,
  audioUrl: string | null,
): MensajePractica => ({
  id: crypto.randomUUID(),
  rol,
  esIa: rol === "ciudadano" || rol === "sofia",
  texto,
  marcaTiempo,
  creadoEn,
  audioUrl,
});

const aIntentoPractica = (intento: IntentoGuardado): IntentoPractica => ({
  id: intento.id,
  casoId: intento.caso.id,
  casoTitulo: intento.caso.titulo,
  modo: intento.modo,
  estado: intento.estado,
  creadoEn: intento.creadoEn,
  actualizadoEn: intento.actualizadoEn,
});

const aResumen = (intento: IntentoGuardado): ResumenIntento => ({
  ...aIntentoPractica(intento),
  totalMensajes: intento.mensajes.length,
  total: intento.evaluacion?.total ?? null,
});

const coincide = (caso: CasoSimulador, filtro: FiltroCasosSimulador): boolean =>
  (filtro.canal === undefined || caso.canal === filtro.canal) &&
  (filtro.dificultad === undefined || caso.dificultad === filtro.dificultad) &&
  (filtro.tema === undefined || caso.tema === filtro.tema) &&
  (filtro.protocolo === undefined || caso.protocoloCodigo === filtro.protocolo);

export class SimuladorServicio extends Context.Service<
  SimuladorServicio,
  {
    readonly listarCasos: (
      filtro: FiltroCasosSimulador,
    ) => Effect.Effect<ReadonlyArray<CasoSimulador>>;
    readonly listarIntentos: (usuarioId: string) => Effect.Effect<ReadonlyArray<ResumenIntento>>;
    readonly iniciar: (
      usuarioId: string,
      solicitud: SolicitudIniciarPractica,
    ) => Effect.Effect<RespuestaIniciarPractica, CasoSimuladorNoEncontrado | EvaluadorNoDisponible>;
    readonly obtenerIntento: (
      usuarioId: string,
      intentoId: string,
    ) => Effect.Effect<RespuestaDetalleIntento, IntentoNoEncontrado>;
    readonly turno: (
      usuarioId: string,
      intentoId: string,
      solicitud: SolicitudTurnoPractica,
    ) => Effect.Effect<
      RespuestaTurnoPractica,
      IntentoNoEncontrado | IntentoCerrado | PracticaLlena | EvaluadorNoDisponible
    >;
    readonly terminar: (
      usuarioId: string,
      intentoId: string,
    ) => Effect.Effect<
      RespuestaTerminarPractica,
      IntentoNoEncontrado | IntentoCerrado | PracticaVacia | EvaluadorNoDisponible
    >;
    readonly sesionVoz: (
      usuarioId: string,
      consulta: ConsultaSesionVoz,
    ) => Effect.Effect<SesionVoz, VozNoDisponible>;
    readonly transcribirVoz: (
      solicitud: SolicitudTranscripcionVoz,
    ) => Effect.Effect<RespuestaTranscripcionVoz>;
    readonly obtenerAudio: (
      usuarioId: string,
      audioId: string,
    ) => Effect.Effect<
      { readonly audio: Uint8Array; readonly mimeType: string },
      AudioNoEncontrado | AudioAjeno
    >;
  }
>()("@govtech/simulador/SimuladorServicio") {}

export const SimuladorServicioLive = Layer.effect(
  SimuladorServicio,
  Effect.gen(function* () {
    const contenidos = yield* ContenidoRepo;
    const ciudadano = yield* SimuladorCiudadano;
    const evaluador = yield* EvaluadorPractica;
    const juez = yield* JuezDePractica;
    const voz = yield* ProveedorVoz;
    const transcriptor = yield* TranscriptorVoz;
    const audios = yield* CacheAudio;
    const intentos = yield* RepositorioIntentos;

    const cargarCasos = Effect.gen(function* () {
      const casos = yield* contenidos.listarCasos({});
      const protocolos = yield* contenidos.listarPublicados({ tipo: "protocolo" });
      const porCodigo = new Map(protocolos.map((protocolo) => [protocolo.codigo, protocolo]));
      const adaptados: Array<CasoSimulador> = [];
      for (const contenido of casos) {
        if (contenido.cuerpo.tipo !== "caso") continue;
        const adaptado = construirCasoSimulador(
          contenido,
          porCodigo.get(contenido.cuerpo.protocoloCodigo) ?? null,
        );
        if (adaptado !== null) adaptados.push(adaptado);
      }
      return adaptados;
    }).pipe(sinInfraestructura);

    const generarAudio = (usuarioId: string, texto: string) =>
      Effect.gen(function* () {
        const sintetizado = yield* voz.sintetizar({ texto });
        if (sintetizado === null) return null;
        const audioId = yield* audios.guardar(usuarioId, sintetizado.audio, sintetizado.mimeType);
        return audioId === null ? null : `${simuladorRoutes.vozAudio}/${audioId}`;
      });

    const listarCasos = (filtro: FiltroCasosSimulador) =>
      Effect.map(cargarCasos, (casos) => casos.filter((caso) => coincide(caso, filtro)));

    const listarIntentos = (usuarioId: string) =>
      Effect.map(intentos.listar(usuarioId), (guardados) => guardados.map(aResumen));

    const iniciar = (usuarioId: string, solicitud: SolicitudIniciarPractica) =>
      Effect.gen(function* () {
        const casos = yield* cargarCasos;
        const caso = casos.find(
          (candidato) => candidato.id === solicitud.casoId || candidato.codigo === solicitud.casoId,
        );
        if (caso === undefined) {
          return yield* new CasoSimuladorNoEncontrado({ id: solicitud.casoId });
        }
        const modo: ModoPractica = solicitud.modo ?? "chat";
        const apertura = yield* ciudadano.abrir(caso);
        const ahora = new Date();
        const creadoEn = ahora.toISOString();
        const audioUrl = modo === "voz" ? yield* generarAudio(usuarioId, apertura.texto) : null;
        const primerMensaje = mensaje(
          "ciudadano",
          apertura.texto,
          creadoEn,
          marcaTranscurrida(creadoEn, ahora),
          audioUrl,
        );
        const intento: IntentoGuardado = {
          id: crypto.randomUUID(),
          caso,
          modo,
          estado: "en_curso",
          creadoEn,
          actualizadoEn: creadoEn,
          mensajes: [primerMensaje],
          evaluacion: null,
          emocionMaxima: apertura.emocion,
          resultadoServidor: null,
        };
        yield* intentos.crear(usuarioId, intento);
        return {
          intento: aIntentoPractica(intento),
          caso,
          mensajes: [primerMensaje],
        };
      });

    const obtenerIntento = (usuarioId: string, intentoId: string) =>
      Effect.map(intentos.obtener(usuarioId, intentoId), (intento) => ({
        intento: aIntentoPractica(intento),
        caso: intento.caso,
        mensajes: intento.mensajes,
        evaluacion: intento.evaluacion,
        resultadoServidor: intento.resultadoServidor,
      }));

    const turno = (usuarioId: string, intentoId: string, solicitud: SolicitudTurnoPractica) =>
      Effect.gen(function* () {
        const intento = yield* intentos.obtener(usuarioId, intentoId);
        if (intento.estado !== "en_curso") {
          return yield* new IntentoCerrado({ id: intentoId, estado: intento.estado });
        }
        if (intento.mensajes.length >= MAX_MENSAJES_PRACTICA) {
          return yield* new PracticaLlena({ id: intentoId });
        }
        const ahora = new Date();
        const creadoEn = ahora.toISOString();
        const marcaTiempo = marcaTranscurrida(intento.creadoEn, ahora);
        const delServidor = mensaje("servidor", solicitud.texto, creadoEn, marcaTiempo, null);
        const historial = [...intento.mensajes, delServidor];
        const respuesta = yield* ciudadano.responder({ caso: intento.caso, historial });
        const audioUrl =
          intento.modo === "voz" ? yield* generarAudio(usuarioId, respuesta.texto) : null;
        const delCiudadano = mensaje("ciudadano", respuesta.texto, creadoEn, marcaTiempo, audioUrl);
        yield* intentos.agregarMensajes(
          usuarioId,
          intentoId,
          [delServidor, delCiudadano],
          respuesta.emocion,
        );
        return {
          mensajes: [delServidor, delCiudadano],
          emocion: respuesta.emocion,
          listo: respuesta.listo,
        };
      });

    /**
     * What the servant sees: the judge's answers turned into the result screen. The numeric
     * evaluation is not shown to the servant; it only goes to the judge as one more input. If the
     * judge fails, the result still exists, in «judge not available» mode.
     * TODO(protocolos): the case's protocol is not passed yet (`Option.none()`) and the alerts are
     * empty; manipulation and personal data alerts arrive with the protocol flow.
     */
    const resultadoParaElServidor = (
      intento: IntentoGuardado,
      evaluacion: EvaluacionIa | null,
    ): Effect.Effect<Resultado> =>
      juez
        .juzgar({
          caso: intento.caso,
          transcripcion: intento.mensajes,
          evaluacion,
          emocionMaxima: intento.emocionMaxima,
        })
        .pipe(
          Effect.map(({ juicio, contexto }) => armarResultado(juicio, contexto, Option.none(), [])),
          Effect.catchTag("JuezNoDisponible", () =>
            Effect.succeed(
              armarResultado(
                sinJuicio,
                contextoDe(intento.caso, intento.emocionMaxima),
                Option.none(),
                ["juezNoDisponible"],
              ),
            ),
          ),
        );

    const terminar = (usuarioId: string, intentoId: string) =>
      Effect.gen(function* () {
        const intento = yield* intentos.obtener(usuarioId, intentoId);
        if (intento.estado !== "en_curso") {
          return yield* new IntentoCerrado({ id: intentoId, estado: intento.estado });
        }
        if (!intento.mensajes.some((guardado) => guardado.rol === "servidor")) {
          return yield* new PracticaVacia({ id: intentoId });
        }
        const resultado = yield* evaluador.evaluar({
          caso: intento.caso,
          transcripcion: intento.mensajes,
        });
        let evaluacion: EvaluacionIa | null = null;
        let banderas: ReadonlyArray<BanderaIa>;
        if (resultado.estado === "valida") {
          evaluacion = resultado.evaluacion;
          banderas = resultado.evaluacion.banderas;
        } else {
          banderas = unicos<BanderaIa>(["evaluacion_invalida", ...resultado.banderas]);
        }
        const resultadoServidor = yield* resultadoParaElServidor(intento, evaluacion);
        const cerrado = yield* intentos.guardarEvaluacion(
          usuarioId,
          intentoId,
          evaluacion,
          resultadoServidor,
        );
        return {
          intento: aIntentoPractica(cerrado),
          evaluacion,
          banderas,
          resultadoServidor,
        };
      });

    const sesionVoz = (usuarioId: string, consulta: ConsultaSesionVoz) =>
      voz.emitirSesion({
        usuarioId,
        proposito: consulta.proposito ?? "practica",
        refId: consulta.refId,
      });

    const transcribirVoz = (solicitud: SolicitudTranscripcionVoz) =>
      transcriptor.transcribir(solicitud);

    const obtenerAudio = (usuarioId: string, audioId: string) => audios.obtener(audioId, usuarioId);

    return SimuladorServicio.of({
      listarCasos,
      listarIntentos,
      iniciar,
      obtenerIntento,
      turno,
      terminar,
      sesionVoz,
      transcribirVoz,
      obtenerAudio,
    });
  }),
);
