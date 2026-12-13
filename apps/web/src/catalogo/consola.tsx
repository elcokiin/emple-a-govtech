import { useAtomSet, useAtomValue } from "@effect/atom-react";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import {
  Badge,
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
} from "@govtech/ui";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";
import type { FormEvent } from "react";
import type { UsuarioPrueba } from "./api.ts";
import { chequeoAtom, ejesAtom, enRevisionAtom, publicadosAtom, revisarAtom } from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";
import { BandejaPermisos } from "./permisos.tsx";

/** The comment typed in the form, trimmed; none when it is empty. */
const leerComentario = Schema.decodeUnknownOption(
  Schema.Trim.pipe(Schema.check(Schema.isNonEmpty())),
);

function SelectorUsuario({ usuario }: { usuario: UsuarioPrueba }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant="secondary">Usuarios de prueba</Badge>
      <span className="text-sm text-muted-foreground">Actúas como:</span>
      {(["autor", "revisor"] satisfies ReadonlyArray<UsuarioPrueba>).map((opcion) => (
        <a
          key={opcion}
          href={`?vista=consola&usuario=${opcion}`}
          aria-current={opcion === usuario ? "page" : undefined}
          className={
            opcion === usuario
              ? "rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground"
              : "rounded-full border border-control px-3 py-1 text-sm font-bold"
          }
        >
          {opcion === "autor" ? "Autor" : "Revisor"}
        </a>
      ))}
    </div>
  );
}

function ListaDeChequeo({ id, usuario }: { id: string; usuario: UsuarioPrueba }) {
  const chequeo = useAtomValue(chequeoAtom(`${usuario}|${id}`));
  return (
    <Resultado resultado={chequeo}>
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
          onClick={() => revisar({ id: contenido.id, accion: "publicar", usuario, comentario: "" })}
        >
          Aprobar y publicar
        </Button>
        <form className="grid gap-2" onSubmit={devolver}>
          <Label htmlFor={`comentario-${contenido.id}`}>Devolver con un comentario</Label>
          <div className="flex gap-2">
            <Input
              id={`comentario-${contenido.id}`}
              name="comentario"
              placeholder="Qué debe corregir"
              required
            />
            <Button type="submit" variant="outline">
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

function Cobertura({
  ejes,
  publicados,
}: {
  ejes: ReadonlyArray<EjeConTemas>;
  publicados: ReadonlyArray<Contenido>;
}) {
  const temas = ejes.flatMap((eje) => eje.temas);
  const cantidades = temas.map((tema) => ({
    tema,
    cantidad: publicados.filter((contenido) => contenido.clasificacion.tema === tema.codigo).length,
  }));
  const maximo = Math.max(1, ...cantidades.map((item) => item.cantidad));
  return (
    <ul className="grid gap-3">
      {cantidades.map(({ tema, cantidad }) => (
        <li key={tema.codigo} className="grid gap-1">
          <div className="flex justify-between gap-3 text-sm">
            <a
              className="font-bold underline-offset-4 hover:underline"
              href={`?vista=tema&tema=${tema.codigo}`}
            >
              {tema.nombre}
            </a>
            <span
              className={
                cantidad === 0 ? "font-bold text-improve-foreground" : "text-muted-foreground"
              }
            >
              {cantidad === 0 ? "Sin contenido" : cantidad}
            </span>
          </div>
          <div className="h-2 rounded-full bg-sunken" aria-hidden>
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${(cantidad / maximo) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Home of the EHS console: what needs attention and how much of the matrix has content. */
export function Consola({ usuario }: { usuario: UsuarioPrueba }) {
  const enRevision = useAtomValue(enRevisionAtom(usuario));
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);

  return (
    <div className="grid gap-8">
      <Titulo>Consola del catálogo</Titulo>
      <SelectorUsuario usuario={usuario} />
      <div className="flex flex-wrap gap-3">
        <a
          href={`?vista=nueva-tarjeta&usuario=${usuario}`}
          className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-extrabold text-primary-foreground focus-ring"
        >
          Registrar una tarjeta
        </a>
        <a
          href={`?vista=nuevo-material&usuario=${usuario}`}
          className="inline-flex min-h-12 items-center rounded-full border-2 border-control px-5 font-extrabold focus-ring"
        >
          Registrar material
        </a>
        <a
          href={`?vista=nuevo-curso&usuario=${usuario}`}
          className="inline-flex min-h-12 items-center rounded-full border-2 border-control px-5 font-extrabold focus-ring"
        >
          Armar un microcurso
        </a>
      </div>
      <UltimaAccion />

      <section className="grid gap-4" aria-labelledby="por-atender">
        <h2 id="por-atender" className="text-xl font-extrabold">
          Por atender: contenido en revisión
        </h2>
        <Resultado resultado={enRevision}>
          {(lista) =>
            lista.length === 0 ? (
              <p className="text-muted-foreground">No hay contenido esperando revisión.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {lista.map((contenido) => (
                  <PorRevisar key={contenido.id} contenido={contenido} usuario={usuario} />
                ))}
              </div>
            )
          }
        </Resultado>
      </section>

      <BandejaPermisos usuario={usuario} />

      <section className="grid gap-4" aria-labelledby="cobertura">
        <h2 id="cobertura" className="text-xl font-extrabold">
          Cobertura de la matriz 2026
        </h2>
        <Resultado resultado={ejes}>
          {(lista) => (
            <Resultado resultado={publicados}>
              {(contenidos) => <Cobertura ejes={lista} publicados={contenidos} />}
            </Resultado>
          )}
        </Resultado>
      </section>
    </div>
  );
}
