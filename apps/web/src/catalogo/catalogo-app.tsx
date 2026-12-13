import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  NOMBRE_ROL,
  type RolUsuario,
  type UsuarioAutenticado,
  esLider,
  puedeGestionarCatalogo,
  puedeGestionarUsuarios,
  puedeVerPanelEntrenador,
} from "@govtech/domain/auth";
import {
  AppHeader,
  AppShell,
  type AppShellNavItem,
  type AppShellSection,
  Badge,
  Button,
  Notice,
  buttonVariants,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  Award,
  BellRing,
  Building2,
  CalendarDays,
  CheckCheck,
  GraduationCap,
  History,
  LayoutGrid,
  LifeBuoy,
  ListOrdered,
  LogOut,
  Map as MapIcon,
  MessageCircle,
  MessageCircleHeart,
  Plus,
  Search,
  Sparkles,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { PanelAdmin } from "../admin/panel-admin.tsx";
import { AvisosPanel } from "../app/avisos-panel.tsx";
import { cerrarSesionAtom, sesionAtom } from "../auth/atoms.ts";
import { PantallaLogin } from "../auth/login.tsx";
import { Copiloto } from "../copiloto/copiloto.tsx";
import { PanelEntrenador } from "../entrenador/panel-entrenador.tsx";
import { PanelLider } from "../lider/panel-lider.tsx";
import { cicloAtom } from "../ruta/atoms.ts";
import { Cuentame } from "../ruta/cuentame.tsx";
import { Insignias } from "../ruta/insignias.tsx";
import { Mapa } from "../ruta/mapa.tsx";
import { ParadaVista } from "../ruta/parada.tsx";
import { InicioServidor } from "../servidor/inicio-servidor.tsx";
import { casoParamAtom, intentoParamAtom, modoParamAtom } from "../simulador/atoms.ts";
import { Devolucion } from "../simulador/devolucion.tsx";
import { Historial } from "../simulador/historial.tsx";
import { Practicar } from "../simulador/practicar.tsx";
import { Sesion } from "../simulador/sesion.tsx";
import { ArmarCurso } from "./armar-curso.tsx";
import {
  codigoAtom,
  cursoParamAtom,
  idAtom,
  temaAtom,
  usuarioAtom,
  usuarioPrueba,
  vistaAtom,
} from "./atoms.ts";
import { Consola } from "./consola.tsx";
import { ContenidoLideres } from "./contenido-lideres.tsx";
import { CuentameConsola } from "./cuentame-consola.tsx";
import { Curso } from "./curso.tsx";
import { Explorar } from "./explorar.tsx";
import { Material } from "./material.tsx";
import { MatrizLateral, useEnlace } from "./navegacion.tsx";
import { NuevaSesion } from "./nueva-sesion.tsx";
import { NuevaTarjeta } from "./nueva-tarjeta.tsx";
import { NuevoMaterial } from "./nuevo-material.tsx";
import { Protocolo } from "./protocolo.tsx";
import { Registrar } from "./registrar.tsx";
import { Revision } from "./revision.tsx";
import { type Audiencia, SesionVista, Sesiones } from "./sesiones.tsx";
import { Tema } from "./tema.tsx";

/** Explorer screens: the matrix as a side menu on wide screens, the content beside it. */
function ConMatriz({ tema, children }: { tema: string; children: ReactNode }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="hidden lg:block">
        <MatrizLateral actual={tema} />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

type Enlace = (parametros?: Readonly<Record<string, string>>) => string;

/** Side menu adapted to the authenticated user's Better Auth role (`servidor`, `entrenador`, `admin`). */
function seccionesPorRol(
  rol: RolUsuario,
  vista: string,
  enlace: Enlace,
): ReadonlyArray<AppShellSection> {
  const en = (...vistas: ReadonlyArray<string>) => vistas.includes(vista);

  const simulador: ReadonlyArray<AppShellNavItem> = [
    {
      id: "practicar",
      label: "Practicar",
      href: enlace({ vista: "practicar" }),
      icon: MessageCircle,
      badge: "IA",
      mobilePrimary: rol === "servidor",
      active: en("practicar", "sesion"),
    },
    {
      id: "historial",
      label: "Mis prácticas",
      shortLabel: "Prácticas",
      href: enlace({ vista: "historial" }),
      icon: History,
      mobilePrimary: rol === "servidor",
      active: en("historial", "devolucion"),
    },
  ];

  if (rol === "lider") {
    const entidad: ReadonlyArray<AppShellNavItem> = [
      {
        id: "inicio",
        label: "Mi entidad",
        href: enlace(),
        icon: Building2,
        mobilePrimary: true,
        active: vista === "",
      },
      {
        id: "nueva-sesion",
        label: "Crear sesión o curso",
        shortLabel: "Crear",
        href: enlace({ vista: "nueva-sesion" }),
        icon: Sparkles,
        mobilePrimary: true,
        active: en("nueva-sesion"),
      },
      {
        id: "sesiones",
        label: "Sesiones y cursos",
        shortLabel: "Sesiones",
        href: enlace({ vista: "sesiones" }),
        icon: CalendarDays,
        mobilePrimary: true,
        active: en("sesiones", "sesion-detalle"),
      },
      {
        id: "temas",
        label: "Explorar catálogo",
        shortLabel: "Catálogo",
        href: enlace({ vista: "temas" }),
        icon: Search,
        mobilePrimary: true,
        active: en("temas", "tema", "protocolo", "material", "curso"),
      },
    ];
    return [{ id: "lider", title: "Mi entidad", items: entidad }];
  }

  if (rol === "servidor") {
    const rutaServidor: ReadonlyArray<AppShellNavItem> = [
      {
        id: "inicio",
        label: "Inicio",
        href: enlace(),
        icon: LayoutGrid,
        mobilePrimary: true,
        active: vista === "",
      },
      {
        id: "copiloto",
        label: "Copiloto",
        href: enlace({ vista: "copiloto" }),
        icon: LifeBuoy,
        mobilePrimary: true,
        active: vista === "copiloto",
      },
      {
        id: "ruta",
        label: "Mi ruta de aprendizaje",
        shortLabel: "Ruta",
        href: enlace({ vista: "ruta" }),
        icon: MapIcon,
        mobilePrimary: true,
        active: en("ruta", "ruta-parada"),
      },
      {
        id: "temas",
        label: "Explorar catálogo",
        shortLabel: "Catálogo",
        href: enlace({ vista: "temas" }),
        icon: Search,
        mobilePrimary: true,
        active: en("temas", "tema", "protocolo", "material", "curso"),
      },
      {
        id: "sesiones",
        label: "Sesiones",
        href: enlace({ vista: "sesiones" }),
        icon: CalendarDays,
        active: en("sesiones", "sesion-detalle"),
      },
      {
        id: "insignias",
        label: "Mis insignias",
        shortLabel: "Insignias",
        href: enlace({ vista: "insignias" }),
        icon: Award,
        active: vista === "insignias",
      },
      {
        id: "cuentame",
        label: "Cuéntame",
        href: enlace({ vista: "cuentame" }),
        icon: MessageCircleHeart,
        active: vista === "cuentame",
      },
      {
        id: "avisos",
        label: "Avisos por WhatsApp",
        shortLabel: "Avisos",
        href: enlace({ vista: "avisos" }),
        icon: BellRing,
        active: vista === "avisos",
      },
    ];
    return [
      { id: "servidor", title: "Mi ruta", items: rutaServidor },
      { id: "simulador", title: "Simulador", items: simulador },
    ];
  }

  const gestionCatalogo: ReadonlyArray<AppShellNavItem> = [
    {
      id: "consola",
      label: "Consola del catálogo",
      shortLabel: "Catálogo",
      href: enlace({ vista: "consola" }),
      icon: LayoutGrid,
      active: en("consola"),
    },
    {
      id: "temas",
      label: "Explorar matriz",
      shortLabel: "Explorar",
      href: enlace({ vista: "temas" }),
      icon: Search,
      mobilePrimary: true,
      active: en("temas", "tema", "protocolo", "material", "curso"),
    },
    {
      id: "registrar",
      label: "Registrar contenido",
      href: enlace({ vista: "registrar" }),
      icon: Plus,
      active: en("registrar", "nuevo-material", "nueva-tarjeta"),
    },
    {
      id: "nuevo-curso",
      label: "Armar microcurso",
      href: enlace({ vista: "nuevo-curso" }),
      icon: ListOrdered,
      active: en("nuevo-curso"),
    },
    {
      id: "revision",
      label: "Revisión y permisos",
      shortLabel: "Revisión",
      href: enlace({ vista: "revision" }),
      icon: CheckCheck,
      mobilePrimary: true,
      active: en("revision"),
    },
    {
      id: "sesiones",
      label: "Programar sesiones",
      shortLabel: "Sesiones",
      href: enlace({ vista: "sesiones" }),
      icon: CalendarDays,
      mobilePrimary: true,
      active: en("sesiones", "sesion-detalle", "nueva-sesion"),
    },
    {
      id: "contenido-lideres",
      label: "Contenido para líderes",
      shortLabel: "Líderes",
      href: enlace({ vista: "contenido-lideres" }),
      icon: Building2,
      active: en("contenido-lideres"),
    },
    {
      id: "cuentame-equipo",
      label: "Cuéntame",
      href: enlace({ vista: "cuentame-equipo" }),
      icon: MessageCircleHeart,
      active: en("cuentame-equipo"),
    },
  ];

  if (rol === "entrenador") {
    const entrenador: ReadonlyArray<AppShellNavItem> = [
      {
        id: "entrenador",
        label: "Panel del entrenador",
        shortLabel: "Panel",
        href: enlace(),
        icon: GraduationCap,
        mobilePrimary: true,
        active: vista === "" || en("entrenador"),
      },
    ];
    return [
      { id: "entrenador", title: "Entrenador", items: entrenador },
      { id: "catalogo", title: "Catálogo", items: gestionCatalogo },
      { id: "simulador", title: "Simulador", items: simulador },
    ];
  }

  const administracion: ReadonlyArray<AppShellNavItem> = [
    {
      id: "admin",
      label: "Gestión de usuarios",
      shortLabel: "Usuarios",
      href: enlace(),
      icon: Users,
      mobilePrimary: true,
      active: vista === "" || en("admin"),
    },
    {
      id: "entrenador",
      label: "Panel del entrenador",
      shortLabel: "Entrenador",
      href: enlace({ vista: "entrenador" }),
      icon: GraduationCap,
      mobilePrimary: true,
      active: en("entrenador"),
    },
  ];

  return [
    { id: "admin", title: "Administración", items: administracion },
    { id: "catalogo", title: "Catálogo", items: gestionCatalogo },
    { id: "simulador", title: "Simulador", items: simulador },
  ];
}

/** Who is looking at the sessions screens. */
const audienciaDe = (rol: RolUsuario): Audiencia => {
  if (esLider(rol)) {
    return "lider";
  }
  return puedeGestionarCatalogo(rol) ? "equipo" : "cuidador";
};

function SinAcceso({ rolRequerido }: { rolRequerido: string }) {
  const enlace = useEnlace();
  return (
    <div className="grid max-w-2xl gap-4">
      <Notice variant="danger" title="No tienes acceso a esta pantalla">
        Esta sección está reservada para el rol <strong>{rolRequerido}</strong>.
      </Notice>
      <div>
        <a href={enlace()} className={buttonVariants({ variant: "outline" })}>
          Volver a mi inicio
        </a>
      </div>
    </div>
  );
}

function Vista({ actual }: { actual: UsuarioAutenticado }) {
  const vista = useAtomValue(vistaAtom);
  const tema = useAtomValue(temaAtom);
  const codigo = useAtomValue(codigoAtom);
  const usuarioConsola = usuarioPrueba(useAtomValue(usuarioAtom));
  const id = useAtomValue(idAtom);
  const cursoId = useAtomValue(cursoParamAtom);
  const caso = useAtomValue(casoParamAtom);
  const modo = useAtomValue(modoParamAtom);
  const intento = useAtomValue(intentoParamAtom);
  const ciclo = useAtomValue(cicloAtom);

  if (vista === "admin") {
    return puedeGestionarUsuarios(actual.role) ? (
      <PanelAdmin actual={actual} />
    ) : (
      <SinAcceso rolRequerido="Administrador" />
    );
  }
  if (vista === "entrenador") {
    return puedeVerPanelEntrenador(actual.role) ? (
      <PanelEntrenador usuario={actual} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "consola") {
    return puedeGestionarCatalogo(actual.role) ? (
      <Consola usuario={usuarioConsola} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "temas") {
    return (
      <ConMatriz tema="">
        <Explorar />
      </ConMatriz>
    );
  }
  if (vista === "tema" && tema !== "") {
    return (
      <ConMatriz tema={tema}>
        <Tema codigo={tema} />
      </ConMatriz>
    );
  }
  if (vista === "protocolo" && codigo !== "") {
    return <Protocolo codigo={codigo} />;
  }
  if (vista === "material" && id !== "") {
    return <Material id={id} cursoId={cursoId} />;
  }
  if (vista === "curso" && id !== "") {
    return <Curso id={id} />;
  }
  if (vista === "registrar") {
    return puedeGestionarCatalogo(actual.role) ? (
      <Registrar />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "nuevo-curso") {
    return puedeGestionarCatalogo(actual.role) ? (
      <ArmarCurso usuario={usuarioConsola} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "nuevo-material") {
    return puedeGestionarCatalogo(actual.role) ? (
      <NuevoMaterial usuario={usuarioConsola} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "nueva-tarjeta") {
    return puedeGestionarCatalogo(actual.role) ? (
      <NuevaTarjeta usuario={usuarioConsola} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "revision") {
    return puedeGestionarCatalogo(actual.role) ? (
      <Revision usuario={usuarioConsola} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  const audiencia = audienciaDe(actual.role);
  if (vista === "sesiones") {
    return <Sesiones audiencia={audiencia} usuario={usuarioConsola} />;
  }
  if (vista === "sesion-detalle" && id !== "") {
    return <SesionVista id={id} audiencia={audiencia} usuario={usuarioConsola} />;
  }
  if (vista === "nueva-sesion") {
    if (esLider(actual.role)) {
      return <NuevaSesion usuario={usuarioConsola} gestion="lider" />;
    }
    return puedeGestionarCatalogo(actual.role) ? (
      <NuevaSesion usuario={usuarioConsola} gestion="consola" />
    ) : (
      <SinAcceso rolRequerido="Entrenador, Administrador o Líder de entidad" />
    );
  }
  if (vista === "contenido-lideres") {
    return puedeGestionarCatalogo(actual.role) ? (
      <ContenidoLideres />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "ruta") {
    return <Mapa />;
  }
  if (vista === "ruta-parada" && tema !== "") {
    return <ParadaVista tema={tema} ciclo={ciclo === "" ? "1" : ciclo} />;
  }
  if (vista === "insignias") {
    return <Insignias />;
  }
  if (vista === "cuentame") {
    return <Cuentame />;
  }
  if (vista === "cuentame-equipo") {
    return puedeGestionarCatalogo(actual.role) ? (
      <CuentameConsola usuario={usuarioConsola} />
    ) : (
      <SinAcceso rolRequerido="Entrenador o Administrador" />
    );
  }
  if (vista === "copiloto") {
    return actual.role === "servidor" ? <Copiloto /> : <SinAcceso rolRequerido="Servidor/a" />;
  }
  if (vista === "practicar") {
    return <Practicar />;
  }
  if (vista === "sesion" && caso !== "") {
    return (
      <Sesion
        key={`${caso}-${modo}`}
        casoId={caso}
        modoInicial={modo === "voz" ? "voz" : "chat"}
        usuario={actual.id}
      />
    );
  }
  if (vista === "devolucion" && intento !== "") {
    return <Devolucion intentoId={intento} usuario={actual.id} />;
  }
  if (vista === "historial") {
    return <Historial usuario={actual.id} />;
  }
  if (vista === "avisos") {
    return (
      <div className="mx-auto grid w-full max-w-2xl gap-4">
        <AvisosPanel />
      </div>
    );
  }

  if (actual.role === "admin") {
    return <PanelAdmin actual={actual} />;
  }
  if (actual.role === "entrenador") {
    return <PanelEntrenador usuario={actual} />;
  }
  if (actual.role === "lider") {
    return <PanelLider />;
  }
  return <InicioServidor usuario={actual} />;
}

function AplicacionAutenticada({ usuario }: { usuario: UsuarioAutenticado }) {
  const enlace = useEnlace();
  const vista = useAtomValue(vistaAtom);
  const cerrarSesion = useAtomSet(cerrarSesionAtom);
  const cerrando = AsyncResult.isWaiting(useAtomValue(cerrarSesionAtom));

  return (
    <AppShell
      sections={seccionesPorRol(usuario.role, vista, enlace)}
      immersive={vista === "sesion"}
      header={
        <AppHeader className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3 sm:px-7">
          <a
            href={enlace()}
            className="inline-flex items-center gap-3 rounded-xl py-0.5 pr-2 focus-ring"
          >
            <img
              src="/logo-cuidadores.png"
              alt="Logo Cuidadores de Bogotá"
              className="size-11 shrink-0 rounded-full object-cover shadow-xs ring-2 ring-brand-foreground/15"
            />
            <span className="grid leading-tight">
              <span className="text-lg font-extrabold tracking-tight sm:text-xl">
                Ruta del Cuidador
              </span>
              <span className="text-xs font-semibold opacity-90 sm:text-sm">
                Cuidadores de Bogotá · {NOMBRE_ROL[usuario.role]}
              </span>
            </span>
          </a>
          <div className="flex items-center gap-2.5">
            <span className="hidden text-sm font-bold sm:inline">{usuario.name}</span>
            <Badge variant="secondary">
              <ShieldCheck aria-hidden="true" />
              {NOMBRE_ROL[usuario.role]}
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cerrando}
              onClick={() => cerrarSesion()}
            >
              <LogOut aria-hidden="true" />
              Salir
            </Button>
          </div>
        </AppHeader>
      }
      sidebarFooter={
        <div className="grid gap-3 px-2">
          <div className="grid gap-0.5">
            <p className="truncate text-sm font-extrabold">{usuario.name}</p>
            <p className="truncate text-xs text-muted-foreground">{usuario.email}</p>
            <p className="text-xs font-bold text-muted-foreground">{NOMBRE_ROL[usuario.role]}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={cerrando}
            onClick={() => cerrarSesion()}
          >
            <LogOut aria-hidden="true" />
            {cerrando ? "Cerrando sesión..." : "Cerrar sesión"}
          </Button>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-7">
        <Vista actual={usuario} />
      </div>
    </AppShell>
  );
}

/**
 * Root product application: guards access with Better Auth and mounts the role-specific shell
 * (`servidor`, `entrenador`, or `admin`).
 */
export function CatalogoApp() {
  const sesion = useAtomValue(sesionAtom);

  return AsyncResult.match(sesion, {
    onInitial: () => (
      <div className="grid min-h-svh place-items-center bg-background p-6 text-foreground">
        <p className="text-base font-bold text-muted-foreground" role="status">
          Verificando tu sesión...
        </p>
      </div>
    ),
    onFailure: () => <PantallaLogin />,
    onSuccess: ({ value }) =>
      Option.match(value, {
        onNone: () => <PantallaLogin />,
        onSome: (usuario) => <AplicacionAutenticada usuario={usuario} />,
      }),
  });
}
