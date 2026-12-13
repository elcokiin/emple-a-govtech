import { Contenido } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import casosJson from "../../semilla/casos.json" with { type: "json" };
import protocolosManualJson from "../../semilla/protocolos-manual.json" with { type: "json" };
import protocolosJson from "../../semilla/protocolos.json" with { type: "json" };
import tarjetasJson from "../../semilla/tarjetas.json" with { type: "json" };
import { ARBOL_MATRIZ_2026, COMPETENCIAS, EJES, SUBTEMAS, TEMAS } from "../maestros-datos.ts";
import { idDeContenido } from "../uuid.ts";
import { SemillaContenido } from "./esquema.ts";

/** Fixed seed author/reviewer IDs (mirroring `importar.ts`, without SQL imports). */
const AUTOR_SEMILLA = "5e3d0c6a-0001-4c1a-8a00-000000000001";
const REVISOR_SEMILLA = "5e3d0c6a-0002-4c1a-8a00-000000000002";

/** Publication date of the reviewed repository seed (Manual V3). */
export const FECHA_SEMILLA_PUBLICADA = "2026-12-12T00:00:00.000Z";

const decodificarLote = Schema.decodeUnknownSync(Schema.Array(SemillaContenido));

const ENTRADAS_REVISADAS: ReadonlyArray<SemillaContenido> = [
  ...decodificarLote(protocolosJson),
  ...decodificarLote(protocolosManualJson),
  ...decodificarLote(casosJson),
  ...decodificarLote(tarjetasJson),
].filter((entrada) => entrada.revisado);

/**
 * Loads the published catalog entries bundled with the repository without touching the filesystem
 * or PostgreSQL. Designed for edge runtimes (Cloudflare Workers) where only static assets are
 * available; long-lived Bun servers query PostgreSQL directly via `ContenidoRepo`.
 */
export const cargarSemillaPublicada: Effect.Effect<ReadonlyArray<Contenido>> = Effect.forEach(
  ENTRADAS_REVISADAS,
  (entrada) =>
    Effect.map(
      idDeContenido(entrada.codigo, entrada.version),
      (id) =>
        new Contenido({
          id,
          codigo: entrada.codigo,
          version: entrada.version,
          estado: "publicado",
          titulo: entrada.titulo,
          descripcion: entrada.descripcion,
          clasificacion: {
            ...entrada.clasificacion,
            competencias: entrada.clasificacion.competencias.toSorted((a, b) =>
              a.competencia.localeCompare(b.competencia),
            ),
          },
          cuerpo: entrada.cuerpo,
          fuenteRef: entrada.fuenteRef,
          duracionMin: entrada.duracionMin,
          horasEquivalentes: entrada.horasEquivalentes,
          autorId: AUTOR_SEMILLA,
          revisorId: REVISOR_SEMILLA,
          revisarAntesDe: entrada.revisarAntesDe,
          fuenteExterna: "RUTA",
          idExterno: null,
          actualizadoEn: FECHA_SEMILLA_PUBLICADA,
        }),
    ),
);

export { ARBOL_MATRIZ_2026, COMPETENCIAS, EJES, SUBTEMAS, TEMAS };
