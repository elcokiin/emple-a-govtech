import * as TypeSafeClient from "@effect/ai-typesafe/TypeSafeClient";
import * as TypeSafeDecisionModel from "@effect/ai-typesafe/TypeSafeDecisionModel";
import type * as TypeSafeSchema from "@effect/ai-typesafe/TypeSafeSchema";
import { DecisionEnrutamiento, type RutaServidor } from "@govtech/domain/asistente";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as AiError from "effect/ai/AiError";
import * as LanguageModel from "effect/ai/LanguageModel";
import * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import { describe, expect, it } from "vitest";
import {
  Asistente,
  AsistenteConModeloLive,
  AsistenteConfig,
  AsistenteLive,
  CROMA_MCP_URL_DEFECTO,
  EjecutorCodeMode,
  EjecutorCodeModeAutoLive,
  EjecutorCodeModeLlamadasLive,
  EnrutadorConDecisionModelLive,
  HerramientasVaciasLive,
  TYPESAFE_MODELO_DEFECTO,
  buscarHerramientasCroma,
  clasificarRespaldo,
  construirGuiaEnrutamiento,
  construirMensajeSeguimiento,
  crearCapaHerramientas,
  crearRegistroConsultasMcpEnMemoria,
  crearToolkitCromaCodeMode,
  esHerramientaWebCroma,
  fuenteDeHerramientaCroma,
  generarFirmaTs,
  leerConfiguracionAsistente,
  type ServicioClienteCromaMcp,
} from "../src/index.ts";

const HERRAMIENTAS_CROMA_PRUEBA: ReadonlyArray<McpSchema.Tool> = [
  new McpSchema.Tool({
    name: "suit_procedures_search",
    title: "SUIT Procedures Search",
    description: "Busca trámites oficiales registrados en el SUIT de Colombia por palabra clave.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string", description: "Texto a buscar" },
        page: { type: "integer" },
      },
    },
  }),
  new McpSchema.Tool({
    name: "suit_procedure",
    title: "SUIT Procedure Detail",
    description: "Consulta el detalle y requisitos de un trámite del SUIT por su identificador.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string" },
      },
    },
  }),
  new McpSchema.Tool({
    name: "transmilenio_alerts",
    title: "TransMilenio Alerts",
    description: "Alertas vigentes del sistema TransMilenio en Bogotá.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  }),
  new McpSchema.Tool({
    name: "funcion_publica_norms_search",
    title: "Gestor Normativo Función Pública",
    description: "Busca decretos, leyes y resoluciones en Función Pública.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string" },
        type: { type: "string", enum: ["ley", "decreto", "resolucion"] },
      },
    },
  }),
];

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
    expect(config.croma).toBeUndefined();
  });

  it("configures Croma Code Mode automatically when CROMA_API_KEY is present", () => {
    const config = leerConfiguracionAsistente({
      CROMA_API_KEY: "  croma_live_demo123  ",
      CROMA_TIMEOUT_MS: "12000",
    });

    expect(config.croma).toStrictEqual({
      url: CROMA_MCP_URL_DEFECTO,
      apiKey: "croma_live_demo123",
      protocolo: "2025-11-25",
      timeoutMs: 12_000,
    });
  });
});

const resultadoCroma = (datos: Schema.Json, isError = false): McpSchema.CallToolResult => {
  const cuerpo = {
    content: [{ type: "text", text: JSON.stringify(datos) }],
  };
  return Schema.decodeUnknownSync(McpSchema.CallToolResult)(
    isError ? { ...cuerpo, isError: true } : cuerpo,
  );
};

describe("Croma Code Mode", () => {
  it("resolves readable Spanish source names and TypeScript signatures from MCP schemas", () => {
    expect(fuenteDeHerramientaCroma("suit_procedures_search")).toBe("Trámites SUIT");
    expect(fuenteDeHerramientaCroma("transmilenio_alerts")).toBe("TransMilenio");
    expect(fuenteDeHerramientaCroma("funcion_publica_norms_search")).toBe(
      "Función Pública (Gestor Normativo)",
    );
    expect(fuenteDeHerramientaCroma("nueva_entidad_lookup")).toBe("Nueva");

    const norma = HERRAMIENTAS_CROMA_PRUEBA[3];
    expect(norma).toBeDefined();
    if (norma !== undefined) {
      expect(generarFirmaTs(norma)).toBe(
        'croma.funcion_publica_norms_search(input: { query: string; type?: "ley" | "decreto" | "resolucion" }): Promise<unknown>',
      );
    }

    const coincidencias = buscarHerramientasCroma(HERRAMIENTAS_CROMA_PRUEBA, "trámites SUIT", 2);
    expect(coincidencias).toHaveLength(2);
    expect(coincidencias[0]?.nombre).toBe("suit_procedures_search");
    expect(coincidencias[0]?.fuente).toBe("Trámites SUIT");
  });

  it("exposes only 2 tools to the LLM, executes zero-eval structured batch Code Mode against Croma, and logs source telemetry", async () => {
    const llamadasCroma: Array<{ readonly nombre: string; readonly argumentos: Schema.Json }> = [];

    const clienteFalso: ServicioClienteCromaMcp = {
      listarHerramientas: () => Effect.succeed(HERRAMIENTAS_CROMA_PRUEBA),
      conSesion: (usar) =>
        usar({
          llamarHerramienta: (herramienta, argumentos) =>
            Effect.sync(() => {
              llamadasCroma.push({ nombre: herramienta.name, argumentos });
              if (herramienta.name === "suit_procedures_search") {
                return resultadoCroma({
                  items: [{ id: "SUIT-42", titulo: "Certificado de uso del suelo" }],
                });
              }
              return resultadoCroma({
                id: "SUIT-42",
                entidad: "Secretaría Distrital de Planeación",
                plazo: "15 días hábiles",
              });
            }),
        }),
    };

    const registro = crearRegistroConsultasMcpEnMemoria();
    const cromaToolkit = await Effect.runPromise(
      Effect.gen(function* () {
        const ejecutor = yield* EjecutorCodeMode;
        return yield* crearToolkitCromaCodeMode(clienteFalso, ejecutor, registro);
      }).pipe(Effect.provide(EjecutorCodeModeAutoLive)),
    );

    expect(cromaToolkit.modo).toBe("llamadas");
    const nombresExpuestos = Object.keys(cromaToolkit.toolkit.tools).sort((a, b) =>
      a.localeCompare(b),
    );
    expect(nombresExpuestos).toStrictEqual(["croma_buscar", "croma_ejecutar"]);

    let turno = 0;
    const ModeloCodeMode = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          turno += 1;
          // Only 2 tools in every LLM session, never 500+
          expect(options.tools.map((t) => t.name).sort()).toStrictEqual([
            "croma_buscar",
            "croma_ejecutar",
          ]);

          if (turno === 1) {
            return Effect.succeed([
              {
                type: "tool-call",
                id: "call_search",
                name: "croma_buscar",
                params: { consulta: "trámite uso del suelo SUIT" },
                providerExecuted: false,
              },
            ]);
          }

          if (turno === 2) {
            return Effect.succeed([
              {
                type: "tool-call",
                id: "call_exec",
                name: "croma_ejecutar",
                params: {
                  llamadas: [
                    {
                      herramienta: "suit_procedures_search",
                      argumentos: { query: "uso del suelo" },
                    },
                    {
                      herramienta: "suit_procedure",
                      argumentos: { id: "SUIT-42" },
                    },
                  ],
                },
                providerExecuted: false,
              },
            ]);
          }

          const historial = JSON.stringify(options.prompt);
          expect(historial).toContain("15 días hábiles");

          return Effect.succeed([
            {
              type: "text",
              text: "El trámite Certificado de uso del suelo tiene un plazo de 15 días hábiles ante la Secretaría Distrital de Planeación (Fuente: Trámites SUIT).",
            },
          ]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capa = AsistenteConModeloLive.pipe(
      Layer.provide(Layer.mergeAll(ModeloCodeMode, crearCapaHerramientas(cromaToolkit.toolkit))),
    );

    const respuesta = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responder("¿Cuál es el plazo del certificado de uso del suelo?");
      }).pipe(Effect.provide(capa)),
    );

    expect(turno).toBe(3);
    expect(llamadasCroma).toHaveLength(2);
    expect(respuesta).toContain("15 días hábiles");

    const resumen = await Effect.runPromise(
      registro.resumen({ cromaConectado: true, modoCroma: "code-mode" }),
    );
    expect(resumen.totalConsultas).toBe(2);
    expect(resumen.totalExitosas).toBe(2);
    expect(resumen.totalFallidas).toBe(0);
    expect(resumen.fuentes).toHaveLength(1);
    expect(resumen.fuentes[0]?.fuente).toBe("Trámites SUIT");
    expect(resumen.fuentes[0]?.herramientas).toHaveLength(2);
  });

  it("supports zero-eval batch Code Mode for Cloudflare Workers and tracks failed queries", async () => {
    const clienteFalso: ServicioClienteCromaMcp = {
      listarHerramientas: () => Effect.succeed(HERRAMIENTAS_CROMA_PRUEBA),
      conSesion: (usar) =>
        usar({
          llamarHerramienta: (herramienta) =>
            herramienta.name === "transmilenio_alerts"
              ? Effect.succeed(resultadoCroma({ alerts: ["Cierre estación Calle 26"] }))
              : Effect.succeed(
                  resultadoCroma({ mensaje: "Servicio temporalmente no disponible" }, true),
                ),
        }),
    };

    const registro = crearRegistroConsultasMcpEnMemoria();
    const cromaToolkit = await Effect.runPromise(
      Effect.gen(function* () {
        const ejecutor = yield* EjecutorCodeMode;
        return yield* crearToolkitCromaCodeMode(clienteFalso, ejecutor, registro);
      }).pipe(Effect.provide(EjecutorCodeModeLlamadasLive)),
    );

    expect(cromaToolkit.modo).toBe("llamadas");
    if (cromaToolkit.modo !== "llamadas") {
      throw new Error("Se esperaba el ejecutor por lotes.");
    }
    const flujo = await Effect.runPromise(
      cromaToolkit.toolkit.handle("croma_ejecutar", {
        llamadas: [
          { herramienta: "transmilenio_alerts" },
          { herramienta: "suit_procedures_search", argumentos: { query: "predial" } },
        ],
      }),
    );
    const salidas = await Effect.runPromise(Stream.runCollect(flujo));
    const texto = salidas[0]?.encodedResult;
    expect(String(texto)).toContain("Cierre estación Calle 26");

    const resumen = await Effect.runPromise(
      registro.resumen({ cromaConectado: true, modoCroma: "code-mode" }),
    );
    expect(resumen.totalConsultas).toBe(2);
    expect(resumen.totalExitosas).toBe(1);
    expect(resumen.totalFallidas).toBe(1);
    expect(resumen.fuentes.map((f) => f.fuente).sort((a, b) => a.localeCompare(b))).toStrictEqual([
      "Trámites SUIT",
      "TransMilenio",
    ]);
  });
});

it("normalises the tool/name/args aliases the model sometimes sends in batch Code Mode", async () => {
  const llamadas: Array<string> = [];

  const clienteFalso: ServicioClienteCromaMcp = {
    listarHerramientas: () => Effect.succeed(HERRAMIENTAS_CROMA_PRUEBA),
    conSesion: (usar) =>
      usar({
        llamarHerramienta: (herramienta) =>
          Effect.sync(() => {
            llamadas.push(herramienta.name);
            return resultadoCroma({ ok: true });
          }),
      }),
  };

  const cromaToolkit = await Effect.runPromise(
    Effect.gen(function* () {
      const ejecutor = yield* EjecutorCodeMode;
      return yield* crearToolkitCromaCodeMode(
        clienteFalso,
        ejecutor,
        crearRegistroConsultasMcpEnMemoria(),
      );
    }).pipe(Effect.provide(EjecutorCodeModeLlamadasLive)),
  );

  if (cromaToolkit.modo !== "llamadas") {
    throw new Error("Se esperaba el ejecutor por lotes.");
  }

  const flujo = await Effect.runPromise(
    cromaToolkit.toolkit.handle("croma_ejecutar", {
      llamadas: [
        { tool: "transmilenio_alerts" },
        { name: "suit_procedures_search", args: { query: "predial" } },
      ],
    }),
  );
  const salidas = await Effect.runPromise(Stream.runCollect(flujo));
  expect(String(salidas[0]?.encodedResult)).toContain('"ok":true');
  expect(llamadas).toStrictEqual(["transmilenio_alerts", "suit_procedures_search"]);

  const sinNombre = await Effect.runPromise(
    cromaToolkit.toolkit.handle("croma_ejecutar", { llamadas: [{ foo: "bar" }] }),
  );
  const salidasSinNombre = await Effect.runPromise(Stream.runCollect(sinNombre));
  expect(String(salidasSinNombre[0]?.encodedResult)).toContain("Formato exacto");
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

  it("does not ask the model to consult sources when the turn has no tools bound", async () => {
    const promptsEnviados: Array<string> = [];

    const ModeloSinHerramientas = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          promptsEnviados.push(JSON.stringify(options.prompt));
          return Effect.succeed([
            {
              type: "text",
              text: "No dispongo del plazo exacto; consulta el Manual o al área responsable.",
            },
          ]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capa = AsistenteConModeloLive.pipe(
      Layer.provide(Layer.mergeAll(ModeloSinHerramientas, HerramientasVaciasLive)),
    );

    await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responder("¿Cuánto es el plazo para responder una petición?");
      }).pipe(Effect.provide(capa)),
    );

    expect(promptsEnviados).toHaveLength(1);
    expect(promptsEnviados[0]).toContain("no tienes herramientas conectadas");
    expect(promptsEnviados[0]).not.toContain("consúltalas antes de responder");
    expect(promptsEnviados[0]).not.toContain("croma_buscar");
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

const TODAS_LAS_RUTAS: ReadonlyArray<RutaServidor> = [
  "practicar",
  "catarsis",
  "temas",
  "ruta",
  "sesiones",
  "insignias",
  "historial",
  "avisos",
  "ninguna",
];

function distribucionRuta(elegida: RutaServidor, peso = 0.84): Readonly<Record<string, number>> {
  const resto = (1 - peso) / (TODAS_LAS_RUTAS.length - 1);
  return Object.fromEntries(TODAS_LAS_RUTAS.map((ruta) => [ruta, ruta === elegida ? peso : resto]));
}

describe("Enrutador Jev (@effect/ai-typesafe)", () => {
  it("reads TYPESAFE_API_KEY, TYPESAFE_MODEL, TYPESAFE_API_URL and APP_WEB_URL", () => {
    const config = leerConfiguracionAsistente({
      TYPESAFE_API_KEY: "  ts_live_demo  ",
      TYPESAFE_API_URL: "https://api.typesafe.ai/v1/",
      TYPESAFE_TIMEOUT_MS: "5000",
      APP_WEB_URL: "https://cuidadores.bogota.example/",
    });

    expect(config.typesafe).toStrictEqual({
      apiKey: "ts_live_demo",
      apiUrl: "https://api.typesafe.ai/v1",
      modelo: TYPESAFE_MODELO_DEFECTO,
      timeoutMs: 5_000,
    });
    expect(config.appWebUrl).toBe("https://cuidadores.bogota.example");
  });

  it("filters Croma progressive discovery between structured official datasets and live web tools", () => {
    const catalogoConWeb: ReadonlyArray<McpSchema.Tool> = [
      ...HERRAMIENTAS_CROMA_PRUEBA,
      new McpSchema.Tool({
        name: "web_search",
        title: "Web Search",
        description: "Busca páginas web públicas actualizadas.",
        inputSchema: {
          type: "object",
          required: ["query"],
          properties: { query: { type: "string" } },
        },
      }),
      new McpSchema.Tool({
        name: "extract_url",
        title: "Extract Web Page",
        description: "Extrae texto de una página web pública.",
        inputSchema: { type: "object", required: ["url"], properties: { url: { type: "string" } } },
      }),
    ];

    expect(esHerramientaWebCroma("web_search")).toBe(true);
    expect(esHerramientaWebCroma("extract_url")).toBe(true);
    expect(esHerramientaWebCroma("suit_procedures_search")).toBe(false);

    const soloWeb = buscarHerramientasCroma(catalogoConWeb, "noticias movilidad", 5, "web");
    expect(soloWeb.map((h) => h.nombre)).toStrictEqual(["extract_url", "web_search"]);

    const soloDatos = buscarHerramientasCroma(
      catalogoConWeb,
      "trámites SUIT web",
      5,
      "datos_oficiales",
    );
    expect(soloDatos.some((h) => esHerramientaWebCroma(h.nombre))).toBe(false);
    expect(soloDatos[0]?.nombre).toBe("suit_procedures_search");
  });

  const crearCapaDecisionTypeSafe = (
    systemOne: (
      request: typeof TypeSafeSchema.SystemOneRequest.Encoded,
    ) => Effect.Effect<typeof TypeSafeSchema.SystemOneResponse.Type, AiError.AiError>,
  ) =>
    TypeSafeDecisionModel.layer({ model: "jev-latest" }).pipe(
      Layer.provide(
        Layer.effect(
          TypeSafeClient.TypeSafeClient,
          Effect.gen(function* () {
            const client = yield* HttpClient.HttpClient;
            return {
              client,
              systemOne,
              listModels: () => Effect.succeed({ models: [] }),
            };
          }),
        ).pipe(Layer.provide(FetchHttpClient.layer)),
      ),
    );

  it("routes live-practice and feeling-heard prompts with Jev, skips unnecessary tools, and builds the second message", async () => {
    const estadosEnviadosAJev: Array<string> = [];
    const conteosHerramientasPorTurno: Array<number> = [];

    const DecisionModelPrueba = crearCapaDecisionTypeSafe((request) => {
      const texto = JSON.stringify(request.state);
      estadosEnviadosAJev.push(texto);

      const esPracticar = texto.toLowerCase().includes("practicar");
      const ruta: RutaServidor = esPracticar ? "practicar" : "catarsis";

      return Effect.succeed({
        model: "jev-1.14.0",
        usage: { input_tokens: 42, output_tokens: 5 },
        answers: {
          ruta: {
            type: "choice",
            choice: ruta,
            probabilities: distribucionRuta(ruta, 0.92),
            confidence: 0.92,
          },
          requiereCatalogo: { type: "noul", noul: 0.12 },
          requiereDatosOficiales: { type: "noul", noul: 0.05 },
          requiereWeb: { type: "noul", noul: 0.04 },
          enviarSeguimiento: { type: "noul", noul: 0.96 },
        },
      });
    });

    const HerramientaDemo = Tool.make("herramienta_catalogo", {
      description: "Herramienta del catálogo",
      parameters: Schema.Struct({ consulta: Schema.String }),
      success: Schema.String,
    });
    const ToolkitDemo = Toolkit.make(HerramientaDemo);
    const cajaDemo = await Effect.runPromise(
      ToolkitDemo.pipe(
        Effect.provide(
          ToolkitDemo.toLayer({
            herramienta_catalogo: () => Effect.succeed("dato"),
          }),
        ),
      ),
    );

    const ModeloGenerativo = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          conteosHerramientasPorTurno.push(options.tools.length);
          return Effect.succeed([
            {
              type: "text",
              text: "Claro, te acompaño con eso en un paso concreto.",
            },
          ]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capa = AsistenteConModeloLive.pipe(
      Layer.provide(
        Layer.mergeAll(
          ModeloGenerativo,
          crearCapaHerramientas(cajaDemo),
          EnrutadorConDecisionModelLive("jev-latest").pipe(Layer.provide(DecisionModelPrueba)),
          Layer.succeed(
            AsistenteConfig,
            leerConfiguracionAsistente({ APP_WEB_URL: "https://cuidadores.example" }),
          ),
        ),
      ),
    );

    const practica = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responderConRuta(
          "Quiero practicar en caliente con un ciudadano enojado; mi cédula es 1020304050.",
        );
      }).pipe(Effect.provide(capa)),
    );

    expect(practica.enrutamiento.origen).toBe("jev");
    expect(practica.enrutamiento.modelo).toBe("jev-latest");
    expect(practica.enrutamiento.ruta).toBe("practicar");
    expect(practica.enrutamiento.fuentesRequeridas).toStrictEqual([]);
    expect(practica.enrutamiento.enviarSeguimiento).toBe(true);
    expect(practica.mensajeSeguimiento).toContain("https://cuidadores.example/?vista=practicar");
    expect(estadosEnviadosAJev[0]).not.toContain("1020304050");
    expect(estadosEnviadosAJev[0]).toContain("[documento]");

    const catarsis = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responderConRuta(
          "Hoy atendí una jornada muy dura y necesito sentirme escuchado.",
        );
      }).pipe(Effect.provide(capa)),
    );

    expect(catarsis.enrutamiento.ruta).toBe("catarsis");
    expect(catarsis.enrutamiento.enviarSeguimiento).toBe(true);
    expect(catarsis.mensajeSeguimiento).toContain("Catarsis");
    expect(catarsis.mensajeSeguimiento).toContain("https://cuidadores.example/?vista=catarsis");

    // Neither turn required external data sources, so the LLM received zero tools both times.
    expect(conteosHerramientasPorTurno).toStrictEqual([0, 0]);
  });

  it("activates tools when Jev requires catalog, official data, or web sources and degrades cleanly on Jev error", async () => {
    const conteosHerramientas: Array<number> = [];
    let fallarJev = false;

    const DecisionModelFlexible = crearCapaDecisionTypeSafe(() => {
      if (fallarJev) {
        return Effect.fail(
          AiError.make({
            module: "TypeSafeClient",
            method: "systemOne",
            reason: new AiError.NetworkError({
              reason: "TransportError",
              method: "POST",
              url: "https://api.typesafe.ai/v1/systemone",
              description: "Red no disponible",
            }),
          }),
        );
      }

      return Effect.succeed({
        model: "jev-latest",
        usage: { input_tokens: 30, output_tokens: 5 },
        answers: {
          ruta: {
            type: "choice",
            choice: "ninguna",
            probabilities: distribucionRuta("ninguna", 0.88),
            confidence: 0.88,
          },
          requiereCatalogo: { type: "noul", noul: 0.2 },
          requiereDatosOficiales: { type: "noul", noul: 0.91 },
          requiereWeb: { type: "noul", noul: 0.72 },
          enviarSeguimiento: { type: "noul", noul: 0.1 },
        },
      });
    });

    const HerramientaDatos = Tool.make("croma_buscar", {
      description: "Busca en Croma",
      parameters: Schema.Struct({ consulta: Schema.String }),
      success: Schema.String,
    });
    const ToolkitDatos = Toolkit.make(HerramientaDatos);
    const cajaDatos = await Effect.runPromise(
      ToolkitDatos.pipe(
        Effect.provide(
          ToolkitDatos.toLayer({
            croma_buscar: () => Effect.succeed("[]"),
          }),
        ),
      ),
    );

    const ModeloGenerativo = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          conteosHerramientas.push(options.tools.length);
          return Effect.succeed([{ type: "text", text: "Respuesta verificada con fuente." }]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capa = AsistenteConModeloLive.pipe(
      Layer.provide(
        Layer.mergeAll(
          ModeloGenerativo,
          crearCapaHerramientas(cajaDatos),
          EnrutadorConDecisionModelLive("jev-latest").pipe(Layer.provide(DecisionModelFlexible)),
        ),
      ),
    );

    const consultaDatos = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responderConRuta(
          "¿Qué requisitos y horarios web tiene hoy el trámite en el SUIT?",
        );
      }).pipe(Effect.provide(capa)),
    );

    expect(consultaDatos.enrutamiento.origen).toBe("jev");
    expect(consultaDatos.enrutamiento.ruta).toBe("ninguna");
    expect(consultaDatos.enrutamiento.fuentesRequeridas).toStrictEqual(["datos_oficiales", "web"]);
    expect(consultaDatos.mensajeSeguimiento).toBeUndefined();
    expect(conteosHerramientas[0]).toBe(1);

    fallarJev = true;
    const respaldo = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responderConRuta("Quiero practicar en el simulador");
      }).pipe(Effect.provide(capa)),
    );

    expect(respaldo.enrutamiento.origen).toBe("respaldo");
    expect(respaldo.enrutamiento.ruta).toBe("practicar");
    expect(respaldo.mensajeSeguimiento).toContain("Practicar (simulador)");
    expect(conteosHerramientas[1]).toBe(0);
  });

  it("stops promising sources when the turn has no tools connected", () => {
    const decision = new DecisionEnrutamiento({
      ruta: "ninguna",
      confianzaRuta: 0.9,
      fuentesRequeridas: ["datos_oficiales"],
      probabilidadCatalogo: 0.1,
      probabilidadDatosOficiales: 0.9,
      probabilidadWeb: 0.1,
      enviarSeguimiento: false,
      origen: "jev",
      modelo: "jev-latest",
    });

    expect(construirGuiaEnrutamiento(decision, true)).toContain("Consúltalas antes de responder");
    expect(construirGuiaEnrutamiento(decision, false)).toContain(
      "no tiene herramientas conectadas",
    );
  });

  it("builds safe Spanish follow-ups without fabricating URLs when APP_WEB_URL is omitted", () => {
    const decision = clasificarRespaldo("Hoy me siento muy cargado, necesito desahogarme");
    expect(decision.ruta).toBe("catarsis");

    const sinUrl = construirMensajeSeguimiento(decision, undefined);
    expect(sinUrl).toContain("Catarsis");
    expect(sinUrl).not.toContain("http");

    const conUrl = construirMensajeSeguimiento(
      new DecisionEnrutamiento({
        ruta: "temas",
        confianzaRuta: decision.confianzaRuta,
        fuentesRequeridas: decision.fuentesRequeridas,
        probabilidadCatalogo: decision.probabilidadCatalogo,
        probabilidadDatosOficiales: decision.probabilidadDatosOficiales,
        probabilidadWeb: decision.probabilidadWeb,
        enviarSeguimiento: true,
        origen: decision.origen,
        modelo: decision.modelo,
      }),
      "https://cuidadores.example/",
    );
    expect(conUrl).toContain("https://cuidadores.example/?vista=temas");
  });

  it("wires CATALOGO_MCP_URL and CATALOGO_MCP_TOKEN into mcpServidores without duplicating MCP_SERVERS", () => {
    const configBase = leerConfiguracionAsistente({
      CATALOGO_MCP_URL: "https://govtech-catalogo-mcp.example.workers.dev/",
      CATALOGO_MCP_TOKEN: "secreto-catalogo",
    });

    expect(configBase.mcpServidores).toHaveLength(1);
    const [servidor] = configBase.mcpServidores;
    expect(servidor?.nombre).toBe("cuidadores");
    expect(servidor?.url).toBe("https://govtech-catalogo-mcp.example.workers.dev/mcp");
    expect(servidor?.protocolo).toBe("2026-07-28");
    expect(servidor?.prefijo).toBe("cuidadores__");
    expect(servidor?.encabezados?.[0]?.nombre).toBe("Authorization");
    expect(servidor?.encabezados?.[0]?.valor).toBe("Bearer secreto-catalogo");

    const configConRuta = leerConfiguracionAsistente({
      CATALOGO_MCP_URL: "http://localhost:3001/mcp",
    });
    expect(configConRuta.mcpServidores[0]?.url).toBe("http://localhost:3001/mcp");
    expect(configConRuta.mcpServidores[0]?.encabezados).toBeUndefined();

    const configSinDuplicar = leerConfiguracionAsistente({
      CATALOGO_MCP_URL: "http://localhost:3001/mcp",
      MCP_SERVERS: JSON.stringify([
        { nombre: "cuidadores", url: "https://custom.example/mcp", protocolo: "2026-07-28" },
        { nombre: "otro", url: "https://otro.example/mcp", protocolo: "2025-11-25" },
      ]),
    });
    expect(configSinDuplicar.mcpServidores).toHaveLength(2);
    expect(configSinDuplicar.mcpServidores[0]?.url).toBe("https://custom.example/mcp");
  });

  it("injects configured APP_WEB_URL portal context into the prompt and prefers Anthropic with Azure fallback", async () => {
    const promptsRecibidos: Array<string> = [];
    const ModeloCaptura = Layer.effect(
      LanguageModel.LanguageModel,
      LanguageModel.make({
        generateText: (options) => {
          promptsRecibidos.push(JSON.stringify(options.prompt));
          return Effect.succeed([
            {
              type: "text",
              text: "Puedes entrar al portal oficial en https://cuidadores.example",
            },
          ]);
        },
        streamText: () => Stream.empty,
      }),
    );

    const capaPortal = AsistenteConModeloLive.pipe(
      Layer.provide(
        Layer.mergeAll(
          ModeloCaptura,
          HerramientasVaciasLive,
          Layer.succeed(
            AsistenteConfig,
            leerConfiguracionAsistente({ APP_WEB_URL: "https://cuidadores.example/" }),
          ),
        ),
      ),
    );

    const respuestaPortal = await Effect.runPromise(
      Effect.gen(function* () {
        const asistente = yield* Asistente;
        return yield* asistente.responder("¿Cuál es la web?");
      }).pipe(Effect.provide(capaPortal)),
    );

    expect(respuestaPortal).toContain("https://cuidadores.example");
    expect(promptsRecibidos[0]).toContain("https://cuidadores.example");
    expect(promptsRecibidos[0]).toContain("?vista=practicar");

    // Verify live HTTP fallback: Anthropic primary fails with 503 -> Azure Foundry answers cleanly.
    const { createServer } = await import("node:http");
    const llamadas: Array<string> = [];
    const servidor = createServer((req, res) => {
      const ruta = req.url ?? "/";
      llamadas.push(ruta);
      if (ruta === "/anthropic/v1/messages") {
        res.writeHead(503, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: "overloaded" } }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "chatcmpl-fallback",
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: "gpt-4.1-mini",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: "Respuesta desde respaldo Azure.",
              },
              finish_reason: "stop",
            },
          ],
        }),
      );
    });

    await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
    const { port: puerto } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Number }))(
      servidor.address(),
    );

    try {
      const base = `http://127.0.0.1:${puerto}`;
      const capaLive = AsistenteLive.pipe(
        Layer.provide(
          Layer.succeed(
            AsistenteConfig,
            leerConfiguracionAsistente({
              ANTHROPIC_API_KEY: "sk-ant-test",
              ANTHROPIC_API_URL: `${base}/anthropic/v1/messages`,
              ANTHROPIC_MODELO_ASISTENTE: "claude-haiku-5-5",
              AZURE_FOUNDRY_API_KEY: "az-test",
              AZURE_FOUNDRY_ENDPOINT: `${base}/openai/v1`,
              AZURE_FOUNDRY_DEPLOYMENT: "gpt-4.1-mini",
              APP_WEB_URL: "https://cuidadores.example",
            }),
          ),
        ),
      );

      const resultado = await Effect.runPromise(
        Effect.gen(function* () {
          const asistente = yield* Asistente;
          return yield* asistente.responderConRuta("Hola");
        }).pipe(Effect.provide(capaLive)),
      );

      expect(llamadas[0]).toBe("/anthropic/v1/messages");
      expect(llamadas[1]).toBe("/openai/v1/chat/completions");
      expect(resultado.respuesta).toBe("Respuesta desde respaldo Azure.");
      expect(resultado.modelo).toBe("gpt-4.1-mini");
    } finally {
      await new Promise<void>((resolve) => servidor.close(() => resolve()));
    }
  });
});
