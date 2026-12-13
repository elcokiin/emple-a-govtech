import { useAtomValue } from "@effect/atom-react";
import {
  type RolUsuario,
  type UsuarioAutenticado,
  esLider,
  puedeGestionarCatalogo,
  puedeGestionarUsuarios,
  puedeVerPanelEntrenador,
} from "@govtech/domain/auth";
import { LoadingState, Notice, buttonVariants } from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  BookOpen,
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
  Map as MapIcon,
  MessageCircle,
  MessageCircleHeart,
  Plus,
  Search,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { PanelAdmin } from "../admin/panel-admin.tsx";
import { AvisosPanel } from "../app/avisos-panel.tsx";
import { sesionAtom } from "../auth/atoms.ts";
import { PantallaLogin } from "../auth/login.tsx";
import { Copiloto } from "../copiloto/copiloto.tsx";
import { PanelEntrenador } from "../entrenador/panel-entrenador.tsx";
import { PanelLider } from "../lider/panel-lider.tsx";
import { cicloAtom } from "../ruta/atoms.ts";
import { Catarsis } from "../ruta/catarsis.tsx";
import { Insignias } from "../ruta/insignias.tsx";
import { Mapa } from "../ruta/mapa.tsx";
import { ParadaVista } from "../ruta/parada.tsx";
import { Academia } from "../academia/academia.tsx";
import { RetoDiario } from "../ruta/reto-diario.tsx";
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
import { CatarsisConsola } from "./catarsis-consola.tsx";
import { Consola } from "./consola.tsx";
import { ContenidoLideres } from "./contenido-lideres.tsx";
import { Curso } from "./curso.tsx";
import { Explorar } from "./explorar.tsx";
import { Marco, type NavItem, type NavSection } from "./marco.tsx";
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

/** Help for every role: the end-to-end tour of the product. */
function seccionAyuda(vista: string, enlace: Enlace): NavSection {
  return {
    id: "ayuda",
    title: "Ayuda",
    items: [
      {
        id: "academia",
        label: "Academia",
        href: enlace({ vista: "academia" }),
        icon: BookOpen,
        active: vista === "academia",
      },
    ],
  };
}

/** Side menu adapted to the authenticated user's Better Auth role (`servidor`, `entrenador`, `admin`). */
function seccionesPorRol(
  rol: RolUsuario,
  vista: string,
  enlace: Enlace,
): ReadonlyArray<NavSection> {
  return [...seccionesDelRol(rol, vista, enlace), seccionAyuda(vista, enlace)];
}

function seccionesDelRol(
  rol: RolUsuario,
  vista: string,
  enlace: Enlace,
): ReadonlyArray<NavSection> {
  const en = (...vistas: ReadonlyArray<string>) => vistas.includes(vista);

  const simulador: ReadonlyArray<NavItem> = [
    {
      id: "practicar",
      label: "Practicar",
      href: enlace({ vista: "practicar" }),
      icon: MessageCircle,
      badge: "IA",
      active: en("practicar", "sesion"),
    },
    {
      id: "historial",
      label: "Mis prácticas",
      href: enlace({ vista: "historial" }),
      icon: History,
      active: en("historial", "devolucion"),
    },
  ];

  if (rol === "lider") {
    const entidad: ReadonlyArray<NavItem> = [
      {
        id: "inicio",
        label: "Mi entidad",
        href: enlace(),
        icon: Building2,
        active: vista === "",
      },
      {
        id: "nueva-sesion",
        label: "Crear sesión o curso",
        href: enlace({ vista: "nueva-sesion" }),
        icon: Sparkles,
        active: en("nueva-sesion"),
      },
      {
        id: "sesiones",
        label: "Sesiones y cursos",
        href: enlace({ vista: "sesiones" }),
        icon: CalendarDays,
        active: en("sesiones", "sesion-detalle"),
      },
      {
        id: "temas",
        label: "Explorar catálogo",
        href: enlace({ vista: "temas" }),
        icon: Search,
        active: en("temas", "tema", "protocolo", "material", "curso"),
      },
    ];
    return [{ id: "lider", title: "Mi entidad", items: entidad }];
  }

  if (rol === "servidor") {
    const rutaServidor: ReadonlyArray<NavItem> = [
      {
        id: "inicio",
        label: "Inicio",
        href: enlace(),
        icon: LayoutGrid,
        active: vista === "",
      },
      {
        id: "copiloto",
        label: "Copiloto",
        href: enlace({ vista: "copiloto" }),
        icon: LifeBuoy,
        active: vista === "copiloto",
      },
      {
        id: "ruta",
        label: "Mi ruta de aprendizaje",
        href: enlace({ vista: "ruta" }),
        icon: MapIcon,
        active: en("ruta", "ruta-parada"),
      },
      {
        id: "reto-diario",
        label: "Reto diario",
        href: enlace({ vista: "reto-diario" }),
        icon: Zap,
        badge: "3 min",
        active: vista === "reto-diario",
      },
      {
        id: "temas",
        label: "Explorar catálogo",
        href: enlace({ vista: "temas" }),
        icon: Search,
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
        href: enlace({ vista: "insignias" }),
        icon: Award,
        active: vista === "insignias",
      },
      {
        id: "catarsis",
        label: "Catarsis",
        href: enlace({ vista: "catarsis" }),
        icon: MessageCircleHeart,
        active: vista === "catarsis",
      },
      {
        id: "avisos",
        label: "Avisos por WhatsApp",
        href: enlace({ vista: "avisos" }),
        icon: BellRing,
        active: vista === "avisos",
      },
    ];
    return [
      { id: "servidor", title: "Mi ruta", items: rutaServidor },
      {
        id: "simulador",
        title: "Simulador",
        href: enlace({ vista: "practicar" }),
        items: simulador,
      },
    ];
  }

  const gestionCatalogo: ReadonlyArray<NavItem> = [
    {
      id: "consola",
      label: "Consola del catálogo",
      href: enlace({ vista: "consola" }),
      icon: LayoutGrid,
      active: en("consola"),
    },
    {
      id: "temas",
      label: "Explorar matriz",
      href: enlace({ vista: "temas" }),
      icon: Search,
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
      href: enlace({ vista: "revision" }),
      icon: CheckCheck,
      active: en("revision"),
    },
    {
      id: "sesiones",
      label: "Programar sesiones",
      href: enlace({ vista: "sesiones" }),
      icon: CalendarDays,
      active: en("sesiones", "sesion-detalle", "nueva-sesion"),
    },
    {
      id: "contenido-lideres",
      label: "Contenido para líderes",
      href: enlace({ vista: "contenido-lideres" }),
      icon: Building2,
      active: en("contenido-lideres"),
    },
    {
      id: "catarsis-equipo",
      label: "Catarsis",
      href: enlace({ vista: "catarsis-equipo" }),
      icon: MessageCircleHeart,
      active: en("catarsis-equipo"),
    },
  ];

  if (rol === "entrenador") {
    const entrenador: ReadonlyArray<NavItem> = [
      {
        id: "entrenador",
        label: "Panel del entrenador",
        href: enlace(),
        icon: GraduationCap,
        active: vista === "" || en("entrenador"),
      },
    ];
    return [
      { id: "entrenador", title: "Entrenador", items: entrenador },
      { id: "catalogo", title: "Catálogo", items: gestionCatalogo },
      { id: "simulador", title: "Simulador", items: simulador },
    ];
  }

  const administracion: ReadonlyArray<NavItem> = [
    {
      id: "admin",
      label: "Gestión de usuarios",
      href: enlace(),
      icon: Users,
      active: vista === "" || en("admin"),
    },
    {
      id: "entrenador",
      label: "Panel del entrenador",
      href: enlace({ vista: "entrenador" }),
      icon: GraduationCap,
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

  if (vista === "academia") {
    return <Academia rol={actual.role} />;
  }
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
  if (vista === "reto-diario") {
    return <RetoDiario />;
  }
  if (vista === "ruta-parada" && tema !== "") {
    return <ParadaVista tema={tema} ciclo={ciclo === "" ? "1" : ciclo} />;
  }
  if (vista === "insignias") {
    return <Insignias />;
  }
  if (vista === "catarsis") {
    return <Catarsis />;
  }
  if (vista === "catarsis-equipo") {
    return puedeGestionarCatalogo(actual.role) ? (
      <CatarsisConsola usuario={usuarioConsola} />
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

  return (
    <Marco
      sections={seccionesPorRol(usuario.role, vista, enlace)}
      usuario={usuario}
      inmersivo={vista === "sesion"}
    >
      <Vista actual={usuario} />
    </Marco>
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
      <LoadingState
        variant="screen"
        eyebrow="Emple-a · Bogotá"
        title="Verificando tu sesión…"
        description="Preparando tu espacio de práctica y aprendizaje."
        visual={
          <div className="relative grid size-20 place-items-center" aria-hidden="true">
            <span className="absolute inset-0 rounded-full border-3 border-border" />
            <span className="absolute inset-0 rounded-full border-3 border-transparent border-t-brand border-r-brand motion-safe:animate-spin" />
            <img
              src="/logo-cuidadores-corazon.png"
              alt=""
              className="size-13 rounded-full bg-card object-contain p-1.5 shadow-xs"
            />
          </div>
        }
      />
    ),
    onFailure: () => <PantallaLogin />,
    onSuccess: ({ value }) =>
      Option.match(value, {
        onNone: () => <PantallaLogin />,
        onSome: (usuario) => <AplicacionAutenticada usuario={usuario} />,
      }),
  });
}
