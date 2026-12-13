import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Choice, Collapsible, CollapsibleContent, CollapsibleTrigger } from "@govtech/ui";
import { ChevronDown } from "lucide-react";
import { avisarExit } from "../avisos.ts";
import { ejesAtom, habilitadosLiderAtom, habilitarAtom, publicadosAtom } from "./atoms.ts";
import { NOMBRE_TIPO, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoLista } from "./esqueletos.tsx";

/** The EHS team chooses which published content entity leaders may use in their sessions. */
export function ContenidoLideres() {
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const habilitados = useAtomValue(habilitadosLiderAtom);
  const habilitar = useAtomSet(habilitarAtom, { mode: "promiseExit" });
  const cambiar = (contenidoId: string, habilitado: boolean) => {
    void habilitar({ contenidoId, habilitado }).then((exit) =>
      avisarExit(exit, {
        exito: habilitado ? "Habilitado para líderes" : "Ya no está habilitado para líderes",
        error: "No se pudo cambiar",
      }),
    );
  };
  const cargando = <EsqueletoLista filas={6} etiqueta="Cargando contenidos habilitados…" />;
  return (
    <div className="grid max-w-4xl gap-6">
      <Titulo
        raiz="Inicio"
        migas={[{ texto: "Contenido para líderes" }]}
        descripcion="Los líderes de entidad solo pueden usar en sus sesiones y cursos el contenido publicado que marques aquí."
      >
        Contenido para líderes
      </Titulo>
      <Resultado resultado={ejes} cargando={cargando}>
        {(listaEjes) => (
          <Resultado resultado={publicados} cargando={cargando}>
            {(contenidos) => (
              <Resultado resultado={habilitados} cargando={cargando}>
                {(ids) => (
                  <>
                    <p className="font-bold">
                      {ids.length} de {contenidos.length} contenidos habilitados
                    </p>
                    {listaEjes
                      .flatMap((eje) => eje.temas)
                      .map((tema) => {
                        const delTema = contenidos.filter(
                          (item) => item.clasificacion.tema === tema.codigo,
                        );
                        if (delTema.length === 0) {
                          return null;
                        }
                        const marcados = delTema.filter((item) => ids.includes(item.id)).length;
                        return (
                          <Collapsible key={tema.codigo}>
                            <CollapsibleTrigger>
                              <span>
                                {tema.nombre} ({marcados} de {delTema.length})
                              </span>
                              <ChevronDown aria-hidden="true" />
                            </CollapsibleTrigger>
                            <CollapsibleContent className="grid gap-2">
                              {delTema.map((contenido) => {
                                const marcado = ids.includes(contenido.id);
                                return (
                                  <Choice
                                    key={contenido.id}
                                    type="checkbox"
                                    checked={marcado}
                                    onChange={() => cambiar(contenido.id, !marcado)}
                                  >
                                    {contenido.codigo} · {contenido.titulo} ·{" "}
                                    {NOMBRE_TIPO[contenido.tipo]}
                                  </Choice>
                                );
                              })}
                            </CollapsibleContent>
                          </Collapsible>
                        );
                      })}
                  </>
                )}
              </Resultado>
            )}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
