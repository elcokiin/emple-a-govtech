import { AUTH_PREFIX } from "@govtech/domain/routes";
import { createAuthClient } from "better-auth/client";
import { adminClient } from "better-auth/client/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

const statement = {
  ...defaultStatements,
} as const;

export const controlAccesoCliente = createAccessControl(statement);

export const rolServidorCliente = controlAccesoCliente.newRole({});
export const rolLiderCliente = controlAccesoCliente.newRole({});
export const rolEntrenadorCliente = controlAccesoCliente.newRole({});
export const rolAdminCliente = controlAccesoCliente.newRole({
  ...adminAc.statements,
});

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "";

const baseURL =
  apiBaseUrl !== "" ? apiBaseUrl : (globalThis.location?.origin ?? "http://localhost:3001");

/** Better Auth browser client configured with the four roles (`servidor`, `lider`, `entrenador`, `admin`). */
export const authClient = createAuthClient({
  baseURL,
  basePath: AUTH_PREFIX,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    adminClient({
      ac: controlAccesoCliente,
      roles: {
        servidor: rolServidorCliente,
        lider: rolLiderCliente,
        entrenador: rolEntrenadorCliente,
        admin: rolAdminCliente,
      },
    }),
  ],
});
