import { Asistente, AsistenteConfig, leerConfiguracionAsistente } from "@govtech/asistente";
import { apiRoutes } from "@govtech/domain/routes";
import { Resultado } from "@govtech/juez";
import {
  AvisosStoreLive,
  WhatsApp,
  WhatsAppConfig,
  leerConfiguracionWhatsApp,
} from "@govtech/whatsapp";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { afterAll, describe, expect, it } from "vitest";
import { createWebHandler } from "../src/app.ts";

const deps = Layer.mergeAll(
  Layer.succeed(WhatsAppConfig, leerConfiguracionWhatsApp({})),
  AvisosStoreLive,
  Layer.succeed(WhatsApp, {
    enviarRecordatorio: () => Effect.succeed("wamid.recordatorio"),
    enviarTexto: () => Effect.succeed("wamid.texto"),
  }),
  Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({})),
  Layer.succeed(Asistente, { responder: () => Effect.succeed("respuesta") }),
);

const app = createWebHandler(deps);

afterAll(async () => {
  await app.dispose();
});

const juicio = {
  reconoce: "si",
  responde: "no",
  explicaMotivo: "si",
  daOpcion: "si",
  siguientePaso: 3,
  terminoSinExplicar: "no",
  compruebaDudas: "si",
  irrespeto: "no",
  datoSinRespaldo: "no",
  cumplioProtocolo: "si",
  cometioError: "no",
};
const contexto = { huboNegativa: true, huboTenso: false };

const pedir = (cuerpo: string) =>
  app.handler(
    new Request(`http://localhost${apiRoutes.resultado}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: cuerpo,
    }),
    Context.empty(),
  );

const resultadoDe = async (response: Response) =>
  Schema.decodeUnknownSync(Resultado)(await response.json());

describe("POST /api/resultado", () => {
  it("returns the normal result: one strength and one improvement", async () => {
    const response = await pedir(JSON.stringify({ juicio, contexto, alertas: [] }));

    expect(response.status).toBe(200);
    const resultado = await resultadoDe(response);
    expect(resultado.modo).toBe("normal");
    expect(resultado.fortaleza).toBe("reconoce");
    expect(resultado.mejoras.map((punto) => punto.clave)).toStrictEqual(["escucha"]);
  });

  it("never exposes notes, question codes or probabilities", async () => {
    const response = await pedir(
      JSON.stringify({ juicio, contexto, protocoloId: "C14", alertas: [] }),
    );
    const texto = await response.text();

    expect(response.status).toBe(200);
    expect(texto).not.toMatch(/Q\d\d/);
    expect(texto).not.toMatch(/nota|probabilidad/i);
  });

  it("rejects an invalid judgment", async () => {
    const response = await pedir(
      JSON.stringify({
        juicio: { ...juicio, reconoce: "tal vez" },
        contexto,
        alertas: [],
      }),
    );

    expect(response.status).toBe(400);
  });

  it("rejects an unknown alert", async () => {
    const response = await pedir(JSON.stringify({ juicio, contexto, alertas: ["inventada"] }));

    expect(response.status).toBe(400);
  });

  it("returns 422 for a protocol that does not exist", async () => {
    const response = await pedir(
      JSON.stringify({ juicio, contexto, protocoloId: "C99", alertas: [] }),
    );

    expect(response.status).toBe(422);
  });

  it("fixed-text protocols skip the judge", async () => {
    const response = await pedir(
      JSON.stringify({ juicio, contexto, protocoloId: "C16", alertas: [] }),
    );

    expect(response.status).toBe(200);
    const resultado = await resultadoDe(response);
    expect(resultado.modo).toBe("textoFijo");
    expect(resultado.mejoras).toHaveLength(0);
    expect(resultado.fortaleza).toBeUndefined();
  });

  it("returns the judge-unavailable mode", async () => {
    const response = await pedir(
      JSON.stringify({ juicio, contexto, alertas: ["juezNoDisponible"] }),
    );

    expect((await resultadoDe(response)).modo).toBe("juezNoDisponible");
  });

  it("returns the short-practice mode", async () => {
    const response = await pedir(JSON.stringify({ juicio, contexto, alertas: ["practicaCorta"] }));

    expect((await resultadoDe(response)).modo).toBe("practicaCorta");
  });

  it("returns the doubtful-review mode when 4 or more answers are doubtful", async () => {
    const dudoso = {
      ...juicio,
      reconoce: "dudoso",
      responde: "dudoso",
      compruebaDudas: "dudoso",
      terminoSinExplicar: "dudoso",
    };
    const response = await pedir(JSON.stringify({ juicio: dudoso, contexto, alertas: [] }));

    const resultado = await resultadoDe(response);
    expect(resultado.modo).toBe("revisionDudosa");
    expect(resultado.mejoras).toHaveLength(0);
  });

  it("keeps notices for manipulation attempts", async () => {
    const response = await pedir(JSON.stringify({ juicio, contexto, alertas: ["manipulacion"] }));

    expect((await resultadoDe(response)).avisos).toStrictEqual(["manipulacion"]);
  });
});
