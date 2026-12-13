/**
 * Light/dark theme toggle.
 *
 * The palette lives in `packages/ui/src/styles/globals.css`: `.dark` remaps every color role, and
 * the `dark` variant matches any descendant of `.dark`. Putting the class on `<html>` therefore
 * repaints the whole document, including the portal-rendered toaster.
 *
 * The document class is the single source of truth: the toggle button and the `d` shortcut both read
 * it and write through `alternarTema`, so they never disagree. Pressing `d` toggles the theme
 * anywhere in the app, except while typing in an editable field. The choice is remembered in
 * `localStorage`; without one, the operating system preference decides.
 */

import { useSyncExternalStore } from "react";

export type Tema = "claro" | "oscuro";

const CLAVE = "tema";

const oyentes = new Set<() => void>();

const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};

const avisar = () => {
  for (const oyente of oyentes) oyente();
};

const esOscuro = () => document.documentElement.classList.contains("dark");

const preferenciaDelSistema = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Private mode may reject storage; the theme still applies for this visit. */
const leer = () => {
  try {
    return window.localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
};

const guardar = (oscuro: boolean) => {
  try {
    window.localStorage.setItem(CLAVE, oscuro ? "oscuro" : "claro");
  } catch {
    // Ignored: the theme still applies for this visit.
  }
};

const aplicar = (oscuro: boolean) => {
  document.documentElement.classList.toggle("dark", oscuro);
  // Native controls (scrollbars, form widgets) follow the theme too.
  document.documentElement.style.colorScheme = oscuro ? "dark" : "light";
};

const temaEnServidor = (): Tema => "claro";

/** The theme currently painted on the document. */
export const temaActual = (): Tema => (esOscuro() ? "oscuro" : "claro");

/** Re-renders the caller whenever the theme changes, wherever the change came from. */
export const useTema = () => useSyncExternalStore(suscribir, temaActual, temaEnServidor);

/** Applies the opposite theme, remembers it and notifies every subscriber. */
export const alternarTema = () => {
  const oscuro = !esOscuro();
  aplicar(oscuro);
  guardar(oscuro);
  avisar();
};

/** Editable fields own the `d` key: the shortcut must never steal a letter being typed. */
const esCampoEditable = (objetivo: EventTarget | null) => {
  if (!(objetivo instanceof HTMLElement)) return false;
  if (objetivo.isContentEditable) return true;
  if (objetivo instanceof HTMLInputElement) return true;
  if (objetivo instanceof HTMLTextAreaElement) return true;
  if (objetivo instanceof HTMLSelectElement) return true;
  return objetivo.closest("[contenteditable='true']") !== null;
};

const alPresionar = (evento: KeyboardEvent) => {
  if (evento.key.toLowerCase() !== "d") return;
  if (evento.repeat) return;
  if (evento.metaKey || evento.ctrlKey || evento.altKey) return;
  if (evento.defaultPrevented || esCampoEditable(evento.target)) return;
  evento.preventDefault();
  alternarTema();
};

let instalado = false;

/** Applies the saved theme and installs the shortcut once per document. */
export function instalarTemaInterfaz() {
  if (instalado) return;
  instalado = true;

  const guardado = leer();
  aplicar(guardado === null ? preferenciaDelSistema() : guardado === "oscuro");

  window.addEventListener("keydown", alPresionar);
}
