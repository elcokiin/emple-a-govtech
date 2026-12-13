/**
 * Badges earned on the learning route (never taken back) and "Cuéntame" entries. Entries keep the
 * caregiver's id only so they can read their own; the EHS team's views never return it.
 */
export const rutaCuentame: ReadonlyArray<string> = [
  `CREATE TABLE catalogo.insignia_obtenida (
    cuidador_id uuid NOT NULL,
    codigo text NOT NULL CHECK (codigo <> ''),
    obtenida_en timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (cuidador_id, codigo)
  )`,

  `CREATE TABLE catalogo.cuentame (
    id uuid PRIMARY KEY,
    cuidador_id uuid NOT NULL,
    tipo text NOT NULL CHECK (tipo IN ('sensacion', 'mejora', 'situacion')),
    entrada jsonb NOT NULL CHECK (entrada ->> 'tipo' = tipo),
    recibido_en timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE INDEX cuentame_por_cuidador ON catalogo.cuentame (cuidador_id, recibido_en)`,
];
