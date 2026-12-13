import {
  AvanceContenido,
  DatosSesion,
  InscripcionNoPermitida,
  RolNoAutorizado,
  SesionInvalida,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { borrador, protocoloMayores, tarjetaAlterada } from "./datos-prueba.ts";
import { ProgresoServicio } from "./progreso.ts";
import { ejecutar } from "./prueba-base.ts";
import { SesionesServicio } from "./sesiones.ts";

const EQUIPO = new UsuarioCatalogo({
  id: "e0000000-0000-4000-8000-0000000000e1",
  roles: ["autor"],
});
const CUIDADOR = new UsuarioCatalogo({
  id: "e0000000-0000-4000-8000-0000000000c9",
  roles: ["cuidador"],
});
const ANA = "e0000000-0000-4000-8000-0000000000c1";
const BETO = "e0000000-0000-4000-8000-0000000000c2";
const CAMI = "e0000000-0000-4000-8000-0000000000c3";

const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000);
const dia = (dias: number) => enDias(dias).toISOString().slice(0, 10);

const presencial = (cupo: number, contenidoIds: ReadonlyArray<string> = []) =>
  Schema.decodeUnknownSync(DatosSesion)({
    titulo: "Atender a una persona alterada",
    descripcion: "Práctica guiada · datos de demostración",
    tema: "TEC-PRO",
    agenda: {
      modalidad: "presencial",
      inicio: enDias(2).toISOString(),
      fin: new Date(enDias(2).getTime() + 7_200_000).toISOString(),
      lugar: "SuperCADE Américas, sala 2",
      cupo,
    },
    contenidoIds,
  });

const autoestudio = (contenidoIds: ReadonlyArray<string>, desde = -1, hasta = 5) =>
  Schema.decodeUnknownSync(DatosSesion)({
    titulo: "Autoestudio: personas mayores",
    descripcion: "Datos de demostración",
    tema: "TEC-PRO",
    agenda: {
      modalidad: "virtual_asincronica",
      disponibleDesde: dia(desde),
      disponibleHasta: dia(hasta),
    },
    contenidoIds,
  });

const conContenido = Effect.gen(function* () {
  const repo = yield* ContenidoRepo;
  yield* repo.insertar(tarjetaAlterada);
  yield* repo.insertar(protocoloMayores);
  yield* repo.insertar(borrador);
});

/** Moves a session's start to the past, as if the day had come. */
const yaEmpezo = (sesionId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      UPDATE catalogo.sesion SET inicio = now() - interval '1 hour', fin = now() + interval '1 hour'
      WHERE id = ${sesionId}`;
  });

const asistencias = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{ readonly valida: boolean; readonly cuidadorId: string }>`
    SELECT (carga ->> 'valida')::boolean AS valida, carga ->> 'cuidadorId' AS cuidador_id
    FROM catalogo.outbox WHERE tipo = 'AsistenciaRegistrada' ORDER BY creado_en`;
});

describe("SesionesServicio", () => {
  it("schedules a session with published content and lists it with its seats", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* conContenido;
        const sesiones = yield* SesionesServicio;
        const sesion = yield* sesiones.programar(
          presencial(20, [protocoloMayores.id, tarjetaAlterada.id]),
          EQUIPO,
        );
        const lista = yield* sesiones.listar(EQUIPO);
        const detalle = yield* sesiones.detalle(sesion.id, null);
        return { sesion, lista, detalle };
      }),
    );

    expect(resultado.sesion.estado).toBe("programada");
    expect(resultado.lista).toHaveLength(1);
    expect(resultado.lista[0]?.cuposLibres).toBe(20);
    expect(resultado.detalle.contenidos.map((contenido) => contenido.codigo)).toEqual([
      "P-1.9",
      "T-0001",
    ]);
  });

  it("refuses content that is not published, a date that passed and a caregiver as organizer", async () => {
    const errores = await ejecutar(
      Effect.gen(function* () {
        yield* conContenido;
        const sesiones = yield* SesionesServicio;
        const sinPublicar = yield* Effect.flip(
          sesiones.programar(presencial(5, [borrador.id]), EQUIPO),
        );
        const pasada = yield* Effect.flip(
          sesiones.programar(autoestudio([protocoloMayores.id], -5, -1), EQUIPO),
        );
        const cuidador = yield* Effect.flip(sesiones.programar(presencial(5), CUIDADOR));
        return { sinPublicar, pasada, cuidador };
      }),
    );

    expect(errores.sinPublicar).toBeInstanceOf(SesionInvalida);
    expect(errores.pasada).toBeInstanceOf(SesionInvalida);
    expect(errores.cuidador).toBeInstanceOf(RolNoAutorizado);
  });

  it("fills the seats, keeps a waiting line and gives a freed seat to the first in line", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const sesiones = yield* SesionesServicio;
        const sesion = yield* sesiones.programar(presencial(1), EQUIPO);
        const ana = yield* sesiones.inscribirse(sesion.id, ANA);
        const beto = yield* sesiones.inscribirse(sesion.id, BETO);
        const cami = yield* sesiones.inscribirse(sesion.id, CAMI);
        const repetida = yield* Effect.flip(sesiones.inscribirse(sesion.id, BETO));
        yield* sesiones.cancelarInscripcion(sesion.id, ANA);
        const lista = yield* sesiones.inscripciones(sesion.id, EQUIPO);
        return { ana, beto, cami, repetida, lista };
      }),
    );

    expect(resultado.ana.estado).toBe("inscrito");
    expect(resultado.beto).toMatchObject({ estado: "en_espera", posicionEspera: 1 });
    expect(resultado.cami).toMatchObject({ estado: "en_espera", posicionEspera: 2 });
    expect(resultado.repetida).toBeInstanceOf(InscripcionNoPermitida);
    expect(
      resultado.lista.map((inscripcion) => [inscripcion.cuidadorId, inscripcion.estado]),
    ).toEqual([
      [BETO, "inscrito"],
      [CAMI, "en_espera"],
      [ANA, "cancelado"],
    ]);
  });

  it("closes registration of a cancelled session or one that started", async () => {
    const errores = await ejecutar(
      Effect.gen(function* () {
        const sesiones = yield* SesionesServicio;
        const cancelada = yield* sesiones.programar(presencial(10), EQUIPO);
        yield* sesiones.cancelar(cancelada.id, "No hay sala", EQUIPO);
        const empezada = yield* sesiones.programar(presencial(10), EQUIPO);
        yield* yaEmpezo(empezada.id);
        return {
          cancelada: yield* Effect.flip(sesiones.inscribirse(cancelada.id, ANA)),
          empezada: yield* Effect.flip(sesiones.inscribirse(empezada.id, ANA)),
        };
      }),
    );

    expect(errores.cancelada).toMatchObject({ motivo: "La sesión fue cancelada" });
    expect(errores.empezada).toMatchObject({ motivo: "La sesión ya empezó" });
  });

  it("takes attendance once the session starts and queues it for the PIN, with corrections", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const sesiones = yield* SesionesServicio;
        const sesion = yield* sesiones.programar(presencial(1), EQUIPO);
        yield* sesiones.inscribirse(sesion.id, ANA);
        yield* sesiones.inscribirse(sesion.id, BETO);
        const antes = yield* Effect.flip(
          sesiones.marcarAsistencia(sesion.id, { cuidadorId: ANA, asistio: true }, EQUIPO),
        );
        yield* yaEmpezo(sesion.id);
        const enEspera = yield* Effect.flip(
          sesiones.marcarAsistencia(sesion.id, { cuidadorId: BETO, asistio: true }, EQUIPO),
        );
        const asistio = yield* sesiones.marcarAsistencia(
          sesion.id,
          { cuidadorId: ANA, asistio: true },
          EQUIPO,
        );
        yield* sesiones.marcarAsistencia(sesion.id, { cuidadorId: ANA, asistio: true }, EQUIPO);
        yield* sesiones.marcarAsistencia(sesion.id, { cuidadorId: ANA, asistio: false }, EQUIPO);
        return { antes, enEspera, asistio, eventos: yield* asistencias };
      }),
    );

    expect(resultado.antes).toMatchObject({ motivo: "La sesión todavía no empieza" });
    expect(resultado.enEspera).toMatchObject({
      motivo: "Solo se marca la asistencia de quien tiene cupo",
    });
    expect(resultado.asistio.estado).toBe("asistio");
    expect(resultado.eventos.map((evento) => evento.valida)).toEqual([true, false]);
  });

  it("marks self-study as attended when the caregiver completes all its content", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* conContenido;
        const sesiones = yield* SesionesServicio;
        const progreso = yield* ProgresoServicio;
        const sesion = yield* sesiones.programar(
          autoestudio([protocoloMayores.id, tarjetaAlterada.id]),
          EQUIPO,
        );
        const avance = (contenidoId: string) =>
          new AvanceContenido({
            clientId: crypto.randomUUID(),
            contenidoId,
            porcentaje: 100,
            ultimaPosicion: 0,
            segundosVistos: 30,
          });
        yield* sesiones.inscribirse(sesion.id, ANA);
        yield* progreso.registrarAvances(ANA, [avance(protocoloMayores.id)]);
        const aMitad = (yield* sesiones.detalle(sesion.id, ANA)).resumen.miInscripcion;
        yield* progreso.registrarAvances(ANA, [avance(tarjetaAlterada.id)]);
        const alFinal = (yield* sesiones.detalle(sesion.id, ANA)).resumen.miInscripcion;
        return { aMitad, alFinal, eventos: yield* asistencias };
      }),
    );

    expect(resultado.aMitad?.estado).toBe("inscrito");
    expect(resultado.alFinal?.estado).toBe("asistio");
    expect(resultado.eventos).toEqual([{ valida: true, cuidadorId: ANA }]);
  });
});
