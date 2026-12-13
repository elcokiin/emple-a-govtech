import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@govtech/ui/globals.css";
import { RutaApp } from "./ruta-app.tsx";

const container = document.getElementById("root");

if (container === null) {
  throw new Error("Root element #root was not found.");
}

createRoot(container).render(
  <StrictMode>
    <RutaApp />
  </StrictMode>,
);
