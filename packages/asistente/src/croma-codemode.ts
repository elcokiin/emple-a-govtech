import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as McpClient from "effect/ai/McpClient";
import * as McpProtocol from "effect/ai/McpProtocol";
import type * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import type { ConfiguracionCroma } from "./config.ts";
import {
  buscarHerramientasCroma,
  fuenteDeHerramientaCroma,
  type FiltroFuentesCroma,
} from "./croma-fuentes.ts";
import type { ServicioRegistroConsultasMcp } from "./registro-consultas.ts";

const TTL_CATALOGO_MS = 15 * 60_000;
const MAX_LLAMADAS_POR_EJECUCION = 8;
const MAX_SALIDA_CARACTERES = 24_000;
const TIMEOUT_EJECUCION_MS = 25_000;

const ArgumentosCroma = Schema.Record(Schema.String, Schema.Json);
type ArgumentosCroma = typeof ArgumentosCroma.Type;

const decodificarArgumentos = Schema.decodeUnknownOption(ArgumentosCroma);
const decodificarJsonTexto = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Json));
const decodificarJsonValor = Schema.decodeUnknownOption(Schema.Json);

/** One active Croma MCP session able to invoke discovered tools. */
export interface SesionCromaMcp {
  readonly llamarHerramienta: (
    herramienta: McpSchema.Tool,
    argumentos: ArgumentosCroma,
  ) => Effect.Effect<McpSchema.CallToolResult, Error>;
}

/**
 * Abstraction over the Croma MCP connection so production uses Streamable HTTP with a cached
 * catalog and tests inject an in-memory fake without touching the network.
 */
export interface ServicioClienteCromaMcp {
  readonly listarHerramientas: () => Effect.Effect<ReadonlyArray<McpSchema.Tool>, Error>;
  readonly conSesion: <A, E, R>(
    usar: (sesion: SesionCromaMcp) => Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E | Error, R>;
}

export class ClienteCromaMcp extends Context.Service<ClienteCromaMcp, ServicioClienteCromaMcp>()(
  "@govtech/asistente/ClienteCromaMcp",
) {}

export type ModoEjecutorCodeMode = "codigo" | "llamadas";

export type InvocadorCromaJs = (nombre: string, argumentos?: Schema.Json) => Promise<Schema.Json>;

export interface ServicioEjecutorCodeMode {
  readonly modo: ModoEjecutorCodeMode;
  readonly ejecutarCodigo: (
    codigo: string,
    invocar: InvocadorCromaJs,
  ) => Effect.Effect<string, Error>;
}

/**
 * Runs LLM-authored Code Mode snippets against the `croma` proxy. Bun/Node runs confined async JS
 * (`modo: "codigo"`), while standard Cloudflare Workers without a Dynamic Worker Loader binding
 * switch cleanly to structured batch execution (`modo: "llamadas"`).
 */
export class EjecutorCodeMode extends Context.Service<EjecutorCodeMode, ServicioEjecutorCodeMode>()(
  "@govtech/asistente/EjecutorCodeMode",
) {}

const GLOBALS_BLOQUEADOS = [
  "fetch",
  "process",
  "Bun",
  "Deno",
  "globalThis",
  "window",
  "self",
  "require",
  "importScripts",
] as const;

function detectarSoporteFuncionDinamica(): boolean {
  try {
    const prueba = new Function("return 1;");
    return prueba() === 1;
  } catch {
    return false;
  }
}

function truncarSalida(texto: string): string {
  if (texto.length <= MAX_SALIDA_CARACTERES) {
    return texto;
  }
  return `${texto.slice(0, MAX_SALIDA_CARACTERES)}\n...[salida truncada a ${String(MAX_SALIDA_CARACTERES)} caracteres]`;
}

interface PuenteCroma {
  readonly [herramienta: string]: (argumentos?: Schema.Json) => Promise<Schema.Json>;
}

function crearProxyCroma(invocar: InvocadorCromaJs): PuenteCroma {
  const objetivo: PuenteCroma = {};
  return new Proxy(objetivo, {
    get(_target, prop) {
      if (!Predicate.isString(prop) || prop === "then" || prop === "toJSON") {
        return undefined;
      }
      return (argumentos?: Schema.Json) => invocar(prop, argumentos);
    },
  });
}

function ejecutarJsConfinado(
  codigo: string,
  invocar: InvocadorCromaJs,
): Effect.Effect<string, Error> {
  return Effect.tryPromise({
    try: async () => {
      // Confinement, not a security boundary: globals the snippet does not need are shadowed with
      // `undefined`, and only the `croma` proxy reaches the network. For hard isolation, run this
      // in a Cloudflare Dynamic Worker and pass the proxy over RPC.
      const proxyCroma = crearProxyCroma(invocar);
      const bloqueados = GLOBALS_BLOQUEADOS.map(() => undefined);
      const cuerpo = `"use strict";\nreturn (async () => {\n${codigo}\n})();`;
      const ejecutor = new Function("croma", ...GLOBALS_BLOQUEADOS, cuerpo);
      const valor = await Promise.resolve(ejecutor(proxyCroma, ...bloqueados));
      if (valor === undefined) {
        return JSON.stringify({
          aviso: "El código terminó sin valor de retorno. Agrega `return` con los datos útiles.",
        });
      }
      const serializado = JSON.stringify(valor);
      return truncarSalida(serializado ?? "null");
    },
    catch: (causa) =>
      causa instanceof Error ? causa : new Error(`Error al ejecutar Code Mode: ${String(causa)}`),
  }).pipe(
    Effect.timeoutOrElse({
      duration: Duration.millis(TIMEOUT_EJECUCION_MS),
      orElse: () =>
        Effect.fail(
          new Error(
            `La ejecución de Code Mode excedió el límite de ${String(TIMEOUT_EJECUCION_MS)} ms.`,
          ),
        ),
    }),
  );
}

/** Confined async JS Code Mode executor (for Bun, Node and local tests). */
export const EjecutorCodeModeJsLive = Layer.succeed(EjecutorCodeMode, {
  modo: "codigo",
  ejecutarCodigo: ejecutarJsConfinado,
});

/** Zero-eval batch executor for standard Cloudflare Workers without a Worker Loader binding. */
export const EjecutorCodeModeLlamadasLive = Layer.succeed(EjecutorCodeMode, {
  modo: "llamadas",
  ejecutarCodigo: () =>
    Effect.fail(new Error("El entorno actual usa ejecución estructurada por lotes en vez de JS.")),
});

/** Picks JS Code Mode when the runtime allows dynamic functions, or structured batch otherwise. */
export const EjecutorCodeModeAutoLive = Layer.sync(EjecutorCodeMode, () =>
  detectarSoporteFuncionDinamica()
    ? {
        modo: "codigo" as const,
        ejecutarCodigo: ejecutarJsConfinado,
      }
    : {
        modo: "llamadas" as const,
        ejecutarCodigo: () =>
          Effect.fail(
            new Error("El entorno actual usa ejecución estructurada por lotes en vez de JS."),
          ),
      },
);

function protocoloCromaDe(config: ConfiguracionCroma) {
  return config.protocolo === "2026-07-28" ? McpProtocol.v2026_07_28 : McpProtocol.v2025_11_25;
}

/**
 * Live Streamable HTTP client for `https://api.croma.run/mcp` authenticated with the organization
 * API key (`CROMA_API_KEY`). Caches the tool catalog for 15 minutes so `croma_buscar` does not
 * call `tools/list` on every turn.
 */
export function crearClienteCromaMcp(config: ConfiguracionCroma): ServicioClienteCromaMcp {
  let cacheHerramientas: ReadonlyArray<McpSchema.Tool> | undefined;
  let cacheExpiraEn = 0;

  const abrirCliente = () =>
    Effect.gen(function* () {
      const timeout = Duration.millis(config.timeoutMs);
      const transporte = yield* McpClient.http({
        url: config.url,
        protocol: protocoloCromaDe(config),
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
        },
      });

      return yield* McpClient.make({
        name: "govtech-asistente-croma",
        version: "1.0.0",
        timeout,
      }).pipe(Effect.provideService(McpClient.Transport, transporte));
    });

  return {
    listarHerramientas: () =>
      Effect.gen(function* () {
        const ahora = yield* Clock.currentTimeMillis;
        if (cacheHerramientas !== undefined && ahora < cacheExpiraEn) {
          return cacheHerramientas;
        }

        const descubiertas = yield* Effect.scoped(
          Effect.gen(function* () {
            const cliente = yield* abrirCliente();
            return yield* cliente.listTools({ timeout: Duration.millis(config.timeoutMs) });
          }),
        ).pipe(
          Effect.provide(FetchHttpClient.layer),
          Effect.mapError((error) => new Error(`No se pudo listar Croma MCP: ${String(error)}`)),
        );

        cacheHerramientas = descubiertas;
        cacheExpiraEn = ahora + TTL_CATALOGO_MS;
        return descubiertas;
      }),

    conSesion: (usar) =>
      Effect.scoped(
        Effect.gen(function* () {
          const cliente = yield* abrirCliente().pipe(
            Effect.mapError(
              (error) => new Error(`No se pudo conectar a Croma MCP: ${String(error)}`),
            ),
          );
          const timeout = Duration.millis(config.timeoutMs);

          const sesion: SesionCromaMcp = {
            llamarHerramienta: (herramienta, argumentos) =>
              cliente
                .callTool({ tool: herramienta, arguments: argumentos }, { timeout })
                .pipe(
                  Effect.mapError(
                    (error) => new Error(`Error en Croma (${herramienta.name}): ${String(error)}`),
                  ),
                ),
          };

          return yield* usar(sesion);
        }),
      ).pipe(Effect.provide(FetchHttpClient.layer)),
  };
}

function extraerResultadoCroma(resultado: McpSchema.CallToolResult): Schema.Json {
  if (resultado.structuredContent !== undefined) {
    const decodificado = decodificarJsonValor(resultado.structuredContent);
    if (Option.isSome(decodificado)) {
      return decodificado.value;
    }
  }

  const textos: Array<string> = [];
  for (const parte of resultado.content) {
    if (parte.type === "text") {
      textos.push(parte.text);
    }
  }

  const unido = textos.join("\n").trim();
  if (unido === "") {
    return null;
  }

  const comoJson = decodificarJsonTexto(unido);
  return Option.isSome(comoJson) ? comoJson.value : unido;
}

const BuscarCromaTool = Tool.make("croma_buscar", {
  description:
    "Busca herramientas oficiales en el catálogo completo de Croma (sin cargar sus 500+ esquemas en contexto). Devuelve nombre, fuente oficial y firma TypeScript lista para usar en `croma_ejecutar`.",
  parameters: Schema.Struct({
    consulta: Schema.NonEmptyString,
    limite: Schema.optional(Schema.Int),
  }),
  success: Schema.String,
});

const EjecutarCromaCodigoTool = Tool.make("croma_ejecutar", {
  description:
    "Ejecuta JavaScript asíncrono en modo seguro con el objeto `croma` para consultar herramientas descubiertas con `croma_buscar` (puede combinar varias con `Promise.all` y filtrar resultados). Devuelve el resultado final con `return`.",
  parameters: Schema.Struct({
    codigo: Schema.NonEmptyString,
  }),
  success: Schema.String,
});

/**
 * The model occasionally renames the fields (`tool`, `name`, `args`). Accept the common aliases
 * and normalise them before invoking Croma, so a naming mismatch does not end the turn with a 502.
 */
const LlamadaCromaEstructurada = Schema.Struct({
  herramienta: Schema.optional(Schema.Json),
  tool: Schema.optional(Schema.Json),
  nombre: Schema.optional(Schema.Json),
  name: Schema.optional(Schema.Json),
  argumentos: Schema.optional(Schema.Json),
  args: Schema.optional(Schema.Json),
  arguments: Schema.optional(Schema.Json),
  params: Schema.optional(Schema.Json),
});

type LlamadaCromaEstructurada = typeof LlamadaCromaEstructurada.Type;

const NombreEnObjeto = Schema.Struct({
  name: Schema.optional(Schema.String),
  nombre: Schema.optional(Schema.String),
  herramienta: Schema.optional(Schema.String),
  tool: Schema.optional(Schema.String),
});

function textoNoVacio(valor: string | undefined): string | undefined {
  const limpio = valor?.trim();
  return limpio === undefined || limpio === "" ? undefined : limpio;
}

function leerNombreHerramienta(valor: Schema.Json | undefined): string | undefined {
  const comoTexto = Schema.decodeUnknownOption(Schema.String)(valor);
  if (Option.isSome(comoTexto)) {
    return textoNoVacio(comoTexto.value);
  }
  const comoObjeto = Schema.decodeUnknownOption(NombreEnObjeto)(valor);
  if (Option.isSome(comoObjeto)) {
    const objeto = comoObjeto.value;
    return textoNoVacio(objeto.name ?? objeto.nombre ?? objeto.herramienta ?? objeto.tool);
  }
  return undefined;
}

function normalizarLlamada(
  llamada: LlamadaCromaEstructurada,
): { readonly nombre: string; readonly argumentos: Schema.Json | undefined } | undefined {
  const nombre = leerNombreHerramienta(
    llamada.herramienta ?? llamada.tool ?? llamada.nombre ?? llamada.name,
  );
  if (nombre === undefined) {
    return undefined;
  }
  return {
    nombre,
    argumentos: llamada.argumentos ?? llamada.args ?? llamada.arguments ?? llamada.params,
  };
}

const EjemploLlamadas =
  '{"llamadas":[{"herramienta":"suit_procedures_search","argumentos":{"query":"impuesto predial"}}]}';

const EjecutarCromaLlamadasTool = Tool.make("croma_ejecutar", {
  description: `Ejecuta una o varias herramientas oficiales de Croma descubiertas con \`croma_buscar\` en una sola llamada por lotes (máximo 8 consultas). Formato exacto: ${EjemploLlamadas}.`,
  parameters: Schema.Struct({
    llamadas: Schema.Array(LlamadaCromaEstructurada),
  }),
  success: Schema.String,
});

export const ToolkitCromaCodigo = Toolkit.make(BuscarCromaTool, EjecutarCromaCodigoTool);
export const ToolkitCromaLlamadas = Toolkit.make(BuscarCromaTool, EjecutarCromaLlamadasTool);

export type ToolkitCromaCodeMode =
  | {
      readonly modo: "codigo";
      readonly definicion: typeof ToolkitCromaCodigo;
      readonly capa: Layer.Layer<Tool.HandlersFor<typeof ToolkitCromaCodigo.tools>>;
      readonly toolkit: Toolkit.WithHandler<typeof ToolkitCromaCodigo.tools>;
    }
  | {
      readonly modo: "llamadas";
      readonly definicion: typeof ToolkitCromaLlamadas;
      readonly capa: Layer.Layer<Tool.HandlersFor<typeof ToolkitCromaLlamadas.tools>>;
      readonly toolkit: Toolkit.WithHandler<typeof ToolkitCromaLlamadas.tools>;
    };

/**
 * Builds the 2-tool Code Mode toolkit (`croma_buscar` + `croma_ejecutar`) over Croma's full MCP
 * catalog and instruments every invoked tool into `RegistroConsultasMcp` with zero PII.
 */
export function crearToolkitCromaCodeMode(
  cliente: ServicioClienteCromaMcp,
  ejecutor: ServicioEjecutorCodeMode,
  registro: ServicioRegistroConsultasMcp,
  filtro: FiltroFuentesCroma = "todo",
): Effect.Effect<ToolkitCromaCodeMode> {
  const buscarHandler = ({
    consulta,
    limite,
  }: {
    readonly consulta: string;
    readonly limite?: number | undefined;
  }): Effect.Effect<string> =>
    Effect.gen(function* () {
      const todas = yield* cliente.listarHerramientas();
      const coincidencias = buscarHerramientasCroma(todas, consulta, limite ?? 8, filtro);
      return JSON.stringify({
        totalDisponibles: todas.length,
        filtroAplicado: filtro,
        coincidencias,
      });
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed(
          JSON.stringify({
            error: `No fue posible consultar el catálogo de Croma: ${error.message}`,
          }),
        ),
      ),
    );

  const invocarUnaHerramienta = (
    sesion: SesionCromaMcp,
    porNombre: ReadonlyMap<string, McpSchema.Tool>,
    nombre: string,
    argumentosCrudos: Schema.Json | undefined,
    fuentesTocadas: Set<string>,
  ): Effect.Effect<Schema.Json, Error> =>
    Effect.gen(function* () {
      const herramienta = porNombre.get(nombre);
      if (herramienta === undefined) {
        return yield* Effect.fail(
          new Error(
            `Herramienta Croma desconocida '${nombre}'. Usa primero croma_buscar para obtener el nombre exacto.`,
          ),
        );
      }

      const argumentos =
        argumentosCrudos === undefined
          ? {}
          : Option.getOrElse(decodificarArgumentos(argumentosCrudos), () => ({}));

      const fuente = fuenteDeHerramientaCroma(herramienta.name);
      fuentesTocadas.add(fuente);
      const inicio = yield* Clock.currentTimeMillis;

      return yield* sesion.llamarHerramienta(herramienta, argumentos).pipe(
        Effect.matchEffect({
          onFailure: (error) =>
            Effect.gen(function* () {
              const fin = yield* Clock.currentTimeMillis;
              yield* registro.registrar({
                servidor: "croma",
                fuente,
                herramienta: herramienta.name,
                exitosa: false,
                duracionMs: Math.max(0, fin - inicio),
                consultadoEn: new Date(fin).toISOString(),
              });
              return yield* Effect.fail(error);
            }),
          onSuccess: (resultado) =>
            Effect.gen(function* () {
              const fin = yield* Clock.currentTimeMillis;
              const exitosa = resultado.isError !== true;
              yield* registro.registrar({
                servidor: "croma",
                fuente,
                herramienta: herramienta.name,
                exitosa,
                duracionMs: Math.max(0, fin - inicio),
                consultadoEn: new Date(fin).toISOString(),
              });

              const valor = extraerResultadoCroma(resultado);
              if (!exitosa) {
                return yield* Effect.fail(
                  new Error(`Croma (${herramienta.name}) devolvió error: ${JSON.stringify(valor)}`),
                );
              }

              return valor;
            }),
        }),
      );
    });

  if (ejecutor.modo === "codigo") {
    const capa = ToolkitCromaCodigo.toLayer({
      croma_buscar: buscarHandler,
      croma_ejecutar: ({ codigo }) =>
        Effect.gen(function* () {
          const todas = yield* cliente.listarHerramientas();
          const porNombre = new Map(todas.map((item) => [item.name, item]));
          const fuentesTocadas = new Set<string>();
          const contexto = yield* Effect.context<never>();
          const runPromise = Effect.runPromiseWith(contexto);

          const salida = yield* cliente.conSesion((sesion) => {
            let conteoLlamadas = 0;

            const invocar: InvocadorCromaJs = (nombre, argumentos) => {
              conteoLlamadas += 1;
              if (conteoLlamadas > MAX_LLAMADAS_POR_EJECUCION) {
                return Promise.reject(
                  new Error(
                    `Se superó el máximo de ${String(MAX_LLAMADAS_POR_EJECUCION)} consultas a Croma por ejecución.`,
                  ),
                );
              }
              return runPromise(
                invocarUnaHerramienta(sesion, porNombre, nombre, argumentos, fuentesTocadas),
              );
            };

            return ejecutor.ejecutarCodigo(codigo, invocar);
          });

          return JSON.stringify({
            fuentesConsultadas: Array.from(fuentesTocadas),
            resultado: Option.getOrElse(decodificarJsonTexto(salida), () => salida),
          });
        }).pipe(
          Effect.catch((error) =>
            Effect.succeed(
              JSON.stringify({
                error: error.message,
              }),
            ),
          ),
        ),
    });

    return ToolkitCromaCodigo.pipe(
      Effect.provide(capa),
      Effect.map((toolkit): ToolkitCromaCodeMode => ({
        modo: "codigo",
        definicion: ToolkitCromaCodigo,
        capa,
        toolkit,
      })),
    );
  }

  const capa = ToolkitCromaLlamadas.toLayer({
    croma_buscar: buscarHandler,
    croma_ejecutar: ({ llamadas }) =>
      Effect.gen(function* () {
        if (llamadas.length === 0) {
          return JSON.stringify({
            error: "Debes incluir al menos una llamada en `llamadas`.",
          });
        }
        if (llamadas.length > MAX_LLAMADAS_POR_EJECUCION) {
          return JSON.stringify({
            error: `Máximo ${String(MAX_LLAMADAS_POR_EJECUCION)} consultas por ejecución.`,
          });
        }

        const normalizadas: Array<{
          readonly nombre: string;
          readonly argumentos: Schema.Json | undefined;
        }> = [];
        for (const llamada of llamadas) {
          const normalizada = normalizarLlamada(llamada);
          if (normalizada === undefined) {
            return JSON.stringify({
              error: `Cada llamada necesita el nombre de la herramienta. Formato exacto: ${EjemploLlamadas}`,
            });
          }
          normalizadas.push(normalizada);
        }

        const todas = yield* cliente.listarHerramientas();
        const porNombre = new Map(todas.map((item) => [item.name, item]));
        const fuentesTocadas = new Set<string>();

        const resultados = yield* cliente.conSesion((sesion) =>
          Effect.forEach(
            normalizadas,
            (llamada) =>
              invocarUnaHerramienta(
                sesion,
                porNombre,
                llamada.nombre,
                llamada.argumentos,
                fuentesTocadas,
              ).pipe(
                Effect.match({
                  onSuccess: (datos) => ({
                    herramienta: llamada.nombre,
                    ok: true,
                    datos,
                  }),
                  onFailure: (error) => ({
                    herramienta: llamada.nombre,
                    ok: false,
                    error: error.message,
                  }),
                }),
              ),
            { concurrency: "unbounded" },
          ),
        );

        return truncarSalida(
          JSON.stringify({
            fuentesConsultadas: Array.from(fuentesTocadas),
            resultados,
          }),
        );
      }).pipe(
        Effect.catch((error) =>
          Effect.succeed(
            JSON.stringify({
              error: error.message,
            }),
          ),
        ),
      ),
  });

  return ToolkitCromaLlamadas.pipe(
    Effect.provide(capa),
    Effect.map((toolkit): ToolkitCromaCodeMode => ({
      modo: "llamadas",
      definicion: ToolkitCromaLlamadas,
      capa,
      toolkit,
    })),
  );
}
