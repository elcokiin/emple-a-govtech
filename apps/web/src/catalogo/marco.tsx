import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { NOMBRE_ROL, type UsuarioAutenticado } from "@govtech/domain/auth";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Separator,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  Spinner,
  useSidebar,
} from "@govtech/ui";
import { useMachine } from "@xstate/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { LucideIcon } from "lucide-react";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { cerrarSesionAtom } from "../auth/atoms.ts";
import { BotonTema } from "../boton-tema.tsx";
import { menuAbiertoAtom, menuMovilAtom } from "./atoms.ts";
import { buscadorRutasMachine } from "./buscador-rutas-machine.ts";
import { BotonBuscarRutas, BuscadorRutasDialog } from "./buscador-rutas.tsx";
import { useEnlace } from "./navegacion.tsx";

/** One destination in the sidebar. `href` is a real link, not a handler. */
export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly icon: LucideIcon;
  readonly badge?: string | undefined;
  readonly active?: boolean | undefined;
}

/** A labelled group of destinations. Sections are rendered in order. */
export interface NavSection {
  readonly id: string;
  readonly title: string;
  /** When set, the group title is a real link (e.g. the simulator home). */
  readonly href?: string | undefined;
  readonly items: ReadonlyArray<NavItem>;
}

const inicialesDe = (nombre: string): string =>
  nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("");

/** The active destination, with its section, for the mini header's breadcrumb. */
function destinoActivo(sections: ReadonlyArray<NavSection>) {
  for (const section of sections) {
    for (const item of section.items) {
      if (item.active === true) {
        return { section, item };
      }
    }
  }
  return null;
}

function Cabecera({ sections }: { sections: ReadonlyArray<NavSection> }) {
  const activo = destinoActivo(sections);

  return (
    <header className="sticky top-0 z-20 flex min-h-9 shrink-0 items-center gap-1.5 border-b border-border bg-background/95 px-1.5 backdrop-blur sm:px-3">
      <SidebarTrigger size="icon-xs" />
      <Separator orientation="vertical" className="h-4" />
      <Breadcrumb>
        <BreadcrumbList className="text-xs sm:text-sm">
          {activo === null ? (
            <BreadcrumbItem>
              <BreadcrumbPage>Emple-a</BreadcrumbPage>
            </BreadcrumbItem>
          ) : (
            <>
              <BreadcrumbItem className="hidden sm:inline-flex">
                <span>{activo.section.title}</span>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>{activo.item.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto">
        <BotonTema />
      </div>
    </header>
  );
}

function Navegacion({
  sections,
  alVisitar,
}: {
  sections: ReadonlyArray<NavSection>;
  alVisitar: (id: string) => void;
}) {
  const { isMobile, setOpenMobile } = useSidebar();

  const cerrarEnMovil = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <SidebarContent>
      {sections.map((section) => (
        <SidebarGroup key={section.id}>
          <SidebarGroupLabel>
            {section.href === undefined ? (
              section.title
            ) : (
              <a href={section.href} onClick={cerrarEnMovil} className="hover:underline">
                {section.title}
              </a>
            )}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {section.items.map((item) => {
                const Icon = item.icon;

                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={item.active === true}
                      tooltip={item.label}
                      onClick={() => {
                        alVisitar(item.id);
                        cerrarEnMovil();
                      }}
                      render={
                        <a
                          href={item.href}
                          aria-current={item.active === true ? "page" : undefined}
                        />
                      }
                    >
                      <Icon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    </SidebarMenuButton>
                    {item.badge === undefined ? null : (
                      <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </SidebarContent>
  );
}

function Marca({ alAbrirBuscador }: { alAbrirBuscador: () => void }) {
  const enlace = useEnlace();

  return (
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            size="lg"
            tooltip="Emple-a"
            render={<a href={enlace()} aria-label="Ir al inicio" />}
          >
            <img
              src="/logo-cuidadores-corazon.png"
              alt=""
              className="size-9 shrink-0 rounded-full bg-primary-foreground object-contain p-0.5 group-data-[collapsible=icon]:size-6"
            />
            <span className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate text-base font-extrabold tracking-tight">Emple-a</span>
              <span className="truncate text-xs font-semibold text-muted-foreground">
                Cuidadores de la Confianza
              </span>
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <BotonBuscarRutas alAbrir={alAbrirBuscador} />
    </SidebarHeader>
  );
}

function Cuenta({ usuario }: { usuario: UsuarioAutenticado }) {
  const cerrarSesion = useAtomSet(cerrarSesionAtom);
  const cerrando = AsyncResult.isWaiting(useAtomValue(cerrarSesionAtom));
  const { setOpenMobile } = useSidebar();

  const salir = () => {
    setOpenMobile(false);
    cerrarSesion();
  };

  return (
    <SidebarFooter className="border-t border-sidebar-border">
      <div className="flex items-center gap-2.5 px-1 py-1 group-data-[collapsible=icon]:justify-center">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-foreground text-sm font-extrabold text-brand">
          {inicialesDe(usuario.name)}
        </span>
        <span className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
          <span className="truncate text-sm font-extrabold">{usuario.name}</span>
          <span className="truncate text-xs text-muted-foreground">{usuario.email}</span>
          <span className="truncate text-xs font-bold text-muted-foreground">
            {NOMBRE_ROL[usuario.role]}
          </span>
        </span>
      </div>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            tooltip={cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
            disabled={cerrando}
            aria-busy={cerrando}
            onClick={salir}
          >
            {cerrando ? <Spinner size="sm" /> : <LogOut aria-hidden="true" />}
            <span className="min-w-0 flex-1 truncate">
              {cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  );
}

export interface MarcoProps {
  readonly sections: ReadonlyArray<NavSection>;
  readonly usuario: UsuarioAutenticado;
  /** Full focus for a live simulation: no sidebar and no mini header. */
  readonly inmersivo?: boolean | undefined;
  readonly children: ReactNode;
}

function MarcoConBarra({
  sections,
  usuario,
  contenido,
}: {
  sections: ReadonlyArray<NavSection>;
  usuario: UsuarioAutenticado;
  contenido: ReactNode;
}) {
  const abierto = useAtomValue(menuAbiertoAtom);
  const setAbierto = useAtomSet(menuAbiertoAtom);
  const abiertoMovil = useAtomValue(menuMovilAtom);
  const setAbiertoMovil = useAtomSet(menuMovilAtom);
  const [buscador, enviarBuscador] = useMachine(buscadorRutasMachine);

  return (
    <SidebarProvider
      open={abierto}
      onOpenChange={setAbierto}
      openMobile={abiertoMovil}
      onOpenMobileChange={setAbiertoMovil}
      className="bg-background text-foreground"
    >
      <a
        href="#contenido-principal"
        className="focus-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-foreground focus:px-4 focus:py-2 focus:font-extrabold focus:text-background"
      >
        Saltar al contenido
      </a>
      <Sidebar>
        <Marca alAbrirBuscador={() => enviarBuscador({ type: "abrir" })} />
        <Navegacion
          sections={sections}
          alVisitar={(id) => enviarBuscador({ type: "registrarVisita", id })}
        />
        <Cuenta usuario={usuario} />
        <SidebarRail />
      </Sidebar>
      <SidebarInset id="contenido-principal" tabIndex={-1} className="min-w-0">
        <Cabecera sections={sections} />
        {contenido}
      </SidebarInset>
      <BuscadorRutasDialog
        abierto={buscador.matches("abierto")}
        consulta={buscador.context.consulta}
        indiceActivo={buscador.context.indiceActivo}
        recientes={buscador.context.recientes}
        sections={sections}
        alCerrar={() => enviarBuscador({ type: "cerrar" })}
        alBuscar={(consulta) => enviarBuscador({ type: "buscar", consulta })}
        alMover={(delta, total) => enviarBuscador({ type: "mover", delta, total })}
        alEnfocar={(indice) => enviarBuscador({ type: "enfocar", indice })}
        alSeleccionar={(id) => enviarBuscador({ type: "seleccionar", id })}
      />
    </SidebarProvider>
  );
}

/**
 * App frame: shadcn sidebar with the brand, the role's destinations and the account, plus a mini
 * header with the trigger and the breadcrumb of the current screen. Below `lg` the sidebar is a
 * sheet opened from that trigger.
 */
export function Marco({ sections, usuario, inmersivo = false, children }: MarcoProps) {
  const contenido = <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-7">{children}</div>;

  if (inmersivo) {
    return (
      <div className="min-h-svh bg-background text-foreground">
        <main id="contenido-principal" tabIndex={-1} className="min-w-0">
          {contenido}
        </main>
      </div>
    );
  }

  return <MarcoConBarra sections={sections} usuario={usuario} contenido={contenido} />;
}
