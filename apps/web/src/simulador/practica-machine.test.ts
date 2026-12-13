import {
  CasoSimulador,
  EvaluacionIa,
  IntentoPractica,
  MensajePractica,
  RespuestaIniciarPractica,
  RespuestaTerminarPractica,
  RespuestaTurnoPractica,
  VOZ_MOTIVO_TEXTO,
} from "@govtech/domain/simulador";
import { Contexto, Juicio, armarResultado } from "@govtech/juez";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { waitFor } from "xstate";
import { createActor, fromCallback, fromPromise } from "xstate";
import { describe, expect, it } from "vitest";
import {
  type EntradaIniciar,
  type EntradaTerminar,
  type EntradaTurno,
  type EntradaVozActor,
  type EventoDeVoz,
  practicaMachine,
} from "./practica-machine.ts";

const caso = Schema.decodeUnknownSync(CasoSimulador)({
  id: "caso-gloria",
  codigo: "C-3",
  titulo: "Trámite rechazado dos veces",
  descripcion: "Doña Gloria vuelve porque nadie le explicó el rechazo.",
  tema: "TEC-PRO",
  ciclo: 2,
  protocoloCodigo: "P-2.7",
  situacion: "Le rechazaron el trámite por segunda vez y nadie le dice por qué.",
  accionEsperada: "Reconocer la molestia, explicar el motivo y dejar el siguiente paso.",
  erroresComunes: ["Decirle que vuelva otro día sin explicar."],
  personaCiudadano: "Gloria Rincón, 62 años",
  dificultad: "exaltado",
  canal: "presencial",
  duracionMin: 3,
  fuenteRef: "Manual de Servicio a la Ciudadanía V3, Cap. III §2.7, p. 60",
  competencias: ["empatia", "comunicacion_efectiva"],
  pistas: ["Reconoce la molestia antes de explicar.", "Cierra con el siguiente paso por escrito."],
  frasesEvitar: ["Cálmese, señora."],
});

const evaluacion = Schema.decodeUnknownSync(EvaluacionIa)({
  criterios: [
    {
      id: "empatia",
      puntaje: 80,
      evidencia: "entiendo su molestia",
      sugerencia: "Nombre la emoción con sus palabras.",
    },
    {
      id: "claridad",
      puntaje: 75,
      evidencia: "le explico en dos pasos",
      sugerencia: "Use frases más cortas.",
    },
    {
      id: "informacion_correcta",
      puntaje: 70,
      evidencia: "revise su cita",
      sugerencia: "Confirme la fecha exacta.",
    },
    {
      id: "cierre",
      puntaje: 85,
      evidencia: "le dejo el siguiente paso por escrito",
      sugerencia: "Pregunte si quedan dudas.",
    },
  ],
  total: 78,
  confianza: 0.8,
  banderas: [],
  momentos: [],
  versionRubrica: "2026-12-v1",
  modelo: "evaluador-de-prueba",
});

const intento = Schema.decodeUnknownSync(IntentoPractica)({
  id: "intento-1",
  casoId: caso.id,
  casoTitulo: caso.titulo,
  modo: "chat",
  estado: "en_curso",
  creadoEn: "2026-12-13T10:00:00.000Z",
  actualizadoEn: "2026-12-13T10:00:00.000Z",
});

const mensaje = (id: string, rol: "ciudadano" | "servidor", texto: string) =>
  Schema.decodeUnknownSync(MensajePractica)({
    id,
    rol,
    esIa: rol === "ciudadano",
    texto,
    marcaTiempo: "0:15",
    creadoEn: "2026-12-13T10:00:15.000Z",
    audioUrl: null,
  });

const saludo = mensaje("m1", "ciudadano", "¡Otra vez me rechazaron el trámite!");
const respuesta = mensaje("m2", "servidor", "Entiendo su molestia, le explico en dos pasos.");

const resultadoDelJuez = armarResultado(
  new Juicio({
    reconoce: "si",
    responde: "si",
    explicaMotivo: "si",
    daOpcion: "si",
    siguientePaso: 3,
    terminoSinExplicar: "no",
    compruebaDudas: "si",
    irrespeto: "no",
    datoSinRespaldo: "no",
    cumplioProtocolo: "si",
    cometioError: "no",
  }),
  new Contexto({ huboNegativa: false, huboTenso: false }),
  Option.none(),
  [],
);

const crearPractica = (falsos?: { readonly turnos: Array<EntradaTurno> }) => {
  const turnos: Array<EntradaTurno> = falsos === undefined ? [] : falsos.turnos;
  const maquina = practicaMachine.provide({
    actors: {
      iniciar: fromPromise<RespuestaIniciarPractica, EntradaIniciar>(async () => ({
        intento,
        caso,
        mensajes: [saludo],
      })),
      turno: fromPromise<RespuestaTurnoPractica, EntradaTurno>(async ({ input }) => {
        turnos.push(input);
        return {
          mensajes: [mensaje("m3", "ciudadano", "Gracias, ahora sí entiendo.")],
          emocion: 2,
          listo: true,
        };
      }),
      terminar: fromPromise<RespuestaTerminarPractica, EntradaTerminar>(async () => ({
        intento: { ...intento, estado: "evaluado" },
        evaluacion,
        banderas: [],
        resultadoServidor: resultadoDelJuez,
      })),
      reloj: fromCallback(() => () => undefined),
      voz: fromCallback<EventoDeVoz, EntradaVozActor>(() => () => undefined),
    },
  });
  return createActor(maquina, {
    input: { casoId: caso.id, modoInicial: "chat", usuario: "cuidador" },
  });
};

const enContexto = async (actor: ReturnType<typeof crearPractica>) => {
  actor.start();
  await waitFor(actor, (snapshot) => snapshot.matches("contexto"), { timeout: 2000 });
  return actor;
};

describe("practicaMachine", () => {
  it("goes from the brief to the private feedback through the chat", async () => {
    const turnos: Array<EntradaTurno> = [];
    const actor = await enContexto(crearPractica({ turnos }));

    actor.send({ type: "empezarChat" });
    expect(actor.getSnapshot().matches({ chat: "conversando" })).toBe(true);
    expect(actor.getSnapshot().context.mensajes).toHaveLength(1);

    actor.send({ type: "escribir", texto: "  " });
    actor.send({ type: "enviar" });
    expect(actor.getSnapshot().matches({ chat: "conversando" })).toBe(true);

    actor.send({ type: "escribir", texto: "Entiendo su molestia, le explico en dos pasos." });
    actor.send({ type: "enviar" });
    expect(actor.getSnapshot().matches({ chat: "enviando" })).toBe(true);

    await waitFor(actor, (snapshot) => snapshot.matches({ chat: "conversando" }), {
      timeout: 2000,
    });
    const turno = actor.getSnapshot();
    expect(turnos).toHaveLength(1);
    expect(turnos[0]?.texto).toBe("Entiendo su molestia, le explico en dos pasos.");
    expect(turnos[0]?.modo).toBe("chat");
    expect(turno.context.mensajes).toHaveLength(2);
    expect(turno.context.emocion).toBe(2);
    expect(turno.context.listo).toBe(true);
    expect(turno.context.borrador).toBe("");

    actor.send({ type: "pedirPista" });
    expect(actor.getSnapshot().context.pistasMostradas).toBe(1);
    actor.send({ type: "pedirPista" });
    actor.send({ type: "pedirPista" });
    expect(actor.getSnapshot().context.pistasMostradas).toBe(2);

    actor.send({ type: "terminar" });
    await waitFor(actor, (snapshot) => snapshot.matches("devolucion"), { timeout: 2000 });
    const final = actor.getSnapshot();
    expect(final.context.evaluacion?.total).toBe(78);
    expect(final.context.banderas).toStrictEqual([]);
    expect(final.context.resultadoServidor?.modo).toBe("normal");
  });

  it("keeps what was said before muting the microphone and sends it with the next words", async () => {
    const turnos: Array<EntradaTurno> = [];
    const actor = await enContexto(crearPractica({ turnos }));
    actor.send({ type: "empezarVoz" });
    expect(actor.getSnapshot().matches("voz")).toBe(true);

    actor.send({ type: "alternarEscucha" });
    expect(actor.getSnapshot().context.vozEstado).toBe("escuchando");

    actor.send({ type: "parcialVoz", texto: "Buenos días, le cuento que" });
    expect(actor.getSnapshot().context.parcial).toBe("Buenos días, le cuento que");

    actor.send({ type: "alternarMic" });
    const silenciado = actor.getSnapshot().context;
    expect(silenciado.micApagado).toBe(true);
    expect(silenciado.parcial).toBe("");
    expect(silenciado.textoRetenido).toBe("Buenos días, le cuento que");

    actor.send({ type: "alternarMic" });
    expect(actor.getSnapshot().context.micApagado).toBe(false);

    actor.send({ type: "alternarEscucha" });
    actor.send({ type: "parcialVoz", texto: "el recibo llega el lunes." });
    actor.send({ type: "turnoVozConfirmado" });
    expect(actor.getSnapshot().matches({ voz: "enviando" })).toBe(true);

    await waitFor(actor, (snapshot) => snapshot.matches({ voz: "conversando" }), {
      timeout: 2000,
    });
    expect(turnos[0]?.texto).toBe("Buenos días, le cuento que el recibo llega el lunes.");
    expect(turnos[0]?.modo).toBe("voz");
    expect(actor.getSnapshot().context.textoRetenido).toBe("");
    expect(actor.getSnapshot().context.parcial).toBe("");
  });

  it("falls back to the chat with a Spanish notice when the microphone fails", async () => {
    const actor = await enContexto(crearPractica());
    actor.send({ type: "empezarVoz" });
    actor.send({ type: "parcialVoz", texto: "Buenos días" });

    actor.send({ type: "falloVoz", motivo: "permiso_negado" });
    const snapshot = actor.getSnapshot();
    expect(snapshot.matches("chat")).toBe(true);
    expect(snapshot.context.aviso).toBe(VOZ_MOTIVO_TEXTO.permiso_negado);
    expect(snapshot.context.borrador).toBe("Buenos días");
  });

  it("returns to the conversation when asking for the feedback fails", async () => {
    const maquina = practicaMachine.provide({
      actors: {
        iniciar: fromPromise<RespuestaIniciarPractica, EntradaIniciar>(async () => ({
          intento,
          caso,
          mensajes: [saludo],
        })),
        turno: fromPromise<RespuestaTurnoPractica, EntradaTurno>(async () => ({
          mensajes: [respuesta],
          emocion: 3,
          listo: false,
        })),
        terminar: fromPromise<RespuestaTerminarPractica, EntradaTerminar>(async () => {
          throw new Error("sin evaluador");
        }),
        reloj: fromCallback(() => () => undefined),
        voz: fromCallback<EventoDeVoz, EntradaVozActor>(() => () => undefined),
      },
    });
    const actor = createActor(maquina, {
      input: { casoId: caso.id, modoInicial: "chat", usuario: "cuidador" },
    });
    actor.start();
    await waitFor(actor, (snapshot) => snapshot.matches("contexto"), { timeout: 2000 });
    actor.send({ type: "empezarChat" });
    actor.send({ type: "escribir", texto: "Buenos días, cuénteme." });
    actor.send({ type: "enviar" });
    await waitFor(actor, (snapshot) => snapshot.matches({ chat: "conversando" }), {
      timeout: 2000,
    });

    actor.send({ type: "terminar" });
    await waitFor(actor, (snapshot) => snapshot.matches("chat"), { timeout: 2000 });
    expect(actor.getSnapshot().context.errorTurno.length).toBeGreaterThan(0);
    expect(actor.getSnapshot().context.mensajes).toHaveLength(2);
  });
});
