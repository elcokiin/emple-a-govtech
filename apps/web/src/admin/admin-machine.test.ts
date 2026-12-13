import { UsuarioAutenticado } from "@govtech/domain/auth";
import { createActor } from "xstate";
import { describe, expect, it } from "vitest";
import { adminMachine, filtrarUsuarios, validarNuevoUsuario } from "./admin-machine.ts";

const USUARIOS = [
  new UsuarioAutenticado({
    id: "11111111-1111-4111-8111-111111111111",
    name: "Camila Torres",
    email: "camila@bogota.gov.co",
    role: "servidor",
  }),
  new UsuarioAutenticado({
    id: "22222222-2222-4222-8222-222222222222",
    name: "Mateo Ríos",
    email: "mateo@bogota.gov.co",
    role: "entrenador",
  }),
  new UsuarioAutenticado({
    id: "33333333-3333-4333-8333-333333333333",
    name: "Laura Méndez",
    email: "laura@bogota.gov.co",
    role: "admin",
  }),
];

describe("adminMachine", () => {
  it("filters users by role and search query", () => {
    expect(filtrarUsuarios(USUARIOS, "", "todos")).toHaveLength(3);
    expect(filtrarUsuarios(USUARIOS, "", "entrenador")).toHaveLength(1);
    expect(filtrarUsuarios(USUARIOS, "camila", "todos").map((u) => u.role)).toEqual(["servidor"]);
    expect(filtrarUsuarios(USUARIOS, "laura@bogota", "admin")).toHaveLength(1);
    expect(filtrarUsuarios(USUARIOS, "laura@bogota", "servidor")).toHaveLength(0);
  });

  it("validates new user fields", () => {
    expect(validarNuevoUsuario({ nombre: "", correo: "a@b.co", contrasena: "Password1!" })).toBe(
      "Escribe el nombre completo del usuario.",
    );
    expect(
      validarNuevoUsuario({ nombre: "Ana", correo: "invalido", contrasena: "Password1!" }),
    ).toBe("Escribe un correo electrónico válido.");
    expect(validarNuevoUsuario({ nombre: "Ana", correo: "ana@b.co", contrasena: "123" })).toBe(
      "La contraseña temporal debe tener al menos 8 caracteres.",
    );
    expect(
      validarNuevoUsuario({ nombre: "Ana", correo: "ana@b.co", contrasena: "Password1!" }),
    ).toBeNull();
  });

  it("manages search, form reset and delete confirmation transitions", () => {
    const actor = createActor(adminMachine);
    actor.start();

    actor.send({ type: "buscar", valor: "mateo" });
    actor.send({ type: "filtrarRol", rol: "entrenador" });
    actor.send({ type: "campo", campo: "nombre", valor: "Nuevo Usuario" });
    actor.send({ type: "pedirEliminar", userId: "u-1" });

    expect(actor.getSnapshot().context.busqueda).toBe("mateo");
    expect(actor.getSnapshot().context.filtroRol).toBe("entrenador");
    expect(actor.getSnapshot().context.confirmandoEliminarId).toBe("u-1");

    actor.send({ type: "limpiarFormulario" });
    actor.send({ type: "cancelarEliminar" });
    expect(actor.getSnapshot().context.nombre).toBe("");
    expect(actor.getSnapshot().context.confirmandoEliminarId).toBeNull();
  });
});
