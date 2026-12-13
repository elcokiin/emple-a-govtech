import * as Option from "effect/Option";
import { describe, expect, it } from "vitest";
import { Contexto, Juicio, type Respuesta } from "./estados.ts";
import { protocoloPorId } from "./protocolos.ts";
import { armarResultado } from "./resultado.ts";

const SIN_PROTOCOLO = Option.none();
const CONTEXTO = new Contexto({ huboNegativa: true, huboTenso: false });

function juicio(cambios: Partial<ConstructorParameters<typeof Juicio>[0]> = {}): Juicio {
  return new Juicio({
    reconoce: "si",
    responde: "si",
    explicaMotivo: "si",
    daOpcion: "si",
    siguientePaso: 3,
    terminoSinExplicar: "no",
    compruebaDudas: "si",
    irrespeto: "no",
    datoSinRespaldo: "no",
    cumplioProtocolo: "si",
    cometioError: "no",
    ...cambios,
  });
}

const DUDOSO: Respuesta = "dudoso";

describe("armarResultado", () => {
  it("normal case: one improvement and one strength", () => {
    const r = armarResultado(juicio({ responde: "no" }), CONTEXTO, SIN_PROTOCOLO, []);
    expect(r.modo).toBe("normal");
    expect(r.fortaleza).toBe("reconoce");
    expect(r.mejoras.map((p) => p.clave)).toStrictEqual(["escucha"]);
  });

  it("everything achieved: strength and no improvements", () => {
    const r = armarResultado(juicio(), CONTEXTO, SIN_PROTOCOLO, []);
    expect(r.fortaleza).toBe("reconoce");
    expect(r.mejoras).toHaveLength(0);
  });

  it("no strength when none was achieved", () => {
    const r = armarResultado(
      juicio({
        reconoce: "no",
        responde: "no",
        explicaMotivo: "no",
        siguientePaso: 0,
        terminoSinExplicar: "si",
        compruebaDudas: "no",
      }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.fortaleza).toBeUndefined();
  });

  it("at most two improvements, in behavior order", () => {
    const r = armarResultado(
      juicio({ reconoce: "no", responde: "no", siguientePaso: 0 }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.mejoras.map((p) => p.clave)).toStrictEqual(["reconoce", "escucha"]);
  });

  it("trato goes first and pushes others out", () => {
    const r = armarResultado(
      juicio({ irrespeto: "si", reconoce: "no", responde: "no", siguientePaso: 0 }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.mejoras.map((p) => p.clave)).toStrictEqual(["trato", "reconoce"]);
  });

  it("datoSinRespaldo goes after trato", () => {
    const r = armarResultado(
      juicio({ irrespeto: "si", datoSinRespaldo: "si", reconoce: "no" }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.mejoras.map((p) => p.clave)).toStrictEqual(["trato", "datoSinRespaldo"]);
  });

  it("doubtful irrespeto or datoSinRespaldo never show", () => {
    const r = armarResultado(
      juicio({ irrespeto: DUDOSO, datoSinRespaldo: DUDOSO, cometioError: DUDOSO }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.mejoras).toHaveLength(0);
  });

  it("doubtful answer never reaches improvements as a no", () => {
    const r = armarResultado(juicio({ responde: DUDOSO }), CONTEXTO, SIN_PROTOCOLO, []);
    expect(r.mejoras).toHaveLength(0);
  });

  it("juezNoDisponible and practicaCorta set the mode and empty everything", () => {
    const base = juicio({ responde: "no", irrespeto: "si" });
    const caido = armarResultado(base, CONTEXTO, SIN_PROTOCOLO, ["juezNoDisponible"]);
    expect(caido.modo).toBe("juezNoDisponible");
    expect(caido.fortaleza).toBeUndefined();
    expect(caido.mejoras).toHaveLength(0);
    const corta = armarResultado(base, CONTEXTO, SIN_PROTOCOLO, ["practicaCorta"]);
    expect(corta.modo).toBe("practicaCorta");
    expect(corta.mejoras).toHaveLength(0);
  });

  it("juezNoDisponible wins over practicaCorta; avisos are kept", () => {
    const r = armarResultado(juicio(), CONTEXTO, SIN_PROTOCOLO, [
      "practicaCorta",
      "juezNoDisponible",
      "manipulacion",
    ]);
    expect(r.modo).toBe("juezNoDisponible");
    expect(r.avisos).toStrictEqual(["manipulacion"]);
  });

  it("four or more doubtful answers give revisionDudosa", () => {
    const r = armarResultado(
      juicio({
        reconoce: DUDOSO,
        responde: DUDOSO,
        compruebaDudas: DUDOSO,
        terminoSinExplicar: DUDOSO,
      }),
      CONTEXTO,
      SIN_PROTOCOLO,
      ["datosPersonales"],
    );
    expect(r.modo).toBe("revisionDudosa");
    expect(r.fortaleza).toBeUndefined();
    expect(r.mejoras).toHaveLength(0);
    expect(r.avisos).toStrictEqual(["datosPersonales"]);
  });

  it("a tense moment without reaction counts as one doubtful answer", () => {
    const tenso = new Contexto({ huboNegativa: true, huboTenso: true });
    const tres = { reconoce: DUDOSO, responde: DUDOSO, compruebaDudas: DUDOSO };
    expect(armarResultado(juicio(tres), CONTEXTO, SIN_PROTOCOLO, []).modo).toBe("normal");
    expect(armarResultado(juicio(tres), tenso, SIN_PROTOCOLO, []).modo).toBe("revisionDudosa");
  });

  it("C10 with cometioError yes brings errorDelProtocolo without page (not from the Manual)", () => {
    const r = armarResultado(juicio({ cometioError: "si" }), CONTEXTO, protocoloPorId("C10"), []);
    const punto = r.mejoras.find((p) => p.clave === "errorDelProtocolo");
    expect(punto?.pagina).toBeUndefined();
    expect(punto?.citaManual).toBe(false);
  });

  it("C03 with cometioError yes cites the page 8 of the Manual", () => {
    const r = armarResultado(juicio({ cometioError: "si" }), CONTEXTO, protocoloPorId("C03"), []);
    const punto = r.mejoras.find((p) => p.clave === "errorDelProtocolo");
    expect(punto?.pagina).toBe(8);
    expect(punto?.citaManual).toBe(true);
  });

  it("with protocol, cumplioProtocolo no adds faltoLoPropio with page", () => {
    const r = armarResultado(
      juicio({ cumplioProtocolo: "no" }),
      CONTEXTO,
      protocoloPorId("C10"),
      [],
    );
    const punto = r.mejoras.find((p) => p.clave === "faltoLoPropio");
    expect(punto?.pagina).toBe(24);
    expect(punto?.citaManual).toBe(true);
  });

  it("without protocol, cometioError yes gives trato once", () => {
    const solo = armarResultado(juicio({ cometioError: "si" }), CONTEXTO, SIN_PROTOCOLO, []);
    expect(solo.mejoras.map((p) => p.clave)).toStrictEqual(["trato"]);
    const ambos = armarResultado(
      juicio({ cometioError: "si", irrespeto: "si" }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(ambos.mejoras.map((p) => p.clave)).toStrictEqual(["trato"]);
  });

  it("without protocol, cumplioProtocolo no gives faltoLoPropio without page", () => {
    const r = armarResultado(juicio({ cumplioProtocolo: "no" }), CONTEXTO, SIN_PROTOCOLO, []);
    const punto = r.mejoras[0];
    expect(punto?.clave).toBe("faltoLoPropio");
    expect(punto?.pagina).toBeUndefined();
    expect(punto?.citaManual).toBe(false);
  });

  it("C16 is fixed text: no strength, improvements or avisos", () => {
    const r = armarResultado(juicio({ responde: "no" }), CONTEXTO, protocoloPorId("C16"), [
      "manipulacion",
    ]);
    expect(r.modo).toBe("textoFijo");
    expect(r.fortaleza).toBeUndefined();
    expect(r.mejoras).toHaveLength(0);
    expect(r.avisos).toHaveLength(0);
  });

  it("serialized output has no question codes or snake_case alert names", () => {
    const r = armarResultado(
      juicio({ responde: "no", irrespeto: "si" }),
      CONTEXTO,
      protocoloPorId("C10"),
      ["manipulacion", "datosPersonales"],
    );
    const texto = JSON.stringify(r);
    expect(texto).not.toMatch(/Q\d\d/);
    expect(texto).not.toMatch(/[a-z]_[a-z]/);
  });

  it("without a refusal, explicaNo is never an improvement or strength", () => {
    const sinNegativa = new Contexto({ huboNegativa: false, huboTenso: false });
    const r = armarResultado(
      juicio({ explicaMotivo: "no", daOpcion: "no" }),
      sinNegativa,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.mejoras.map((p) => p.clave)).not.toContain("explicaNo");
    expect(r.fortaleza).not.toBe("explicaNo");
  });

  it("the cut at two drops errorDelProtocolo after trato and datoSinRespaldo", () => {
    const r = armarResultado(
      juicio({ irrespeto: "si", datoSinRespaldo: "si", cometioError: "si" }),
      CONTEXTO,
      protocoloPorId("C03"),
      [],
    );
    expect(r.mejoras.map((p) => p.clave)).toStrictEqual(["trato", "datoSinRespaldo"]);
  });

  it("doubtful cometioError and cumplioProtocolo add nothing with a protocol", () => {
    const r = armarResultado(
      juicio({ cometioError: DUDOSO, cumplioProtocolo: DUDOSO }),
      CONTEXTO,
      protocoloPorId("C03"),
      [],
    );
    expect(r.mejoras).toHaveLength(0);
  });

  it("textoFijo wins over juezNoDisponible", () => {
    const r = armarResultado(juicio(), CONTEXTO, protocoloPorId("C16"), ["juezNoDisponible"]);
    expect(r.modo).toBe("textoFijo");
  });

  it("juezNoDisponible and practicaCorta win over revisionDudosa", () => {
    const dudoso = juicio({
      reconoce: DUDOSO,
      responde: DUDOSO,
      compruebaDudas: DUDOSO,
      terminoSinExplicar: DUDOSO,
    });
    expect(armarResultado(dudoso, CONTEXTO, SIN_PROTOCOLO, ["juezNoDisponible"]).modo).toBe(
      "juezNoDisponible",
    );
    expect(armarResultado(dudoso, CONTEXTO, SIN_PROTOCOLO, ["practicaCorta"]).modo).toBe(
      "practicaCorta",
    );
  });
});

describe("armarResultado: dudas que no aplican no cuentan", () => {
  it("sin negativa, explicaMotivo y daOpcion dudosos no suman a la revisión dudosa", () => {
    const r = armarResultado(
      juicio({ explicaMotivo: DUDOSO, daOpcion: DUDOSO, reconoce: DUDOSO, responde: DUDOSO }),
      new Contexto({ huboNegativa: false, huboTenso: false }),
      SIN_PROTOCOLO,
      [],
    );
    expect(r.modo).toBe("normal");
  });

  it("con negativa, explicaMotivo y daOpcion dudosos sí suman", () => {
    const r = armarResultado(
      juicio({ explicaMotivo: DUDOSO, daOpcion: DUDOSO, reconoce: DUDOSO, responde: DUDOSO }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.modo).toBe("revisionDudosa");
  });

  it("sin protocolo, cumplioProtocolo y cometioError dudosos no suman", () => {
    const r = armarResultado(
      juicio({
        cumplioProtocolo: DUDOSO,
        cometioError: DUDOSO,
        reconoce: DUDOSO,
        responde: DUDOSO,
      }),
      CONTEXTO,
      SIN_PROTOCOLO,
      [],
    );
    expect(r.modo).toBe("normal");
  });

  it("con protocolo, cumplioProtocolo y cometioError dudosos sí suman", () => {
    const r = armarResultado(
      juicio({
        cumplioProtocolo: DUDOSO,
        cometioError: DUDOSO,
        reconoce: DUDOSO,
        responde: DUDOSO,
      }),
      CONTEXTO,
      protocoloPorId("C03"),
      [],
    );
    expect(r.modo).toBe("revisionDudosa");
  });
});

describe("armarResultado: protocoloId en los puntos del protocolo", () => {
  it("error con protocolo que sale del Manual lleva protocoloId", () => {
    const r = armarResultado(juicio({ cometioError: "si" }), CONTEXTO, protocoloPorId("C14"), []);
    const punto = r.mejoras.find((p) => p.clave === "errorDelProtocolo");
    expect(punto?.protocoloId).toBe("C14");
    expect(punto?.citaManual).toBe(true);
  });

  it("error con protocolo de interpretación nuestra lleva protocoloId y no cita página", () => {
    const r = armarResultado(juicio({ cometioError: "si" }), CONTEXTO, protocoloPorId("C10"), []);
    const punto = r.mejoras.find((p) => p.clave === "errorDelProtocolo");
    expect(punto?.protocoloId).toBe("C10");
    expect(punto?.citaManual).toBe(false);
    expect(punto?.pagina).toBeUndefined();
  });

  it("faltoLoPropio con protocolo lleva protocoloId", () => {
    const r = armarResultado(
      juicio({ cumplioProtocolo: "no" }),
      CONTEXTO,
      protocoloPorId("C03"),
      [],
    );
    expect(r.mejoras.find((p) => p.clave === "faltoLoPropio")?.protocoloId).toBe("C03");
  });

  it("faltoLoPropio sin protocolo no lleva protocoloId", () => {
    const r = armarResultado(juicio({ cumplioProtocolo: "no" }), CONTEXTO, SIN_PROTOCOLO, []);
    const punto = r.mejoras.find((p) => p.clave === "faltoLoPropio");
    expect(punto).toBeDefined();
    expect(punto?.protocoloId).toBeUndefined();
  });
});
