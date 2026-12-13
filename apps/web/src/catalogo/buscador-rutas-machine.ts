import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { assign, fromCallback, setup } from "xstate";
import type { NavItem, NavSection } from "./marco.tsx";

const CLAVE_RECIENTES = "emplea:rutas-recientes";
export const MAX_RECIENTES = 4;

const decodificarRecientes = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(Schema.String)),
);

/** Normalizes Spanish text for accent- and case-insensitive matching. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export interface OpcionBusqueda {
  readonly clave: string;
  readonly indice: number;
  readonly item: NavItem;
  readonly seccionTitulo: string;
  readonly reciente: boolean;
}

export interface GrupoBusqueda {
  readonly id: string;
  readonly title: string;
  readonly opciones: ReadonlyArray<OpcionBusqueda>;
}

export interface ResultadoBusqueda {
  readonly grupos: ReadonlyArray<GrupoBusqueda>;
  readonly opciones: ReadonlyArray<OpcionBusqueda>;
}

/**
 * Builds the visible groups and flat selectable option list for the route command palette.
 * Empty queries prepend valid recent destinations for the current role; non-empty queries match
 * every whitespace-separated token against label, section title, and badge.
 */
export function construirGruposBusqueda(
  sections: ReadonlyArray<NavSection>,
  consulta: string,
  recientesIds: ReadonlyArray<string>,
): ResultadoBusqueda {
  const porId = new Map<string, { readonly item: NavItem; readonly seccionTitulo: string }>();
  for (const section of sections) {
    for (const item of section.items) {
      if (!porId.has(item.id)) {
        porId.set(item.id, { item, seccionTitulo: section.title });
      }
    }
  }

  const normalizada = normalizarTexto(consulta);
  const terminos = normalizada === "" ? [] : normalizada.split(/\s+/);

  const grupos: Array<GrupoBusqueda> = [];
  const opciones: Array<OpcionBusqueda> = [];

  if (terminos.length === 0) {
    const opcionesRecientes: Array<OpcionBusqueda> = [];
    for (const id of recientesIds) {
      const entrada = porId.get(id);
      if (entrada === undefined) continue;
      const opcion: OpcionBusqueda = {
        clave: `recientes:${entrada.item.id}`,
        indice: opciones.length,
        item: entrada.item,
        seccionTitulo: entrada.seccionTitulo,
        reciente: true,
      };
      opciones.push(opcion);
      opcionesRecientes.push(opcion);
      if (opcionesRecientes.length >= MAX_RECIENTES) break;
    }

    if (opcionesRecientes.length > 0) {
      grupos.push({
        id: "recientes",
        title: "Recientes",
        opciones: opcionesRecientes,
      });
    }
  }

  for (const section of sections) {
    const opcionesSeccion: Array<OpcionBusqueda> = [];
    for (const item of section.items) {
      if (terminos.length > 0) {
        const textoBuscable = normalizarTexto(`${item.label} ${section.title} ${item.badge ?? ""}`);
        const coincide = terminos.every((termino) => textoBuscable.includes(termino));
        if (!coincide) continue;
      }

      const opcion: OpcionBusqueda = {
        clave: `${section.id}:${item.id}`,
        indice: opciones.length,
        item,
        seccionTitulo: section.title,
        reciente: false,
      };
      opciones.push(opcion);
      opcionesSeccion.push(opcion);
    }

    if (opcionesSeccion.length > 0) {
      grupos.push({
        id: section.id,
        title: section.title,
        opciones: opcionesSeccion,
      });
    }
  }

  return { grupos, opciones };
}

/** Prepends a route ID to recents, keeping each entry unique and capped at `MAX_RECIENTES`. */
export function registrarReciente(
  recientes: ReadonlyArray<string>,
  id: string,
): ReadonlyArray<string> {
  const limpio = id.trim();
  if (limpio === "") return recientes;
  return [limpio, ...recientes.filter((actual) => actual !== limpio)].slice(0, MAX_RECIENTES);
}

/** Wraps active option index cleanly for ArrowUp/ArrowDown navigation. */
export function moverIndice(actual: number, delta: 1 | -1, total: number): number {
  if (total <= 0) return 0;
  const base = actual >= 0 && actual < total ? actual : 0;
  return (base + delta + total) % total;
}

/** Matches `Ctrl+K` (and `Cmd+K` on macOS) without extra modifiers or key repeat. */
export function esAtajoBuscador(evento: {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly repeat: boolean;
}): boolean {
  if (evento.repeat) return false;
  if (evento.altKey || evento.shiftKey) return false;
  if (!evento.ctrlKey && !evento.metaKey) return false;
  return evento.key.toLowerCase() === "k";
}

/** Reads persisted recent route IDs safely; private browsing falls back to empty. */
export function leerRecientes(): ReadonlyArray<string> {
  try {
    const crudo = globalThis.localStorage?.getItem(CLAVE_RECIENTES);
    if (crudo === null || crudo === undefined) return [];
    const decodificado = decodificarRecientes(crudo);
    return Option.isSome(decodificado) ? decodificado.value.slice(0, MAX_RECIENTES) : [];
  } catch {
    return [];
  }
}

/** Persists recent route IDs safely; private browsing ignores storage errors. */
export function guardarRecientes(recientes: ReadonlyArray<string>): void {
  try {
    globalThis.localStorage?.setItem(CLAVE_RECIENTES, JSON.stringify(recientes));
  } catch {
    // Ignored: recents still work in memory during this session.
  }
}

export interface BuscadorRutasContext {
  readonly consulta: string;
  readonly indiceActivo: number;
  readonly recientes: ReadonlyArray<string>;
  readonly escucharAtajo: boolean;
  readonly guardar: (recientes: ReadonlyArray<string>) => void;
}

export type BuscadorRutasEvent =
  | { readonly type: "abrir" }
  | { readonly type: "cerrar" }
  | { readonly type: "alternar" }
  | { readonly type: "buscar"; readonly consulta: string }
  | { readonly type: "mover"; readonly delta: 1 | -1; readonly total: number }
  | { readonly type: "enfocar"; readonly indice: number }
  | { readonly type: "seleccionar"; readonly id: string }
  | { readonly type: "registrarVisita"; readonly id: string };

export interface BuscadorRutasInput {
  readonly escucharAtajo?: boolean;
  readonly inicialesRecientes?: ReadonlyArray<string>;
  readonly guardar?: (recientes: ReadonlyArray<string>) => void;
}

const atajoTecladoActor = fromCallback<BuscadorRutasEvent, { readonly activo: boolean }>(
  ({ input, sendBack }) => {
    if (!input.activo) return;
    const ventana = globalThis.window;
    if (ventana === undefined) return;

    const alPresionar = (evento: KeyboardEvent) => {
      if (!esAtajoBuscador(evento)) return;
      evento.preventDefault();
      sendBack({ type: "alternar" });
    };

    ventana.addEventListener("keydown", alPresionar);
    return () => {
      ventana.removeEventListener("keydown", alPresionar);
    };
  },
);

const actores = {
  atajoTeclado: atajoTecladoActor,
};

const buscadorRutasSetup = setup<
  BuscadorRutasContext,
  BuscadorRutasEvent,
  typeof actores,
  {},
  {},
  never,
  never,
  string,
  BuscadorRutasInput | undefined
>({
  actors: actores,
});

/**
 * State machine for the sidebar Ctrl+K route search dialog. Owns open/closed state, search query,
 * active keyboard selection index, persisted recent routes, and the global `Ctrl+K` listener.
 */
export const buscadorRutasMachine = buscadorRutasSetup.createMachine({
  id: "buscador-rutas",
  initial: "cerrado",
  context: ({ input }) => ({
    consulta: "",
    indiceActivo: 0,
    recientes: input?.inicialesRecientes ?? leerRecientes(),
    escucharAtajo: input?.escucharAtajo ?? true,
    guardar: input?.guardar ?? guardarRecientes,
  }),
  invoke: {
    src: "atajoTeclado",
    input: ({ context }) => ({ activo: context.escucharAtajo }),
  },
  on: {
    registrarVisita: {
      actions: assign({
        recientes: ({ context, event }) => {
          const siguientes = registrarReciente(context.recientes, event.id);
          context.guardar(siguientes);
          return siguientes;
        },
      }),
    },
  },
  states: {
    cerrado: {
      on: {
        abrir: {
          target: "abierto",
          actions: assign({ consulta: "", indiceActivo: 0 }),
        },
        alternar: {
          target: "abierto",
          actions: assign({ consulta: "", indiceActivo: 0 }),
        },
      },
    },
    abierto: {
      on: {
        cerrar: {
          target: "cerrado",
          actions: assign({ consulta: "", indiceActivo: 0 }),
        },
        alternar: {
          target: "cerrado",
          actions: assign({ consulta: "", indiceActivo: 0 }),
        },
        buscar: {
          actions: assign({
            consulta: ({ event }) => event.consulta,
            indiceActivo: 0,
          }),
        },
        mover: {
          actions: assign({
            indiceActivo: ({ context, event }) =>
              moverIndice(context.indiceActivo, event.delta, event.total),
          }),
        },
        enfocar: {
          actions: assign({
            indiceActivo: ({ event }) => Math.max(0, event.indice),
          }),
        },
        seleccionar: {
          target: "cerrado",
          actions: assign({
            consulta: "",
            indiceActivo: 0,
            recientes: ({ context, event }) => {
              const siguientes = registrarReciente(context.recientes, event.id);
              context.guardar(siguientes);
              return siguientes;
            },
          }),
        },
      },
    },
  },
});
