import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as AiError from "effect/ai/AiError";
import * as McpClient from "effect/ai/McpClient";
import * as McpProtocol from "effect/ai/McpProtocol";
import type * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import { AsistenteConfig, type EncabezadoMcp, type McpServidorConfig } from "./config.ts";
import {
  EjecutorCodeMode,
  EjecutorCodeModeAutoLive,
  crearClienteCromaMcp,
  crearToolkitCromaCodeMode,
  type ServicioClienteCromaMcp,
  type ToolkitCromaCodeMode,
} from "./croma-codemode.ts";
import type { FiltroFuentesCroma } from "./croma-fuentes.ts";
import type { SeleccionHerramientas } from "./enrutador.ts";
import {
  RegistroConsultasMcp,
  crearRegistroConsultasMcpEnMemoria,
  type ServicioRegistroConsultasMcp,
} from "./registro-consultas.ts";

const TIMEOUT_MCP_DEFECTO_MS = 15_000;
const decodificarJson = Schema.decodeUnknownOption(Schema.Json);

type HerramientaRemota = McpClient.RemoteTool<"text", "return">;
type ToolkitMcp = Toolkit.WithHandler<Record<string, HerramientaRemota>>;

export interface ProveedorHerramientas {
  /**
   * Acquires the active toolkit for one assistant turn based on the Jev router's `seleccion`,
   * passes it to `usar`, and closes any remote MCP connections when the turn finishes.
   * Calls `sinHerramientas` when no tools are needed or configured.
   */
  readonly ejecutar: <A, E, R>(
    usar: <Tools extends Record<string, Tool.Any>>(
      toolkit: Toolkit.WithHandler<Tools>,
    ) => Effect.Effect<A, E, R>,
    sinHerramientas: () => Effect.Effect<A, E, R>,
    seleccion?: SeleccionHerramientas,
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

function instrumentarToolkitMcp(
  servidor: McpServidorConfig,
  toolkit: ToolkitMcp,
  registro: ServicioRegistroConsultasMcp,
): ToolkitMcp {
  return {
    tools: toolkit.tools,
    handle: (name, params, toolCallId, options) =>
      Effect.gen(function* () {
        const inicio = yield* Clock.currentTimeMillis;
        const flujo = yield* toolkit.handle(name, params, toolCallId, options);
        return flujo.pipe(
          Stream.tap((resultado) =>
            Effect.gen(function* () {
              const fin = yield* Clock.currentTimeMillis;
              yield* registro.registrar({
                servidor: servidor.nombre,
                fuente: servidor.nombre,
                herramienta: String(name),
                exitosa: !resultado.isFailure,
                duracionMs: Math.max(0, fin - inicio),
                consultadoEn: new Date(fin).toISOString(),
              });
            }),
          ),
        );
      }),
  };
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
  registro: ServicioRegistroConsultasMcp,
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

    if (Object.keys(caja.tools).length === 0) {
      return Option.none();
    }

    return Option.some(instrumentarToolkitMcp(servidor, caja, registro));
  }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.catch((error) =>
      Effect.logWarning(`MCP '${servidor.nombre}' no disponible: ${String(error)}`).pipe(
        Effect.as(Option.none<ToolkitMcp>()),
      ),
    ),
  );
}

type ManejadorRemoto = Toolkit.HandlersFrom<Record<string, HerramientaRemota>>[string];

function combinarCromaConMcp<A, E, R>(
  croma: ToolkitCromaCodeMode,
  mcp: ToolkitMcp,
  usar: <Tools extends Record<string, Tool.Any>>(
    toolkit: Toolkit.WithHandler<Tools>,
  ) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> {
  return Effect.gen(function* () {
    const tkMcp = Toolkit.make(...Object.values(mcp.tools));
    const pares: Array<readonly [string, ManejadorRemoto]> = Object.keys(mcp.tools).map(
      (nombre) => {
        const manejador: ManejadorRemoto = (params) =>
          Effect.gen(function* () {
            const json = Option.getOrElse(decodificarJson(params), (): Schema.Json => ({}));
            const flujo = yield* mcp.handle(nombre, json);
            const ultimo = yield* Stream.runLast(flujo);
            if (Option.isNone(ultimo)) {
              return "";
            }
            const valor = ultimo.value.result;
            if (ultimo.value.isFailure && AiError.isAiError(valor)) {
              return yield* Effect.fail(valor);
            }
            return Predicate.isString(valor) ? valor : JSON.stringify(valor);
          });
        return [nombre, manejador] as const;
      },
    );
    const manejadores: Toolkit.HandlersFrom<Record<string, HerramientaRemota>> =
      Object.fromEntries(pares);

    const capaMcp = tkMcp.toLayer(manejadores);
    const combinado = yield* Toolkit.merge(croma.definicion, tkMcp).pipe(
      Effect.provide(Layer.merge(croma.capa, capaMcp)),
    );
    return yield* usar(combinado);
  });
}

/** Layer with no tools configured; useful in tests and deployments without MCP servers. */
export const HerramientasVaciasLive = Layer.succeed(HerramientasAsistente, {
  ejecutar: (_usar, sinHerramientas) => sinHerramientas(),
});

function filtroCromaDe(seleccion: SeleccionHerramientas | undefined): FiltroFuentesCroma {
  if (seleccion === undefined) {
    return "todo";
  }
  if (seleccion.usarDatosOficiales && seleccion.usarWeb) {
    return "todo";
  }
  if (seleccion.usarWeb) {
    return "web";
  }
  return "datos_oficiales";
}

/**
 * Connects on demand according to the Jev router's `SeleccionHerramientas`:
 * - Croma via Code Mode (`croma_buscar` + `croma_ejecutar`) when `CROMA_API_KEY` is set and
 *   the turn needs official databases (`datos_oficiales`) or live web sources (`web`).
 * - Extra Streamable HTTP MCP servers (`AsistenteConfig.mcpServidores`, e.g. catalog/Manual V3)
 *   when the turn needs `catalogo`.
 *
 * Records anonymized database/source usage into `RegistroConsultasMcp` when present in context.
 */
export const HerramientasMcpLive = Layer.effect(
  HerramientasAsistente,
  Effect.gen(function* () {
    const config = yield* AsistenteConfig;
    const ejecutor = yield* EjecutorCodeMode;
    const registroOpt = yield* Effect.serviceOption(RegistroConsultasMcp);
    const registro = Option.getOrElse(registroOpt, crearRegistroConsultasMcpEnMemoria);
    const clienteCroma: ServicioClienteCromaMcp | undefined =
      config.croma === undefined ? undefined : crearClienteCromaMcp(config.croma);

    return {
      ejecutar: (usar, sinHerramientas, seleccion) => {
        const activarCroma =
          clienteCroma !== undefined &&
          (seleccion === undefined || seleccion.usarDatosOficiales || seleccion.usarWeb);
        const activarMcp =
          config.mcpServidores.length > 0 && (seleccion === undefined || seleccion.usarCatalogo);

        if (!activarCroma && !activarMcp) {
          return sinHerramientas();
        }

        const filtroCroma = filtroCromaDe(seleccion);

        return Effect.scoped(
          Effect.gen(function* () {
            const toolkitCroma =
              !activarCroma || clienteCroma === undefined
                ? Option.none()
                : Option.some(
                    yield* crearToolkitCromaCodeMode(clienteCroma, ejecutor, registro, filtroCroma),
                  );

            const resultados = activarMcp
              ? yield* Effect.forEach(
                  config.mcpServidores,
                  (servidor) => conectarServidorMcp(servidor, registro),
                  { concurrency: "unbounded" },
                )
              : [];
            const activos: Array<ToolkitMcp> = [];
            for (const resultado of resultados) {
              if (Option.isSome(resultado)) {
                activos.push(resultado.value);
              }
            }
            const combinadoMcp = combinarToolkitsMcp(activos);

            if (Option.isSome(toolkitCroma) && Option.isSome(combinadoMcp)) {
              return yield* combinarCromaConMcp(toolkitCroma.value, combinadoMcp.value, usar);
            }
            if (Option.isSome(toolkitCroma)) {
              // The mode only discriminates the toolkit type; both branches bind the same one.
              return toolkitCroma.value.modo === "codigo"
                ? yield* usar(toolkitCroma.value.toolkit)
                : yield* usar(toolkitCroma.value.toolkit);
            }
            if (Option.isSome(combinadoMcp)) {
              return yield* usar(combinadoMcp.value);
            }
            return yield* sinHerramientas();
          }),
        );
      },
    };
  }),
).pipe(Layer.provide(EjecutorCodeModeAutoLive));

/** Builds a static tools layer from any bound Effect `Toolkit.WithHandler`. */
export function crearCapaHerramientas<Tools extends Record<string, Tool.Any>>(
  toolkit: Toolkit.WithHandler<Tools>,
): Layer.Layer<HerramientasAsistente> {
  return Layer.succeed(HerramientasAsistente, {
    ejecutar: (usar, sinHerramientas, seleccion) => {
      if (
        seleccion !== undefined &&
        !seleccion.usarCatalogo &&
        !seleccion.usarDatosOficiales &&
        !seleccion.usarWeb
      ) {
        return sinHerramientas();
      }
      return usar(toolkit);
    },
  });
}

export { Toolkit };
