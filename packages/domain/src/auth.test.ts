import { describe, expect, it } from "vitest";
import {
  aRolesCatalogo,
  normalizarRolUsuario,
  puedeGestionarCatalogo,
  puedeGestionarUsuarios,
  puedeVerPanelEntrenador,
} from "./auth.ts";

describe("auth domain rules", () => {
  it("normalizes single, multi-role and missing role strings with admin > entrenador > servidor precedence", () => {
    expect(normalizarRolUsuario("servidor")).toBe("servidor");
    expect(normalizarRolUsuario("entrenador")).toBe("entrenador");
    expect(normalizarRolUsuario("admin")).toBe("admin");
    expect(normalizarRolUsuario("servidor, entrenador")).toBe("entrenador");
    expect(normalizarRolUsuario("entrenador,admin")).toBe("admin");
    expect(normalizarRolUsuario(undefined)).toBe("servidor");
    expect(normalizarRolUsuario(null)).toBe("servidor");
    expect(normalizarRolUsuario("desconocido")).toBe("servidor");
    expect(normalizarRolUsuario("lider")).toBe("lider");
    expect(normalizarRolUsuario("lider,entrenador")).toBe("entrenador");
  });

  it("maps application roles to catalog workflow roles", () => {
    expect(aRolesCatalogo("servidor")).toEqual(["cuidador"]);
    expect(aRolesCatalogo("lider")).toEqual(["lider"]);
    expect(aRolesCatalogo("entrenador")).toEqual(["autor", "revisor", "cuidador"]);
    expect(aRolesCatalogo("admin")).toEqual(["autor", "revisor", "cuidador"]);
  });

  it("enforces screen access boundaries by role", () => {
    expect(puedeGestionarCatalogo("servidor")).toBe(false);
    expect(puedeGestionarCatalogo("lider")).toBe(false);
    expect(puedeGestionarUsuarios("lider")).toBe(false);
    expect(puedeGestionarCatalogo("entrenador")).toBe(true);
    expect(puedeGestionarCatalogo("admin")).toBe(true);

    expect(puedeVerPanelEntrenador("servidor")).toBe(false);
    expect(puedeVerPanelEntrenador("entrenador")).toBe(true);
    expect(puedeVerPanelEntrenador("admin")).toBe(true);

    expect(puedeGestionarUsuarios("servidor")).toBe(false);
    expect(puedeGestionarUsuarios("entrenador")).toBe(false);
    expect(puedeGestionarUsuarios("admin")).toBe(true);
  });
});
