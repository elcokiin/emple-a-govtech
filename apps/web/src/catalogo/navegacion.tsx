import { useAtomValue } from "@effect/atom-react";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import { cn } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { ReactNode } from "react";
import { ejesAtom, publicadosAtom, usuarioAtom } from "./atoms.ts";
import { EsqueletoMatrizLateral } from "./esqueletos.tsx";

/**
 * Builds a catalog link that keeps the console test user (`usuario`) of the current URL, so the
 * "Ver como" choice survives navigation.
 */
export function useEnlace() {
  const usuario = useAtomValue(usuarioAtom);
  return (parametros: Readonly<Record<string, string>> = {}) => {
    const busqueda = new URLSearchParams(parametros);
    if (usuario !== "" && !busqueda.has("usuario")) {
      busqueda.set("usuario", usuario);
    }
    const texto = busqueda.toString();
    return texto === "" ? "?" : `?${texto}`;
  };
}

export interface Miga {
  readonly texto: ReactNode;
  readonly href?: string;
}

/** Breadcrumb trail that always starts at the catalog home: `Catálogo / … / current page`. */
export function Migas({
  migas,
  raiz = "Catálogo",
}: {
  migas: ReadonlyArray<Miga>;
  /** Name of the home crumb; screens outside the catalog call it "Inicio". */
  raiz?: string | undefined;
}) {
  const enlace = useEnlace();
  const todas: ReadonlyArray<Miga> = [{ texto: raiz, href: enlace() }, ...migas];
  return (
    <nav aria-label="Ubicación" className="text-sm">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
        {todas.map((miga, indice) => {
          const ultima = indice === todas.length - 1;
          return (
            <li key={indice} className="flex items-center gap-1.5">
              {miga.href === undefined || ultima ? (
                <span aria-current={ultima ? "page" : undefined}>{miga.texto}</span>
              ) : (
                <a
                  className="font-bold text-foreground underline-offset-4 hover:underline focus-ring"
                  href={miga.href}
                >
                  {miga.texto}
                </a>
              )}
              {ultima ? null : <span aria-hidden>/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const temasDe = (ejes: ReadonlyArray<EjeConTemas>) => ejes.flatMap((eje) => eje.temas);

/** The topic's name from the matrix, or its code while the matrix loads. */
export function NombreTema({ codigo }: { codigo: string }) {
  const ejes = useAtomValue(ejesAtom);
  const nombre = AsyncResult.isSuccess(ejes)
    ? temasDe(ejes.value).find((tema) => tema.codigo === codigo)?.nombre
    : undefined;
  return <>{nombre ?? codigo}</>;
}

/** The axis that holds a topic, for the breadcrumb of the explorer. */
export function EjeDelTema({ codigo }: { codigo: string }) {
  const ejes = useAtomValue(ejesAtom);
  const eje = AsyncResult.isSuccess(ejes)
    ? ejes.value.find((item) => item.temas.some((tema) => tema.codigo === codigo))
    : undefined;
  return <>{eje?.nombre ?? "Matriz 2026"}</>;
}

const contar = (contenidos: ReadonlyArray<Contenido>, tema: string) =>
  contenidos.filter((contenido) => contenido.clasificacion.tema === tema).length;

/** Side menu of the explorer: the 2026 matrix by axis, with how much content each topic has. */
export function MatrizLateral({ actual }: { actual: string }) {
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const enlace = useEnlace();
  const contenidos = AsyncResult.isSuccess(publicados) ? publicados.value : undefined;

  return (
    <aside aria-labelledby="matriz-lateral" className="grid content-start gap-5">
      <h2 id="matriz-lateral" className="text-sm font-bold text-muted-foreground">
        Matriz de eje temático 2026
      </h2>
      {AsyncResult.isSuccess(ejes) ? (
        ejes.value.map((eje) => (
          <section key={eje.codigo} className="grid gap-1.5">
            <h3 className="font-extrabold">{eje.nombre}</h3>
            <ul className="grid gap-0.5 text-sm">
              {eje.temas.map((tema) => {
                const activo = tema.codigo === actual;
                const cantidad = contenidos === undefined ? null : contar(contenidos, tema.codigo);
                return (
                  <li key={tema.codigo}>
                    <a
                      href={enlace({ vista: "tema", tema: tema.codigo })}
                      aria-current={activo ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center justify-between gap-2 rounded-lg px-2.5 py-2 focus-ring",
                        activo ? "bg-foreground font-bold text-background" : "hover:bg-sunken",
                      )}
                    >
                      <span>{tema.nombre}</span>
                      {cantidad === null ? null : (
                        <span
                          className={cn(
                            !activo && cantidad === 0 && "font-bold text-primary",
                            !activo && cantidad > 0 && "text-muted-foreground",
                          )}
                        >
                          {cantidad}
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : AsyncResult.isInitial(ejes) ? (
        <EsqueletoMatrizLateral />
      ) : null}
    </aside>
  );
}
