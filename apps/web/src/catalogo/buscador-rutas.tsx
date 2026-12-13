import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Kbd,
  KbdGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  cn,
  useSidebar,
} from "@govtech/ui";
import { Search } from "lucide-react";
import { type KeyboardEvent, useId, useRef } from "react";
import { navegarCliente } from "../navegacion-cliente.ts";
import {
  type OpcionBusqueda,
  construirGruposBusqueda,
  moverIndice,
} from "./buscador-rutas-machine.ts";
import type { NavSection } from "./marco.tsx";

export interface BotonBuscarRutasProps {
  readonly alAbrir: () => void;
}

/**
 * Sidebar trigger for the route command palette. Renders an input-like search bar with a `Ctrl K`
 * hint when expanded and collapses cleanly to an icon button with tooltip when collapsed.
 */
export function BotonBuscarRutas({ alAbrir }: BotonBuscarRutasProps) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          type="button"
          variant="outline"
          tooltip="Buscar rutas (Ctrl+K)"
          aria-label="Buscar rutas (Ctrl+K)"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={alAbrir}
          className="text-muted-foreground hover:text-sidebar-accent-foreground"
        >
          <Search aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]:hidden">
            Buscar rutas…
          </span>
          <KbdGroup className="shrink-0 group-data-[collapsible=icon]:hidden">
            <Kbd className="border border-border/80 bg-background/80 px-1.5 text-[11px]">Ctrl</Kbd>
            <Kbd className="border border-border/80 bg-background/80 px-1.5 text-[11px]">K</Kbd>
          </KbdGroup>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export interface BuscadorRutasDialogProps {
  readonly abierto: boolean;
  readonly consulta: string;
  readonly indiceActivo: number;
  readonly recientes: ReadonlyArray<string>;
  readonly sections: ReadonlyArray<NavSection>;
  readonly alCerrar: () => void;
  readonly alBuscar: (consulta: string) => void;
  readonly alMover: (delta: 1 | -1, total: number) => void;
  readonly alEnfocar: (indice: number) => void;
  readonly alSeleccionar: (id: string) => void;
}

/**
 * Command palette dialog for jumping to any route available to the current user. Positioned above
 * vertical center with grouped results, recent destinations, and full keyboard navigation.
 */
export function BuscadorRutasDialog({
  abierto,
  consulta,
  indiceActivo,
  recientes,
  sections,
  alCerrar,
  alBuscar,
  alMover,
  alEnfocar,
  alSeleccionar,
}: BuscadorRutasDialogProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const idLista = useId();
  const idOpcionPrefijo = useId();
  const listaRef = useRef<HTMLDivElement | null>(null);

  const { grupos, opciones } = construirGruposBusqueda(sections, consulta, recientes);
  const indiceSeguro = opciones.length === 0 ? -1 : Math.min(indiceActivo, opciones.length - 1);
  const opcionActiva = indiceSeguro >= 0 ? opciones[indiceSeguro] : undefined;

  const desplazarOpcion = (indice: number) => {
    const nodo = listaRef.current?.querySelector(`[data-opcion-indice="${indice}"]`);
    if (nodo instanceof HTMLElement) {
      nodo.scrollIntoView({ block: "nearest" });
    }
  };

  const elegirOpcion = (opcion: OpcionBusqueda) => {
    alSeleccionar(opcion.item.id);
    if (isMobile) {
      setOpenMobile(false);
    }
    navegarCliente(opcion.item.href);
  };

  const alPresionarTecla = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      if (opciones.length === 0) return;
      const siguiente = moverIndice(indiceSeguro, 1, opciones.length);
      alMover(1, opciones.length);
      desplazarOpcion(siguiente);
      return;
    }

    if (evento.key === "ArrowUp") {
      evento.preventDefault();
      if (opciones.length === 0) return;
      const siguiente = moverIndice(indiceSeguro, -1, opciones.length);
      alMover(-1, opciones.length);
      desplazarOpcion(siguiente);
      return;
    }

    if (evento.key === "Home" && opciones.length > 0) {
      evento.preventDefault();
      alEnfocar(0);
      desplazarOpcion(0);
      return;
    }

    if (evento.key === "End" && opciones.length > 0) {
      evento.preventDefault();
      const ultimo = opciones.length - 1;
      alEnfocar(ultimo);
      desplazarOpcion(ultimo);
      return;
    }

    if (evento.key === "Enter" && opcionActiva !== undefined) {
      evento.preventDefault();
      elegirOpcion(opcionActiva);
    }
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => {
        if (!siguiente) alCerrar();
      }}
    >
      <DialogContent
        position="top"
        showCloseButton={false}
        className="max-w-xl gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">Buscar rutas</DialogTitle>
        <DialogDescription className="sr-only">
          Busca y navega rápidamente a cualquier pantalla disponible en tu menú.
        </DialogDescription>

        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={idLista}
            aria-activedescendant={
              opcionActiva === undefined ? undefined : `${idOpcionPrefijo}-${opcionActiva.indice}`
            }
            aria-label="Buscar páginas y rutas"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Buscar páginas y rutas…"
            value={consulta}
            onChange={(evento) => alBuscar(evento.currentTarget.value)}
            onKeyDown={alPresionarTecla}
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar buscador"
            className="rounded-sm focus-ring"
          >
            <Kbd className="border border-border bg-muted/70 px-1.5 text-[11px] hover:text-foreground">
              Esc
            </Kbd>
          </button>
        </div>

        <div
          ref={listaRef}
          id={idLista}
          role="listbox"
          aria-label="Rutas disponibles"
          className="max-h-[min(56vh,25rem)] overflow-y-auto overscroll-contain p-2 [scrollbar-width:thin]"
        >
          {grupos.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              No se encontraron rutas para «{consulta.trim()}».
            </div>
          ) : (
            grupos.map((grupo, indiceGrupo) => (
              <div key={grupo.id} role="group" aria-label={grupo.title}>
                {indiceGrupo > 0 ? (
                  <div className="my-2 border-t border-border/70" role="separator" />
                ) : null}
                <div className="px-3 pt-1.5 pb-1 text-xs font-semibold text-muted-foreground">
                  {grupo.title}
                </div>
                <div className="flex flex-col gap-0.5">
                  {grupo.opciones.map((opcion) => {
                    const Icon = opcion.item.icon;
                    const seleccionado = opcion.indice === indiceSeguro;
                    return (
                      <button
                        key={opcion.clave}
                        id={`${idOpcionPrefijo}-${opcion.indice}`}
                        type="button"
                        role="option"
                        tabIndex={-1}
                        aria-selected={seleccionado}
                        data-opcion-indice={opcion.indice}
                        onMouseEnter={() => alEnfocar(opcion.indice)}
                        onClick={() => elegirOpcion(opcion)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors outline-hidden",
                          seleccionado
                            ? "bg-accent text-accent-foreground dark:bg-improve/75 dark:text-foreground"
                            : "text-popover-foreground/90 hover:bg-muted/60",
                        )}
                      >
                        <Icon
                          aria-hidden="true"
                          className={cn(
                            "size-4 shrink-0",
                            seleccionado ? "text-foreground" : "text-muted-foreground",
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {opcion.item.label}
                        </span>
                        {opcion.item.badge === undefined ? null : (
                          <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                            {opcion.item.badge}
                          </span>
                        )}
                        {opcion.item.active === true ? (
                          <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                            Actual
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border bg-card/40 px-4 py-2.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <KbdGroup>
              <Kbd className="border border-border bg-background/80">↑</Kbd>
              <Kbd className="border border-border bg-background/80">↓</Kbd>
            </KbdGroup>
            <span>para navegar</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd className="border border-border bg-background/80">↵</Kbd>
            <span>para seleccionar</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd className="border border-border bg-background/80 px-1.5">Esc</Kbd>
            <span>para cerrar</span>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
