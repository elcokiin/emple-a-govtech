/**
 * Sessions the EHS team schedules (in person, live online, self-study), the catalog content each one
 * works on, and caregiver registrations with waiting list and attendance.
 */
export const sesiones: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.sesion (
    id uuid PRIMARY KEY,
    titulo text NOT NULL CHECK (titulo <> ''),
    descripcion text NOT NULL,
    tema_codigo text NOT NULL REFERENCES catalogo.tema_especifico (codigo),
    modalidad text NOT NULL
      CHECK (modalidad IN ('presencial', 'virtual_sincronica', 'virtual_asincronica')),
    inicio timestamptz,
    fin timestamptz,
    lugar text CHECK (lugar <> ''),
    enlace text CHECK (enlace ~ '^https://'),
    cupo integer CHECK (cupo > 0),
    disponible_desde date,
    disponible_hasta date,
    estado text NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada', 'cancelada')),
    motivo_cancelacion text CHECK (motivo_cancelacion <> ''),
    creada_por uuid NOT NULL,
    creada_en timestamptz NOT NULL DEFAULT now(),
    CHECK ((estado = 'cancelada') = (motivo_cancelacion IS NOT NULL)),
    CHECK (fin > inicio),
    CHECK (disponible_hasta >= disponible_desde),
    -- Each modality has exactly its own fields.
    CHECK (CASE modalidad
      WHEN 'presencial' THEN inicio IS NOT NULL AND fin IS NOT NULL AND lugar IS NOT NULL
        AND cupo IS NOT NULL AND enlace IS NULL AND disponible_desde IS NULL AND disponible_hasta IS NULL
      WHEN 'virtual_sincronica' THEN inicio IS NOT NULL AND fin IS NOT NULL AND enlace IS NOT NULL
        AND cupo IS NOT NULL AND lugar IS NULL AND disponible_desde IS NULL AND disponible_hasta IS NULL
      ELSE disponible_desde IS NOT NULL AND disponible_hasta IS NOT NULL AND inicio IS NULL
        AND fin IS NULL AND lugar IS NULL AND enlace IS NULL AND cupo IS NULL
    END)
  )`,

  `CREATE TABLE catalogo.sesion_contenido (
    sesion_id uuid NOT NULL REFERENCES catalogo.sesion (id),
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    orden smallint NOT NULL CHECK (orden > 0),
    PRIMARY KEY (sesion_id, contenido_id),
    UNIQUE (sesion_id, orden)
  )`,

  // Only the caregiver's id (Ley 1581). The waiting line is ordered by inscrito_en.
  `CREATE TABLE catalogo.inscripcion (
    sesion_id uuid NOT NULL REFERENCES catalogo.sesion (id),
    cuidador_id uuid NOT NULL,
    estado text NOT NULL
      CHECK (estado IN ('inscrito', 'en_espera', 'cancelado', 'asistio', 'no_asistio')),
    inscrito_en timestamptz NOT NULL DEFAULT clock_timestamp(),
    actualizado_en timestamptz NOT NULL DEFAULT now(),
    asistencia_marcada_por uuid,
    PRIMARY KEY (sesion_id, cuidador_id)
  )`,

  `CREATE INDEX inscripcion_por_cuidador ON catalogo.inscripcion (cuidador_id)`,
];
