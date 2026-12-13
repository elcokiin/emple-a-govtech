import {
  EstadisticasFuentesAsistente,
  type ModoCroma,
  ResumenFuenteConsultada,
  ResumenHerramientaConsultada,
} from "@govtech/domain/asistente";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

/**
 * One anonymized database/source lookup performed by an MCP tool.
 * Never carries user identity, phone numbers, citizen documents or tool arguments.
 */
export interface EventoConsultaFuente {
  readonly servidor: string;
  readonly fuente: string;
  readonly herramienta: string;
  readonly exitosa: boolean;
  readonly duracionMs: number;
  readonly consultadoEn: string;
}

export interface EstadoCromaResumen {
  readonly cromaConectado: boolean;
  readonly modoCroma: ModoCroma;
}

export interface ServicioRegistroConsultasMcp {
  readonly registrar: (evento: EventoConsultaFuente) => Effect.Effect<void>;
  readonly resumen: (estado: EstadoCromaResumen) => Effect.Effect<EstadisticasFuentesAsistente>;
}

/**
 * Tracks aggregated counts of which official databases/sources the assistant queries so
 * administrative dashboards can render usage charts without storing personal data.
 */
export class RegistroConsultasMcp extends Context.Service<
  RegistroConsultasMcp,
  ServicioRegistroConsultasMcp
>()("@govtech/asistente/RegistroConsultasMcp") {}

interface AcumuladorHerramienta {
  total: number;
  exitosas: number;
  fallidas: number;
}

interface AcumuladorFuente {
  readonly servidor: string;
  readonly fuente: string;
  total: number;
  exitosas: number;
  fallidas: number;
  duracionTotalMs: number;
  ultimaConsulta: string;
  readonly herramientas: Map<string, AcumuladorHerramienta>;
}

/** Creates an isolated in-memory telemetry registry (one per process or test). */
export function crearRegistroConsultasMcpEnMemoria(): ServicioRegistroConsultasMcp {
  const porFuente = new Map<string, AcumuladorFuente>();

  return {
    registrar: (evento) =>
      Effect.sync(() => {
        const clave = `${evento.servidor}::${evento.fuente}`;
        let acumulador = porFuente.get(clave);
        if (acumulador === undefined) {
          acumulador = {
            servidor: evento.servidor,
            fuente: evento.fuente,
            total: 0,
            exitosas: 0,
            fallidas: 0,
            duracionTotalMs: 0,
            ultimaConsulta: evento.consultadoEn,
            herramientas: new Map(),
          };
          porFuente.set(clave, acumulador);
        }

        acumulador.total += 1;
        if (evento.exitosa) {
          acumulador.exitosas += 1;
        } else {
          acumulador.fallidas += 1;
        }
        acumulador.duracionTotalMs += Math.max(0, Math.round(evento.duracionMs));
        if (evento.consultadoEn > acumulador.ultimaConsulta) {
          acumulador.ultimaConsulta = evento.consultadoEn;
        }

        let herramienta = acumulador.herramientas.get(evento.herramienta);
        if (herramienta === undefined) {
          herramienta = { total: 0, exitosas: 0, fallidas: 0 };
          acumulador.herramientas.set(evento.herramienta, herramienta);
        }
        herramienta.total += 1;
        if (evento.exitosa) {
          herramienta.exitosas += 1;
        } else {
          herramienta.fallidas += 1;
        }
      }),

    resumen: (estado) =>
      Effect.sync(() => {
        let totalConsultas = 0;
        let totalExitosas = 0;
        let totalFallidas = 0;

        const fuentes = Array.from(porFuente.values())
          .sort((a, b) => {
            if (b.total !== a.total) {
              return b.total - a.total;
            }
            return a.fuente.localeCompare(b.fuente);
          })
          .map((item) => {
            totalConsultas += item.total;
            totalExitosas += item.exitosas;
            totalFallidas += item.fallidas;

            const herramientas = Array.from(item.herramientas.entries())
              .sort((a, b) => {
                if (b[1].total !== a[1].total) {
                  return b[1].total - a[1].total;
                }
                return a[0].localeCompare(b[0]);
              })
              .map(
                ([nombre, conteo]) =>
                  new ResumenHerramientaConsultada({
                    herramienta: nombre,
                    total: conteo.total,
                    exitosas: conteo.exitosas,
                    fallidas: conteo.fallidas,
                  }),
              );

            return new ResumenFuenteConsultada({
              fuente: item.fuente,
              servidor: item.servidor,
              total: item.total,
              exitosas: item.exitosas,
              fallidas: item.fallidas,
              duracionPromedioMs:
                item.total === 0 ? 0 : Math.round(item.duracionTotalMs / item.total),
              ultimaConsulta: item.ultimaConsulta,
              herramientas,
            });
          });

        return new EstadisticasFuentesAsistente({
          cromaConectado: estado.cromaConectado,
          modoCroma: estado.modoCroma,
          totalConsultas,
          totalExitosas,
          totalFallidas,
          fuentes,
        });
      }),
  };
}

/** Process-local telemetry layer; works in Bun and Cloudflare Workers isolates. */
export const RegistroConsultasMcpMemoriaLive = Layer.sync(
  RegistroConsultasMcp,
  crearRegistroConsultasMcpEnMemoria,
);
