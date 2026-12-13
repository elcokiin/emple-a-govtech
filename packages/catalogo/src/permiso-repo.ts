import { PermisoUso } from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

const FilaPermiso = Schema.Struct({ permiso: PermisoUso });

/**
 * Every version of the usage permits of a content, shaped like the `PermisoUso` schema. Registering
 * and revoking permits comes with C7; the checklist only needs to read them.
 */
export const listarPermisos = (contenidoId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const filas = yield* sql`
      SELECT jsonb_build_object(
        'id', p.id,
        'contenidoId', p.contenido_id,
        'version', p.version,
        'versionAnteriorId', p.version_anterior_id,
        'tipo', p.tipo,
        'titular', p.titular,
        'otorgadoPor', p.otorgado_por,
        'alcance', to_jsonb(p.alcance),
        'licenciaCondiciones', p.licencia_condiciones,
        'evidenciaArchivoId', p.evidencia_archivo_id,
        'declaracionAceptada', p.declaracion_aceptada,
        'otorgadoEn', to_char(p.otorgado_en, 'YYYY-MM-DD'),
        'vigenteHasta', to_char(p.vigente_hasta, 'YYYY-MM-DD'),
        'revocadoEn', to_char(p.revocado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'motivoRevocacion', p.motivo_revocacion,
        'registradoPor', p.registrado_por,
        'registradoEn', to_char(p.registrado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      ) AS permiso
      FROM catalogo.permiso_uso p
      WHERE p.contenido_id = ${contenidoId}
      ORDER BY p.registrado_en`;
    const decodificadas = yield* Schema.decodeUnknownEffect(Schema.Array(FilaPermiso))(filas);
    return decodificadas.map((fila) => fila.permiso);
  });
