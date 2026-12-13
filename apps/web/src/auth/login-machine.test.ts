import { UsuarioAutenticado } from "@govtech/domain/auth";
import { createActor, fromPromise } from "xstate";
import { describe, expect, it } from "vitest";
import { loginMachine, validarLogin } from "./login-machine.ts";

describe("loginMachine", () => {
  it("validates fields before submitting", () => {
    const actor = createActor(loginMachine, { input: { alAutenticar: () => {} } });
    actor.start();

    actor.send({ type: "enviar" });
    expect(actor.getSnapshot().value).toBe("editando");
    expect(actor.getSnapshot().context.error).toBe("Escribe un correo electrónico válido.");

    actor.send({ type: "campo", campo: "correo", valor: "servidor@bogota.gov.co" });
    actor.send({ type: "campo", campo: "contrasena", valor: "123" });
    actor.send({ type: "enviar" });
    expect(actor.getSnapshot().value).toBe("editando");
    expect(actor.getSnapshot().context.error).toBe(
      "La contraseña debe tener al menos 8 caracteres.",
    );
  });

  it("rejects a password with fewer than eight characters", () => {
    expect(
      validarLogin({
        correo: "servidor@bogota.gov.co",
        contrasena: "123",
      }),
    ).toBe("La contraseña debe tener al menos 8 caracteres.");
  });

  it("transitions to autenticado and invokes callback when auth succeeds", async () => {
    let notificado = false;
    const maquina = loginMachine.provide({
      actors: {
        autenticar: fromPromise(
          async () =>
            new UsuarioAutenticado({
              id: "11111111-1111-4111-8111-111111111111",
              name: "Camila Torres (Demo)",
              email: "servidor@bogota.gov.co",
              role: "servidor",
            }),
        ),
      },
    });
    const actor = createActor(maquina, {
      input: {
        alAutenticar: () => {
          notificado = true;
        },
      },
    });
    actor.start();

    actor.send({
      type: "entrarDemo",
      correo: "servidor@bogota.gov.co",
      contrasena: "Cuidadores2026!",
    });

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(actor.getSnapshot().value).toBe("autenticado");
    expect(notificado).toBe(true);
  });

  it("autocompletes email first, then password, then presses submit before authenticating", async () => {
    let notificado = false;
    const estadosVistos: Array<string> = [];
    let contrasenaAlTerminarCorreo: string | null = null;

    const maquina = loginMachine.provide({
      actors: {
        autenticar: fromPromise(
          async () =>
            new UsuarioAutenticado({
              id: "11111111-1111-4111-8111-111111111111",
              name: "Camila Torres (Demo)",
              email: "servidor@bogota.gov.co",
              role: "servidor",
            }),
        ),
      },
    });

    const actor = createActor(maquina, {
      input: {
        alAutenticar: () => {
          notificado = true;
        },
        tiemposDemo: {
          correoMs: 35,
          pausaEntreCamposMs: 15,
          contrasenaMs: 35,
          pausaAntesClicMs: 15,
          clicMs: 20,
        },
      },
    });

    actor.subscribe((snapshot) => {
      const estado = String(snapshot.value);
      if (estadosVistos.at(-1) !== estado) {
        estadosVistos.push(estado);
      }
      if (estado === "pausaContrasena") {
        contrasenaAlTerminarCorreo = snapshot.context.contrasena;
      }
    });

    actor.start();
    actor.send({
      type: "autocompletarDemo",
      rol: "servidor",
      correo: "servidor@bogota.gov.co",
      contrasena: "Cuidadores2026!",
    });

    await new Promise((resolve) => setTimeout(resolve, 260));

    expect(estadosVistos).toEqual([
      "editando",
      "autocompletandoCorreo",
      "pausaContrasena",
      "autocompletandoContrasena",
      "pausaClic",
      "confirmandoDemo",
      "enviando",
      "autenticado",
    ]);
    expect(contrasenaAlTerminarCorreo).toBe("");
    expect(actor.getSnapshot().context.correo).toBe("servidor@bogota.gov.co");
    expect(actor.getSnapshot().context.contrasena).toBe("Cuidadores2026!");
    expect(notificado).toBe(true);
  });
});
