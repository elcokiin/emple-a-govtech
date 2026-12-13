import { Asistente } from "@govtech/asistente";
import { RespuestaCierre, RespuestaCopiloto, SITUACIONES_COPILOTO } from "@govtech/domain/copiloto";
import { apiRoutes } from "@govtech/domain/routes";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { afterAll, describe, expect, it } from "vitest";
import { createLiveDeps, createWebHandler } from "../src/app.ts";

let llamadasAlAsistente = 0;

const AsistenteEspia = Layer.succeed(Asistente, {
  responder: () =>
    Effect.sync(() => {
      llamadasAlAsistente += 1;
    }).pipe(Effect.flatMap(() => Effect.die("el copiloto no debe llamar al asistente"))),
  responderConRuta: () =>
    Effect.sync(() => {
      llamadasAlAsistente += 1;
    }).pipe(Effect.flatMap(() => Effect.die("el copiloto no debe llamar al asistente"))),
});

const app = createWebHandler(Layer.mergeAll(createLiveDeps(), AsistenteEspia));

afterAll(async () => {
  await app.dispose();
});

const post = (ruta: string, cuerpo: string) =>
  app.handler(
    new Request(`http://localhost${ruta}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: cuerpo,
    }),
    Context.empty(),
  );

describe("POST /api/copiloto", () => {
  it.each(SITUACIONES_COPILOTO)("answers 200 for %s", async (situacion) => {
    const response = await post(apiRoutes.copiloto, JSON.stringify({ situacion }));

    expect(response.status).toBe(200);
    const respuesta = Schema.decodeUnknownSync(RespuestaCopiloto)(await response.json());
    expect(respuesta.situacion).toBe(situacion);
    expect(respuesta.aQuienAcudir.length).toBeGreaterThan(0);
  });

  it("returns only fixed cards when there is aggression", async () => {
    const response = await post(apiRoutes.copiloto, JSON.stringify({ situacion: "agresion" }));
    const respuesta = Schema.decodeUnknownSync(RespuestaCopiloto)(await response.json());

    expect(respuesta.modo).toBe("urgente");
    expect(respuesta.pasos).toHaveLength(0);
    expect(respuesta.seguridad.length).toBeGreaterThan(0);
  });

  it("raises the situation by keywords in the description", async () => {
    const response = await post(
      apiRoutes.copiloto,
      JSON.stringify({ situacion: "persona-molesta", descripcion: "Me amenazó con un arma" }),
    );
    const respuesta = Schema.decodeUnknownSync(RespuestaCopiloto)(await response.json());

    expect(respuesta.modo).toBe("urgente");
  });

  it("answers 400 for an invalid situation", async () => {
    const response = await post(apiRoutes.copiloto, JSON.stringify({ situacion: "otra" }));

    expect(response.status).toBe(400);
  });

  it("answers 400 when the description is longer than 500 characters", async () => {
    const response = await post(
      apiRoutes.copiloto,
      JSON.stringify({ situacion: "persona-molesta", descripcion: "a".repeat(501) }),
    );

    expect(response.status).toBe(400);
  });

  it("never calls the assistant or any model", async () => {
    // Proves the spy is wired: the assistant route does reach it.
    await post(apiRoutes.asistente, JSON.stringify({ mensaje: "hola" }));
    const antes = llamadasAlAsistente;
    expect(antes).toBeGreaterThan(0);

    for (const situacion of SITUACIONES_COPILOTO) {
      await post(apiRoutes.copiloto, JSON.stringify({ situacion }));
    }
    await post(apiRoutes.copilotoCierre, JSON.stringify({ estado: "bien" }));

    expect(llamadasAlAsistente).toBe(antes);
  });
});

describe("POST /api/copiloto/cierre", () => {
  it.each(["bien", "cargado", "necesito-hablar"])("answers 200 for %s", async (estado) => {
    const response = await post(apiRoutes.copilotoCierre, JSON.stringify({ estado }));

    expect(response.status).toBe(200);
    const respuesta = Schema.decodeUnknownSync(RespuestaCierre)(await response.json());
    expect(respuesta.estado).toBe(estado);
    expect(respuesta.mensaje.length).toBeGreaterThan(0);
    expect(respuesta.aQuienAcudir !== undefined).toBe(estado === "necesito-hablar");
  });

  it("answers 400 for an invalid state", async () => {
    const response = await post(apiRoutes.copilotoCierre, JSON.stringify({ estado: "mal" }));

    expect(response.status).toBe(400);
  });
});
