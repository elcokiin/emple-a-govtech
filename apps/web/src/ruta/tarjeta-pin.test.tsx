import { PESOS_PIN_SUGERIDOS, calcularAvancePin } from "@govtech/domain/catalogo";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TarjetaPin, resumenPinCorto } from "./tarjeta-pin.tsx";

describe("TarjetaPin", () => {
  it("renders partial progress with points, breakdown and link to sessions", () => {
    const pin = calcularAvancePin(
      { sesiones: 1, microcursos: 1, materiales: 0 },
      PESOS_PIN_SUGERIDOS,
    );
    const html = renderToStaticMarkup(<TarjetaPin pin={pin} />);

    expect(html).toContain("Avance hacia tu PIN");
    expect(html).toContain("50 %");
    expect(html).toContain("1 sesión asistida");
    expect(html).toContain("Mínimo de sesiones cumplido");
    expect(html).toContain("1 microcurso terminado");
    expect(html).toContain("Ver sesiones disponibles");
  });

  it("explains the micro-course cap when reached without enough sessions", () => {
    const pin = calcularAvancePin(
      { sesiones: 0, microcursos: 4, materiales: 0 },
      PESOS_PIN_SUGERIDOS,
    );
    const html = renderToStaticMarkup(<TarjetaPin pin={pin} />);

    expect(html).toContain("tope de puntos por microcursos");
    expect(html).toContain("Mínimo 1 requerida");
  });

  it("celebrates once the PIN goal and minimum sessions are achieved", () => {
    const pin = calcularAvancePin(
      { sesiones: 2, microcursos: 2, materiales: 0 },
      PESOS_PIN_SUGERIDOS,
    );
    const html = renderToStaticMarkup(<TarjetaPin pin={pin} />);

    expect(html).toContain("¡Meta del PIN alcanzada!");
    expect(html).toContain("PIN listo");
    expect(html).not.toContain("Ver sesiones disponibles");
    expect(resumenPinCorto(pin)).toContain("Meta del PIN alcanzada");
  });
});
