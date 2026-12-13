import { describe, expect, it } from "vitest";
import {
  type EstadoAnimo,
  SITUACIONES_COPILOTO,
  SolicitudCopiloto,
  type SituacionCopiloto,
} from "./copiloto.ts";
import { TARJETAS_FIJAS, armarCierre, armarGuia } from "./copiloto-guia.ts";

const URGENTES: ReadonlyArray<SituacionCopiloto> = ["agresion", "persona-en-crisis"];
const CON_GUIA: ReadonlyArray<SituacionCopiloto> = ["persona-molesta", "me-siento-sobrepasado"];
const ESTADOS: ReadonlyArray<EstadoAnimo> = ["bien", "cargado", "necesito-hablar"];

const pedir = (situacion: SituacionCopiloto, descripcion?: string) =>
  armarGuia(
    descripcion === undefined
      ? new SolicitudCopiloto({ situacion })
      : new SolicitudCopiloto({ situacion, descripcion }),
  );

const textoDe = (situacion: SituacionCopiloto) => JSON.stringify(pedir(situacion));

describe("armarGuia", () => {
  it("answers every situation with who to turn to and the notice", () => {
    for (const situacion of SITUACIONES_COPILOTO) {
      const respuesta = pedir(situacion);
      expect(respuesta.situacion).toBe(situacion);
      expect(respuesta.aQuienAcudir.length).toBeGreaterThan(0);
      expect(respuesta.aviso).toMatch(/no diagnostica/u);
    }
  });

  it("uses only the fixed cards for aggression and crisis", () => {
    for (const situacion of URGENTES) {
      const respuesta = pedir(situacion);
      expect(respuesta.modo).toBe("urgente");
      expect(respuesta.pasos).toHaveLength(0);
      expect(respuesta.frases).toHaveLength(0);
      expect(respuesta.seguridad).toStrictEqual(TARJETAS_FIJAS);
    }
  });

  it("fixed cards cover safety, a phrase and who to call", () => {
    expect(TARJETAS_FIJAS.map((tarjeta) => tarjeta.id)).toStrictEqual([
      "seguridad",
      "frase",
      "llamar",
    ]);
    expect(TARJETAS_FIJAS[0]?.texto).toMatch(/aléjate.*seguridad.*123/u);
  });

  it("guides with at most 3 sourced steps and 2 phrases", () => {
    for (const situacion of CON_GUIA) {
      const respuesta = pedir(situacion);
      expect(respuesta.modo).toBe("guia");
      expect(respuesta.pasos.length).toBeGreaterThan(0);
      expect(respuesta.pasos.length).toBeLessThanOrEqual(3);
      expect(respuesta.frases.length).toBeLessThanOrEqual(2);
      for (const paso of respuesta.pasos) {
        expect(paso.fuente.protocoloId).toMatch(/^P-2\.[67]$/u);
        expect(paso.fuente.pagina).toBeGreaterThan(0);
      }
    }
  });

  it("says it has no source for an unknown procedure", () => {
    const respuesta = pedir("no-se-el-tramite");
    expect(respuesta.modo).toBe("sinFuente");
    expect(respuesta.pasos).toHaveLength(0);
    expect(respuesta.aQuienAcudir).toMatch(/líder|coordinador/u);
  });

  it("is deterministic", () => {
    for (const situacion of SITUACIONES_COPILOTO) {
      expect(pedir(situacion, "texto")).toStrictEqual(pedir(situacion, "texto"));
    }
  });

  it("only raises to aggression with keywords, never lowers or changes the rest", () => {
    expect(pedir("persona-molesta", "Me insultó y me amenazó").modo).toBe("urgente");
    expect(pedir("no-se-el-tramite", "sacó un arma").situacion).toBe("agresion");
    expect(pedir("persona-en-crisis", "me insultó").situacion).toBe("persona-en-crisis");
    expect(pedir("agresion", "todo bien").modo).toBe("urgente");
    expect(pedir("persona-molesta", "pregunta por su cédula")).toStrictEqual(
      pedir("persona-molesta"),
    );
    expect(pedir("me-siento-sobrepasado", "estoy cansado")).toStrictEqual(
      pedir("me-siento-sobrepasado"),
    );
  });

  it("never mentions scores, grades or diagnosis", () => {
    for (const situacion of SITUACIONES_COPILOTO) {
      expect(textoDe(situacion)).not.toMatch(
        /puntaje|puntos|nota |calificaci|ranking|diagnóstic|trastorno|depresi|ansiedad|patolog/iu,
      );
    }
    for (const estado of ESTADOS) {
      expect(JSON.stringify(armarCierre({ estado }))).not.toMatch(
        /puntaje|puntos|diagnóstic|trastorno|depresi|ansiedad/iu,
      );
    }
  });
});

describe("armarCierre", () => {
  it("answers the three states and points to people only when asked to talk", () => {
    expect(armarCierre({ estado: "bien" }).aQuienAcudir).toBeUndefined();
    expect(armarCierre({ estado: "cargado" }).aQuienAcudir).toBeUndefined();
    const hablar = armarCierre({ estado: "necesito-hablar" });
    expect(hablar.aQuienAcudir).toMatch(/ARL/u);
    for (const estado of ESTADOS) {
      expect(armarCierre({ estado }).estado).toBe(estado);
      expect(armarCierre({ estado }).mensaje.length).toBeGreaterThan(0);
    }
  });
});
