/**
 * Caregiver progress, PIN weights and the event outbox (scope §4, §5.2, §6.6).
 */
export const progresoPinOutbox: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.progreso_contenido (
    cuidador_id uuid NOT NULL,
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    porcentaje smallint NOT NULL CHECK (porcentaje BETWEEN 0 AND 100),
    estado text NOT NULL CHECK (estado IN ('iniciado', 'completado')),
    segundos_vistos integer NOT NULL DEFAULT 0 CHECK (segundos_vistos >= 0),
    ultima_posicion integer NOT NULL DEFAULT 0 CHECK (ultima_posicion >= 0),
    puntaje double precision,
    completado_en timestamptz,
    actualizado_en timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (cuidador_id, contenido_id),
    CHECK ((estado = 'completado') = (completado_en IS NOT NULL))
  )`,

  // One row per progress report the PWA sent; the primary key makes offline re-sync idempotent.
  `CREATE TABLE catalogo.avance_recibido (
    client_id uuid PRIMARY KEY,
    cuidador_id uuid NOT NULL,
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    recibido_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE catalogo.regla_pin (
    id uuid PRIMARY KEY,
    umbral double precision NOT NULL CHECK (umbral > 0),
    peso_sesion double precision NOT NULL CHECK (peso_sesion >= 0),
    peso_microcurso double precision NOT NULL CHECK (peso_microcurso >= 0),
    peso_material double precision NOT NULL CHECK (peso_material >= 0),
    min_sesiones_reales integer NOT NULL CHECK (min_sesiones_reales >= 0),
    tope_microcursos double precision CHECK (tope_microcursos >= 0),
    vigente_desde date NOT NULL,
    vigente_hasta date CHECK (vigente_hasta >= vigente_desde),
    aprobado_por uuid,
    creado_en timestamptz NOT NULL DEFAULT now()
  )`,

  // Only one rule in force per date. An exclusion constraint would need btree_gist, which PGlite
  // lacks, so a trigger checks the overlap and locks the table to serialize concurrent writes.
  `CREATE FUNCTION catalogo.regla_pin_sin_solape() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    LOCK TABLE catalogo.regla_pin IN SHARE ROW EXCLUSIVE MODE;
    IF EXISTS (
      SELECT 1 FROM catalogo.regla_pin r
      WHERE r.id <> NEW.id
        AND daterange(r.vigente_desde, r.vigente_hasta, '[]')
            && daterange(NEW.vigente_desde, NEW.vigente_hasta, '[]')
    ) THEN
      RAISE EXCEPTION 'Ya hay una regla del PIN vigente en esas fechas'
        USING ERRCODE = 'exclusion_violation';
    END IF;
    RETURN NEW;
  END
  $$`,

  `CREATE TRIGGER regla_pin_sin_solape
    BEFORE INSERT OR UPDATE ON catalogo.regla_pin
    FOR EACH ROW EXECUTE FUNCTION catalogo.regla_pin_sin_solape()`,

  `CREATE TABLE catalogo.outbox (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo text NOT NULL CHECK (tipo <> ''),
    carga jsonb NOT NULL,
    creado_en timestamptz NOT NULL DEFAULT now(),
    publicado_en timestamptz
  )`,

  `CREATE INDEX outbox_pendientes ON catalogo.outbox (creado_en) WHERE publicado_en IS NULL`,
];
