import {
  type ClasificacionSituacion,
  crearModelosCopiloto,
  ModelosCopiloto,
} from "@govtech/asistente";
import { RespuestaChatCopiloto, type TurnoChat } from "@govtech/domain/copiloto";
import { apiRoutes } from "@govtech/domain/routes";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createLiveDeps, createWebHandler } from "../src/app.ts";
import { ChatCopilotoLive } from "../src/copiloto-chat.ts";

/*
 * The real Haiku client runs over a fake HttpClient and Jev is a double: nothing leaves the process.
 */

interface RespuestaFalsa {
  readonly status: number;
  readonly cuerpo: string;
}

const mensajeHaiku = (texto: string, stopReason = "end_turn"): RespuestaFalsa => ({
  status: 200,
  cuerpo: JSON.stringify({
    stop_reason: stopReason,
    content: [
      { type: "thinking", thinking: "" },
      { type: "text", text: texto },
    ],
  }),
});

const borrador = (
  respuesta: string,
  fuentes: ReadonlyArray<string> = ["P-2.7"],
  haySuficiente = true,
) => mensajeHaiku(JSON.stringify({ respuesta, fuentes, haySuficiente }));

const situacionHaiku = (situacion: string) => mensajeHaiku(JSON.stringify({ situacion }));

let cuerposEnviados: Array<string> = [];
let llavesEnviadas: Array<string | undefined> = [];
let textosJev: Array<string> = [];
let jev: Option.Option<ClasificacionSituacion> = Option.none();
/** Answers in order; `undefined` in the queue is a network failure. */
let cola: Array<RespuestaFalsa | undefined> = [];

beforeEach(() => {
  cuerposEnviados = [];
  llavesEnviadas = [];
  textosJev = [];
  jev = Option.some({ situacion: "persona-molesta" });
  cola = [];
});

const HttpFalso = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request) => {
    expect(request.url).toBe("https://api.anthropic.com/v1/messages");
    if ("body" in request.body && request.body.body instanceof Uint8Array) {
      cuerposEnviados.push(new TextDecoder().decode(request.body.body));
    }
    llavesEnviadas.push(request.headers["x-api-key"]);
    const siguiente = cola.shift();
    return siguiente === undefined
      ? Effect.fail(
          new HttpClientError.HttpClientError({
            reason: new HttpClientError.TransportError({ request }),
          }),
        )
      : Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response(siguiente.cuerpo, {
              status: siguiente.status,
              headers: { "content-type": "application/json" },
            }),
          ),
        );
  }),
);

// `fresh`: layers are memoized by reference, and `createLiveDeps` already holds the live one.
const chatDePrueba = (anthropicApiKey: string | undefined) =>
  Layer.fresh(ChatCopilotoLive).pipe(
    Layer.provide(
      Layer.effect(
        ModelosCopiloto,
        Effect.map(
          crearModelosCopiloto({ anthropicApiKey, jev: undefined, esperaJevMs: 0 }),
          (reales) => ({
            ...reales,
            clasificarJev: (texto: string) =>
              Effect.sync(() => {
                textosJev.push(texto);
                return jev;
              }),
          }),
        ),
      ),
    ),
    Layer.provide(HttpFalso),
  );

const app = createWebHandler(Layer.mergeAll(createLiveDeps(), chatDePrueba("llave-de-prueba")));
const appSinLlave = createWebHandler(Layer.mergeAll(createLiveDeps(), chatDePrueba(undefined)));

afterAll(async () => {
  await app.dispose();
  await appSinLlave.dispose();
});

const post = (destino: typeof app, cuerpo: string) =>
  destino.handler(
    new Request(`http://localhost${apiRoutes.copilotoChat}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: cuerpo,
    }),
    Context.empty(),
  );

const preguntar = async (
  mensaje: string,
  historial?: ReadonlyArray<{ readonly autor: TurnoChat["autor"]; readonly texto: string }>,
  destino: typeof app = app,
) => {
  const response = await post(destino, JSON.stringify({ mensaje, historial }));
  expect(response.status).toBe(200);
  return Schema.decodeUnknownSync(RespuestaChatCopiloto)(await response.json());
};

const PREGUNTA = "Una señora grita porque le negaron el subsidio, ¿qué hago?";

describe("POST /api/copiloto/chat: rules before any model", () => {
  it.each([
    ["Me amenazó con un cuchillo", "agresion"],
    ["El señor me golpeó", "agresion"],
    ["Sacó un arma", "agresion"],
    ["Dice que se quiere matar", "persona-en-crisis"],
    ["La señora habla de suicidio", "persona-en-crisis"],
    ["Amenaza con hacerse daño", "persona-en-crisis"],
    ["Un señor se desmayó en la fila", "persona-en-crisis"],
    ["Hay una emergencia", "persona-en-crisis"],
  ])("never calls a model for %s", async (mensaje, situacion) => {
    const respuesta = await preguntar(mensaje);

    expect(respuesta.modo).toBe("urgente");
    expect(respuesta.situacion).toBe(situacion);
    expect(respuesta.clasificador).toBe("reglas");
    expect(respuesta.seguridad.length).toBeGreaterThan(0);
    expect(respuesta.fuentes).toHaveLength(0);
    expect(textosJev).toHaveLength(0);
    expect(cuerposEnviados).toHaveLength(0);
  });

  it("applies the rules to earlier turns of the servant", async () => {
    const respuesta = await preguntar("¿Y ahora qué hago?", [
      { autor: "servidor", texto: "Me está amenazando" },
    ]);

    expect(respuesta.modo).toBe("urgente");
    expect(textosJev).toHaveLength(0);
    expect(cuerposEnviados).toHaveLength(0);
  });
});

describe("POST /api/copiloto/chat: classification", () => {
  it("lets a model escalate to urgent, without drafting", async () => {
    jev = Option.some({ situacion: "persona-en-crisis" });

    const respuesta = await preguntar("Está muy rara y dice cosas que me preocupan");

    expect(respuesta.modo).toBe("urgente");
    expect(respuesta.clasificador).toBe("jev");
    expect(cuerposEnviados).toHaveLength(0);
  });

  it("falls back to Haiku when Jev gives nothing, and Haiku can escalate too", async () => {
    jev = Option.none();
    cola = [situacionHaiku("agresion")];

    const respuesta = await preguntar("Se me viene encima");

    expect(respuesta.modo).toBe("urgente");
    expect(respuesta.clasificador).toBe("haiku");
    expect(cuerposEnviados).toHaveLength(1);
  });

  it("uses the rules when neither model classifies", async () => {
    jev = Option.none();
    cola = [{ status: 500, cuerpo: "{}" }, borrador("Escucha sin interrumpir.")];

    const respuesta = await preguntar(PREGUNTA);

    expect(respuesta.modo).toBe("respuesta");
    expect(respuesta.clasificador).toBe("reglas");
    expect(respuesta.situacion).toBeNull();
  });
});

describe("POST /api/copiloto/chat: drafted answers", () => {
  it("answers with sources built by the server", async () => {
    cola = [borrador("Escucha sin interrumpir y valida lo que siente.", ["P-2.7", "P-2.7"])];

    const respuesta = await preguntar(PREGUNTA);

    expect(respuesta.modo).toBe("respuesta");
    expect(respuesta.texto).toBe("Escucha sin interrumpir y valida lo que siente.");
    expect(respuesta.situacion).toBe("persona-molesta");
    expect(respuesta.fuentes).toHaveLength(1);
    expect(respuesta.fuentes[0]?.protocoloId).toBe("P-2.7");
    expect(respuesta.fuentes[0]?.enlaceApp).toBe("?vista=protocolo&codigo=P-2.7");
    expect(respuesta.fuentes[0]?.enlaceManual).toMatch(/^https:\/\/www\.gobiernobogota\.gov\.co\//);
  });

  it("sends Haiku the corpus with the expected request shape", async () => {
    cola = [borrador("Escucha.")];

    await preguntar(PREGUNTA, [
      { autor: "copiloto", texto: "Hola, ¿qué pasa?" },
      { autor: "servidor", texto: "Hay una fila larga" },
      { autor: "copiloto", texto: "Informa el tiempo de espera." },
    ]);

    const cuerpo = cuerposEnviados[0] ?? "";
    const enviado = Schema.decodeUnknownSync(
      Schema.fromJsonString(
        Schema.Struct({
          model: Schema.String,
          max_tokens: Schema.Number,
          system: Schema.Array(
            Schema.Struct({
              text: Schema.String,
              cache_control: Schema.Struct({ type: Schema.String }),
            }),
          ),
          messages: Schema.Array(Schema.Struct({ role: Schema.String, content: Schema.String })),
          output_config: Schema.Struct({
            effort: Schema.String,
            format: Schema.Struct({ type: Schema.String }),
          }),
        }),
      ),
    )(cuerpo);
    expect(enviado.model).toBe("claude-haiku-5-5");
    expect(enviado.max_tokens).toBe(1_500);
    expect(enviado.system[0]?.cache_control.type).toBe("ephemeral");
    expect(enviado.system[0]?.text).toContain("## P-2.7");
    expect(enviado.output_config).toEqual({ effort: "low", format: { type: "json_schema" } });
    expect(enviado.messages.map((turno) => turno.role)).toEqual(["user", "assistant", "user"]);
    expect(cuerpo).not.toContain("temperature");
    expect(llavesEnviadas).toEqual(["llave-de-prueba"]);
  });

  it("hides personal data from every model, in the message and in the history", async () => {
    jev = Option.none();
    cola = [situacionHaiku("no-se-el-tramite"), borrador("Escucha.")];

    await preguntar(
      "La señora con cédula 52123456 y celular 310 555 1234 pide respuesta a ana.perez@correo.com",
      [
        { autor: "servidor", texto: "Su documento es 1.023.456.789" },
        { autor: "copiloto", texto: "Anotado: 601 555 1234" },
      ],
    );

    const visto = [...textosJev, ...cuerposEnviados].join("\n");
    expect(cuerposEnviados).toHaveLength(2);
    for (const dato of ["52123456", "310 555 1234", "ana.perez", "1.023.456.789", "601 555 1234"]) {
      expect(visto).not.toContain(dato);
    }
    expect(visto).toContain("[documento]");
    expect(visto).toContain("[teléfono]");
    expect(visto).toContain("[correo]");
  });

  it("removes any link the model writes", async () => {
    cola = [
      borrador(
        "Escucha (https://falso.example/a?b=1). Mira [la guía](www.falso.co) o entra a falso.gov.co/tramite.",
      ),
    ];

    const respuesta = await preguntar(PREGUNTA);

    expect(respuesta.modo).toBe("respuesta");
    expect(respuesta.texto).not.toMatch(/http|www\.|\.co\b|\.example/u);
    expect(respuesta.texto).toContain("Mira la guía");
  });

  it.each([
    ["an invented code", borrador("Haz esto.", ["P-99"])],
    ["no sources", borrador("Haz esto.", [])],
    ["not enough", borrador("Haz esto.", ["P-2.7"], false)],
    ["only a link", borrador("https://falso.example")],
  ])("answers sinFuente with a fixed text for %s", async (_caso, falsa) => {
    cola = [falsa];

    const respuesta = await preguntar(PREGUNTA);

    expect(respuesta.modo).toBe("sinFuente");
    expect(respuesta.texto).toContain("No encontré esto en el Manual");
    expect(respuesta.fuentes).toHaveLength(0);
  });

  it.each([
    ["refusal", mensajeHaiku("", "refusal")],
    ["max_tokens", mensajeHaiku('{"respuesta":"a', "max_tokens")],
    ["HTTP 500", { status: 500, cuerpo: "{}" }],
    ["a body that is not JSON", { status: 200, cuerpo: "<html>" }],
    ["text that is not JSON", mensajeHaiku("no soy JSON")],
    ["a network failure", undefined],
  ])("answers noDisponible for %s", async (_caso, falsa) => {
    cola = [falsa];

    const respuesta = await preguntar(PREGUNTA);

    expect(respuesta.modo).toBe("noDisponible");
    expect(respuesta.texto).toContain("botones de situación");
    expect(respuesta.fuentes).toHaveLength(0);
  });

  it("answers noDisponible without a key and sends nothing", async () => {
    jev = Option.none();

    const respuesta = await preguntar(PREGUNTA, undefined, appSinLlave);

    expect(respuesta.modo).toBe("noDisponible");
    expect(respuesta.clasificador).toBe("reglas");
    expect(cuerposEnviados).toHaveLength(0);
  });
});

describe("POST /api/copiloto/chat: validation", () => {
  it.each([
    ["an empty message", ""],
    ["more than 500 characters", "a".repeat(501)],
  ])("answers 400 for %s", async (_caso, mensaje) => {
    const response = await post(app, JSON.stringify({ mensaje }));

    expect(response.status).toBe(400);
    expect(cuerposEnviados).toHaveLength(0);
  });
});
