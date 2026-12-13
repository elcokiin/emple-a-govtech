/**
 * Durable WhatsApp reminder opt-in/opt-out preferences (HU-18). Replaces Cloudflare KV so every
 * Azure Container Apps revision and replica shares the same consent state in PostgreSQL.
 */
export const avisosPreferencias: ReadonlyArray<string> = [
  `CREATE TABLE IF NOT EXISTS catalogo.preferencia_avisos (
    identidad text PRIMARY KEY CHECK (identidad <> ''),
    acepta boolean NOT NULL,
    actualizado timestamptz NOT NULL
  )`,
];
