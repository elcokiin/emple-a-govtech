import {
  AvanceContenido,
  DatosSesion,
  InscripcionNoPermitida,
  PedidoRecomendacion,
  RolNoAutorizado,
  SesionInvalida,
  SesionNoEncontrada,
  UsuarioCatalogo,
} from "@govtech/domain/catalogo";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { ContenidoRepo } from "./contenido-repo.ts";
import { protocoloMayores, tarjetaAlterada } from "./datos-prueba.ts";
import { LiderServicio, propuestaPorReglas } from "./lider.ts";
import { ProgresoServicio } from "./progreso.ts";
import { ejecutar } from "./prueba-base.ts";
import { SesionesServicio } from "./sesiones.ts";

const LIDER = new UsuarioCatalogo({ id: "e0000000-0000-4000-8000-0000000000d1", roles: ["lider"] });
const ENTRENADOR = new UsuarioCatalogo({
  id: "e0000000-0000-4000-8000-0000000000e1",
  roles: ["autor", "revisor"],
});
const ANA = "e0000000-0000-4000-8000-0000000000c1";
const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();
const dia = (dias: number) => enDias(dias).slice(0, 10);

const presencial = (contenidoIds: ReadonlyArray<string>) =>
  Schema.decodeUnknownSync(DatosSesion)({
    titulo: "Taller de la entidad",
    descripcion: "Datos de demostración",
    tema: "TEC-PRO",
    agenda: {
      modalidad: "presencial",
      inicio: enDias(3),
      fin: enDias(3.1),
      lugar: "Sede principal",
      cupo: 10,
    },
    contenidoIds,
  });

const curso = (contenidoIds: ReadonlyArray<string>) =>
  Schema.decodeUnknownSync(DatosSesion)({
    titulo: "Curso de la entidad",
    descripcion: "Datos de demostración",
    tema: "TEC-PRO",
    agenda: { modalidad: "virtual_asincronica", disponibleDesde: dia(0), disponibleHasta: dia(10) },
    contenidoIds,
  });

const preparar = Effect.gen(function* () {
  const repo = yield* ContenidoRepo;
  const lider = yield* LiderServicio;
  yield* repo.insertar(tarjetaAlterada);
  yield* repo.insertar(protocoloMayores);
  yield* lider.habilitar(protocoloMayores.id, true, ENTRENADOR);
  yield* lider.asignar(ANA, "SG");
});

describe("leader sessions", () => {
  it("keeps an in-person session pending until a reviewer approves it", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* preparar;
        const sesiones = yield* SesionesServicio;
        const pendiente = yield* sesiones.programar(presencial([protocoloMayores.id]), LIDER, "SG");
        const antes = yield* Effect.flip(sesiones.inscribirse(pendiente.id, ANA, "SG"));
        const lider = yield* Effect.flip(sesiones.aprobar(pendiente.id, LIDER));
        const aprobada = yield* sesiones.aprobar(pendiente.id, ENTRENADOR);
        const inscrita = yield* sesiones.inscribirse(pendiente.id, ANA, "SG");
        return { pendiente, antes, lider, aprobada, inscrita };
      }),
    );

    expect(resultado.pendiente).toMatchObject({ estado: "pendiente", entidad: "SG" });
    expect(resultado.antes).toMatchObject({ motivo: "La sesión espera aprobación" });
    expect(resultado.lider).toBeInstanceOf(RolNoAutorizado);
    expect(resultado.aprobada.estado).toBe("programada");
    expect(resultado.inscrita.estado).toBe("inscrito");
  });

  it("opens a self-study course at once and keeps it within the entity", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* preparar;
        const sesiones = yield* SesionesServicio;
        const sesion = yield* sesiones.programar(curso([protocoloMayores.id]), LIDER, "SG");
        const misma = yield* sesiones.disponibles(ANA, "SG");
        const otra = yield* sesiones.disponibles(ANA, "SDM");
        const ajena = yield* Effect.flip(sesiones.inscribirse(sesion.id, ANA, "SDM"));
        const otroLider = yield* Effect.flip(sesiones.cancelar(sesion.id, "No va", LIDER, "SDM"));
        return { sesion, misma, otra, ajena, otroLider };
      }),
    );

    expect(resultado.sesion.estado).toBe("programada");
    expect(resultado.misma.map((item) => item.sesion.id)).toContain(resultado.sesion.id);
    expect(resultado.otra.map((item) => item.sesion.id)).not.toContain(resultado.sesion.id);
    expect(resultado.ajena).toBeInstanceOf(SesionNoEncontrada);
    expect(resultado.otroLider).toBeInstanceOf(SesionNoEncontrada);
  });

  it("only takes content enabled for leaders, and needs an entity", async () => {
    const errores = await ejecutar(
      Effect.gen(function* () {
        yield* preparar;
        const sesiones = yield* SesionesServicio;
        return {
          noHabilitado: yield* Effect.flip(
            sesiones.programar(curso([tarjetaAlterada.id]), LIDER, "SG"),
          ),
          sinEntidad: yield* Effect.flip(
            sesiones.programar(curso([protocoloMayores.id]), LIDER, null),
          ),
        };
      }),
    );

    expect(errores.noHabilitado).toBeInstanceOf(SesionInvalida);
    expect(errores.sinEntidad).toBeInstanceOf(SesionInvalida);
  });

  it("lets a reviewer turn down a pending session with a reason", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* preparar;
        const sesiones = yield* SesionesServicio;
        const pendiente = yield* sesiones.programar(presencial([]), LIDER, "SG");
        const rechazada = yield* sesiones.rechazar(pendiente.id, "No hay sala ese día", ENTRENADOR);
        const otraVez = yield* Effect.flip(sesiones.aprobar(pendiente.id, ENTRENADOR));
        return { rechazada, otraVez };
      }),
    );

    expect(resultado.rechazada).toMatchObject({
      estado: "rechazada",
      motivoRechazo: "No hay sala ese día",
    });
    expect(resultado.otraVez).toBeInstanceOf(InscripcionNoPermitida);
  });
});

describe("LiderServicio", () => {
  it("assigns entities and lists only enabled, published content", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* preparar;
        const lider = yield* LiderServicio;
        const contenidos = yield* lider.contenidosParaLider;
        const deAna = yield* lider.entidadDe(ANA);
        yield* lider.asignar(ANA, null);
        const sinAsignar = yield* lider.entidadDe(ANA);
        const servidor = yield* Effect.flip(
          lider.habilitar(
            tarjetaAlterada.id,
            true,
            new UsuarioCatalogo({ id: ANA, roles: ["cuidador"] }),
          ),
        );
        return { contenidos, deAna, sinAsignar, servidor };
      }),
    );

    expect(resultado.contenidos.map((item) => item.codigo)).toEqual(["P-1.9"]);
    expect(resultado.deAna).toEqual(Option.some("SG"));
    expect(Option.isNone(resultado.sinAsignar)).toBe(true);
    expect(resultado.servidor).toBeInstanceOf(RolNoAutorizado);
  });

  it("shows totals only from 5 people", async () => {
    const personas = Array.from(
      { length: 5 },
      (_, indice) => `e0000000-0000-4000-8000-00000000010${indice}`,
    );
    const resultado = await ejecutar(
      Effect.gen(function* () {
        yield* preparar;
        const lider = yield* LiderServicio;
        const progreso = yield* ProgresoServicio;
        yield* progreso.registrarAvances(personas[0] ?? ANA, [
          new AvanceContenido({
            clientId: crypto.randomUUID(),
            contenidoId: protocoloMayores.id,
            porcentaje: 100,
            ultimaPosicion: 0,
            segundosVistos: 30,
          }),
        ]);
        return {
          pocas: yield* lider.totales(personas.slice(0, 4)),
          cinco: yield* lider.totales(personas),
        };
      }),
    );

    expect(resultado.pocas).toBeNull();
    expect(resultado.cinco).toMatchObject({
      activosUltimos30Dias: 1,
      contenidosCompletados: 1,
      temasPorReforzar: ["TEC-PRO"],
    });
  });

  it("proposes the topic that matches the goal, else the least practiced one", () => {
    const pedido = (objetivo: string) =>
      new PedidoRecomendacion({ objetivo, modalidad: "virtual_asincronica" });
    const contenidos = [protocoloMayores, tarjetaAlterada];

    // "mayores" matches P-1.9 (Personas mayores).
    expect(
      propuestaPorReglas(pedido("Atender mejor a personas mayores"), contenidos, []),
    ).toMatchObject({
      tema: "TEC-PRO",
      contenidoIds: [protocoloMayores.id, tarjetaAlterada.id],
      origen: "reglas",
    });
    expect(
      propuestaPorReglas(pedido("Trabajo en equipo"), contenidos, ["TEC-PRO"])?.justificacion,
    ).toMatch(/menos actividades/u);
    expect(propuestaPorReglas(pedido("Algo"), [], [])).toBeUndefined();
  });
});
