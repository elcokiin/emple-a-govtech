import { useAtomSet, useAtomValue } from "@effect/atom-react";
import type { Contenido } from "@govtech/domain/catalogo";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Notice,
  Spinner,
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";
import type { FormEvent } from "react";
import type { UsuarioPrueba } from "./api.ts";
import { chequeoAtom, enRevisionAtom, revisarAtom } from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoListaCompacta, EsqueletoTarjetas } from "./esqueletos.tsx";
import { BandejaPermisos } from "./permisos.tsx";

/** The comment typed in the form, trimmed; none when it is empty. */
const leerComentario = Schema.decodeUnknownOption(
  Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())),
);

function ListaDeChequeo({ id, usuario }: { id: string; usuario: UsuarioPrueba }) {
  const chequeo = useAtomValue(chequeoAtom(`${usuario}|${id}`));
  return (
    <Resultado
      resultado={chequeo}
      cargando={<EsqueletoListaCompacta filas={3} etiqueta="Cargando lista de chequeo…" />}
    >
      {(resultado) => (
        <ul className="grid gap-1 text-sm">
          {resultado.items
            .filter((item) => item.obligatorio)
            .map((item) => (
              <li key={item.id}>
                {item.cumple ? "✓" : "✗"} {item.descripcion}
              </li>
            ))}
        </ul>
      )}
    </Resultado>
  );
}

function PorRevisar({ contenido, usuario }: { contenido: Contenido; usuario: UsuarioPrueba }) {
  const revisar = useAtomSet(revisarAtom);
  const revisando = AsyncResult.isWaiting(useAtomValue(revisarAtom));
  const devolver = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const comentario = leerComentario(new FormData(evento.currentTarget).get("comentario"));
    if (Option.isSome(comentario)) {
      revisar({ id: contenido.id, accion: "devolver", usuario, comentario: comentario.value });
    }
  };
  return (
    <Card>
      <CardHeader className="grid gap-3">
        <EtiquetasContenido contenido={contenido} />
        <CardTitle className="text-lg">{contenido.titulo}</CardTitle>
        <CardDescription>
          Versión {contenido.version} · {contenido.fuenteRef}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ListaDeChequeo id={contenido.id} usuario={usuario} />
      </CardContent>
      <CardFooter className="grid gap-3">
        <Button
          disabled={revisando}
          aria-busy={revisando}
          onClick={() => revisar({ id: contenido.id, accion: "publicar", usuario, comentario: "" })}
        >
          {revisando ? <Spinner size="sm" /> : null}
          {revisando ? "Procesando…" : "Aprobar y publicar"}
        </Button>
        <form className="grid gap-2" onSubmit={devolver}>
          <Label htmlFor={`comentario-${contenido.id}`}>Devolver con un comentario</Label>
          <div className="flex gap-2">
            <Input
              id={`comentario-${contenido.id}`}
              name="comentario"
              placeholder="Qué debe corregir"
              disabled={revisando}
              required
            />
            <Button type="submit" variant="outline" disabled={revisando} aria-busy={revisando}>
              {revisando ? <Spinner size="sm" /> : null}
              Devolver
            </Button>
          </div>
        </form>
      </CardFooter>
    </Card>
  );
}

function UltimaAccion() {
  const resultado = useAtomValue(revisarAtom);
  return AsyncResult.match(resultado, {
    onInitial: () => null,
    onFailure: () => (
      <Notice variant="danger" title="No se pudo completar">
        Revisa la lista de chequeo o tu rol. Quien creó un contenido no puede aprobarlo.
      </Notice>
    ),
    onSuccess: ({ value }) => (
      <Notice
        variant="good"
        title={value.estado === "publicado" ? "Publicado" : "Devuelto al autor"}
      >
        {value.titulo}
      </Notice>
    ),
  });
}

/** Review queue and permits tray: what a reviewer approves or sends back, and every permit's status. */
export function Revision({ usuario }: { usuario: UsuarioPrueba }) {
  const enRevision = useAtomValue(enRevisionAtom(usuario));
  return (
    <div className="grid gap-8">
      <Titulo
        migas={[{ texto: "Revisión y permisos" }]}
        descripcion="Nadie aprueba lo que creó. Quien registra un contenido responde por su permiso de uso."
      >
        Revisión y permisos
      </Titulo>
      <UltimaAccion />
      <section className="grid gap-4" aria-labelledby="para-revisar">
        <Resultado
          resultado={enRevision}
          cargando={<EsqueletoTarjetas cantidad={2} etiqueta="Cargando contenidos en revisión…" />}
        >
          {(lista) => (
            <>
              <h2 id="para-revisar" className="text-xl font-extrabold">
                Para revisar ({lista.length})
              </h2>
              {lista.length === 0 ? (
                <p className="text-muted-foreground">No hay contenido esperando revisión.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {lista.map((contenido) => (
                    <PorRevisar key={contenido.id} contenido={contenido} usuario={usuario} />
                  ))}
                </div>
              )}
            </>
          )}
        </Resultado>
      </section>
      <BandejaPermisos usuario={usuario} />
    </div>
  );
}
