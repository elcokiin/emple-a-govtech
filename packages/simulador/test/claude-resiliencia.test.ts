import * as Effect from "effect/Effect";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { SimuladorServicio } from "../src/index.ts";
import { crearClaudeCiudadanoLive, esReintentable, leerCiudadanoFlexible } from "../src/claude.ts";
import { SimuladorCiudadano } from "../src/servicios.ts";
import { ejecutar, liberar } from "./simulador-prueba.ts";

afterAll(liberar);
afterEach(() => {
  vi.unstubAllGlobals();
});

const unCaso = () =>
  ejecutar(
    Effect.gen(function* () {
      const simulador = yield* SimuladorServicio;
      const [caso] = yield* simulador.listarCasos({});
      if (caso === undefined) throw new Error("la semilla no trae casos");
      return caso;
    }),
  );

describe("ciudadano con Claude: resiliencia", () => {
  it("reintenta solo las fallas pasajeras", () => {
    expect([429, 500, 502, 503, 529, 408].every(esReintentable)).toBe(true);
    expect([400, 401, 403, 404].some(esReintentable)).toBe(false);
  });

  it("acepta la emoción como texto y el texto plano", () => {
    expect(leerCiudadanoFlexible('{"texto":"Buenos días","emocion":"3"}')).toEqual({
      texto: "Buenos días",
      emocion: 3,
      terminado: false,
    });
    expect(
      leerCiudadanoFlexible('```json\n{"texto":"Gracias","emocion":9,"terminado":true}\n```'),
    ).toEqual({
      texto: "Gracias",
      emocion: 4,
      terminado: true,
    });
    expect(leerCiudadanoFlexible("Vengo por la cédula.")?.texto).toBe("Vengo por la cédula.");
    expect(leerCiudadanoFlexible("")).toBeNull();
    expect(leerCiudadanoFlexible('{"texto":""}')).toBeNull();
  });

  it("si Claude sigue sobrecargado, el turno sigue con el guion en vez de fallar", async () => {
    const llamadas = vi.fn(async () => new Response("overloaded", { status: 529 }));
    vi.stubGlobal("fetch", llamadas);
    const caso = await unCaso();
    const respuesta = await Effect.runPromise(
      Effect.gen(function* () {
        const ciudadano = yield* SimuladorCiudadano;
        return yield* ciudadano.abrir(caso);
      }).pipe(Effect.provide(crearClaudeCiudadanoLive({ apiKey: "prueba" }))),
    );
    expect(respuesta.texto.length).toBeGreaterThan(0);
    expect(llamadas).toHaveBeenCalledTimes(3);
  });

  it("no reintenta una petición rechazada, pero tampoco rompe el turno", async () => {
    const llamadas = vi.fn(async () => new Response("bad", { status: 400 }));
    vi.stubGlobal("fetch", llamadas);
    const caso = await unCaso();
    const respuesta = await Effect.runPromise(
      Effect.gen(function* () {
        const ciudadano = yield* SimuladorCiudadano;
        return yield* ciudadano.abrir(caso);
      }).pipe(Effect.provide(crearClaudeCiudadanoLive({ apiKey: "prueba" }))),
    );
    expect(respuesta.texto.length).toBeGreaterThan(0);
    expect(llamadas).toHaveBeenCalledTimes(1);
  });
});
