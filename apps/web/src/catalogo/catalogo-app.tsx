import { useAtomValue } from "@effect/atom-react";
import { AppHeader, AppNav } from "@govtech/ui";
import { BookOpen, ClipboardCheck } from "lucide-react";
import { codigoAtom, temaAtom, usuarioAtom, usuarioPrueba, vistaAtom } from "./atoms.ts";
import { Consola } from "./consola.tsx";
import { Explorar } from "./explorar.tsx";
import { NuevaTarjeta } from "./nueva-tarjeta.tsx";
import { Protocolo } from "./protocolo.tsx";
import { Tema } from "./tema.tsx";

const nav = [
  { label: "Explorar temas", href: "?vista=temas", icon: BookOpen },
  { label: "Consola EHS", href: "?vista=consola", icon: ClipboardCheck },
];

function Vista() {
  const vista = useAtomValue(vistaAtom);
  const tema = useAtomValue(temaAtom);
  const codigo = useAtomValue(codigoAtom);
  const usuario = useAtomValue(usuarioAtom);

  if (vista === "tema" && tema !== "") {
    return <Tema codigo={tema} />;
  }
  if (vista === "protocolo" && codigo !== "") {
    return <Protocolo codigo={codigo} />;
  }
  if (vista === "nueva-tarjeta") {
    return <NuevaTarjeta usuario={usuarioPrueba(usuario)} />;
  }
  if (vista === "consola") {
    return <Consola usuario={usuarioPrueba(usuario)} />;
  }
  return <Explorar />;
}

/** The content catalog: explore the matrix as a public servant, or review content in the console. */
export function CatalogoApp() {
  const vista = useAtomValue(vistaAtom);
  return (
    <div className="min-h-svh bg-background text-foreground">
      <AppHeader className="grid gap-3">
        <strong className="text-lg font-extrabold">Ruta del Cuidador · Catálogo</strong>
        <AppNav
          items={nav}
          current={
            vista === "consola" || vista === "nueva-tarjeta" ? "Consola EHS" : "Explorar temas"
          }
          placement="top"
        />
      </AppHeader>
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <Vista />
      </main>
    </div>
  );
}
