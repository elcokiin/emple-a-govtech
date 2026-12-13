/**
 * Entity leaders: the district entities, which entity each user belongs to, the published content
 * the EHS team enables for leaders, and the approval of the sessions leaders schedule.
 */
export const lideres: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.entidad (
    codigo text PRIMARY KEY CHECK (codigo ~ '^[A-Z]{2,10}$'),
    nombre text NOT NULL CHECK (nombre <> '')
  )`,

  `INSERT INTO catalogo.entidad (codigo, nombre) VALUES
    ('SG', 'Secretaría General'),
    ('SDM', 'Secretaría Distrital de Movilidad'),
    ('SDS', 'Secretaría Distrital de Salud'),
    ('SDH', 'Secretaría Distrital de Hacienda')`,

  // Better Auth user ids; there is no foreign key because those tables live outside the catalog.
  `CREATE TABLE catalogo.miembro_entidad (
    usuario_id text PRIMARY KEY CHECK (usuario_id <> ''),
    entidad_codigo text NOT NULL REFERENCES catalogo.entidad (codigo),
    asignado_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE INDEX miembro_por_entidad ON catalogo.miembro_entidad (entidad_codigo)`,

  `CREATE TABLE catalogo.contenido_lider (
    contenido_id uuid PRIMARY KEY REFERENCES catalogo.contenido (id),
    habilitado_por text NOT NULL,
    habilitado_en timestamptz NOT NULL DEFAULT now()
  )`,

  `ALTER TABLE catalogo.sesion
    ADD COLUMN entidad_codigo text REFERENCES catalogo.entidad (codigo),
    ADD COLUMN motivo_rechazo text CHECK (motivo_rechazo <> ''),
    ADD COLUMN revisada_por text`,

  `ALTER TABLE catalogo.sesion DROP CONSTRAINT sesion_estado_check`,

  `ALTER TABLE catalogo.sesion ADD CONSTRAINT sesion_estado_check
    CHECK (estado IN ('programada', 'pendiente', 'rechazada', 'cancelada'))`,

  `ALTER TABLE catalogo.sesion ADD CONSTRAINT sesion_rechazo_con_motivo
    CHECK ((estado = 'rechazada') = (motivo_rechazo IS NOT NULL))`,

  `CREATE INDEX sesion_por_entidad ON catalogo.sesion (entidad_codigo)`,
];
