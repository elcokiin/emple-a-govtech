/**
 * Versioned content (scope §4). Columns shared by every kind are relational, so they can be
 * filtered and constrained; the kind-specific body is `jsonb`, validated by the `Contenido` schema
 * at the boundary. Competencies and course lessons get their own tables because other rows point
 * to them (radar, "a lesson only points to published content").
 */
export const contenido: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.contenido (
    id uuid PRIMARY KEY,
    codigo text NOT NULL CHECK (codigo ~ '^[A-Z]+(-[0-9A-Z]+(\\.[0-9]+)*)+$'),
    version integer NOT NULL CHECK (version >= 1),
    tipo text NOT NULL CHECK (tipo IN (
      'protocolo', 'caso', 'tarjeta', 'curso',
      'video', 'presentacion', 'documento', 'imagen', 'audio', 'enlace'
    )),
    estado text NOT NULL CHECK (estado IN ('borrador', 'revision', 'publicado', 'retirado')),
    titulo text NOT NULL CHECK (titulo <> ''),
    descripcion text NOT NULL DEFAULT '',
    tema_codigo text NOT NULL REFERENCES catalogo.tema_especifico (codigo),
    subtema_id uuid,
    ciclo smallint NOT NULL CHECK (ciclo BETWEEN 1 AND 3),
    temas_relacionados text[] NOT NULL DEFAULT '{}' CHECK (
      cardinality(temas_relacionados) <= 2 AND NOT (tema_codigo = ANY (temas_relacionados))
    ),
    modalidades text[] NOT NULL CHECK (cardinality(modalidades) > 0),
    poblacion_objetivo text NOT NULL CHECK (poblacion_objetivo <> ''),
    canales text[] NOT NULL DEFAULT '{}',
    roles text[] NOT NULL DEFAULT '{}',
    cuerpo jsonb NOT NULL CHECK (cuerpo ->> 'tipo' = tipo),
    fuente_ref text NOT NULL CHECK (fuente_ref <> ''),
    duracion_min integer NOT NULL CHECK (duracion_min >= 0),
    horas_equivalentes double precision CHECK (horas_equivalentes >= 0),
    autor_id uuid NOT NULL,
    revisor_id uuid CHECK (revisor_id <> autor_id),
    revisar_antes_de date,
    fuente_externa text NOT NULL DEFAULT 'RUTA' CHECK (fuente_externa IN ('RUTA', 'AULA')),
    id_externo text,
    creado_en timestamptz NOT NULL DEFAULT now(),
    actualizado_en timestamptz NOT NULL DEFAULT now(),
    UNIQUE (codigo, version),
    FOREIGN KEY (subtema_id, tema_codigo, ciclo)
      REFERENCES catalogo.subtema (id, tema_codigo, ciclo)
  )`,

  `CREATE UNIQUE INDEX contenido_un_publicado_por_codigo
    ON catalogo.contenido (codigo) WHERE estado = 'publicado'`,

  `CREATE INDEX contenido_publicado_por_tema
    ON catalogo.contenido (tema_codigo, ciclo) WHERE estado = 'publicado'`,

  `CREATE TABLE catalogo.contenido_competencia (
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id) ON DELETE CASCADE,
    competencia text NOT NULL REFERENCES catalogo.competencia (codigo),
    peso double precision NOT NULL CHECK (peso > 0 AND peso <= 1),
    PRIMARY KEY (contenido_id, competencia)
  )`,

  `CREATE TABLE catalogo.curso_leccion (
    curso_id uuid NOT NULL REFERENCES catalogo.contenido (id) ON DELETE CASCADE,
    orden integer NOT NULL CHECK (orden >= 1),
    titulo text NOT NULL CHECK (titulo <> ''),
    contenido_id uuid NOT NULL REFERENCES catalogo.contenido (id),
    obligatoria boolean NOT NULL DEFAULT true,
    PRIMARY KEY (curso_id, orden),
    CHECK (curso_id <> contenido_id)
  )`,
  // One row per version, already shaped like the Contenido schema, so repositories decode a
  // single column with the contract instead of re-assembling it in code.
  `CREATE VIEW catalogo.contenido_documento AS
  SELECT
    c.id, c.codigo, c.version, c.tipo, c.estado, c.tema_codigo, t.eje_codigo, c.subtema_id,
    c.ciclo, c.temas_relacionados, c.modalidades, c.canales,
    jsonb_build_object(
      'id', c.id,
      'codigo', c.codigo,
      'version', c.version,
      'estado', c.estado,
      'titulo', c.titulo,
      'descripcion', c.descripcion,
      'clasificacion', jsonb_build_object(
        'tema', c.tema_codigo,
        'subtemaId', c.subtema_id,
        'ciclo', c.ciclo,
        'temasRelacionados', to_jsonb(c.temas_relacionados),
        'competencias', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object('competencia', cc.competencia, 'peso', cc.peso)
            ORDER BY cc.competencia
          )
          FROM catalogo.contenido_competencia cc WHERE cc.contenido_id = c.id
        ), '[]'::jsonb),
        'modalidades', to_jsonb(c.modalidades),
        'poblacionObjetivo', c.poblacion_objetivo,
        'canales', to_jsonb(c.canales),
        'roles', to_jsonb(c.roles)
      ),
      'cuerpo', CASE WHEN c.tipo = 'curso' THEN c.cuerpo || jsonb_build_object(
        'lecciones', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'orden', l.orden, 'titulo', l.titulo,
              'contenidoId', l.contenido_id, 'obligatoria', l.obligatoria
            )
            ORDER BY l.orden
          )
          FROM catalogo.curso_leccion l WHERE l.curso_id = c.id
        ), '[]'::jsonb)
      ) ELSE c.cuerpo END,
      'fuenteRef', c.fuente_ref,
      'duracionMin', c.duracion_min,
      'horasEquivalentes', c.horas_equivalentes,
      'autorId', c.autor_id,
      'revisorId', c.revisor_id,
      'revisarAntesDe', to_char(c.revisar_antes_de, 'YYYY-MM-DD'),
      'fuenteExterna', c.fuente_externa,
      'idExterno', c.id_externo,
      'actualizadoEn', to_char(c.actualizado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) AS documento
  FROM catalogo.contenido c
  JOIN catalogo.tema_especifico t ON t.codigo = c.tema_codigo`,
];
