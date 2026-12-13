/**
 * Standardizes the written catharsis entries table under the unified Catarsis concept
 * (renaming legacy `catalogo.cuentame` and its index without modifying historical migrations).
 */
export const catarsisEntradas: ReadonlyArray<string> = [
  `ALTER TABLE catalogo.cuentame RENAME TO catarsis_entrada`,
  `ALTER INDEX catalogo.cuentame_por_cuidador RENAME TO catarsis_entrada_por_cuidador`,
];
