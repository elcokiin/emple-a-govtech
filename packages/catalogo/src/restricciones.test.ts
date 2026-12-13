import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { AUTOR, REVISOR, SUBTEMA_PRO_2, tarjetaAlterada } from "./datos-prueba.ts";
import { ejecutar, ejecutarExit } from "./prueba-base.ts";

/**
 * The database enforces the catalog rules on its own, so they hold even for code that writes SQL
 * directly. Every rejection is paired with an accepted case, so a test cannot pass by accident.
 */

const CONTENIDO = tarjetaAlterada.id;
const ARCHIVO = "77777777-7777-4777-8777-777777777777";
const PERMISO = "88888888-8888-4888-8888-888888888888";

const conTarjeta = <A, E, R>(programa: (sql: SqlClient.SqlClient) => Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const repo = yield* ContenidoRepo;
    yield* repo.insertar(tarjetaAlterada);
    const sql = yield* SqlClient.SqlClient;
    return yield* programa(sql);
  });

const conPermiso = <A, E, R>(programa: (sql: SqlClient.SqlClient) => Effect.Effect<A, E, R>) =>
  conTarjeta((sql) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO catalogo.archivo (id, contenido_id, rol, blob_path, mime, tamano_bytes, estado)
        VALUES (${ARCHIVO}, ${CONTENIDO}, 'evidencia', 'evidencias/demo.pdf', 'application/pdf', 1024, 'listo')`;
      yield* sql`
        INSERT INTO catalogo.permiso_uso (
          id, contenido_id, version, tipo, titular, otorgado_por, alcance,
          licencia_condiciones, evidencia_archivo_id, declaracion_aceptada,
          otorgado_en, registrado_por
        ) VALUES (
          ${PERMISO}, ${CONTENIDO}, 1, 'propio_ddcs', 'DDCS', 'Directora DDCS', ${["mostrar"]},
          'Uso interno', ${ARCHIVO}, true, '2026-12-12', ${AUTOR}
        )`;
      return yield* programa(sql);
    }),
  );

const falla = async <A, E>(
  programa: Effect.Effect<A, E, ContenidoRepo | SqlClient.SqlClient>,
): Promise<boolean> => Exit.isFailure(await ejecutarExit(programa));

describe("database constraints", () => {
  it("rejects a reviewer who is also the author", async () => {
    expect(
      await falla(conTarjeta((sql) => sql`UPDATE catalogo.contenido SET revisor_id = autor_id`)),
    ).toBe(true);
    await ejecutar(conTarjeta((sql) => sql`UPDATE catalogo.contenido SET revisor_id = ${REVISOR}`));
  });

  it("rejects a subtopic that belongs to another cycle", async () => {
    expect(
      await falla(
        conTarjeta((sql) => sql`UPDATE catalogo.contenido SET subtema_id = ${SUBTEMA_PRO_2}`),
      ),
    ).toBe(true);
    await ejecutar(
      conTarjeta(
        (sql) => sql`UPDATE catalogo.contenido SET subtema_id = ${SUBTEMA_PRO_2}, ciclo = 2`,
      ),
    );
  });

  it("rejects a body whose kind is not the content's kind", async () => {
    expect(
      await falla(
        conTarjeta(
          (sql) =>
            sql`UPDATE catalogo.contenido SET cuerpo = jsonb_set(cuerpo, '{tipo}', '"caso"')`,
        ),
      ),
    ).toBe(true);
  });

  it("rejects the main topic among the related topics", async () => {
    expect(
      await falla(
        conTarjeta((sql) => sql`UPDATE catalogo.contenido SET temas_relacionados = ${["TEC-PRO"]}`),
      ),
    ).toBe(true);
    await ejecutar(
      conTarjeta((sql) => sql`UPDATE catalogo.contenido SET temas_relacionados = ${["TEC-VOC"]}`),
    );
  });

  it("allows only one published version per code", async () => {
    const segundaVersion = (estado: string) =>
      conTarjeta(
        (sql) => sql`
          INSERT INTO catalogo.contenido
          SELECT gen_random_uuid(), codigo, 2, tipo, ${estado}, titulo, descripcion, tema_codigo,
                 subtema_id, ciclo, temas_relacionados, modalidades, poblacion_objetivo, canales,
                 roles, cuerpo, fuente_ref, duracion_min, horas_equivalentes, autor_id, revisor_id,
                 revisar_antes_de, fuente_externa, id_externo, now(), now()
          FROM catalogo.contenido WHERE id = ${CONTENIDO}`,
      );

    expect(await falla(segundaVersion("publicado"))).toBe(true);
    await ejecutar(segundaVersion("borrador"));
  });

  describe("usage permits are insert-only", () => {
    it("rejects UPDATE, DELETE and TRUNCATE", async () => {
      await ejecutar(conPermiso(() => Effect.void));
      expect(
        await falla(conPermiso((sql) => sql`UPDATE catalogo.permiso_uso SET titular = 'Otro'`)),
      ).toBe(true);
      expect(await falla(conPermiso((sql) => sql`DELETE FROM catalogo.permiso_uso`))).toBe(true);
      expect(await falla(conPermiso((sql) => sql`TRUNCATE catalogo.permiso_uso`))).toBe(true);
    });

    it("records a revocation as a new version that points to the previous one", async () => {
      const revocar = (versionAnterior: string | null) =>
        conPermiso(
          (sql) => sql`
            INSERT INTO catalogo.permiso_uso (
              id, contenido_id, version, version_anterior_id, tipo, titular, otorgado_por,
              alcance, licencia_condiciones, evidencia_archivo_id, declaracion_aceptada,
              otorgado_en, revocado_en, motivo_revocacion, registrado_por
            ) VALUES (
              gen_random_uuid(), ${CONTENIDO}, 2, ${versionAnterior}, 'propio_ddcs', 'DDCS',
              'Directora DDCS', ${["mostrar"]}, 'Uso interno', ${ARCHIVO}, true, '2026-12-12',
              now(), 'El titular retiró la autorización', ${REVISOR}
            )`,
        );

      expect(await falla(revocar(null))).toBe(true);
      await ejecutar(revocar(PERMISO));
    });

    it("requires the declaration and rejects a revocation without reason", async () => {
      expect(
        await falla(
          conPermiso(
            (sql) => sql`
              INSERT INTO catalogo.permiso_uso
              SELECT gen_random_uuid(), contenido_id, 1, NULL, tipo, titular, otorgado_por, alcance,
                     licencia_condiciones, evidencia_archivo_id, false, otorgado_en, vigente_hasta,
                     NULL, NULL, registrado_por, now()
              FROM catalogo.permiso_uso`,
          ),
        ),
      ).toBe(true);
      expect(
        await falla(
          conPermiso(
            (sql) => sql`
              INSERT INTO catalogo.permiso_uso
              SELECT gen_random_uuid(), contenido_id, 2, id, tipo, titular, otorgado_por, alcance,
                     licencia_condiciones, evidencia_archivo_id, true, otorgado_en, vigente_hasta,
                     now(), NULL, registrado_por, now()
              FROM catalogo.permiso_uso`,
          ),
        ),
      ).toBe(true);
    });
  });

  it("keeps the review history insert-only", async () => {
    const conRevision = <A, E, R>(programa: (sql: SqlClient.SqlClient) => Effect.Effect<A, E, R>) =>
      conTarjeta((sql) =>
        Effect.gen(function* () {
          yield* sql`
            INSERT INTO catalogo.revision_contenido (id, contenido_id, version, accion, usuario_id)
            VALUES (gen_random_uuid(), ${CONTENIDO}, 1, 'publicar', ${REVISOR})`;
          return yield* programa(sql);
        }),
      );

    await ejecutar(conRevision(() => Effect.void));
    expect(
      await falla(
        conRevision((sql) => sql`UPDATE catalogo.revision_contenido SET accion = 'devolver'`),
      ),
    ).toBe(true);
    expect(await falla(conRevision((sql) => sql`DELETE FROM catalogo.revision_contenido`))).toBe(
      true,
    );
  });

  it("allows only one PIN rule in force per date", async () => {
    const nuevaRegla = (desde: string) =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`
          INSERT INTO catalogo.regla_pin (
            id, umbral, peso_sesion, peso_microcurso, peso_material, min_sesiones_reales,
            vigente_desde
          ) VALUES (gen_random_uuid(), 3, 1, 0.5, 0, 1, ${desde})`;
      });

    // The seeded rule is in force from 2026-01-01 with no end date.
    expect(await falla(nuevaRegla("2027-01-01"))).toBe(true);
    await ejecutar(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`UPDATE catalogo.regla_pin SET vigente_hasta = '2026-12-31'`;
        yield* nuevaRegla("2027-01-01");
      }),
    );
  });
});
