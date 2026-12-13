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

  it("requires full name in registration mode", () => {
    expect(
      validarLogin({
        modo: "registro",
        nombre: " ",
        correo: "nueva@bogota.gov.co",
        contrasena: "Password2026!",
      }),
    ).toBe("Escribe tu nombre completo.");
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
});
