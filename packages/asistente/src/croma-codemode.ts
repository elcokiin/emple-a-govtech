import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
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

export type ModoEjecutorCodeMode = "llamadas";

export interface ServicioEjecutorCodeMode {
  readonly modo: ModoEjecutorCodeMode;
}

/**
 * Executes Croma MCP batches via structured tool calls (`modo: "llamadas"`).
 * Dynamic JS evaluation (`new Function` / `eval`) is intentionally disabled so LLM-generated
 * inputs can never escape into the server process or read environment secrets.
 */
export class EjecutorCodeMode extends Context.Service<EjecutorCodeMode, ServicioEjecutorCodeMode>()(
  "@govtech/asistente/EjecutorCodeMode",
) {}

function truncarSalida(texto: string): string {
  if (texto.length <= MAX_SALIDA_CARACTERES) {
    return texto;
  }
  return `${texto.slice(0, MAX_SALIDA_CARACTERES)}\n...[salida truncada a ${String(MAX_SALIDA_CARACTERES)} caracteres]`;
}

/** Zero-eval structured batch executor for Croma MCP (safe in Bun, Node, Docker and Workers). */
export const EjecutorCodeModeLlamadasLive = Layer.succeed(EjecutorCodeMode, {
  modo: "llamadas",
});

/** Default Code Mode executor: always uses zero-eval structured batch execution. */
export const EjecutorCodeModeAutoLive = EjecutorCodeModeLlamadasLive;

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

export const ToolkitCromaLlamadas = Toolkit.make(BuscarCromaTool, EjecutarCromaLlamadasTool);

export interface ToolkitCromaCodeMode {
  readonly modo: "llamadas";
  readonly definicion: typeof ToolkitCromaLlamadas;
  readonly capa: Layer.Layer<Tool.HandlersFor<typeof ToolkitCromaLlamadas.tools>>;
  readonly toolkit: Toolkit.WithHandler<typeof ToolkitCromaLlamadas.tools>;
}

/**
 * Builds the 2-tool Code Mode toolkit (`croma_buscar` + `croma_ejecutar`) over Croma's full MCP
 * catalog using zero-eval structured batches and instruments every invoked tool into
 * `RegistroConsultasMcp` with zero PII.
 */
export function crearToolkitCromaCodeMode(
  cliente: ServicioClienteCromaMcp,
  _ejecutor: ServicioEjecutorCodeMode,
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
