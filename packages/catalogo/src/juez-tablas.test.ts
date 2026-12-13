import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ejecutar, ejecutarExit } from "./prueba-base.ts";

/**
 * Migration 10: the tables where the judge's output is stored. Every rejection is paired with an
 * accepted case, so a test cannot pass by accident.
 */

const INTENTO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const JUICIO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const RESULTADO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const COLA = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ETIQUETA = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

type Valores = Readonly<Record<string, string>>;

/** Builds an INSERT from a valid base row plus overrides (values are SQL literals). */
const insertar = (tabla: string, base: Valores, cambios: Valores = {}) => {
  const fila = { ...base, ...cambios };
  const columnas = Object.keys(fila).join(", ");
  const valores = Object.values(fila).join(", ");
  return `INSERT INTO catalogo.${tabla} (${columnas}) VALUES (${valores})`;
};

const juicioBase = {
  id: `'${JUICIO}'`,
  intento_id: `'${INTENTO}'`,
  usuario_id: "'usuario-1'",
  origen: "'jev'",
  modelo: "'modelo-x'",
  version_preguntas: "'v1'",
  reconoce: "'si'",
  responde: "'si'",
  explica_motivo: "'dudoso'",
  da_opcion: "'no'",
  siguiente_paso: "2",
  termino_sin_explicar: "'no'",
  reaccion_tenso: "'acoge'",
  comprueba_dudas: "'si'",
  irrespeto: "'no'",
  dato_sin_respaldo: "'no'",
  cumplio_protocolo: "'si'",
  cometio_error: "'no'",
  hubo_negativa: "true",
  hubo_tenso: "false",
  protocolo_id: "'C14'",
  alertas: `'["manipulacion"]'`,
} satisfies Valores;

const resultadoBase = {
  id: `'${RESULTADO}'`,
  intento_id: `'${INTENTO}'`,
  usuario_id: "'usuario-1'",
  juicio_id: `'${JUICIO}'`,
  modo: "'normal'",
  fortaleza: "'reconoce'",
  mejoras: `'[{"clave":"trato","citaManual":false}]'`,
  avisos: `'["datosPersonales"]'`,
  version_textos: "'t1'",
} satisfies Valores;

const colaBase = {
  id: `'${COLA}'`,
  resultado_id: `'${RESULTADO}'`,
  intento_id: `'${INTENTO}'`,
  entidad_codigo: "'SG'",
  prioridad_sugerida: "'media'",
  motivo_prioridad: "'revision dudosa'",
} satisfies Valores;

const etiquetaBase = {
  id: `'${ETIQUETA}'`,
  juicio_id: `'${JUICIO}'`,
  campo: "'reconoce'",
  valor: "'no'",
  etiquetado_por: "'mentora-1'",
} satisfies Valores;

const sentencia = (texto: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    return yield* sql.unsafe(texto);
  });

/** Runs the statements in order inside one fresh database. */
const correr = (...textos: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    for (const texto of textos) {
      yield* sentencia(texto);
    }
  });

const falla = async (...textos: ReadonlyArray<string>): Promise<boolean> =>
  Exit.isFailure(await ejecutarExit(correr(...textos)));

const juicio = (cambios: Valores = {}) => insertar("juicio_practica", juicioBase, cambios);
const resultado = (cambios: Valores = {}) => insertar("resultado_practica", resultadoBase, cambios);
const cola = (cambios: Valores = {}) => insertar("cola_mentora", colaBase, cambios);
const etiqueta = (cambios: Valores = {}) => insertar("etiqueta_calibracion", etiquetaBase, cambios);

describe("migration 10: judge tables", () => {
  it("is registered and a second run applies nothing", async () => {
    const aplicadas = await ejecutar(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        return yield* sql<{ readonly name: string }>`
          SELECT name FROM catalogo_migraciones WHERE migration_id = 10`;
      }),
    );

    expect(aplicadas.map((fila) => fila.name)).toEqual(["juez"]);
  });

  it("accepts a valid judgment, result, queue item and label", async () => {
    await ejecutar(correr(juicio(), resultado(), cola(), etiqueta()));
  });

  it("accepts a judgment without model, protocol or tense reaction", async () => {
    await ejecutar(
      correr(juicio({ modelo: "NULL", protocolo_id: "NULL", reaccion_tenso: "NULL" })),
    );
  });

  it("rejects an out-of-range judgment field, paired with a valid one", async () => {
    expect(await falla(juicio({ reconoce: "'quizas'" }))).toBe(true);
    expect(await falla(juicio({ reaccion_tenso: "'grita'" }))).toBe(true);
    await ejecutar(correr(juicio({ reconoce: "'dudoso'", reaccion_tenso: "'discute'" })));
  });

  it("rejects siguientePaso outside 0 to 3", async () => {
    expect(await falla(juicio({ siguiente_paso: "4" }))).toBe(true);
    expect(await falla(juicio({ siguiente_paso: "-1" }))).toBe(true);
    await ejecutar(correr(juicio({ siguiente_paso: "3" })));
  });

  it("rejects an invalid origin, empty model and bad alerts", async () => {
    expect(await falla(juicio({ origen: "'bot'" }))).toBe(true);
    expect(await falla(juicio({ modelo: "''" }))).toBe(true);
    expect(await falla(juicio({ usuario_id: "''" }))).toBe(true);
    expect(await falla(juicio({ alertas: `'{}'` }))).toBe(true);
    expect(await falla(juicio({ alertas: `'["otra"]'` }))).toBe(true);
    await ejecutar(correr(juicio({ origen: "'humano'", alertas: "'[]'" })));
  });

  it("rejects more than two improvements", async () => {
    const tres = `'[{"clave":"trato"},{"clave":"reconoce"},{"clave":"escucha"}]'`;
    const dos = `'[{"clave":"trato"},{"clave":"reconoce"}]'`;
    expect(await falla(juicio(), resultado({ mejoras: tres }))).toBe(true);
    await ejecutar(correr(juicio(), resultado({ mejoras: dos })));
  });

  it("rejects a normal result without a judgment but accepts juezNoDisponible without one", async () => {
    const sinJuicio = { juicio_id: "NULL", fortaleza: "NULL", mejoras: "'[]'" };
    expect(await falla(resultado({ ...sinJuicio, modo: "'normal'" }))).toBe(true);
    await ejecutar(correr(resultado({ ...sinJuicio, modo: "'juezNoDisponible'" })));
  });

  it("rejects a strength or improvements outside the normal mode", async () => {
    const base = { modo: "'practicaCorta'" };
    expect(await falla(juicio(), resultado({ ...base, mejoras: "'[]'" }))).toBe(true);
    expect(await falla(juicio(), resultado({ ...base, fortaleza: "NULL" }))).toBe(true);
    await ejecutar(correr(juicio(), resultado({ ...base, fortaleza: "NULL", mejoras: "'[]'" })));
  });

  it("rejects notices in fixed-text mode, unknown notices and unknown strengths", async () => {
    const fijo = { modo: "'textoFijo'", fortaleza: "NULL", mejoras: "'[]'" };
    expect(await falla(juicio(), resultado({ ...fijo }))).toBe(true);
    expect(await falla(juicio(), resultado({ avisos: `'["otro"]'` }))).toBe(true);
    expect(await falla(juicio(), resultado({ fortaleza: "'trato'" }))).toBe(true);
    await ejecutar(correr(juicio(), resultado({ ...fijo, avisos: "'[]'" })));
  });

  it("rejects a second result for the same attempt and text version", async () => {
    const otro = { id: "'11111111-1111-4111-8111-111111111111'" };
    expect(await falla(juicio(), resultado(), resultado(otro))).toBe(true);
    await ejecutar(correr(juicio(), resultado(), resultado({ ...otro, version_textos: "'t2'" })));
  });

  it("rejects a result that points to a missing judgment", async () => {
    expect(await falla(resultado())).toBe(true);
    await ejecutar(correr(juicio(), resultado()));
  });

  it("rejects UPDATE, DELETE and TRUNCATE on the insert-only tables", async () => {
    const datos = [juicio(), resultado(), etiqueta()];
    const bloqueos = [
      "UPDATE catalogo.juicio_practica SET usuario_id = 'otro'",
      "DELETE FROM catalogo.juicio_practica",
      "TRUNCATE catalogo.juicio_practica",
      "UPDATE catalogo.resultado_practica SET modo = 'normal'",
      "DELETE FROM catalogo.resultado_practica",
      "TRUNCATE catalogo.resultado_practica",
      "UPDATE catalogo.etiqueta_calibracion SET valor = 'si'",
      "DELETE FROM catalogo.etiqueta_calibracion",
      "TRUNCATE catalogo.etiqueta_calibracion",
    ];
    for (const bloqueo of bloqueos) {
      expect(await falla(...datos, bloqueo)).toBe(true);
    }
    await ejecutar(correr(...datos, "SELECT count(*) FROM catalogo.juicio_practica"));
  });

  it("rejects a mentor review closed without a reviewer or reopened", async () => {
    const previo = [juicio(), resultado(), cola()];
    const cerrar = `UPDATE catalogo.cola_mentora
      SET estado = 'revisada', revisada_por = 'mentora-1', revisada_en = now()`;
    expect(await falla(cola({ estado: "'revisada'" }))).toBe(true);
    expect(await falla(...previo, "UPDATE catalogo.cola_mentora SET estado = 'revisada'")).toBe(
      true,
    );
    expect(await falla(...previo, "UPDATE catalogo.cola_mentora SET estado = 'aprobada'")).toBe(
      true,
    );
    expect(
      await falla(...previo, cerrar, "UPDATE catalogo.cola_mentora SET estado = 'pendiente'"),
    ).toBe(true);
    expect(
      await falla(
        ...previo,
        cerrar,
        `UPDATE catalogo.cola_mentora
          SET estado = 'pendiente', revisada_por = NULL, revisada_en = NULL`,
      ),
    ).toBe(true);
    await ejecutar(correr(...previo, cerrar));
  });

  it("only lets the review columns change in the queue", async () => {
    const previo = [juicio(), resultado(), cola()];
    expect(
      await falla(...previo, `UPDATE catalogo.cola_mentora SET resultado_id = '${INTENTO}'`),
    ).toBe(true);
    expect(
      await falla(...previo, "UPDATE catalogo.cola_mentora SET prioridad_sugerida = 'alta'"),
    ).toBe(true);
    expect(await falla(...previo, "DELETE FROM catalogo.cola_mentora")).toBe(true);
    expect(await falla(...previo, "TRUNCATE catalogo.cola_mentora")).toBe(true);
    await ejecutar(
      correr(...previo, "UPDATE catalogo.cola_mentora SET comentario_mentora = 'Buen trabajo'"),
    );
  });

  it("rejects a queue item with an unknown priority, entity or a second item per result", async () => {
    const previo = [juicio(), resultado()];
    const otro = { id: "'22222222-2222-4222-8222-222222222222'" };
    expect(await falla(...previo, cola({ prioridad_sugerida: "'urgente'" }))).toBe(true);
    expect(await falla(...previo, cola({ entidad_codigo: "'ZZ'" }))).toBe(true);
    expect(await falla(...previo, cola(), cola(otro))).toBe(true);
    await ejecutar(correr(...previo, cola({ entidad_codigo: "NULL", motivo_prioridad: "NULL" })));
  });

  it("rejects a duplicate label and unknown fields, accepts another labeler", async () => {
    const previo = [juicio()];
    const otra = { id: "'33333333-3333-4333-8333-333333333333'" };
    expect(await falla(...previo, etiqueta(), etiqueta(otra))).toBe(true);
    expect(await falla(...previo, etiqueta({ campo: "'otro'" }))).toBe(true);
    expect(await falla(...previo, etiqueta({ valor: "''" }))).toBe(true);
    await ejecutar(
      correr(...previo, etiqueta(), etiqueta({ ...otra, etiquetado_por: "'mentora-2'" })),
    );
  });
});
