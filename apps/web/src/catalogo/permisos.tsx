import { useAtomSet, useAtomValue } from "@effect/atom-react";
import type { Contenido, EstadoPermiso } from "@govtech/domain/catalogo";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Spinner,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";
import type { FormEvent } from "react";
import { avisarExit } from "../avisos.ts";
import type { UsuarioPrueba } from "./api.ts";
import { materialesAtom, permisosAtom, revocarAtom, vencimientosAtom } from "./atoms.ts";
import { NOMBRE_TIPO, Resultado } from "./comunes.tsx";
import { EsqueletoListaCompacta, EsqueletoTarjetas } from "./esqueletos.tsx";

const ESTADO = {
  vigente: { texto: "Vigente", variante: "good" },
  por_vencer: { texto: "Por vencer", variante: "improve" },
  vencido: { texto: "Vencido", variante: "destructive" },
  revocado: { texto: "Revocado", variante: "secondary" },
} as const satisfies {
  readonly [Estado in EstadoPermiso]: {
    readonly texto: string;
    readonly variante: "good" | "improve" | "destructive" | "secondary";
  };
};

const leerMotivo = Schema.decodeUnknownOption(Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())));

function PermisosDelMaterial({
  contenido,
  usuario,
}: {
  contenido: Contenido;
  usuario: UsuarioPrueba;
}) {
  const permisos = useAtomValue(permisosAtom(`${usuario}|${contenido.id}`));
  const revocar = useAtomSet(revocarAtom, { mode: "promiseExit" });
  return (
    <Card>
      <CardHeader className="grid gap-2">
        <CardTitle className="text-lg">
          {contenido.codigo} · {contenido.titulo}
        </CardTitle>
        <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">{NOMBRE_TIPO[contenido.tipo]}</Badge>
          <span>Estado del material: {contenido.estado}</span>
        </div>
      </CardHeader>
      <CardContent>
        <Resultado
          resultado={permisos}
          cargando={<EsqueletoListaCompacta filas={2} etiqueta="Cargando permisos del material…" />}
        >
          {(lista) =>
            lista.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin permisos registrados.</p>
            ) : (
              <ul className="grid gap-3">
                {lista
                  .filter((item) => item.actual)
                  .map(({ permiso, estado }) => {
                    const revocarConMotivo = (evento: FormEvent<HTMLFormElement>) => {
                      evento.preventDefault();
                      const motivo = leerMotivo(new FormData(evento.currentTarget).get("motivo"));
                      if (Option.isSome(motivo)) {
                        void revocar({
                          permisoId: permiso.id,
                          contenidoId: contenido.id,
                          motivo: motivo.value,
                          usuario,
                        }).then((exit) =>
                          avisarExit(exit, {
                            exito: "Permiso revocado",
                            error: "No se pudo revocar el permiso",
                            descripcionError: "Revisa el motivo e inténtalo otra vez.",
                          }),
                        );
                      }
                    };
                    return (
                      <li
                        key={permiso.id}
                        className="grid gap-2 rounded-xl border border-border p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={ESTADO[estado].variante}>{ESTADO[estado].texto}</Badge>
                          <strong>{permiso.titular}</strong>
                          <span className="text-sm text-muted-foreground">
                            v{permiso.version} · {permiso.licenciaCondiciones} ·{" "}
                            {permiso.vigenteHasta === null
                              ? "Sin vencimiento"
                              : `Hasta ${permiso.vigenteHasta}`}
                          </span>
                        </div>
                        {usuario === "revisor" && estado !== "revocado" ? (
                          <form
                            className="flex flex-wrap items-end gap-2"
                            onSubmit={revocarConMotivo}
                          >
                            <Label htmlFor={`motivo-${permiso.id}`} className="sr-only">
                              Motivo de la revocación
                            </Label>
                            <Input
                              id={`motivo-${permiso.id}`}
                              name="motivo"
                              placeholder="Motivo de la revocación"
                              required
                            />
                            <Button type="submit" variant="outline">
                              Revocar
                            </Button>
                          </form>
                        ) : null}
                      </li>
                    );
                  })}
              </ul>
            )
          }
        </Resultado>
      </CardContent>
    </Card>
  );
}

/** The permits tray of the console (scope §3.8): status of every material's permit. */
export function BandejaPermisos({ usuario }: { usuario: UsuarioPrueba }) {
  const materiales = useAtomValue(materialesAtom(usuario));
  const revisar = useAtomSet(vencimientosAtom, { mode: "promiseExit" });
  const revisando = AsyncResult.isWaiting(useAtomValue(vencimientosAtom));
  return (
    <section className="grid gap-4" aria-labelledby="permisos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="permisos" className="text-xl font-extrabold">
          Permisos de uso del material
        </h2>
        {usuario === "revisor" ? (
          <Button
            variant="outline"
            disabled={revisando}
            aria-busy={revisando}
            onClick={() => {
              void revisar(usuario).then((exit) =>
                avisarExit(exit, {
                  exito: "Vencimientos revisados",
                  descripcionExito:
                    "Dejamos avisos de los permisos por vencer y retiramos el material vencido.",
                  error: "No se pudo revisar",
                  descripcionError: "Inténtalo otra vez.",
                }),
              );
            }}
          >
            {revisando ? <Spinner size="sm" /> : null}
            {revisando ? "Revisando vencimientos…" : "Revisar vencimientos"}
          </Button>
        ) : null}
      </div>
      <Resultado
        resultado={materiales}
        cargando={<EsqueletoTarjetas cantidad={2} columnas={1} etiqueta="Cargando permisos…" />}
      >
        {(lista) =>
          lista.length === 0 ? (
            <p className="text-muted-foreground">Todavía no hay material registrado.</p>
          ) : (
            <div className="grid gap-4">
              {lista.map((contenido) => (
                <PermisosDelMaterial key={contenido.id} contenido={contenido} usuario={usuario} />
              ))}
            </div>
          )
        }
      </Resultado>
    </section>
  );
}
