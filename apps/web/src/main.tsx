import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@govtech/ui/globals.css";
import { Toaster } from "@govtech/ui";
import { CatalogoApp } from "./catalogo/catalogo-app.tsx";
import { instalarNavegacionCliente } from "./navegacion-cliente.ts";
import { instalarTemaInterfaz } from "./tema-interfaz.ts";

instalarNavegacionCliente();
instalarTemaInterfaz();

const container = document.getElementById("root");

if (container === null) {
  throw new Error("Root element #root was not found.");
}

createRoot(container).render(
  <StrictMode>
    <CatalogoApp />
    <Toaster />
  </StrictMode>,
);
