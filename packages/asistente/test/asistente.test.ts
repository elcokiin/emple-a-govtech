import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as LanguageModel from "effect/ai/LanguageModel";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import { describe, expect, it } from "vitest";
import {
  Asistente,
  AsistenteConModeloLive,
  AsistenteConfig,
  AsistenteLive,
  HerramientasVaciasLive,
  crearCapaHerramientas,
  leerConfiguracionAsistente,
} from "../src/index.ts";

describe("leerConfiguracionAsistente", () => {
  it("applies Azure Foundry defaults and parses valid MCP_SERVERS JSON", () => {
    const config = leerConfiguracionAsistente({
      AZURE_FOUNDRY_API_KEY: "llave-secreta",
      MCP_SERVERS: JSON.stringify([
        {
          nombre: "cuidadores",
          url: "https://mcp.example/cuidadores",
          protocolo: "2026-07-28",
          encabezados: [{ nombre: "Authorization", valor: "Bearer token" }],
        },
      ]),
    });

    expect(config.endpoint).toBe("https://govtech-ai-foundry.services.ai.azure.com/openai/v1");
    expect(config.deployment).toBe("asistente");
    expect(config.apiKey).toBe("llave-secreta");
    expect(config.mcpServidores).toHaveLength(1);
    expect(config.mcpServidores[0]?.nombre).toBe("cuidadores");
    expect(config.mcpServidores[0]?.protocolo).toBe("2026-07-28");
  });

  it("ignores invalid MCP_SERVERS JSON instead of crashing startup", () => {
    const config = leerConfiguracionAsistente({ MCP_SERVERS: "{no-es-json" });

    expect(config.mcpServidores).toStrictEqual([]);
  });
});

describe("Asistente", () => {
  it("fails with AsistenteNoConfigurado when AZURE_FOUNDRY_API_KEY is missing", async () => {
    const capa = AsistenteLive.pipe(
      Layer.provide(Layer.succeed(AsistenteConfig, leerConfiguracionAsistente({}))),
    );

    const resultado = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* Effect.flip(asistente.responder("¿Qué hago si alguien llega sin cita?"));
      }).pipe(Effect.provide(capa)),
    );

    expect(resultado._tag).toBe("AsistenteNoConfigurado");
    expect(resultado.motivo).toContain("AZURE_FOUNDRY_API_KEY");
  });

  it("redacts personal data before sending the message to the language model", async () => {
    const textosRecibidos: Array<string> = [];

    const ModeloPrueba = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          textosRecibidos.push(JSON.stringify(options.prompt));
          return Effect.succeed([
            {
              type: "text",
              text: "Escucha primero y explica el paso siguiente sin pedir datos extra.",
            },
          ]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capa = AsistenteConModeloLive.pipe(
      Layer.provide(Layer.mergeAll(ModeloPrueba, HerramientasVaciasLive)),
    );

    const respuesta = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responder(
          "El ciudadano con cédula 1020304050 y correo ana@ejemplo.co preguntó por su turno.",
        );
      }).pipe(Effect.provide(capa)),
    );

    expect(respuesta).toBe("Escucha primero y explica el paso siguiente sin pedir datos extra.");
    expect(textosRecibidos).toHaveLength(1);
    expect(textosRecibidos[0]).not.toContain("1020304050");
    expect(textosRecibidos[0]).not.toContain("ana@ejemplo.co");
    expect(textosRecibidos[0]).toContain("[documento]");
    expect(textosRecibidos[0]).toContain("[correo]");
  });

  it("executes connected toolkit tools in a multi-step loop before returning the final answer", async () => {
    const consultasHerramienta: Array<string> = [];
    let turno = 0;

    const BuscarManual = Tool.make("cuidadores__buscar_manual", {
      description: "Busca un protocolo en el Manual de Servicio a la Ciudadanía V3",
      parameters: Schema.Struct({ consulta: Schema.String }),
      success: Schema.String,
    });

    const ManualToolkit = Toolkit.make(BuscarManual);

    const caja = await Effect.runPromise(
      ManualToolkit.pipe(
        Effect.provide(
          ManualToolkit.toLayer({
            cuidadores__buscar_manual: ({ consulta }) =>
              Effect.sync(() => {
                consultasHerramienta.push(consulta);
                return "Manual V3 (2026), sección 4.2: atiende y orienta sobre el agendamiento.";
              }),
          }),
        ),
      ),
    );

    const ModeloConHerramientas = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          turno += 1;
          if (turno === 1) {
            expect(options.tools.map((tool) => tool.name)).toContain("cuidadores__buscar_manual");
            return Effect.succeed([
              {
                type: "tool-call",
                id: "call_1",
                name: "cuidadores__buscar_manual",
                params: { consulta: "persona sin cita" },
                providerExecuted: false,
              },
            ]);
          }

          return Effect.succeed([
            {
              type: "text",
              text: "Orienta a la persona sobre el agendamiento sin rechazarla de entrada. Fuente: Manual V3 (2026), sección 4.2.",
            },
          ]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capa = AsistenteConModeloLive.pipe(
      Layer.provide(Layer.mergeAll(ModeloConHerramientas, crearCapaHerramientas(caja))),
    );

    const respuesta = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responder("¿Qué hago si la persona llega sin cita?");
      }).pipe(Effect.provide(capa)),
    );

    expect(turno).toBe(2);
    expect(consultasHerramienta).toStrictEqual(["persona sin cita"]);
    expect(respuesta).toContain("Manual V3 (2026), sección 4.2");
  });
});
