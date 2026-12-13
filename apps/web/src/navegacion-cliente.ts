/**
 * In-app navigation for the console.
 *
 * Screens live in the URL search params (`?vista=tema&tema=…`), so every link is a real `<a href>`.
 * Without this listener the browser fetches the whole document on every click: the shell, the atoms
 * cache and the scroll position are thrown away and the data is fetched again. A same-document click
 * updates the history in place and tells the search-param atoms to re-read, so React reconciles only
 * what changed.
 *
 * Modified clicks (new tab or window, download), external links and pure in-page anchors keep the
 * browser behavior.
 */

const esClicNormal = (evento: MouseEvent) =>
  !evento.defaultPrevented &&
  evento.button === 0 &&
  !evento.metaKey &&
  !evento.ctrlKey &&
  !evento.shiftKey &&
  !evento.altKey;

const enlaceDesde = (objetivo: EventTarget | null): HTMLAnchorElement | null => {
  if (!(objetivo instanceof Element)) return null;
  const enlace = objetivo.closest("a[href]");
  return enlace instanceof HTMLAnchorElement ? enlace : null;
};

const abreEnOtroDestino = (enlace: HTMLAnchorElement) => {
  if (enlace.target !== "" && enlace.target !== "_self") return true;
  if (enlace.hasAttribute("download")) return true;
  return enlace.rel.split(/\s+/).includes("external");
};

const esMismoDocumento = (url: URL) =>
  url.origin === window.location.origin && url.pathname === window.location.pathname;

/** Only the hash changes: the browser already moves focus and scrolls. */
const soloCambiaElHash = (url: URL) =>
  url.pathname === window.location.pathname && url.search === window.location.search;

/**
 * Scrolls to an in-page target after navigation. The destination may still be loading, so it follows
 * the anchor while the layout settles and stops as soon as the person scrolls or interacts.
 */
function desplazarAlAncla(id: string) {
  const limite = performance.now() + 1000;
  let cancelado = false;

  const cancelar = () => {
    cancelado = true;
  };
  const terminar = () => {
    window.removeEventListener("wheel", cancelar);
    window.removeEventListener("touchstart", cancelar);
    window.removeEventListener("pointerdown", cancelar);
    window.removeEventListener("keydown", cancelar);
  };

  window.addEventListener("wheel", cancelar, { passive: true });
  window.addEventListener("touchstart", cancelar, { passive: true });
  window.addEventListener("pointerdown", cancelar, { passive: true });
  window.addEventListener("keydown", cancelar);

  const paso = () => {
    if (cancelado) {
      terminar();
      return;
    }
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    if (performance.now() < limite) {
      requestAnimationFrame(paso);
    } else {
      terminar();
    }
  };
  requestAnimationFrame(paso);
}

function navegarADestino(destino: URL) {
  const actual = new URL(window.location.href);

  // Clicking the current screen is a no-op with a fresh scroll, not a duplicate history entry.
  if (destino.href === actual.href) {
    window.scrollTo(0, 0);
    return;
  }

  const cambiaDePantalla = destino.searchParams.get("vista") !== actual.searchParams.get("vista");
  window.history.pushState({}, "", `${destino.pathname}${destino.search}${destino.hash}`);
  // The atoms read the URL on `popstate`; this makes them re-read after a push.
  window.dispatchEvent(new PopStateEvent("popstate"));

  requestAnimationFrame(() => {
    if (destino.hash !== "") {
      desplazarAlAncla(destino.hash.slice(1));
      return;
    }
    if (!cambiaDePantalla) return;
    window.scrollTo(0, 0);
    document.getElementById("contenido-principal")?.focus({ preventScroll: true });
  });
}

function alHacerClic(evento: MouseEvent) {
  if (!esClicNormal(evento)) return;
  const enlace = enlaceDesde(evento.target);
  if (enlace === null || abreEnOtroDestino(enlace)) return;

  const destino = new URL(enlace.href);
  if (!esMismoDocumento(destino) || soloCambiaElHash(destino)) return;

  evento.preventDefault();
  navegarADestino(destino);
}

/** Navigates programmatically within the console using the same history update as clicking a link. */
export function navegarCliente(href: string) {
  const destino = new URL(href, window.location.href);
  if (!esMismoDocumento(destino)) {
    window.location.assign(destino.href);
    return;
  }
  if (soloCambiaElHash(destino)) {
    if (destino.hash !== "") {
      desplazarAlAncla(destino.hash.slice(1));
    }
    return;
  }
  navegarADestino(destino);
}

let instalada = false;

/** Installs the delegated listener once per document. */
export function instalarNavegacionCliente() {
  if (instalada) return;
  instalada = true;
  document.addEventListener("click", alHacerClic);
}
