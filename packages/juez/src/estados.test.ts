import { describe, expect, it } from "vitest";
import { Contexto, Juicio, clasificar } from "./estados.ts";
import { estadosDe } from "./estados.ts";

const bueno = {
  reconoce: "si",
  responde: "si",
  explicaMotivo: "si",
  daOpcion: "si",
  terminoSinExplicar: "no",
  compruebaDudas: "si",
  irrespeto: "no",
  datoSinRespaldo: "no",
  cumplioProtocolo: "si",
  cometioError: "no",
  siguientePaso: 3,
  reaccionTenso: "acoge",
} as const;

const conNegativaYTenso = new Contexto({ huboNegativa: true, huboTenso: true });
const sinNada = new Contexto({ huboNegativa: false, huboTenso: false });

describe("clasificar", () => {
  it("applies the thresholds", () => {
    expect(clasificar(0.7)).toBe("si");
    expect(clasificar(0.3)).toBe("no");
    expect(clasificar(0.5)).toBe("dudoso");
  });
});

describe("estadosDe", () => {
  it("marks a well done conversation as all achieved", () => {
    expect(estadosDe(new Juicio(bueno), conNegativaYTenso)).toMatchObject({
      reconoce: "logrado",
      escucha: "logrado",
      explicaNo: "logrado",
      dicesQueSigue: "logrado",
      palabrasClaras: "logrado",
      calmaYCierre: "logrado",
    });
  });

  it("does not apply explicaNo without a refusal", () => {
    expect(estadosDe(new Juicio(bueno), sinNada).explicaNo).toBe("noAplica");
  });

  it("lets a no beat a doubtful answer", () => {
    const juicio = new Juicio({ ...bueno, explicaMotivo: "no", daOpcion: "dudoso" });
    expect(estadosDe(juicio, conNegativaYTenso).explicaNo).toBe("mejorar");
  });

  it("is without evidence when only doubtful", () => {
    const juicio = new Juicio({ ...bueno, explicaMotivo: "si", daOpcion: "dudoso" });
    expect(estadosDe(juicio, conNegativaYTenso).explicaNo).toBe("sinEvidencia");
  });

  it("depends only on compruebaDudas without a tense moment", () => {
    const sinReaccion = new Juicio({ ...bueno, reaccionTenso: undefined });
    const tras = new Contexto({ huboNegativa: false, huboTenso: false });
    expect(estadosDe(sinReaccion, tras).calmaYCierre).toBe("logrado");
    const noComprueba = new Juicio({ ...bueno, reaccionTenso: "discute", compruebaDudas: "no" });
    expect(estadosDe(noComprueba, tras).calmaYCierre).toBe("mejorar");
  });

  it("needs the reaction when there was a tense moment", () => {
    const juicio = new Juicio({ ...bueno, reaccionTenso: "leOrdenaCalmarse" });
    expect(estadosDe(juicio, conNegativaYTenso).calmaYCierre).toBe("mejorar");
    const ausente = new Juicio({ ...bueno, reaccionTenso: undefined });
    expect(estadosDe(ausente, conNegativaYTenso).calmaYCierre).toBe("sinEvidencia");
  });

  it("maps the next step level", () => {
    expect(estadosDe(new Juicio({ ...bueno, siguientePaso: 1 }), sinNada).dicesQueSigue).toBe(
      "mejorar",
    );
    expect(estadosDe(new Juicio({ ...bueno, siguientePaso: 2 }), sinNada).dicesQueSigue).toBe(
      "logrado",
    );
    expect(estadosDe(new Juicio({ ...bueno, siguientePaso: 3 }), sinNada).dicesQueSigue).toBe(
      "logrado",
    );
  });

  it("never turns a doubtful jargon answer into a no", () => {
    const juicio = new Juicio({ ...bueno, terminoSinExplicar: "dudoso" });
    expect(estadosDe(juicio, sinNada).palabrasClaras).toBe("sinEvidencia");
    expect(
      estadosDe(new Juicio({ ...bueno, terminoSinExplicar: "si" }), sinNada).palabrasClaras,
    ).toBe("mejorar");
  });
});
