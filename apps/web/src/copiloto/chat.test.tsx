import {
  ENLACES_MANUAL,
  fuenteDelManual,
  RespuestaChatCopiloto,
  TarjetaFija,
} from "@govtech/domain/copiloto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AVISO_FALLO_CHAT,
  AVISO_PRIVACIDAD_CHAT,
  EJEMPLOS_CHAT,
  type EstadoChat,
  VistaChat,
} from "./chat.tsx";

const tarjeta = new TarjetaFija({
  id: "t1",
  titulo: "Aléjate del peligro",
  texto: "Busca a seguridad.",
});

const fuente = fuenteDelManual({
  capitulo: "III",
  protocoloId: "P-2.7",
  nombre: "Personas alteradas",
  pagina: 59,
});

const vacio: EstadoChat = {
  turnos: [],
  borrador: "",
  pendiente: "",
  fallo: false,
  pensando: false,
};

const html = (cambios: Partial<EstadoChat> = {}) =>
  renderToStaticMarkup(
    <VistaChat
      chat={{ ...vacio, ...cambios }}
      tarjetasFijas={[tarjeta]}
      enviar={() => undefined}
    />,
  );

const conRespuesta = (cambios: Partial<RespuestaChatCopiloto>) =>
  html({
    turnos: [
      {
        id: 1,
        autor: "copiloto",
        respuesta: new RespuestaChatCopiloto({
          modo: "respuesta",
          texto: "Escucha sin interrumpir.",
          fuentes: [fuente],
          situacion: "persona-molesta",
          clasificador: "jev",
          seguridad: [],
          aQuienAcudir: "Tu líder inmediato.",
          aviso: "No diagnostica.",
          ...cambios,
        }),
      },
    ],
  });

const botonPreguntar = (salida: string) => /<button[^>]*type="submit"[^>]*>/u.exec(salida)?.[0];

describe("VistaChat", () => {
  it("shows the field, the examples and the privacy notice", () => {
    const salida = html();
    expect(salida).toContain("Escribe lo que está pasando");
    expect(salida).toContain(AVISO_PRIVACIDAD_CHAT);
    expect(salida).toContain('aria-live="polite"');
    for (const ejemplo of EJEMPLOS_CHAT) {
      expect(salida).toContain(ejemplo);
    }
  });

  it("does not let an empty message be sent", () => {
    expect(botonPreguntar(html({ borrador: "   " }))).toContain('disabled=""');
    expect(botonPreguntar(html({ borrador: "Hola" }))).not.toContain('disabled=""');
  });

  it("shows the question and the thinking state", () => {
    const salida = html({ pensando: true, pendiente: "Una persona grita" });
    expect(salida).toContain("Una persona grita");
    expect(salida).toContain("Pensando…");
  });

  it("always shows the sources of an answer, with both links", () => {
    const salida = conRespuesta({});
    expect(salida).toContain("Escucha sin interrumpir.");
    expect(salida).toContain("De dónde sale");
    expect(salida).toContain("Personas alteradas");
    expect(salida).toContain("Manual, p. 59");
    expect(salida).toContain("vista=protocolo&amp;codigo=P-2.7");
    expect(salida).toContain("Ver protocolo");
    expect(salida).toContain(`href="${ENLACES_MANUAL.III}" target="_blank" rel="noopener"`);
    expect(salida).toContain("Manual (PDF)");
  });

  it("states nothing when an answer arrives without sources", () => {
    const salida = conRespuesta({ fuentes: [] });
    expect(salida).not.toContain("Escucha sin interrumpir.");
    expect(salida).toContain("No tenemos una fuente del Manual");
  });

  it("shows the safety cards in urgent mode", () => {
    const salida = conRespuesta({
      modo: "urgente",
      texto: "",
      fuentes: [],
      seguridad: [tarjeta],
    });
    expect(salida).toContain("Esto es urgente");
    expect(salida).toContain("Aléjate del peligro");
    expect(salida).toContain("Tu líder inmediato.");
  });

  it("warns and points to a person when there is no source or no model", () => {
    const sinFuente = conRespuesta({ modo: "sinFuente", fuentes: [] });
    expect(sinFuente).toContain("No tenemos una fuente del Manual");
    expect(sinFuente).toContain("Tu líder inmediato.");
    const noDisponible = conRespuesta({ modo: "noDisponible", fuentes: [] });
    expect(noDisponible).toContain("El copiloto no está disponible");
    expect(noDisponible).toContain("Tu líder inmediato.");
  });

  it("on a network error shows a notice and the fixed cards, keeping the text", () => {
    const salida = html({ fallo: true, borrador: "Una persona grita" });
    expect(salida).toContain(AVISO_FALLO_CHAT);
    expect(salida).toContain("Aléjate del peligro");
    expect(salida).toContain("Una persona grita");
  });
});
