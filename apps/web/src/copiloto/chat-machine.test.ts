import {
  MAX_DESCRIPCION_COPILOTO,
  MAX_TURNOS_CHAT,
  RespuestaChatCopiloto,
  type SolicitudChatCopiloto,
} from "@govtech/domain/copiloto";
import { createActor, fromPromise } from "xstate";
import { describe, expect, it } from "vitest";
import { armarSolicitudChat, chatMachine, MAX_TEXTO_TURNO } from "./chat-machine.ts";

const respuesta = new RespuestaChatCopiloto({
  modo: "respuesta",
  texto: "x".repeat(MAX_TEXTO_TURNO + 50),
  fuentes: [],
  situacion: null,
  clasificador: "reglas",
  seguridad: [],
  aQuienAcudir: "Tu líder.",
  aviso: "Aviso.",
});

const esperar = () => new Promise<void>((listo) => setTimeout(listo, 0));

const crear = (falla = false) => {
  const llamadas: Array<SolicitudChatCopiloto> = [];
  const maquina = chatMachine.provide({
    actors: {
      chat: fromPromise(async ({ input }) => {
        llamadas.push(input);
        if (falla) {
          throw new Error("sin red");
        }
        return respuesta;
      }),
    },
  });
  const actor = createActor(maquina).start();
  return { actor, llamadas };
};

const preguntar = async (actor: ReturnType<typeof crear>["actor"], texto: string) => {
  actor.send({ type: "escribir", texto });
  actor.send({ type: "preguntar" });
  await esperar();
};

describe("chatMachine", () => {
  it("does not send an empty message", () => {
    const { actor, llamadas } = crear();
    actor.send({ type: "preguntar" });
    actor.send({ type: "escribir", texto: "  \n " });
    actor.send({ type: "preguntar" });
    expect(actor.getSnapshot().matches("listo")).toBe(true);
    expect(llamadas).toEqual([]);
  });

  it("thinks, then keeps the question and the answer", async () => {
    const { actor, llamadas } = crear();
    actor.send({ type: "escribir", texto: "  Una persona grita  " });
    actor.send({ type: "preguntar" });
    expect(actor.getSnapshot().matches("pensando")).toBe(true);
    expect(actor.getSnapshot().context.pendiente).toBe("Una persona grita");
    await esperar();
    const { turnos, borrador } = actor.getSnapshot().context;
    expect(turnos.map((turno) => turno.autor)).toEqual(["servidor", "copiloto"]);
    expect(borrador).toBe("");
    expect(llamadas[0]?.mensaje).toBe("Una persona grita");
    expect(llamadas[0]?.historial).toEqual([]);
  });

  it("sends an example without touching what was written", async () => {
    const { actor, llamadas } = crear();
    actor.send({ type: "escribir", texto: "a medias" });
    actor.send({ type: "ejemplo", texto: "¿Qué hago si me graban?" });
    await esperar();
    expect(llamadas[0]?.mensaje).toBe("¿Qué hago si me graban?");
    expect(actor.getSnapshot().context.borrador).toBe("a medias");
  });

  it("keeps what was written when the network fails", async () => {
    const { actor } = crear(true);
    await preguntar(actor, "Una persona grita");
    const { borrador, fallo, turnos } = actor.getSnapshot().context;
    expect(borrador).toBe("Una persona grita");
    expect(fallo).toBe(true);
    expect(turnos).toEqual([]);
  });

  it("trims the history to the limits of the contract", async () => {
    const { actor, llamadas } = crear();
    for (let numero = 0; numero < MAX_TURNOS_CHAT; numero += 1) {
      await preguntar(actor, `pregunta ${numero}`);
    }
    expect(actor.getSnapshot().context.turnos).toHaveLength(MAX_TURNOS_CHAT);
    const ultima = llamadas.at(-1);
    expect(ultima?.historial).toHaveLength(MAX_TURNOS_CHAT);
    expect(ultima?.historial?.[0]?.autor).toBe("servidor");
    expect(ultima?.historial?.[1]?.texto).toHaveLength(MAX_TEXTO_TURNO);
  });

  it("cuts a message longer than the contract accepts", () => {
    const solicitud = armarSolicitudChat("a".repeat(MAX_DESCRIPCION_COPILOTO + 1), []);
    expect(solicitud.mensaje).toHaveLength(MAX_DESCRIPCION_COPILOTO);
  });
});
