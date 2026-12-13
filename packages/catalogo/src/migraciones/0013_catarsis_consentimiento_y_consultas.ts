/**
 * Persists remembered per-identity consent for WhatsApp voice catharsis (so a public servant who
 * already authorized does not get prompted on every subsequent voice note) and stores PII-redacted
 * WhatsApp interactions (both audio transcripts and text consultations) with Jev classification
 * metadata for future aggregated indicators.
 */
export const catarsisConsentimientoYConsultas: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.catarsis_consentimiento (
    identidad_whatsapp text PRIMARY KEY CHECK (identidad_whatsapp <> ''),
    telefono text,
    autorizado boolean NOT NULL,
    actualizado_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE INDEX catarsis_consentimiento_por_telefono
    ON catalogo.catarsis_consentimiento (telefono)
    WHERE telefono IS NOT NULL`,

  `INSERT INTO catalogo.catarsis_consentimiento (identidad_whatsapp, telefono, autorizado, actualizado_en)
  SELECT DISTINCT ON (identidad_whatsapp)
    identidad_whatsapp,
    telefono,
    true,
    COALESCE(consentido_en, recibido_en)
  FROM catalogo.catarsis
  WHERE estado_consentimiento = 'autorizado'
    AND es_demo = false
  ORDER BY identidad_whatsapp, COALESCE(consentido_en, recibido_en) DESC
  ON CONFLICT (identidad_whatsapp) DO NOTHING`,

  `CREATE TABLE catalogo.interaccion_whatsapp (
    id uuid PRIMARY KEY,
    mensaje_whatsapp_id text UNIQUE,
    identidad_whatsapp text NOT NULL CHECK (identidad_whatsapp <> ''),
    telefono text,
    cuidador_id text,
    entidad_codigo text REFERENCES catalogo.entidad (codigo),
    canal text NOT NULL CHECK (canal IN ('audio', 'texto')),
    tipo_interaccion text NOT NULL CHECK (tipo_interaccion IN ('catarsis', 'consulta')),
    mensaje_seguro text NOT NULL CHECK (mensaje_seguro <> ''),
    respuesta_asistente text,
    datos_ocultos integer NOT NULL DEFAULT 0 CHECK (datos_ocultos >= 0),
    ruta_jev text,
    fuentes_jev jsonb NOT NULL DEFAULT '[]'::jsonb,
    confianza_clasificacion double precision,
    origen_clasificacion text CHECK (origen_clasificacion IN ('jev', 'respaldo')),
    modelo_clasificacion text,
    recibido_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE INDEX interaccion_whatsapp_por_entidad_tipo
    ON catalogo.interaccion_whatsapp (entidad_codigo, tipo_interaccion, recibido_en DESC)`,

  `CREATE INDEX interaccion_whatsapp_por_cuidador
    ON catalogo.interaccion_whatsapp (cuidador_id, recibido_en DESC)`,

  `CREATE INDEX interaccion_whatsapp_por_identidad
    ON catalogo.interaccion_whatsapp (identidad_whatsapp, recibido_en DESC)`,
];
