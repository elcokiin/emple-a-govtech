/**
 * Yearly thematic matrix (scope §3.1) and the 8 competencies. Everything lives in the `catalogo`
 * schema so it does not collide with other tables in the shared database.
 */
export const matriz: ReadonlyArray<string> = [
  `CREATE SCHEMA IF NOT EXISTS catalogo`,

  `CREATE TABLE catalogo.eje_tematico (
    codigo text PRIMARY KEY CHECK (codigo IN ('TEC', 'SOC', 'EST')),
    nombre text NOT NULL CHECK (nombre <> ''),
    orden integer NOT NULL
  )`,

  `CREATE TABLE catalogo.tema_especifico (
    codigo text PRIMARY KEY CHECK (codigo ~ '^[A-Z]{3}-[A-Z]{3}$'),
    eje_codigo text NOT NULL REFERENCES catalogo.eje_tematico (codigo),
    nombre text NOT NULL CHECK (nombre <> ''),
    poblacion_objetivo text NOT NULL CHECK (poblacion_objetivo <> ''),
    modalidades text[] NOT NULL CHECK (
      cardinality(modalidades) > 0
      AND modalidades <@ ARRAY['presencial', 'virtual_sincronica', 'virtual_asincronica']
    ),
    anio_matriz integer NOT NULL CHECK (anio_matriz >= 2026)
  )`,

  `CREATE TABLE catalogo.subtema (
    id uuid PRIMARY KEY,
    tema_codigo text NOT NULL REFERENCES catalogo.tema_especifico (codigo),
    ciclo smallint NOT NULL CHECK (ciclo BETWEEN 1 AND 3),
    nombre text NOT NULL CHECK (nombre <> ''),
    UNIQUE (tema_codigo, ciclo, nombre),
    UNIQUE (id, tema_codigo, ciclo)
  )`,

  `CREATE TABLE catalogo.competencia (
    codigo text PRIMARY KEY,
    nombre text NOT NULL CHECK (nombre <> '')
  )`,
];
