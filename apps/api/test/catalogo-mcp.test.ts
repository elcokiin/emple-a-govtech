import { createServer } from "node:http";
import {
  Asistente,
  AsistenteConfig,
  AsistenteConModeloLive,
  EnrutadorRespaldoLive,
  HerramientasMcpLive,
  RegistroConsultasMcp,
  crearRegistroConsultasMcpEnMemoria,
  leerConfiguracionAsistente,
} from "@govtech/asistente";
import { BaseDatosLocal, ContenidoRepo, ContenidoRepoLive } from "@govtech/catalogo";
import { Contenido } from "@govtech/domain/catalogo";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as LanguageModel from "effect/ai/LanguageModel";
import * as McpProtocol from "effect/ai/McpProtocol";
import type * as McpSchema from "effect/ai/McpSchema";
import * as McpTest from "effect/ai/McpTest";
import * as HttpRouter from "effect/http/HttpRouter";
import type * as SqlClient from "effect/sql/SqlClient";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  FuenteCatalogoSemillaLive,
  capaCatalogoMcp,
  capaCatalogoMcpWorker,
  registrosCatalogoMcp,
} from "../src/catalogo-mcp.ts";
import { FuenteCatalogoPostgresLive } from "../src/catalogo-mcp-postgres.ts";
import { conSemilla, crearServidor } from "../src/servidor.ts";

const texto = (resultado: McpSchema.CallToolResult): string =>
  resultado.content
    .filter((bloque) => bloque.type === "text")
    .map((bloque) => bloque.text)
    .join("\n");

let alcance: Scope.Closeable;
let dependenciasSql: Context.Context<SqlClient.SqlClient>;
let clientePg: McpTest.Client<"2026-07-28">;
let clienteConToken: McpTest.Client<"2026-07-28">;
let clienteSemilla: McpTest.Client<"2026-07-28">;

beforeAll(async () => {
  alcance = await Effect.runPromise(Scope.make());
  dependenciasSql = await Effect.runPromise(
    Layer.build(conSemilla(BaseDatosLocal())).pipe(Effect.provideService(Scope.Scope, alcance)),
  );

  // Insert one published microcourse (with lessons pointing to seeded content) and one draft
  // protocol so tests prove live Postgres reads AND prove drafts never leak over MCP.
  await Effect.runPromise(
    Effect.gen(function* () {
      const repo = yield* ContenidoRepo;
      const protocolo = yield* repo.obtenerProtocolo("P-2.7");
      const tarjetas = yield* repo.listarPublicados({ tipo: "tarjeta" });
      const primeraTarjeta = tarjetas[0];
      if (primeraTarjeta === undefined) {
        throw new Error("La semilla debería incluir al menos una tarjeta.");
      }

      const microcursoPublicado = new Contenido({
        id: "11111111-2222-4333-8444-555555555501",
        codigo: "MC-001",
        version: 1,
        estado: "publicado",
        titulo: "Microcurso: desescalar conversaciones tensas",
        descripcion: "Ruta corta para atender personas alteradas aplicando el Manual V3.",
        clasificacion: {
          tema: "TEC-PRO",
          subtemaId: "9f703a70-63e2-44c3-94b2-155ba1c7ce7e",
          ciclo: 3,
          temasRelacionados: ["SOC-SER"],
          competencias: [
            { competencia: "resolucion_conflictos", peso: 0.6 },
            { competencia: "empatia", peso: 0.4 },
          ],
          modalidades: ["virtual_asincronica"],
          poblacionObjetivo: "Servidores y colaboradores públicos del distrito",
          canales: ["presencial", "telefonico"],
          roles: [],
        },
        cuerpo: {
          tipo: "curso",
          objetivoAprendizaje: "Aplicar los pasos del protocolo P-2.7 sin escalar el conflicto.",
          criterioFinalizacion: "todas_las_lecciones",
          lecciones: [
            {
              orden: 1,
              titulo: "Lectura guiada del protocolo P-2.7",
              contenidoId: protocolo.protocolo.id,
              obligatoria: true,
            },
            {
              orden: 2,
              titulo: "Reto práctico de frases",
              contenidoId: primeraTarjeta.id,
              obligatoria: true,
            },
          ],
          pesoPin: 0.25,
        },
        fuenteRef: "Manual V3, Cap. III §2.7, p. 25",
        duracionMin: 20,
        horasEquivalentes: 0.5,
        autorId: "5e3d0c6a-0001-4c1a-8a00-000000000001",
        revisorId: "5e3d0c6a-0002-4c1a-8a00-000000000002",
        revisarAntesDe: null,
        fuenteExterna: "RUTA",
        idExterno: null,
        actualizadoEn: "2026-12-13T10:00:00.000Z",
      });

      const borradorPrivado = new Contenido({
        id: "11111111-2222-4333-8444-555555555502",
        codigo: "P-9.99",
        version: 1,
        estado: "borrador",
        titulo: "Borrador interno secreto sobre extraterrestres",
        descripcion: "Nunca debe salir en el MCP.",
        clasificacion: {
          tema: "TEC-PRO",
          subtemaId: null,
          ciclo: 1,
          temasRelacionados: [],
          competencias: [{ competencia: "empatia", peso: 1 }],
          modalidades: ["virtual_asincronica"],
          poblacionObjetivo: "Servidores",
          canales: ["presencial"],
          roles: [],
        },
        cuerpo: {
          tipo: "protocolo",
          tipoProtocolo: "situacional",
          capitulo: "III",
          pagina: 99,
          definicion: "Contenido en borrador.",
          queHacer: ["No publicar."],
          frasesSugeridas: [],
          frasesEvitar: [],
          marcoNormativo: [],
          vigenciaMeses: null,
        },
        fuenteRef: "Borrador interno",
        duracionMin: 5,
        horasEquivalentes: null,
        autorId: "5e3d0c6a-0001-4c1a-8a00-000000000001",
        revisorId: null,
        revisarAntesDe: null,
        fuenteExterna: "RUTA",
        idExterno: null,
        actualizadoEn: "2026-12-13T10:00:00.000Z",
      });

      yield* repo.insertar(microcursoPublicado);
      yield* repo.insertar(borradorPrivado);
    }).pipe(Effect.provide(ContenidoRepoLive), Effect.provide(dependenciasSql)),
  );

  const clientes = await Effect.runPromise(
    Effect.gen(function* () {
      const pg = yield* McpTest.makeClient(
        registrosCatalogoMcp().pipe(Layer.provide(FuenteCatalogoPostgresLive)),
        { protocols: [McpProtocol.v2026_07_28] },
      );
      const conToken = yield* McpTest.makeClient(
        registrosCatalogoMcp({ token: "token-secreto" }).pipe(
          Layer.provide(FuenteCatalogoPostgresLive),
        ),
        { protocols: [McpProtocol.v2026_07_28] },
      );
      const semilla = yield* McpTest.makeClient(
        registrosCatalogoMcp().pipe(Layer.provide(FuenteCatalogoSemillaLive)),
        { protocols: [McpProtocol.v2026_07_28] },
      );
      return { pg, conToken, semilla };
    }).pipe(Effect.provide(dependenciasSql), Effect.provideService(Scope.Scope, alcance)),
  );

  clientePg = clientes.pg;
  clienteConToken = clientes.conToken;
  clienteSemilla = clientes.semilla;
}, 30_000);

afterAll(async () => {
  await Effect.runPromise(Scope.close(alcance, Exit.void));
});

describe("Catalogo & Manual V3 MCP server (PostgreSQL)", () => {
  it("exposes all 7 read-only tools", async () => {
    const nombres = await Effect.runPromise(
      Effect.map(clientePg.listTools(), (lista) =>
        lista.tools.map((tool) => tool.name).toSorted((a, b) => a.localeCompare(b)),
      ),
    );

    expect(nombres).toStrictEqual([
      "buscar_catalogo",
      "consultar_manual_v3",
      "consultar_matriz_formativa",
      "listar_casos",
      "listar_microcursos",
      "listar_tarjetas",
      "obtener_protocolo",
    ]);
  });

  it("finds protocols, principles, cards, and microcourses with source and date, and hides drafts", async () => {
    const protocolo = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({
          name: "buscar_catalogo",
          arguments: { consulta: "personas alteradas" },
        }),
        texto,
      ),
    );
    expect(protocolo).toContain("P-2.7");
    expect(protocolo).toContain("Fuente: Manual V3");
    expect(protocolo).toContain("actualizado el");

    const principio = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({
          name: "buscar_catalogo",
          arguments: { consulta: "accesibilidad universal", tipo: "principio" },
        }),
        texto,
      ),
    );
    expect(principio).toContain("Accesibilidad universal");
    expect(principio).toContain("Cap. I §1.2");
    expect(principio).toContain("2025-11");

    const borrador = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({
          name: "buscar_catalogo",
          arguments: { consulta: "extraterrestres" },
        }),
        texto,
      ),
    );
    expect(borrador).toContain("No encontré nada publicado");
    expect(borrador).toContain("No inventes el procedimiento");

    const porCodigo = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({
          name: "buscar_catalogo",
          arguments: { consulta: "C-2" },
        }),
        texto,
      ),
    );
    expect(porCodigo).toContain("C-2");
    expect(porCodigo).toContain("Fuente: Manual V3");

    const vacia = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({
          name: "buscar_catalogo",
          arguments: { consulta: "que" },
        }),
        texto,
      ),
    );
    expect(vacia).toContain("No encontré nada publicado");
  });

  it("returns a complete protocol with steps, phrases, cases, and related cards", async () => {
    const respuesta = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({ name: "obtener_protocolo", arguments: { codigo: "p-2.7" } }),
        texto,
      ),
    );

    expect(respuesta).toContain("Protocolo P-2.7");
    expect(respuesta).toContain("Fuente: Manual V3");
    expect(respuesta).toContain("Qué hacer:");
    expect(respuesta).toContain("Tarjetas de Reto Diario relacionadas:");
    expect(respuesta).toContain("T-0001");
  });

  it("serves Manual V3 principles, competencies, and general chapters with section and date", async () => {
    const principios = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({ name: "consultar_manual_v3", arguments: { seccion: "principios" } }),
        texto,
      ),
    );
    expect(principios).toContain("Cap. I §1.2");
    expect(principios).toContain("2025-11");
    expect(principios).toContain("Confianza institucional");
    expect(principios).toContain("Transparencia");
    expect(principios).toContain("Pertinencia");

    const prioritaria = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({
          name: "consultar_manual_v3",
          arguments: { seccion: "atencion_prioritaria" },
        }),
        texto,
      ),
    );
    expect(prioritaria).toContain("Ley 1437");
    expect(prioritaria).toContain("Personas mayores");
    expect(prioritaria).toContain("Cap. I §3");
  });

  it("lists Reto Diario cards filtered by protocol with options, correct answer, and citation", async () => {
    const tarjetas = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({ name: "listar_tarjetas", arguments: { protocolo: "P-2.7" } }),
        texto,
      ),
    );
    expect(tarjetas).toContain("T-0001");
    expect(tarjetas).toContain("[correcta]");
    expect(tarjetas).toContain("Fuente: Manual V3");
  });

  it("lists published microcourses from Postgres with resolved lesson references and citations", async () => {
    const cursos = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({ name: "listar_microcursos", arguments: { tema: "TEC-PRO" } }),
        texto,
      ),
    );
    expect(cursos).toContain("MC-001");
    expect(cursos).toContain("desescalar conversaciones tensas");
    expect(cursos).toContain("Lectura guiada del protocolo P-2.7");
    expect(cursos).toContain("P-2.7");
    expect(cursos).toContain("2026-12-13");
  });

  it("lists practice cases and the 2026 training matrix from Postgres", async () => {
    const casos = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({ name: "listar_casos", arguments: { canal: "presencial" } }),
        texto,
      ),
    );
    expect(casos).toContain("Fuente: Manual V3");
    expect(casos).toContain("Acción esperada:");

    const matriz = await Effect.runPromise(
      Effect.map(
        clientePg.callTool({ name: "consultar_matriz_formativa", arguments: { eje: "TEC" } }),
        texto,
      ),
    );
    expect(matriz).toContain("Eje TEC — Habilidades técnicas");
    expect(matriz).toContain("TEC-PRO");
    expect(matriz).toContain("Orientación a la ciudadanía");
  });

  it("enforces bearer authorization when CATALOGO_MCP_TOKEN is configured", async () => {
    const rechazado = await Effect.runPromiseExit(
      clienteConToken.callTool({
        name: "consultar_manual_v3",
        arguments: { seccion: "principios" },
      }),
    );
    expect(Exit.isFailure(rechazado)).toBe(true);
  });

  it("serves identical published catalog knowledge through the Worker-safe static seed provider", async () => {
    const protocolo = await Effect.runPromise(
      Effect.map(
        clienteSemilla.callTool({ name: "obtener_protocolo", arguments: { codigo: "P-2.7" } }),
        texto,
      ),
    );
    expect(protocolo).toContain("Protocolo P-2.7");
    expect(protocolo).toContain("Fuente: Manual V3");

    const matriz = await Effect.runPromise(
      Effect.map(
        clienteSemilla.callTool({ name: "consultar_matriz_formativa", arguments: {} }),
        texto,
      ),
    );
    expect(matriz).toContain("TEC-PRO");
    expect(matriz).toContain("SOC-SER");
    expect(matriz).toContain("EST-LID");
  });
});

const iniciarServidorHttp = async (
  handler: (request: Request, context: Context.Context<never>) => Promise<Response>,
) => {
  const servidor = createServer(async (req, res) => {
    const fragmentos: Array<Buffer> = [];
    for await (const chunk of req) {
      fragmentos.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    const headers = new Headers();
    for (const [clave, valor] of Object.entries(req.headers)) {
      if (valor !== undefined) {
        headers.set(clave, Array.isArray(valor) ? valor.join(", ") : valor);
      }
    }
    const metodo = req.method ?? "GET";
    const cuerpo = metodo === "GET" || metodo === "HEAD" ? undefined : Buffer.concat(fragmentos);
    const url = `http://127.0.0.1${req.url ?? "/"}`;
    const solicitud =
      cuerpo === undefined
        ? new Request(url, { method: metodo, headers })
        : new Request(url, { method: metodo, headers, body: cuerpo });
    const respuesta = await handler(solicitud, Context.empty());
    res.statusCode = respuesta.status;
    respuesta.headers.forEach((valor, clave) => {
      res.setHeader(clave, valor);
    });
    const bytes = new Uint8Array(await respuesta.arrayBuffer());
    res.end(bytes);
  });

  await new Promise<void>((resolve) => {
    servidor.listen(0, "127.0.0.1", () => resolve());
  });
  const direccion = servidor.address();
  const puerto = direccion !== null && !Predicate.isString(direccion) ? direccion.port : 0;
  return {
    url: `http://127.0.0.1:${puerto}`,
    cerrar: () =>
      new Promise<void>((resolve, reject) => {
        servidor.close((err) => (err === undefined ? resolve() : reject(err)));
      }),
  };
};

describe("Streamable HTTP /mcp & assistant integration", () => {
  it("handles real Streamable HTTP JSON-RPC requests on /mcp (both server and Worker layers)", async () => {
    const { handler, dispose } = crearServidor(conSemilla(BaseDatosLocal()));
    const workerHandler = HttpRouter.toWebHandler(
      capaCatalogoMcpWorker().pipe(Layer.provide(FuenteCatalogoSemillaLive), Layer.orDie),
    );

    try {
      const peticion = (ruta = "/mcp") =>
        new Request(`http://localhost${ruta}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            "mcp-protocol-version": "2026-07-28",
            "mcp-method": "tools/list",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/list",
            params: {
              _meta: {
                "io.modelcontextprotocol/protocolVersion": "2026-07-28",
                "io.modelcontextprotocol/clientInfo": { name: "govtech-test", version: "1.0.0" },
                "io.modelcontextprotocol/clientCapabilities": {},
              },
            },
          }),
        });

      const respBun = await handler(peticion("/mcp"), Context.empty());
      expect(respBun.status).toBe(200);
      const textoBun = await respBun.text();
      expect(textoBun).toContain("buscar_catalogo");
      expect(textoBun).toContain("consultar_manual_v3");
      expect(textoBun).toContain("listar_microcursos");

      const respApiMcp = await handler(peticion("/api/mcp"), Context.empty());
      expect(respApiMcp.status).toBe(200);
      const textoApiMcp = await respApiMcp.text();
      expect(textoApiMcp).toContain("buscar_catalogo");
      expect(textoApiMcp).toContain("consultar_manual_v3");
      expect(textoApiMcp).toContain("listar_microcursos");

      const respWorker = await workerHandler.handler(peticion(), Context.empty());
      expect(respWorker.status).toBe(200);
      const textoWorker = await respWorker.text();
      expect(textoWorker).toContain("obtener_protocolo");
      expect(textoWorker).toContain("listar_tarjetas");
    } finally {
      await dispose();
      await workerHandler.dispose();
    }
  }, 30_000);

  it("lets the assistant consume the live HTTP /mcp server end-to-end and records source telemetry", async () => {
    const mcpHandler = HttpRouter.toWebHandler(
      capaCatalogoMcp().pipe(
        Layer.provide(FuenteCatalogoPostgresLive),
        Layer.provide(conSemilla(BaseDatosLocal())),
        Layer.orDie,
      ),
    );
    const servidor = await iniciarServidorHttp(mcpHandler.handler);

    try {
      const registro = crearRegistroConsultasMcpEnMemoria();
      const config = leerConfiguracionAsistente({
        CATALOGO_MCP_URL: `${servidor.url}/mcp`,
      });
      expect(config.mcpServidores[0]?.nombre).toBe("cuidadores");

      let llamadasModelo = 0;
      let resultadoHerramientaObservado = "";

      const ModeloPrueba = Layer.effect(
        LanguageModel.LanguageModel,
        LanguageModel.make({
          generateText: (options) => {
            llamadasModelo += 1;
            if (llamadasModelo === 1) {
              const nombres = options.tools.map((tool) => tool.name);
              expect(nombres).toContain("cuidadores__obtener_protocolo");
              expect(nombres).toContain("cuidadores__consultar_manual_v3");
              expect(nombres).toContain("cuidadores__listar_tarjetas");
              expect(nombres).toContain("cuidadores__listar_microcursos");
              return Effect.succeed([
                {
                  type: "tool-call",
                  id: "call_proto_1",
                  name: "cuidadores__obtener_protocolo",
                  params: { codigo: "P-2.7" },
                  providerExecuted: false,
                },
              ]);
            }

            const mensajes = JSON.stringify(options.prompt.content);
            resultadoHerramientaObservado = mensajes;
            return Effect.succeed([
              {
                type: "text",
                text: "Mantén la calma, escucha activamente y evita decirle que se calme. Fuente: Manual V3, Cap. III §2.7, p. 25.",
              },
            ]);
          },
          streamText: () => Stream.empty,
        }),
      );

      const capaConfig = Layer.succeed(AsistenteConfig, config);
      const capaRegistro = Layer.succeed(RegistroConsultasMcp, registro);
      const capaHerramientas = HerramientasMcpLive.pipe(
        Layer.provide(Layer.merge(capaConfig, capaRegistro)),
      );
      const capaAsistente = AsistenteConModeloLive.pipe(
        Layer.provide(
          Layer.mergeAll(ModeloPrueba, capaHerramientas, EnrutadorRespaldoLive, capaConfig),
        ),
      );

      const respuesta = await Effect.runPromise(
        Effect.gen(function* () {
          const asistente = yield* Asistente;
          return yield* asistente.responder(
            "¿Qué dice el protocolo P-2.7 del Manual para personas alteradas?",
          );
        }).pipe(Effect.provide(capaAsistente)),
      );

      expect(llamadasModelo).toBe(2);
      expect(resultadoHerramientaObservado).toContain("Protocolo P-2.7");
      expect(resultadoHerramientaObservado).toContain("Manual V3");
      expect(respuesta).toContain("Manual V3, Cap. III §2.7");

      const resumen = await Effect.runPromise(
        registro.resumen({ cromaConectado: false, modoCroma: "desactivado" }),
      );
      expect(resumen.totalConsultas).toBe(1);
      expect(resumen.totalExitosas).toBe(1);
      expect(resumen.fuentes[0]?.servidor).toBe("cuidadores");
      expect(resumen.fuentes[0]?.herramientas[0]?.herramienta).toBe(
        "cuidadores__obtener_protocolo",
      );
    } finally {
      await servidor.cerrar();
      await mcpHandler.dispose();
    }
  }, 30_000);
});
