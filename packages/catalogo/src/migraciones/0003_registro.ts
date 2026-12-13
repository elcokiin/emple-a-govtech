/**
 * Files, usage permits and review history (scope §3.7, §3.8). Permits and reviews are insert-only:
 * a trigger rejects UPDATE, DELETE and TRUNCATE, so the audit trail cannot be rewritten even by
 * code that bypasses the repositories.
 */
export const registro: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.archivo (
    id uuid PRIMARY KEY,
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    rol text NOT NULL CHECK (rol IN ('original', 'pdf', 'miniatura', 'vtt', 'hls', 'evidencia')),
    blob_path text NOT NULL CHECK (blob_path <> ''),
    mime text NOT NULL CHECK (mime <> ''),
    tamano_bytes integer NOT NULL CHECK (tamano_bytes >= 0),
    sha256 text CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    duracion_s integer CHECK (duracion_s >= 0),
    paginas integer CHECK (paginas >= 1),
    estado text NOT NULL CHECK (estado IN ('subido', 'analizado', 'convertido', 'listo', 'rechazado')),
    motivo_rechazo text,
    creado_en timestamptz NOT NULL DEFAULT now(),
    CHECK ((estado = 'rechazado') = (motivo_rechazo IS NOT NULL))
  )`,

  `CREATE TABLE catalogo.permiso_uso (
    id uuid PRIMARY KEY,
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    version integer NOT NULL CHECK (version >= 1),
    version_anterior_id uuid UNIQUE REFERENCES catalogo.permiso_uso (id),
    tipo text NOT NULL CHECK (tipo IN (
      'propio_ddcs', 'aliado_autorizado', 'licencia_abierta', 'plataforma_externa', 'autorizacion_imagen'
    )),
    titular text NOT NULL CHECK (titular <> ''),
    otorgado_por text NOT NULL CHECK (otorgado_por <> ''),
    alcance text[] NOT NULL CHECK (
      cardinality(alcance) > 0
      AND alcance <@ ARRAY['mostrar', 'descargar', 'modificar', 'kits', 'fuente_ia']
    ),
    licencia_condiciones text NOT NULL CHECK (licencia_condiciones <> ''),
    evidencia_archivo_id uuid NOT NULL REFERENCES catalogo.archivo (id),
    declaracion_aceptada boolean NOT NULL CHECK (declaracion_aceptada),
    otorgado_en date NOT NULL,
    vigente_hasta date CHECK (vigente_hasta >= otorgado_en),
    revocado_en timestamptz,
    motivo_revocacion text,
    registrado_por uuid NOT NULL,
    registrado_en timestamptz NOT NULL DEFAULT now(),
    CHECK ((revocado_en IS NULL) = (motivo_revocacion IS NULL)),
    CHECK ((version = 1) = (version_anterior_id IS NULL))
  )`,

  `CREATE TABLE catalogo.revision_contenido (
    id uuid PRIMARY KEY,
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    version integer NOT NULL CHECK (version >= 1),
    accion text NOT NULL CHECK (accion IN (
      'enviar_revision', 'devolver', 'publicar', 'retirar', 'nueva_version'
    )),
    usuario_id uuid NOT NULL,
    comentario text CHECK (comentario <> ''),
    checklist jsonb NOT NULL DEFAULT '[]',
    fecha timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE FUNCTION catalogo.solo_insercion() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    RAISE EXCEPTION 'catalogo.%: el registro es de solo inserción', TG_TABLE_NAME
      USING ERRCODE = 'check_violation';
  END
  $$`,

  `CREATE TRIGGER permiso_uso_solo_insercion
    BEFORE UPDATE OR DELETE ON catalogo.permiso_uso
    FOR EACH ROW EXECUTE FUNCTION catalogo.solo_insercion()`,

  `CREATE TRIGGER permiso_uso_sin_truncate
    BEFORE TRUNCATE ON catalogo.permiso_uso
    FOR EACH STATEMENT EXECUTE FUNCTION catalogo.solo_insercion()`,

  `CREATE TRIGGER revision_contenido_solo_insercion
    BEFORE UPDATE OR DELETE ON catalogo.revision_contenido
    FOR EACH ROW EXECUTE FUNCTION catalogo.solo_insercion()`,

  `CREATE TRIGGER revision_contenido_sin_truncate
    BEFORE TRUNCATE ON catalogo.revision_contenido
    FOR EACH STATEMENT EXECUTE FUNCTION catalogo.solo_insercion()`,
];
