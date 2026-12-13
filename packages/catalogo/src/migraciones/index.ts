import * as Effect from "effect/Effect";
import * as Migrator from "effect/sql/Migrator";
import * as SqlClient from "effect/sql/SqlClient";
import { matriz } from "./0001_matriz.ts";
import { contenido } from "./0002_contenido.ts";
import { registro } from "./0003_registro.ts";
import { progresoPinOutbox } from "./0004_progreso_pin_outbox.ts";
import { sesiones } from "./0005_sesiones.ts";
import { rutaCuentame } from "./0006_ruta_cuentame.ts";
import { lideres } from "./0007_lideres.ts";
import { catarsis } from "./0008_catarsis.ts";
import { personalizacionEntidad } from "./0009_personalizacion_entidad.ts";
import { juez } from "./0010_juez.ts";
import { avisosPreferencias } from "./0011_avisos_preferencias.ts";
import { catarsisEntradas } from "./0012_catarsis_entradas.ts";
import { catarsisConsentimientoYConsultas } from "./0013_catarsis_consentimiento_y_consultas.ts";

/** Runs the statements of one migration in order. Postgres prepares one statement per call. */
const ejecutar = (sentencias: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    for (const sentencia of sentencias) {
      yield* sql.unsafe(sentencia);
    }
  });

/**
 * Catalog migrations, in order. Never edit one that already ran in a shared database: add a new
 * one. The same list runs on PGlite (local and tests) and on HorizonDB (Azure).
 */
const cargador = Migrator.fromRecord({
  "1_matriz": ejecutar(matriz),
  "2_contenido": ejecutar(contenido),
  "3_registro": ejecutar(registro),
  "4_progreso_pin_outbox": ejecutar(progresoPinOutbox),
  "5_sesiones": ejecutar(sesiones),
  "6_ruta_cuentame": ejecutar(rutaCuentame),
  "7_lideres": ejecutar(lideres),
  "8_catarsis": ejecutar(catarsis),
  "9_personalizacion_entidad": ejecutar(personalizacionEntidad),
  "10_juez": ejecutar(juez),
  "11_avisos_preferencias": ejecutar(avisosPreferencias),
  "12_catarsis_entradas": ejecutar(catarsisEntradas),
  "13_catarsis_consentimiento_y_consultas": ejecutar(catarsisConsentimientoYConsultas),
});

/** Applies the pending catalog migrations. Returns the ones it ran. */
export const migrar = Migrator.make({})({ loader: cargador, table: "catalogo_migraciones" });
