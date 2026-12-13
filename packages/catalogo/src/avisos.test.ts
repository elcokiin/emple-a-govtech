import { PreferenciaAvisos } from "@govtech/domain/avisos";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import { PreferenciasAvisosServicio, PreferenciasAvisosServicioLive } from "./avisos.ts";
import { ejecutar } from "./prueba-base.ts";

const conServicio = <A, E>(efecto: Effect.Effect<A, E, PreferenciasAvisosServicio>) =>
  ejecutar(Effect.provide(efecto, PreferenciasAvisosServicioLive));

describe("PreferenciasAvisosServicio", () => {
  it("returns none when an identity has no saved preference", async () => {
    const resultado = await conServicio(
      Effect.flatMap(PreferenciasAvisosServicio, (servicio) => servicio.obtener("+573001112233")),
    );

    expect(Option.isNone(resultado)).toBe(true);
  });

  it("persists and updates opt-in and opt-out preferences for phone and BSUID identities", async () => {
    const resultado = await conServicio(
      Effect.gen(function* () {
        const servicio = yield* PreferenciasAvisosServicio;
        const alta = new PreferenciaAvisos({
          acepta: true,
          actualizado: "2026-12-13T10:00:00.000Z",
        });
        yield* servicio.guardar("+573001112233", alta);
        const primero = yield* servicio.obtener("+573001112233");

        const baja = new PreferenciaAvisos({
          acepta: false,
          actualizado: "2026-12-13T10:05:00.000Z",
        });
        yield* servicio.guardar("+573001112233", baja);
        const actualizado = yield* servicio.obtener("+573001112233");

        yield* servicio.guardar("CO.bsuid-demo-1", alta);
        const porBsuid = yield* servicio.obtener("CO.bsuid-demo-1");

        return { primero, actualizado, porBsuid };
      }),
    );

    expect(Option.isSome(resultado.primero)).toBe(true);
    if (Option.isSome(resultado.primero)) {
      expect(resultado.primero.value.acepta).toBe(true);
      expect(resultado.primero.value.actualizado).toBe("2026-12-13T10:00:00.000Z");
    }

    expect(Option.isSome(resultado.actualizado)).toBe(true);
    if (Option.isSome(resultado.actualizado)) {
      expect(resultado.actualizado.value.acepta).toBe(false);
      expect(resultado.actualizado.value.actualizado).toBe("2026-12-13T10:05:00.000Z");
    }

    expect(Option.isSome(resultado.porBsuid)).toBe(true);
    if (Option.isSome(resultado.porBsuid)) {
      expect(resultado.porBsuid.value.acepta).toBe(true);
    }
  });
});
