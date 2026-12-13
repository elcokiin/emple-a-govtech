import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import type * as Scope from "effect/Scope";
import * as McpClient from "effect/ai/McpClient";
import * as McpProtocol from "effect/ai/McpProtocol";
import type * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import { AsistenteConfig, type EncabezadoMcp, type McpServidorConfig } from "./config.ts";

const TIMEOUT_MCP_DEFECTO_MS = 15_000;

type HerramientaRemota = McpClient.RemoteTool<"text", "return">;
type ToolkitMcp = Toolkit.WithHandler<Record<string, HerramientaRemota>>;

export interface ProveedorHerramientas {
  /**
   * Acquires the active toolkit for one assistant turn, passes it to `usar`, and closes any
   * remote MCP connections when the turn finishes. Calls `sinHerramientas` when no tools exist.
   */
  readonly ejecutar: <A, E, R>(
    usar: <Tools extends Record<string, Tool.Any>>(
      toolkit: Toolkit.WithHandler<Tools>,
    ) => Effect.Effect<A, E, R>,
    sinHerramientas: () => Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E, R>;
}

export class HerramientasAsistente extends Context.Service<
  HerramientasAsistente,
  ProveedorHerramientas
>()("@govtech/asistente/HerramientasAsistente") {}

function protocoloDe(servidor: McpServidorConfig) {
  return servidor.protocolo === "2026-07-28" ? McpProtocol.v2026_07_28 : McpProtocol.v2025_11_25;
}

function prefijoDe(servidor: McpServidorConfig): string {
  const base = servidor.prefijo ?? `${servidor.nombre}__`;
  return base.replace(/[^a-zA-Z0-9_-]/gu, "_");
}

function encabezadosAObjeto(
  encabezados: ReadonlyArray<EncabezadoMcp> | undefined,
): Readonly<Record<string, string>> | undefined {
  if (encabezados === undefined || encabezados.length === 0) {
    return undefined;
  }

  return Object.fromEntries(encabezados.map((item) => [item.nombre, item.valor]));
}

function combinarToolkitsMcp(toolkits: ReadonlyArray<ToolkitMcp>): Option.Option<ToolkitMcp> {
  const [primero, ...resto] = toolkits;
  if (primero === undefined) {
    return Option.none();
  }
  if (resto.length === 0) {
    return Option.some(primero);
  }

  const entradas = new Map<
    string,
    { readonly dueno: ToolkitMcp; readonly herramienta: HerramientaRemota }
  >();

  for (const tk of toolkits) {
    for (const [nombre, herramienta] of Object.entries(tk.tools)) {
      entradas.set(nombre, { dueno: tk, herramienta });
    }
  }

  const tools = Object.fromEntries(
    Array.from(entradas, ([nombre, entrada]) => [nombre, entrada.herramienta]),
  );

  const combinado: ToolkitMcp = {
    tools,
    handle: (name, params, toolCallId, options) => {
      const entrada = entradas.get(String(name));
      if (entrada === undefined) {
        return Effect.die(`Herramienta MCP desconocida: ${String(name)}`);
      }
      return entrada.dueno.handle(name, params, toolCallId, options);
    },
  };

  return Option.some(combinado);
}

function conectarServidorMcp(
  servidor: McpServidorConfig,
): Effect.Effect<Option.Option<ToolkitMcp>, never, Scope.Scope> {
  return Effect.gen(function* () {
    const timeout = Duration.millis(servidor.timeoutMs ?? TIMEOUT_MCP_DEFECTO_MS);
    const transporte = yield* McpClient.http({
      url: servidor.url,
      protocol: protocoloDe(servidor),
      headers: encabezadosAObjeto(servidor.encabezados),
    });

    const cliente = yield* McpClient.make({
      name: "govtech-asistente",
      version: "1.0.0",
      timeout,
    }).pipe(Effect.provideService(McpClient.Transport, transporte));

    const caja = yield* McpClient.toolkit(cliente, {
      prefix: prefijoDe(servidor),
      failureMode: "return",
      timeout,
    });

    return Object.keys(caja.tools).length === 0 ? Option.none() : Option.some(caja);
  }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.catch((error) =>
      Effect.logWarning(`MCP '${servidor.nombre}' no disponible: ${String(error)}`).pipe(
        Effect.as(Option.none<ToolkitMcp>()),
      ),
    ),
  );
}

/** Layer with no tools configured; useful in tests and deployments without MCP servers. */
export const HerramientasVaciasLive = Layer.succeed(HerramientasAsistente, {
  ejecutar: (_usar, sinHerramientas) => sinHerramientas(),
});

/**
 * Connects on demand to every Streamable HTTP MCP server listed in `AsistenteConfig.mcpServidores`,
 * merges their discovered tools into a single Effect `Toolkit`, and closes connections when the
 * request scope ends (safe for both Bun and Cloudflare Workers).
 */
export const HerramientasMcpLive = Layer.effect(
  HerramientasAsistente,
  Effect.gen(function* () {
    const config = yield* AsistenteConfig;

    return {
      ejecutar: (usar, sinHerramientas) => {
        if (config.mcpServidores.length === 0) {
          return sinHerramientas();
        }

        return Effect.scoped(
          Effect.gen(function* () {
            const resultados = yield* Effect.forEach(config.mcpServidores, conectarServidorMcp, {
              concurrency: "unbounded",
            });
            const activos: Array<ToolkitMcp> = [];
            for (const resultado of resultados) {
              if (Option.isSome(resultado)) {
                activos.push(resultado.value);
              }
            }
            const combinado = combinarToolkitsMcp(activos);
            return Option.isNone(combinado)
              ? yield* sinHerramientas()
              : yield* usar(combinado.value);
          }),
        );
      },
    };
  }),
);

/** Builds a static tools layer from any bound Effect `Toolkit.WithHandler`. */
export function crearCapaHerramientas<Tools extends Record<string, Tool.Any>>(
  toolkit: Toolkit.WithHandler<Tools>,
): Layer.Layer<HerramientasAsistente> {
  return Layer.succeed(HerramientasAsistente, {
    ejecutar: (usar) => usar(toolkit),
  });
}

export { Toolkit };
