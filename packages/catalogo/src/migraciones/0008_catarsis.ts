/**
 * WhatsApp phone-to-user links and voice catharsis transcripts (HU-21).
 * Audio files are never stored; only PII-redacted transcripts and explicit consent state live here.
 * Sentiment fields stay NULL until the public servant explicitly authorizes analysis.
 */
export const catarsis: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.telefono_usuario (
    usuario_id text PRIMARY KEY CHECK (usuario_id <> ''),
    telefono text UNIQUE NOT NULL CHECK (telefono ~ '^\\+[1-9][0-9]{7,14}$'),
    bsuid text UNIQUE,
    actualizado_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE catalogo.catarsis (
    id uuid PRIMARY KEY,
    mensaje_whatsapp_id text UNIQUE,
    identidad_whatsapp text NOT NULL CHECK (identidad_whatsapp <> ''),
    telefono text,
    cuidador_id text,
    entidad_codigo text REFERENCES catalogo.entidad (codigo),
    transcripcion text NOT NULL CHECK (transcripcion <> ''),
    datos_ocultos integer NOT NULL DEFAULT 0 CHECK (datos_ocultos >= 0),
    estado_consentimiento text NOT NULL
      CHECK (estado_consentimiento IN ('pendiente', 'autorizado', 'rechazado')),
    sentimiento text CHECK (sentimiento IN ('positivo', 'neutro', 'negativo')),
    sensacion text CHECK (sensacion IN ('bien', 'regular', 'cargado', 'necesito_hablar')),
    satisfaccion text CHECK (satisfaccion IN ('alta', 'media', 'baja')),
    puntaje_satisfaccion integer CHECK (puntaje_satisfaccion BETWEEN 1 AND 100),
    confianza double precision,
    requiere_apoyo boolean NOT NULL DEFAULT false,
    origen_analisis text CHECK (origen_analisis IN ('jev', 'respaldo')),
    modelo_analisis text,
    es_demo boolean NOT NULL DEFAULT false,
    recibido_en timestamptz NOT NULL DEFAULT now(),
    consentido_en timestamptz
  )`,

  `CREATE INDEX catarsis_pendiente_por_identidad
    ON catalogo.catarsis (identidad_whatsapp, estado_consentimiento, recibido_en DESC)`,

  `CREATE INDEX catarsis_por_cuidador
    ON catalogo.catarsis (cuidador_id, recibido_en DESC)`,

  `CREATE INDEX catarsis_por_entidad_estado
    ON catalogo.catarsis (entidad_codigo, estado_consentimiento)`,
];
