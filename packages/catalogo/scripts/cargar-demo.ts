/**
 * Loads the demo sessions, learning route and Catarsis entries ("datos de demostración") into the
 * shared database, for the demo `servidor` account. Everyone connected sees them. Run once, from
 * the repository root, after the app created the test accounts:
 *
 *   bun --env-file=.env packages/catalogo/scripts/cargar-demo.ts
 *
 * Sessions and route are skipped if the database already has sessions; the leaders' data if any
 * entity already has members.
 */
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import { AlmacenLive } from "../src/almacen.ts";
import { BaseDatosAzure } from "../src/base-datos.ts";
import { ContenidoRepoLive } from "../src/contenido-repo.ts";
import { LiderServicioLive } from "../src/lider.ts";
import { sembrarLideresDemo } from "../src/lideres-demo.ts";
import { sembrarRutaDemo } from "../src/ruta-demo.ts";
import { sembrarSesionesDemo } from "../src/sesiones-demo.ts";
import { SesionesServicioLive } from "../src/sesiones.ts";

if ((process.env["CATALOGO_DATABASE_URL"] ?? "") === "") {
  console.error("Falta CATALOGO_DATABASE_URL en .env.");
  process.exit(1);
}

const programa = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const cuentas = yield* sql<{ readonly id: string; readonly email: string }>`
    SELECT id, email FROM "user" WHERE email LIKE '%@bogota.gov.co'`;
  const idDe = (correo: string) => cuentas.find((cuenta) => cuenta.email === correo)?.id;
  const cuidador = idDe("servidor@bogota.gov.co");
  if (cuidador === undefined) {
    return yield* Effect.die(
      new Error("No existen las cuentas de prueba. Inicia la app una vez contra esta base."),
    );
  }
  const sesiones = yield* sql`SELECT 1 FROM catalogo.sesion LIMIT 1`;
  if (sesiones.length > 0) {
    console.log("Ya hay sesiones: no se cargaron sesiones, ruta ni Catarsis.");
  } else {
    yield* sql.withTransaction(
      Effect.andThen(sembrarSesionesDemo(cuidador), sembrarRutaDemo(cuidador)),
    );
    console.log("Sesiones, ruta y Catarsis de demostración cargados.");
  }
  const lider = idDe("lider@bogota.gov.co");
  if (lider === undefined) {
    console.log("No existe la cuenta del líder: inicia la app una vez con esta versión.");
    return;
  }
  const servidores = cuentas
    .filter((cuenta) => /^servidor\d*@/u.test(cuenta.email))
    .map((cuenta) => cuenta.id);
  const cargados = yield* sql.withTransaction(sembrarLideresDemo(lider, servidores, false));
  console.log(
    cargados
      ? "Datos del líder cargados: entidad y contenido habilitado."
      : "Ya hay miembros en las entidades: no se cargaron los datos del líder.",
  );
});

const salida = await Effect.runPromiseExit(
  programa.pipe(
    Effect.provide(
      Layer.mergeAll(SesionesServicioLive, LiderServicioLive).pipe(
        Layer.provideMerge(Layer.mergeAll(ContenidoRepoLive, AlmacenLive)),
        Layer.provideMerge(BaseDatosAzure),
      ),
    ),
  ),
);

if (Exit.isFailure(salida)) {
  console.error(Cause.pretty(salida.cause));
  process.exitCode = 1;
}
