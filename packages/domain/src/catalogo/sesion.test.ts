import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import {
  type AgendaSesion,
  DatosSesion,
  Sesion,
  estadoAlInscribirse,
  estadoInicialDeLider,
  fechaDeLaSesion,
  motivoSinAsistencia,
  motivoSinInscripcion,
} from "./sesion.ts";

const CONTENIDO = "77777777-7777-4777-8777-777777777777";

const presencial = {
  modalidad: "presencial" as const,
  inicio: "2026-12-15T14:00:00.000Z",
  fin: "2026-12-15T16:00:00.000Z",
  lugar: "SuperCADE Américas, sala 2",
  cupo: 20,
};

const autoestudio = {
  modalidad: "virtual_asincronica" as const,
  disponibleDesde: "2026-12-14",
  disponibleHasta: "2026-12-20",
};

const datos = (
  agenda: typeof AgendaSesion.Encoded,
  contenidoIds: ReadonlyArray<string> = [CONTENIDO],
) => ({
  titulo: "Atender a una persona alterada",
  descripcion: "Práctica guiada del protocolo P-2.7",
  tema: "TEC-PRO",
  agenda,
  contenidoIds,
});

const decodificar = Schema.decodeUnknownSync(DatosSesion);

const sesion = (
  agenda: typeof AgendaSesion.Encoded,
  estado: "programada" | "pendiente" | "rechazada" | "cancelada" = "programada",
) =>
  Schema.decodeUnknownSync(Sesion)({
    id: "11111111-1111-4111-8111-111111111111",
    ...datos(agenda),
    estado,
    motivoCancelacion: estado === "cancelada" ? "Sin sala disponible" : null,
    entidad: null,
    motivoRechazo: null,
    creadaPor: "22222222-2222-4222-8222-222222222222",
    creadaEn: "2026-12-13T05:00:00.000Z",
  });

describe("DatosSesion", () => {
  it("accepts the three modalities of the 2026 matrix", () => {
    expect(decodificar(datos(presencial)).agenda.modalidad).toBe("presencial");
    expect(
      decodificar(
        datos({
          modalidad: "virtual_sincronica",
          inicio: presencial.inicio,
          fin: presencial.fin,
          enlace: "https://teams.microsoft.com/l/meetup-join/demo",
          cupo: 100,
        }),
      ).agenda.modalidad,
    ).toBe("virtual_sincronica");
    expect(decodificar(datos(autoestudio)).agenda.modalidad).toBe("virtual_asincronica");
  });

  it("rejects a live session that ends before it starts", () => {
    expect(() => decodificar(datos({ ...presencial, fin: "2026-12-15T13:00:00.000Z" }))).toThrow(
      /termina antes de empezar/u,
    );
  });

  it("asks a live session for its seats and place or link", () => {
    expect(() => decodificar(datos({ ...presencial, cupo: 0 }))).toThrow();
    expect(() => decodificar(datos({ ...presencial, lugar: "" }))).toThrow();
    expect(() =>
      decodificar(
        datos({
          modalidad: "virtual_sincronica",
          inicio: presencial.inicio,
          fin: presencial.fin,
          cupo: 10,
          enlace: "http://inseguro.co",
        }),
      ),
    ).toThrow();
  });

  it("asks self-study for at least one content and a valid window", () => {
    expect(() => decodificar(datos(autoestudio, []))).toThrow(/al menos un contenido/u);
    expect(() => decodificar(datos({ ...autoestudio, disponibleHasta: "2026-12-01" }))).toThrow(
      /ventana/u,
    );
  });

  it("does not repeat a content", () => {
    expect(() => decodificar(datos(presencial, [CONTENIDO, CONTENIDO]))).toThrow(/dos veces/u);
  });
});

describe("registration rules", () => {
  const antes = new Date("2026-12-15T13:59:00.000Z");
  const despues = new Date("2026-12-15T14:00:00.000Z");

  it("lets caregivers register until a live session starts", () => {
    expect(motivoSinInscripcion(sesion(presencial), antes)).toBeUndefined();
    expect(motivoSinInscripcion(sesion(presencial), despues)).toBe("La sesión ya empezó");
  });

  it("keeps self-study open until the last day of its window", () => {
    expect(motivoSinInscripcion(sesion(autoestudio), new Date("2026-12-20T23:00:00.000Z"))).toBe(
      undefined,
    );
    expect(motivoSinInscripcion(sesion(autoestudio), new Date("2026-12-21T00:00:00.000Z"))).toBe(
      "El autoestudio ya cerró",
    );
  });

  it("closes registration of a cancelled session", () => {
    expect(motivoSinInscripcion(sesion(presencial, "cancelada"), antes)).toBe(
      "La sesión fue cancelada",
    );
  });

  it("puts the caregiver in line once the seats are taken; self-study takes everyone", () => {
    expect(estadoAlInscribirse(2, 1)).toBe("inscrito");
    expect(estadoAlInscribirse(2, 2)).toBe("en_espera");
    expect(estadoAlInscribirse(null, 500)).toBe("inscrito");
  });

  it("takes attendance only for live sessions that already started", () => {
    expect(motivoSinAsistencia(sesion(presencial), antes)).toBe("La sesión todavía no empieza");
    expect(motivoSinAsistencia(sesion(presencial), despues)).toBeUndefined();
    expect(motivoSinAsistencia(sesion(autoestudio), despues)).toMatch(/completar su contenido/u);
  });

  it("dates a session by its start, or by the end of the self-study window", () => {
    expect(fechaDeLaSesion(sesion(presencial).agenda)).toBe("2026-12-15");
    expect(fechaDeLaSesion(sesion(autoestudio).agenda)).toBe("2026-12-20");
  });

  it("keeps a leader's in-person session closed until it is approved", () => {
    expect(estadoInicialDeLider(sesion(presencial).agenda)).toBe("pendiente");
    expect(estadoInicialDeLider(sesion(autoestudio).agenda)).toBe("programada");
    expect(motivoSinInscripcion(sesion(presencial, "pendiente"), antes)).toBe(
      "La sesión espera aprobación",
    );
    expect(motivoSinInscripcion(sesion(presencial, "rechazada"), antes)).toBe(
      "La sesión no fue aprobada",
    );
    expect(motivoSinAsistencia(sesion(presencial, "pendiente"), despues)).toBe(
      "La sesión no está programada",
    );
  });
});
