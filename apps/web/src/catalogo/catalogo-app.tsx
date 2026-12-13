import { useAtomValue } from "@effect/atom-react";
import { AppHeader } from "@govtech/ui";
import type { ReactNode } from "react";
import {
  codigoAtom,
  cursoParamAtom,
  idAtom,
  temaAtom,
  usuarioAtom,
  usuarioPrueba,
  vistaAtom,
} from "./atoms.ts";
import { ArmarCurso } from "./armar-curso.tsx";
import { Consola } from "./consola.tsx";
import { Curso } from "./curso.tsx";
import { Explorar } from "./explorar.tsx";
import { Material } from "./material.tsx";
import { MatrizLateral, useEnlace } from "./navegacion.tsx";
import { NuevaTarjeta } from "./nueva-tarjeta.tsx";
import { NuevoMaterial } from "./nuevo-material.tsx";
import { Protocolo } from "./protocolo.tsx";
import { Registrar } from "./registrar.tsx";
import { Revision } from "./revision.tsx";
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
  const usuario = usuarioPrueba(useAtomValue(usuarioAtom));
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
  if (vista === "revision") {
    return <Revision usuario={usuario} />;
  }
  return <Consola usuario={usuario} />;
}

/**
 * The content catalog of the EHS console. The home lists the four tasks (explore, register, build
 * a micro-course, review and permits); every other screen hangs from it with a breadcrumb trail.
 */
export function CatalogoApp() {
  const enlace = useEnlace();
  return (
    <div className="min-h-svh bg-background text-foreground">
      <AppHeader className="flex flex-wrap items-baseline gap-x-5 gap-y-1 px-4 sm:px-7">
        <a href={enlace()} className="text-xl font-extrabold focus-ring">
          Ruta del Cuidador
        </a>
        <span className="text-sm font-semibold">Consola del equipo EHS</span>
      </AppHeader>
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-7">
        <Vista />
      </main>
    </div>
  );
}
