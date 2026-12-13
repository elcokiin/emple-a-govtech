import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  type TarjetaReto,
  retoDiarioMachine,
  seleccionarTarjetasDelDia,
} from "./reto-diario-machine.ts";

const crearTarjeta = (indice: number): TarjetaReto => ({
  id: `00000000-0000-4000-8000-00000000000${String(indice)}`,
  codigo: `T-000${String(indice)}`,
  tema: "TEC-PRO",
  fuenteRef: `Manual V3, Cap. III §2.${String(indice)}`,
  protocoloCodigo: `P-2.${String(indice)}`,
  formato: "frase",
  enunciado: `Pregunta de prueba ${String(indice)}`,
  opciones: [
    { id: "a", texto: "Opción incorrecta" },
    { id: "b", texto: "Opción correcta" },
  ],
  correctas: ["b"],
  explicacion: "Validar con respeto siempre ayuda.",
});

describe("retoDiarioMachine", () => {
  it("selects deterministic daily cards and rotates across rounds", () => {
    const todas = [1, 2, 3, 4, 5, 6, 7, 8].map(crearTarjeta);
    const ronda0 = seleccionarTarjetasDelDia(todas, "2026-12-13", 0, 5);
    const ronda0Repetida = seleccionarTarjetasDelDia(todas, "2026-12-13", 0, 5);
    const ronda1 = seleccionarTarjetasDelDia(todas, "2026-12-13", 1, 5);

    expect(ronda0).toHaveLength(5);
    expect(ronda0.map((t) => t.codigo)).toEqual(ronda0Repetida.map((t) => t.codigo));
    expect(ronda1.map((t) => t.codigo)).not.toEqual(ronda0.map((t) => t.codigo));
  });

  it("ignores comprobar without a selection, scores answers, and completes the round", () => {
    const tarjetas = [crearTarjeta(1), crearTarjeta(2)];
    const actor = createActor(retoDiarioMachine, { input: { tarjetas } });
    actor.start();

    actor.send({ type: "comprobar" });
    expect(actor.getSnapshot().value).toBe("respondiendo");

    actor.send({ type: "elegir", opcionId: "b" });
    actor.send({ type: "comprobar" });
    expect(actor.getSnapshot().value).toBe("revisando");
    expect(actor.getSnapshot().context.aciertos).toBe(1);

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("respondiendo");
    expect(actor.getSnapshot().context.indice).toBe(1);

    actor.send({ type: "elegir", opcionId: "a" });
    actor.send({ type: "comprobar" });
    expect(actor.getSnapshot().value).toBe("revisando");
    expect(actor.getSnapshot().context.aciertos).toBe(1);

    actor.send({ type: "siguiente" });
    expect(actor.getSnapshot().value).toBe("completado");
    expect(actor.getSnapshot().context.respuestas).toHaveLength(2);

    actor.send({ type: "otraRonda", tarjetas: [crearTarjeta(3)] });
    expect(actor.getSnapshot().value).toBe("respondiendo");
    expect(actor.getSnapshot().context.ronda).toBe(1);
    expect(actor.getSnapshot().context.aciertos).toBe(0);
    expect(actor.getSnapshot().context.tarjetas[0]?.codigo).toBe("T-0003");
  });
});
