import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { NuevaEntradaCatarsis, ocultarDatosPersonales } from "./catarsis.ts";
import { PESOS_PIN_SUGERIDOS, calcularAvancePin } from "./regla-pin.ts";
import {
  type Actividad,
  armarNiveles,
  calcularRacha,
  esDescanso,
  evaluarInsignias,
} from "./ruta.ts";

// December 2026: the 7th is a Monday, the 8th a holiday, the 12th and 13th a weekend.
describe("calcularRacha", () => {
  it("counts consecutive workdays with activity and skips weekends and holidays", () => {
    const racha = calcularRacha(
      ["2026-12-04", "2026-12-07", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14"],
      "2026-12-14",
    );

    expect(esDescanso("2026-12-08")).toBe(true);
    expect(racha.dias).toBe(6);
    expect(racha.activaHoy).toBe(true);
    expect(racha.comodinesRestantes).toBe(2);
  });

  it("keeps the streak while today is not over", () => {
    const racha = calcularRacha(["2026-12-10", "2026-12-11"], "2026-12-14");

    expect(racha.dias).toBe(2);
    expect(racha.activaHoy).toBe(false);
    expect(racha.recientes.at(-1)?.estado).toBe("hoy");
  });

  it("covers up to two missed workdays a month with wildcards, then breaks", () => {
    const conDos = calcularRacha(["2026-12-01", "2026-12-04", "2026-12-07"], "2026-12-07");
    const conTres = calcularRacha(["2026-12-01", "2026-12-07"], "2026-12-07");

    // Dec 2 and 3 are covered by the month's two wildcards.
    expect(conDos.dias).toBe(3);
    expect(conDos.comodinesRestantes).toBe(0);
    expect(conDos.recientes.find((dia) => dia.fecha === "2026-12-02")?.estado).toBe("comodin");
    // Dec 2, 3 and 4 are three missed workdays: the streak starts again on the 7th.
    expect(conTres.dias).toBe(1);
  });

  it("remembers the best streak even after it breaks", () => {
    const racha = calcularRacha(
      ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-12-14"],
      "2026-12-14",
    );

    expect(racha.dias).toBe(1);
    expect(racha.mejor).toBe(5);
  });

  it("is zero without activity", () => {
    expect(calcularRacha([], "2026-12-14")).toMatchObject({ dias: 0, mejor: 0 });
  });
});

const TEMAS = [
  { codigo: "TEC-PRO", eje: "TEC" as const },
  { codigo: "TEC-OFE", eje: "TEC" as const },
  { codigo: "SOC-SER", eje: "SOC" as const },
];
const disponibles = new Map([
  ["TEC-PRO|1", 5],
  ["TEC-PRO|2", 5],
  ["SOC-SER|1", 1],
]);
const actividad = (
  tema: string,
  ciclo: 1 | 2 | 3 | null,
  fecha: string,
  tipo: Actividad["tipo"] = "contenido",
) => ({
  tema,
  ciclo,
  fecha,
  tipo,
});

describe("armarNiveles", () => {
  it("draws three levels with a stop per topic and marks progress", () => {
    const niveles = armarNiveles(TEMAS, disponibles, [
      actividad("TEC-PRO", 1, "2026-12-01"),
      actividad("TEC-PRO", 1, "2026-12-02"),
      actividad("TEC-PRO", 1, "2026-12-03"),
      actividad("SOC-SER", 1, "2026-12-04"),
    ]);
    const nivel1 = niveles[0]?.paradas ?? [];

    expect(niveles.map((nivel) => nivel.ciclo)).toEqual([1, 2, 3]);
    expect(nivel1.map((parada) => [parada.tema, parada.estado])).toEqual([
      ["TEC-PRO", "completada"],
      ["TEC-OFE", "sin_contenido"],
      // One content available, one done: the goal follows what exists.
      ["SOC-SER", "completada"],
    ]);
    expect(niveles[0]?.completadas).toBe(2);
    expect(niveles[0]?.disponibles).toBe(2);
  });

  it("suggests the stop already started, then the first pending one with content", () => {
    const empezada = armarNiveles(TEMAS, disponibles, [actividad("TEC-PRO", 2, "2026-12-01")]);
    const nueva = armarNiveles(TEMAS, disponibles, []);
    const sugerida = (niveles: typeof nueva) =>
      niveles.flatMap((nivel) => nivel.paradas).find((parada) => parada.sugerida);

    expect(sugerida(empezada)).toMatchObject({ tema: "TEC-PRO", ciclo: 2 });
    expect(sugerida(nueva)).toMatchObject({ tema: "TEC-PRO", ciclo: 1 });
  });

  it("puts a session in the first stop of its topic that is not complete", () => {
    const niveles = armarNiveles(TEMAS, disponibles, [
      actividad("TEC-PRO", 1, "2026-12-01"),
      actividad("TEC-PRO", 1, "2026-12-02"),
      actividad("TEC-PRO", 1, "2026-12-03"),
      actividad("TEC-PRO", null, "2026-12-04", "sesion"),
    ]);

    expect(niveles[1]?.paradas[0]).toMatchObject({ tema: "TEC-PRO", actividades: 1 });
  });
});

describe("evaluarInsignias", () => {
  const datos = {
    niveles: armarNiveles(TEMAS, disponibles, [
      actividad("TEC-PRO", 1, "2026-12-01"),
      actividad("TEC-PRO", 1, "2026-12-02"),
      actividad("TEC-PRO", 1, "2026-12-03"),
    ]),
    actividades: [actividad("TEC-PRO", 1, "2026-12-01")],
    mejorRacha: 3,
  };
  const ahora = "2026-12-14T15:00:00.000Z";

  it("awards the badges reached now as new, with progress on the locked ones", () => {
    const insignias = evaluarInsignias(datos, new Map(), ahora);
    const por = (codigo: string) => insignias.find((insignia) => insignia.codigo === codigo);

    expect(por("primer-paso")).toMatchObject({ nueva: true, obtenidaEn: ahora });
    expect(por("habilidad-tecnica")?.nueva).toBe(true);
    expect(por("racha-5")).toMatchObject({ obtenidaEn: null, actual: 3, meta: 5, nueva: false });
  });

  it("never takes back a stored badge and does not celebrate it twice", () => {
    const guardadas = new Map([["racha-5", "2026-11-30T12:00:00.000Z"]]);
    const racha = evaluarInsignias({ ...datos, mejorRacha: 0 }, guardadas, ahora).find(
      (insignia) => insignia.codigo === "racha-5",
    );

    expect(racha).toMatchObject({
      obtenidaEn: "2026-11-30T12:00:00.000Z",
      nueva: false,
      actual: 5,
    });
  });
});

describe("Catarsis", () => {
  it("hides emails, addresses and long numbers before saving", () => {
    const { texto, ocultos } = ocultarDatosPersonales(
      "El señor dio su cédula 1.023.456.789, su correo pepe@correo.com y vive en Calle 26 # 13-45.",
    );

    expect(texto).toBe(
      "El señor dio su cédula [número oculto], su correo [correo oculto] y vive en [dirección oculta].",
    );
    expect(ocultos).toBe(3);
  });

  it("keeps short numbers such as times or counts", () => {
    expect(ocultarDatosPersonales("Esperó 45 minutos en la fila 3").ocultos).toBe(0);
  });

  it("asks a situation for what happened and how it was handled", () => {
    const decodificar = Schema.decodeUnknownSync(NuevaEntradaCatarsis);
    const situacion = {
      tipo: "situacion",
      quePaso: "Una persona gritó porque el sistema estaba caído",
      comoLaGestione: "Le expliqué el tiempo de espera y le ofrecí volver sin hacer fila",
      tema: "TEC-PRO",
      autorizaCompartir: false,
    };

    expect(decodificar(situacion).tipo).toBe("situacion");
    expect(() => decodificar({ ...situacion, comoLaGestione: "   " })).toThrow();
  });
});

describe("calcularAvancePin", () => {
  it("starts at zero with no sessions or micro-courses", () => {
    const avance = calcularAvancePin(
      { sesiones: 0, microcursos: 0, materiales: 5 },
      PESOS_PIN_SUGERIDOS,
    );

    expect(avance).toMatchObject({
      puntos: 0,
      umbral: 3,
      porcentaje: 0,
      sesionesAsistidas: 0,
      microcursosCompletados: 0,
      puntosMicrocursos: 0,
      alcanzado: false,
    });
  });

  it("caps micro-course points at topeMicrocursos", () => {
    const avance = calcularAvancePin(
      { sesiones: 0, microcursos: 5, materiales: 0 },
      PESOS_PIN_SUGERIDOS,
    );

    expect(avance).toMatchObject({
      puntos: 1.5,
      puntosMicrocursos: 1.5,
      porcentaje: 50,
      alcanzado: false,
    });
  });

  it("requires minSesionesReales even when points reach umbral", () => {
    const avance = calcularAvancePin(
      { sesiones: 0, microcursos: 6, materiales: 0 },
      { ...PESOS_PIN_SUGERIDOS, topeMicrocursos: null },
    );

    expect(avance).toMatchObject({
      puntos: 3,
      porcentaje: 100,
      alcanzado: false,
    });
  });

  it("reaches the PIN when sessions plus capped micro-courses meet umbral and minimum sessions", () => {
    const avance = calcularAvancePin(
      { sesiones: 2, microcursos: 2, materiales: 3 },
      PESOS_PIN_SUGERIDOS,
    );

    expect(avance).toMatchObject({
      puntos: 3,
      porcentaje: 100,
      sesionesAsistidas: 2,
      microcursosCompletados: 2,
      puntosMicrocursos: 1,
      alcanzado: true,
    });
  });
});
