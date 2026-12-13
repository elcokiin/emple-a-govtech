import { describe, expect, test } from "vitest";
import { UsuarioCatalogo } from "@govtech/domain/catalogo";
import { AnalisisSentimientoCatarsis, MINIMO_PARA_SENTIMIENTOS } from "@govtech/domain/catarsis";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import { CatarsisServicio } from "./catarsis.ts";
import { sembrarCatarsisDemo } from "./catarsis-demo.ts";
import { LiderServicio } from "./lider.ts";
import { RutaServicio } from "./ruta.ts";
import { ejecutar, ejecutarExit } from "./prueba-base.ts";

const ENTRENADOR = new UsuarioCatalogo({
  id: "00000000-0000-4000-8000-00000000e001",
  roles: ["autor", "revisor"],
});
const SERVIDOR_1 = "00000000-0000-4000-8000-00000000c101";
const SERVIDOR_2 = "00000000-0000-4000-8000-00000000c102";
const SERVIDOR_3 = "00000000-0000-4000-8000-00000000c103";
const SERVIDOR_4 = "00000000-0000-4000-8000-00000000c104";
const SERVIDOR_5 = "00000000-0000-4000-8000-00000000c105";
const USUARIO_SERVIDOR = new UsuarioCatalogo({ id: SERVIDOR_1, roles: ["cuidador"] });

describe("catarsis por WhatsApp y sentimientos agregados", () => {
  test("vincula teléfono con servidor y entidad, y retro-asocia catarsis previas", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        const lider = yield* LiderServicio;

        yield* lider.asignar(SERVIDOR_1, "SG");

        // Primero llega una catarsis antes de que el usuario haya vinculado su teléfono
        const { registro: previa, creado: previaCreada } = yield* catarsis.guardarPendiente({
          mensajeWhatsappId: "wamid.previa",
          identidadWhatsapp: "+573001234567",
          telefono: "+573001234567",
          transcripcion: "Hoy atendí un caso difícil en ventanilla.",
          datosOcultos: 0,
        });
        expect(previaCreada).toBe(true);
        expect(previa.cuidadorId).toBeNull();
        expect(previa.entidadCodigo).toBeNull();

        // Reintento del mismo mensaje de WhatsApp es idempotente
        const duplicada = yield* catarsis.guardarPendiente({
          mensajeWhatsappId: "wamid.previa",
          identidadWhatsapp: "+573001234567",
          telefono: "+573001234567",
          transcripcion: "Hoy atendí un caso difícil en ventanilla.",
          datosOcultos: 0,
        });
        expect(duplicada.creado).toBe(false);
        expect(duplicada.registro.id).toBe(previa.id);

        // Al vincular el número, retro-asocia las catarsis sin usuario de ese teléfono
        yield* catarsis.vincularTelefono(SERVIDOR_1, "+573001234567");
        const telefono = yield* catarsis.telefonoDe(SERVIDOR_1);
        expect(telefono.telefono).toBe("+573001234567");

        // Una nueva catarsis ya nace asociada al servidor y a su entidad (y supervisor)
        const { registro: nueva } = yield* catarsis.guardarPendiente({
          mensajeWhatsappId: "wamid.nueva",
          identidadWhatsapp: "+573001234567",
          telefono: "+573001234567",
          transcripcion: "Hoy cerré bien la jornada con el equipo.",
          datosOcultos: 0,
        });
        const mias = yield* catarsis.misCatarsis(SERVIDOR_1);

        return { nueva, mias };
      }),
    );

    expect(resultado.nueva.cuidadorId).toBe(SERVIDOR_1);
    expect(resultado.nueva.entidadCodigo).toBe("SG");
    expect(resultado.mias).toHaveLength(2);
  });

  test("impide que otro servidor secuestre un teléfono ya vinculado y solo permite reasignación administrativa", async () => {
    const conflicto = await ejecutarExit(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        yield* catarsis.vincularTelefono(SERVIDOR_1, "+573008887766");
        return yield* catarsis.vincularTelefono(SERVIDOR_2, "+573008887766");
      }),
    );
    expect(Exit.isFailure(conflicto)).toBe(true);

    const reasignado = await ejecutar(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        yield* catarsis.vincularTelefono(SERVIDOR_1, "+573008887766");
        yield* catarsis.vincularTelefono(SERVIDOR_2, "+573008887766", {
          permitirReasignar: true,
        });
        const dePrimero = yield* catarsis.telefonoDe(SERVIDOR_1);
        const deSegundo = yield* catarsis.telefonoDe(SERVIDOR_2);
        return { dePrimero, deSegundo };
      }),
    );
    expect(reasignado.dePrimero.telefono).toBeNull();
    expect(reasignado.deSegundo.telefono).toBe("+573008887766");
  });

  test("autorizar guarda análisis, alimenta indicadores de Catarsis sin duplicar y rechazar la deja privada", async () => {
    const resultado = await ejecutar(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        const ruta = yield* RutaServicio;
        yield* catarsis.vincularTelefono(SERVIDOR_1, "+573009998877");

        const { registro: primera } = yield* catarsis.guardarPendiente({
          mensajeWhatsappId: "wamid.aut1",
          identidadWhatsapp: "+573009998877",
          telefono: "+573009998877",
          transcripcion: "Me sentí sobrecargado hoy pero pude orientar a la señora.",
          datosOcultos: 1,
        });

        const analisis = new AnalisisSentimientoCatarsis({
          sentimiento: "negativo",
          sensacion: "cargado",
          satisfaccion: "baja",
          puntajeSatisfaccion: 28,
          confianza: 0.88,
          requiereApoyo: false,
          origen: "jev",
          modelo: "jev-test",
        });

        const autorizada = yield* catarsis.autorizar(primera.id, analisis);
        // Un reintento de autorización no debe duplicar la fila en catarsis_entrada
        yield* catarsis.autorizar(primera.id, analisis);

        const { registro: segunda } = yield* catarsis.guardarPendiente({
          mensajeWhatsappId: "wamid.rec1",
          identidadWhatsapp: "+573009998877",
          telefono: "+573009998877",
          transcripcion: "Esto prefiero dejarlo solo para mí.",
          datosOcultos: 0,
        });

        const rechazada = yield* catarsis.rechazar(segunda.id);
        const pendienteDespues = yield* catarsis.obtenerPendiente("+573009998877");
        const entradasCatarsis = yield* ruta.misEntradasCatarsis(SERVIDOR_1);
        const borradaOtraPersona = yield* catarsis.borrarMia(SERVIDOR_2, segunda.id);
        const borradaIdInvalido = yield* catarsis.borrarMia(SERVIDOR_1, "no-es-uuid");
        const borradaPropia = yield* catarsis.borrarMia(SERVIDOR_1, segunda.id);

        return {
          autorizada,
          rechazada,
          pendienteDespues,
          entradasCatarsis,
          borradaOtraPersona,
          borradaIdInvalido,
          borradaPropia,
        };
      }),
    );

    expect(Option.isSome(resultado.autorizada)).toBe(true);
    if (Option.isSome(resultado.autorizada)) {
      expect(resultado.autorizada.value.estadoConsentimiento).toBe("autorizado");
      expect(resultado.autorizada.value.analisis?.sentimiento).toBe("negativo");
    }
    expect(Option.isSome(resultado.rechazada)).toBe(true);
    if (Option.isSome(resultado.rechazada)) {
      expect(resultado.rechazada.value.estadoConsentimiento).toBe("rechazado");
      expect(resultado.rechazada.value.analisis).toBeNull();
    }
    expect(Option.isNone(resultado.pendienteDespues)).toBe(true);
    expect(resultado.entradasCatarsis).toHaveLength(1);
    const primeraEntrada = resultado.entradasCatarsis[0]?.entrada;
    expect(primeraEntrada?.tipo).toBe("sensacion");
    if (primeraEntrada?.tipo === "sensacion") {
      expect(primeraEntrada.comentario).toBe("");
    }
    expect(resultado.borradaOtraPersona.borrada).toBe(false);
    expect(resultado.borradaIdInvalido.borrada).toBe(false);
    expect(resultado.borradaPropia.borrada).toBe(true);
  });

  test("resumenSentimientos exige rol de equipo y aplica umbral mínimo de 5 respuestas", async () => {
    const denegado = await ejecutarExit(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        return yield* catarsis.resumenSentimientos(USUARIO_SERVIDOR);
      }),
    );
    expect(Exit.isFailure(denegado)).toBe(true);

    const resumenBajoUmbral = await ejecutar(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        const lider = yield* LiderServicio;
        yield* lider.asignar(SERVIDOR_1, "SG");
        yield* catarsis.vincularTelefono(SERVIDOR_1, "+573001000001");

        const { registro: creada } = yield* catarsis.guardarPendiente({
          mensajeWhatsappId: "wamid.uno",
          identidadWhatsapp: "+573001000001",
          telefono: "+573001000001",
          transcripcion: "Todo tranquilo hoy.",
          datosOcultos: 0,
        });
        yield* catarsis.autorizar(
          creada.id,
          new AnalisisSentimientoCatarsis({
            sentimiento: "positivo",
            sensacion: "bien",
            satisfaccion: "alta",
            puntajeSatisfaccion: 90,
            confianza: 0.9,
            requiereApoyo: false,
            origen: "jev",
          }),
        );
        return yield* catarsis.resumenSentimientos(ENTRENADOR);
      }),
    );

    expect(resumenBajoUmbral.totalAutorizadas).toBe(1);
    expect(resumenBajoUmbral.minimoParaTotales).toBe(MINIMO_PARA_SENTIMIENTOS);
    expect(resumenBajoUmbral.sentimientos).toBeNull();
    expect(resumenBajoUmbral.porEntidad[0]?.visible).toBe(false);
    expect(resumenBajoUmbral.porEntidad[0]?.sentimientos).toBeNull();

    const resumenConDemo = await ejecutar(
      Effect.gen(function* () {
        const catarsis = yield* CatarsisServicio;
        const lider = yield* LiderServicio;
        const servidores = [SERVIDOR_1, SERVIDOR_2, SERVIDOR_3, SERVIDOR_4, SERVIDOR_5];
        for (const servidor of servidores) {
          yield* lider.asignar(servidor, "SG");
        }
        yield* sembrarCatarsisDemo(servidores);
        // Idempotent when called twice
        yield* sembrarCatarsisDemo(servidores);
        return yield* catarsis.resumenSentimientos(ENTRENADOR);
      }),
    );

    expect(resumenConDemo.totalAutorizadas).toBe(6);
    expect(resumenConDemo.totalRechazadas).toBe(1);
    expect(resumenConDemo.incluyeDatosDemo).toBe(true);
    expect(resumenConDemo.sentimientos).not.toBeNull();
    expect(resumenConDemo.satisfaccionPromedio).not.toBeNull();
    expect(resumenConDemo.porEntidad[0]?.visible).toBe(true);
  });
});
