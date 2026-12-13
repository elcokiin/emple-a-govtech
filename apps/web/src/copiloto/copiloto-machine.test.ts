import { fuenteDelManual, RespuestaCierre, RespuestaCopiloto } from "@govtech/domain/copiloto";
import { createActor, fromPromise } from "xstate";
import { describe, expect, it } from "vitest";
import { copilotoMachine, ERROR_DE_CIERRE_COPILOTO } from "./copiloto-machine.ts";

const respuesta = new RespuestaCopiloto({
  situacion: "persona-molesta",
  modo: "guia",
  seguridad: [],
  pasos: [
    {
      texto: "Escucha.",
      fuente: fuenteDelManual({
        capitulo: "III",
        protocoloId: "P-2.7",
        nombre: "Personas alteradas",
        pagina: 59,
      }),
    },
  ],
  frases: ["Entiendo."],
  cuidarte: "Respira.",
  aQuienAcudir: "Tu líder.",
  aviso: "No diagnostica.",
});

const cierreOk = new RespuestaCierre({ estado: "bien", mensaje: "Qué bueno." });

const esperar = () => new Promise<void>((listo) => setTimeout(listo, 0));

const crear = (opciones: { guiaFalla?: boolean; cierreFalla?: boolean }) => {
  const llamadas: Array<string> = [];
  const maquina = copilotoMachine.provide({
    actors: {
      guia: fromPromise(async ({ input }) => {
        llamadas.push(`guia:${input.situacion}`);
        if (opciones.guiaFalla === true) {
          throw new Error("caído");
        }
        return respuesta;
      }),
      cierre: fromPromise(async ({ input }) => {
        llamadas.push(`cierre:${input.estado}`);
        if (opciones.cierreFalla === true) {
          throw new Error("caído");
        }
        return cierreOk;
      }),
    },
  });
  const actor = createActor(maquina).start();
  return { actor, llamadas };
};

describe("copilotoMachine", () => {
  it("starts choosing, loads the guide and then shows it", async () => {
    const { actor, llamadas } = crear({});
    expect(actor.getSnapshot().matches("eligiendo")).toBe(true);
    actor.send({ type: "elegir", situacion: "persona-molesta" });
    expect(actor.getSnapshot().matches("cargando")).toBe(true);
    await esperar();
    expect(actor.getSnapshot().matches({ guia: "pregunta" })).toBe(true);
    expect(actor.getSnapshot().context.respuesta).toBe(respuesta);
    expect(llamadas).toEqual(["guia:persona-molesta"]);
  });

  it("falls back to the fixed cards when the API fails, and can retry", async () => {
    const { actor } = crear({ guiaFalla: true });
    actor.send({ type: "elegir", situacion: "agresion" });
    await esperar();
    expect(actor.getSnapshot().matches("fallo")).toBe(true);
    actor.send({ type: "reintentar" });
    expect(actor.getSnapshot().matches("cargando")).toBe(true);
  });

  it("opens the fixed cards from any state without calling the API", async () => {
    const { actor, llamadas } = crear({});
    actor.send({ type: "ayudaAhora" });
    expect(actor.getSnapshot().matches("ayuda")).toBe(true);
    actor.send({ type: "volver" });
    actor.send({ type: "elegir", situacion: "no-se-el-tramite" });
    actor.send({ type: "ayudaAhora" });
    expect(actor.getSnapshot().matches("ayuda")).toBe(true);
    await esperar();
    expect(actor.getSnapshot().matches("ayuda")).toBe(true);
    expect(llamadas).toEqual(["guia:no-se-el-tramite"]);
  });

  it("sends the closing state and keeps the fixed message", async () => {
    const { actor, llamadas } = crear({});
    actor.send({ type: "elegir", situacion: "persona-molesta" });
    await esperar();
    actor.send({ type: "cerrar", estado: "cargado" });
    expect(actor.getSnapshot().matches({ guia: "enviando" })).toBe(true);
    await esperar();
    expect(actor.getSnapshot().matches({ guia: "respondido" })).toBe(true);
    expect(actor.getSnapshot().context.cierre?.mensaje).toBe("Qué bueno.");
    expect(llamadas).toEqual(["guia:persona-molesta", "cierre:cargado"]);
  });

  it("lets the servant retry when the closing call fails", async () => {
    const { actor } = crear({ cierreFalla: true });
    actor.send({ type: "elegir", situacion: "persona-molesta" });
    await esperar();
    actor.send({ type: "cerrar", estado: "bien" });
    await esperar();
    expect(actor.getSnapshot().matches({ guia: "pregunta" })).toBe(true);
    expect(actor.getSnapshot().context.errorCierre).toBe(ERROR_DE_CIERRE_COPILOTO);
  });

  it("forgets everything when going back", async () => {
    const { actor } = crear({});
    actor.send({ type: "elegir", situacion: "persona-molesta" });
    await esperar();
    actor.send({ type: "volver" });
    expect(actor.getSnapshot().matches("eligiendo")).toBe(true);
    expect(actor.getSnapshot().context.respuesta).toBeNull();
  });
});
