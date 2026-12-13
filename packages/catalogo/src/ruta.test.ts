import {
  AvanceContenido,
  NuevaEntradaCatarsis,
  RolNoAutorizado,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { protocoloMayores, tarjetaAlterada } from "./datos-prueba.ts";
import { ProgresoServicio } from "./progreso.ts";
import { ejecutar } from "./prueba-base.ts";
import { RutaServicio } from "./ruta.ts";

const ANA = "e0000000-0000-4000-8000-0000000000c1";
const EQUIPO = new UsuarioCatalogo({
  id: "e0000000-0000-4000-8000-0000000000e1",
  roles: ["revisor"],
});
const CUIDADOR = new UsuarioCatalogo({ id: ANA, roles: ["cuidador"] });

const avance = (contenidoId: string) =>
  new AvanceContenido({
    clientId: crypto.randomUUID(),
    contenidoId,
    porcentaje: 100,
    ultimaPosicion: 0,
    segundosVistos: 30,
  });

const conContenido = Effect.gen(function* () {
  const repo = yield* ContenidoRepo;
  yield* repo.insertar(tarjetaAlterada);
  yield* repo.insertar(protocoloMayores);
});

const entradaCatarsis = Schema.decodeUnknownSync(NuevaEntradaCatarsis);

const eventos = (tipo: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const filas = yield* sql<{ readonly n: number }>`
      SELECT count(*)::int AS n FROM catalogo.outbox WHERE tipo = ${tipo}`;
    return filas[0]?.n ?? 0;
  });

describe("RutaServicio", () => {
  it("starts with an empty map that suggests the first stop with content", async () => {
    const ruta = await ejecutar(
      Effect.gen(function* () {
        yield* conContenido;
        return yield* (yield* RutaServicio).ruta(ANA);
      }),
    );

    expect(ruta.niveles.map((nivel) => nivel.paradas.length)).toEqual([8, 8, 8]);
    expect(ruta.actividades).toBe(0);
    expect(ruta.racha.dias).toBe(0);
    expect(ruta.pin).toMatchObject({
      puntos: 0,
      umbral: 3,
      porcentaje: 0,
      sesionesAsistidas: 0,
      minSesionesReales: 1,
      microcursosCompletados: 0,
      alcanzado: false,
    });
    // P-1.9 is TEC-PRO cycle 2, the first stop that has content.
    expect(ruta.siguiente).toMatchObject({ tema: "TEC-PRO", ciclo: 2 });
    expect(ruta.insignias.every((insignia) => insignia.obtenidaEn === null)).toBe(true);
  });

  it("fills a stop with finished content, starts the streak and awards badges once", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* conContenido;
        const progreso = yield* ProgresoServicio;
        const rutas = yield* RutaServicio;
        yield* progreso.registrarAvances(ANA, [avance(protocoloMayores.id)]);
        const primera = yield* rutas.ruta(ANA);
        const segunda = yield* rutas.ruta(ANA);
        return { primera, segunda, eventos: yield* eventos("InsigniaObtenida") };
      }),
    );
    const parada = resultado.primera.niveles[1]?.paradas.find((item) => item.tema === "TEC-PRO");
    const nuevas = (ruta: typeof resultado.primera) =>
      ruta.insignias.filter((insignia) => insignia.nueva).map((insignia) => insignia.codigo);

    expect(parada).toMatchObject({ estado: "completada", actividades: 1, meta: 1 });
    expect(resultado.primera.racha).toMatchObject({ dias: 1, activaHoy: true });
    // The only content of cycle 2 in this database is done, so cycle 2 is complete too.
    expect(nuevas(resultado.primera)).toEqual(["primer-paso", "habilidad-tecnica", "ciclo-2"]);
    expect(nuevas(resultado.segunda)).toEqual([]);
    expect(resultado.eventos).toBe(3);
    expect(resultado.segunda.siguiente).toMatchObject({ tema: "TEC-PRO", ciclo: 3 });
  });

  it("lists a stop's content with what the caregiver finished", async () => {
    const detalle = await ejecutar(
      Effect.gen(function* () {
        yield* conContenido;
        yield* (yield* ProgresoServicio).registrarAvances(ANA, [avance(protocoloMayores.id)]);
        return yield* (yield* RutaServicio).parada("TEC-PRO", 2, ANA);
      }),
    );

    expect(detalle.parada.estado).toBe("completada");
    expect(detalle.contenidos.map((item) => [item.contenido.codigo, item.completado])).toEqual([
      ["P-1.9", true],
    ]);
  });
});

describe("Catarsis", () => {
  it("hides personal data, keeps the entry for its author and offers support when asked", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const rutas = yield* RutaServicio;
        const situacion = yield* rutas.registrarCatarsis(
          ANA,
          entradaCatarsis({
            tipo: "situacion",
            quePaso: "Un ciudadano me dejó su número 3001234567 para que lo llamara",
            comoLaGestione: "Le expliqué que la respuesta llega por el canal oficial",
            tema: "TEC-PRO",
            autorizaCompartir: true,
          }),
        );
        const sensacion = yield* rutas.registrarCatarsis(
          ANA,
          entradaCatarsis({
            tipo: "sensacion",
            sensacion: "necesito_hablar",
            sobre: "atencion_real",
            comentario: "",
          }),
        );
        return { situacion, sensacion, mias: yield* rutas.misEntradasCatarsis(ANA) };
      }),
    );

    expect(resultado.situacion).toMatchObject({ datosOcultos: 1, apoyo: false });
    expect(resultado.sensacion.apoyo).toBe(true);
    expect(resultado.mias).toHaveLength(2);
    const guardada = resultado.mias.find((item) => item.entrada.tipo === "situacion")?.entrada;
    expect(guardada?.tipo === "situacion" && guardada.quePaso).toBe(
      "Un ciudadano me dejó su número [número oculto] para que lo llamara",
    );
  });

  it("shows the EHS team texts without identity and feelings only from 5 answers", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const rutas = yield* RutaServicio;
        const sentir = (sensacion: "bien" | "cargado") =>
          rutas.registrarCatarsis(
            ANA,
            entradaCatarsis({
              tipo: "sensacion",
              sensacion,
              sobre: "practica",
              comentario: "privado",
            }),
          );
        yield* rutas.registrarCatarsis(
          ANA,
          entradaCatarsis({
            tipo: "mejora",
            contenidoId: null,
            comentario: "Más casos de atención telefónica",
          }),
        );
        yield* sentir("bien");
        const conPocas = yield* rutas.resumenCatarsis(EQUIPO);
        yield* sentir("bien");
        yield* sentir("cargado");
        yield* sentir("bien");
        yield* sentir("cargado");
        const conCinco = yield* rutas.resumenCatarsis(EQUIPO);
        const cuidador = yield* Effect.flip(rutas.resumenCatarsis(CUIDADOR));
        return { conPocas, conCinco, cuidador };
      }),
    );

    expect(resultado.conPocas.sensaciones).toBeNull();
    expect(resultado.conPocas.totalSensaciones).toBe(1);
    expect(resultado.conCinco.sensaciones).toEqual(
      expect.arrayContaining([
        { sensacion: "bien", cantidad: 3 },
        { sensacion: "cargado", cantidad: 2 },
      ]),
    );
    expect(resultado.conCinco.mejoras.map((mejora) => mejora.comentario)).toEqual([
      "Más casos de atención telefónica",
    ]);
    expect(JSON.stringify(resultado.conCinco)).not.toContain(ANA);
    expect(JSON.stringify(resultado.conCinco)).not.toContain("privado");
    expect(resultado.cuidador).toBeInstanceOf(RolNoAutorizado);
  });
});
