/**
 * `bun run catalogo:vencimientos`: the daily permit check (scope §3.8). Queues a warning for each
 * permit that expires within 30 days and retires published material left without a current permit.
 * Run it once a day (in Azure, a Container Apps scheduled job) against HorizonDB:
 * `CATALOGO_DATABASE_URL` and `CATALOGO_CLAVE_CIFRADO` must be set.
 */
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import { AlmacenMemoria } from "../src/almacen.ts";
import { BaseDatosAzure } from "../src/base-datos.ts";
import { CifradoLive } from "../src/cifrado.ts";
import { ContenidoRepoLive } from "../src/contenido-repo.ts";
import { FlujoContenidoLive } from "../src/flujo.ts";
import { PermisosServicio, PermisosServicioLive } from "../src/permisos.ts";

const programa = Effect.gen(function* () {
  const permisos = yield* PermisosServicio;
  const resumen = yield* permisos.revisarVencimientos();
  console.log(
    `Permisos por vencer avisados: ${resumen.avisados.length} · Materiales retirados: ${resumen.retirados.length}`,
  );
  for (const codigo of resumen.retirados) {
    console.log(`  - Retirado por permiso vencido: ${codigo}`);
  }
});

const capas = PermisosServicioLive.pipe(
  Layer.provideMerge(Layer.mergeAll(AlmacenMemoria, CifradoLive)),
  Layer.provideMerge(FlujoContenidoLive),
  Layer.provideMerge(ContenidoRepoLive),
  Layer.provideMerge(BaseDatosAzure),
);

const salida = await Effect.runPromiseExit(programa.pipe(Effect.provide(capas)));
if (Exit.isFailure(salida)) {
  console.error(Cause.pretty(salida.cause));
  process.exitCode = 1;
}
