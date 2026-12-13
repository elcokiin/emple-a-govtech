import { useAtomValue } from "@effect/atom-react";
import { AppHeader, cn } from "@govtech/ui";
import type { ReactNode } from "react";
import {
  codigoAtom,
  cursoParamAtom,
  idAtom,
  modalidadAtom,
  temaAtom,
  usuarioAtom,
  usuarioPrueba,
  vistaAtom,
} from "./atoms.ts";
import { ArmarCurso } from "./armar-curso.tsx";
import { Consola } from "./consola.tsx";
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
import { SesionVista, Sesiones } from "./sesiones.tsx";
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

function Vista() {
  const vista = useAtomValue(vistaAtom);
  const tema = useAtomValue(temaAtom);
  const codigo = useAtomValue(codigoAtom);
  const usuarioUrl = useAtomValue(usuarioAtom);
  const usuario = usuarioPrueba(usuarioUrl);
  const cuidador = usuarioUrl === "cuidador";
  const modalidad = useAtomValue(modalidadAtom);
  const id = useAtomValue(idAtom);
  const cursoId = useAtomValue(cursoParamAtom);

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
    return <Registrar />;
  }
  if (vista === "nuevo-curso") {
    return <ArmarCurso usuario={usuario} />;
  }
  if (vista === "nuevo-material") {
    return <NuevoMaterial usuario={usuario} />;
  }
  if (vista === "nueva-tarjeta") {
    return <NuevaTarjeta usuario={usuario} />;
  }
  if (vista === "sesiones") {
    return <Sesiones usuario={usuario} cuidador={cuidador} />;
  }
  if (vista === "sesion" && id !== "") {
    return <SesionVista id={id} usuario={usuario} cuidador={cuidador} />;
  }
  if (vista === "nueva-sesion") {
    return <NuevaSesion usuario={usuario} modalidad={modalidad} />;
  }
  if (vista === "cuentame") {
    return <CuentameConsola usuario={usuario} />;
  }
  if (vista === "revision") {
    return <Revision usuario={usuario} />;
  }
  return <Consola usuario={usuario} />;
}

const ES_SESIONES = new Set(["sesiones", "sesion", "nueva-sesion"]);

/** Modules of the console: the catalog, its sessions and what caregivers tell in Cuéntame. */
function Modulos() {
  const vista = useAtomValue(vistaAtom);
  const enlace = useEnlace();
  const enSesiones = ES_SESIONES.has(vista);
  const enCuentame = vista === "cuentame";
  const modulos = [
    { texto: "Catálogo", href: enlace(), activo: !enSesiones && !enCuentame },
    { texto: "Sesiones", href: enlace({ vista: "sesiones" }), activo: enSesiones },
    { texto: "Cuéntame", href: enlace({ vista: "cuentame" }), activo: enCuentame },
  ];
  return (
    <nav aria-label="Módulos" className="flex flex-wrap gap-1 sm:ml-auto">
      {modulos.map((modulo) => (
        <a
          key={modulo.texto}
          href={modulo.href}
          aria-current={modulo.activo ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-lg px-3.5 font-semibold focus-ring hover:underline",
            modulo.activo && "bg-foreground font-extrabold text-brand",
          )}
        >
          {modulo.texto}
        </a>
      ))}
    </nav>
  );
}

/**
 * The EHS console. "Catálogo" lists the four content tasks (explore, register, build a
 * micro-course, review and permits); "Sesiones" schedules sessions and opens registration. Every
 * other screen hangs from them with a breadcrumb trail.
 */
export function CatalogoApp() {
  const enlace = useEnlace();
  return (
    <div className="min-h-svh bg-background text-foreground">
      <AppHeader className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 sm:px-7">
        <a href={enlace()} className="text-xl font-extrabold focus-ring">
          Ruta del Cuidador
        </a>
        <span className="text-sm font-semibold">Consola del equipo EHS</span>
        <Modulos />
      </AppHeader>
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-7">
        <Vista />
      </main>
    </div>
  );
}
