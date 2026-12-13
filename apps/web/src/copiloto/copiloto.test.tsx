import {
  ENLACES_MANUAL,
  fuenteDelManual,
  RespuestaCierre,
  RespuestaCopiloto,
  TarjetaFija,
} from "@govtech/domain/copiloto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AVISO_FALLO, VistaCopiloto, type VistaCopilotoProps } from "./copiloto.tsx";

const tarjetas = [
  new TarjetaFija({
    id: "t1",
    titulo: "Aléjate del peligro",
    texto: "Busca a seguridad.",
  }),
  new TarjetaFija({
    id: "t2",
    titulo: "Llama al 123",
    texto: "Si hay riesgo de vida.",
  }),
];

const guia = new RespuestaCopiloto({
  situacion: "persona-molesta",
  modo: "guia",
  seguridad: [],
  pasos: [
    {
      texto: "Escucha sin interrumpir.",
      fuente: fuenteDelManual({
        capitulo: "III",
        protocoloId: "P-2.7",
        nombre: "Personas alteradas",
        pagina: 59,
      }),
    },
  ],
  frases: ["Entiendo que esto le preocupa."],
  cuidarte: "Respira hondo antes de responder.",
  aQuienAcudir: "Tu líder inmediato.",
  practicarCasoId: "C14",
  aviso: "Esta guía no diagnostica ni guarda tu atención.",
});

const urgente = new RespuestaCopiloto({
  situacion: "agresion",
  modo: "urgente",
  seguridad: tarjetas,
  pasos: [],
  frases: [],
  cuidarte: "Cuando pase, tómate un momento.",
  aQuienAcudir: "Seguridad de tu sede.",
  aviso: "Aviso.",
});

const sinFuente = new RespuestaCopiloto({
  situacion: "no-se-el-tramite",
  modo: "sinFuente",
  seguridad: [],
  pasos: [],
  frases: [],
  cuidarte: "Respira.",
  aQuienAcudir: "Pregunta a tu líder.",
  aviso: "Aviso.",
});

const base: VistaCopilotoProps = {
  fase: "eligiendo",
  respuesta: null,
  cierre: null,
  errorCierre: "",
  enviandoCierre: false,
  respondido: false,
  chat: { turnos: [], borrador: "", pendiente: "", fallo: false, pensando: false },
  enviarChat: () => undefined,
  tarjetasFijas: tarjetas,
  enviar: () => undefined,
};

const html = (cambios: Partial<VistaCopilotoProps>) =>
  renderToStaticMarkup(<VistaCopiloto {...base} {...cambios} />);

describe("VistaCopiloto", () => {
  it("shows the title, the five situations and the always-visible help button", () => {
    const salida = html({});
    expect(salida).toContain("<h1");
    expect(salida).toContain("Copiloto");
    for (const etiqueta of [
      "Una persona está molesta",
      "No sé el trámite",
      "Me están agrediendo",
      "Hay una persona en crisis",
      "Me siento sobrepasado/a",
    ]) {
      expect(salida).toContain(etiqueta);
    }
    expect(salida).toContain("Necesito ayuda ahora");
  });

  it("shows a loading state and keeps the help button", () => {
    const salida = html({ fase: "cargando" });
    expect(salida).toContain("Preparando tu guía");
    expect(salida).toContain("Necesito ayuda ahora");
  });

  it("shows the guide with sections, sources and the closing question", () => {
    const salida = html({ fase: "guia", respuesta: guia });
    for (const titulo of ["Qué hacer ahora", "Qué decir", "Cuidarte", "A quién acudir"]) {
      expect(salida).toContain(titulo);
    }
    expect(salida).not.toContain("Seguridad primero");
    expect(salida).toContain("Manual, p. 59");
    expect(salida).toContain("Practicar este caso");
    expect(salida).toContain("vista=practicar");
    expect(salida).toContain("¿Cómo quedaste?");
    for (const estado of ["Bien", "Cargado", "Necesito hablar"]) {
      expect(salida).toContain(estado);
    }
  });

  it("links every guide source to the protocol and to the Manual PDF", () => {
    const salida = html({ fase: "guia", respuesta: guia });
    expect(salida).toContain("De dónde sale");
    expect(salida).toContain("vista=protocolo&amp;codigo=P-2.7");
    expect(salida).toContain("Ver protocolo");
    expect(salida).toContain(`href="${ENLACES_MANUAL.III}" target="_blank" rel="noopener"`);
    expect(salida).toContain("Manual (PDF)");
  });

  it("puts the chat on the start screen only, above the situations", () => {
    const salida = html({});
    expect(salida.indexOf("Necesito ayuda ahora")).toBeLessThan(
      salida.indexOf("Pregúntale al copiloto"),
    );
    expect(salida.indexOf("Pregúntale al copiloto")).toBeLessThan(
      salida.indexOf("¿Qué está pasando?"),
    );
    expect(html({ fase: "guia", respuesta: guia })).not.toContain("Pregúntale al copiloto");
  });

  it("in urgent mode shows only safety cards, no steps or phrases", () => {
    const salida = html({ fase: "guia", respuesta: urgente });
    expect(salida).toContain("Seguridad primero");
    expect(salida).toContain("Aléjate del peligro");
    expect(salida).not.toContain("Qué hacer ahora");
    expect(salida).not.toContain("Qué decir");
    expect(salida).not.toContain("Practicar este caso");
    expect(salida).toContain("A quién acudir");
  });

  it("says there is no source and points to a person when modo is sinFuente", () => {
    const salida = html({ fase: "guia", respuesta: sinFuente });
    expect(salida).toContain("No tenemos una fuente del Manual");
    expect(salida).toContain("Pregunta a tu líder.");
    expect(salida).not.toContain("Qué hacer ahora");
  });

  it("falls back to the fixed cards with a notice when the API fails", () => {
    const salida = html({ fase: "fallo" });
    expect(salida).toContain(AVISO_FALLO);
    expect(salida).toContain("Aléjate del peligro");
    expect(salida).toContain("Llama al 123");
    expect(salida).toContain("Reintentar");
  });

  it("opens the fixed cards for 'Necesito ayuda ahora' without a guide", () => {
    const salida = html({ fase: "ayuda" });
    expect(salida).toContain("Seguridad primero");
    expect(salida).toContain("Aléjate del peligro");
    expect(salida).not.toContain(AVISO_FALLO);
  });

  it("shows the closing message and who to turn to", () => {
    const cierre = new RespuestaCierre({
      estado: "necesito-hablar",
      mensaje: "Gracias por decirlo.",
      aQuienAcudir: "Habla con tu líder.",
    });
    const salida = html({
      fase: "guia",
      respuesta: guia,
      cierre,
      respondido: true,
    });
    expect(salida).toContain("Gracias por decirlo.");
    expect(salida).toContain("Habla con tu líder.");
  });

  it("shows an error when the closing call fails, and keeps the buttons", () => {
    const salida = html({
      fase: "guia",
      respuesta: guia,
      errorCierre: "No se pudo.",
    });
    expect(salida).toContain("No se pudo.");
    expect(salida).toContain("Necesito hablar");
  });

  it("never shows grades, rankings or points", () => {
    const salida = html({ fase: "guia", respuesta: guia });
    expect(salida).not.toMatch(/puntos|ranking|\b\d{2,3}\s*(\/\s*100|%)/iu);
  });
});
