import { useAtomValue } from "@effect/atom-react";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import { Card, CardContent, CardHeader, CardTitle, SourceNote } from "@govtech/ui";
import { contenidosDelTema, ejesAtom } from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";

function Tarjeta({ contenido }: { contenido: Contenido }) {
  const cuerpo = contenido.cuerpo;
  if (cuerpo.tipo !== "tarjeta") {
    return null;
  }
  const correctas = cuerpo.opciones.filter((opcion) => cuerpo.correctas.includes(opcion.id));
  return (
    <Card>
      <CardHeader className="grid gap-3">
        <EtiquetasContenido contenido={contenido} />
        <CardTitle className="text-lg">{cuerpo.enunciado}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <ul className="grid gap-1 text-sm">
          {cuerpo.opciones.map((opcion) => (
            <li key={opcion.id}>• {opcion.texto}</li>
          ))}
        </ul>
        <details className="rounded-xl bg-sunken p-3">
          <summary className="cursor-pointer font-bold">Ver la respuesta</summary>
          <p className="mt-2">
            <strong>{correctas.map((opcion) => opcion.texto).join(" · ")}.</strong>{" "}
            {cuerpo.explicacion}
          </p>
          <SourceNote className="mt-2">{contenido.fuenteRef}</SourceNote>
        </details>
      </CardContent>
    </Card>
  );
}

function Caso({ contenido }: { contenido: Contenido }) {
  const cuerpo = contenido.cuerpo;
  if (cuerpo.tipo !== "caso") {
    return null;
  }
  return (
    <Card>
      <CardHeader className="grid gap-3">
        <EtiquetasContenido contenido={contenido} />
        <CardTitle className="text-lg">{contenido.titulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        <p>{cuerpo.situacion}</p>
        <a
          className="font-bold text-info-foreground underline underline-offset-4"
          href={`?vista=protocolo&codigo=${cuerpo.protocoloCodigo}`}
        >
          Ver el protocolo {cuerpo.protocoloCodigo} y qué hacer
        </a>
      </CardContent>
    </Card>
  );
}

function Protocolo({ contenido }: { contenido: Contenido }) {
  return (
    <a
      href={`?vista=protocolo&codigo=${contenido.codigo}`}
      className="block rounded-2xl focus-ring"
    >
      <Card className="transition-colors hover:border-control">
        <CardHeader className="grid gap-3">
          <EtiquetasContenido contenido={contenido} />
          <CardTitle className="text-lg">{contenido.titulo}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">{contenido.descripcion}</CardContent>
      </Card>
    </a>
  );
}

const ICONO_TIPO = { curso: "Microcurso", material: "Material" } as const;

function EnlaceAContenido({ contenido }: { contenido: Contenido }) {
  const href =
    contenido.tipo === "curso"
      ? `?vista=curso&id=${contenido.id}`
      : `?vista=material&id=${contenido.id}`;
  return (
    <a href={href} className="block rounded-2xl focus-ring">
      <Card className="transition-colors hover:border-control">
        <CardHeader className="grid gap-3">
          <EtiquetasContenido contenido={contenido} />
          <CardTitle className="text-lg">{contenido.titulo}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {contenido.descripcion} · {contenido.duracionMin} min
        </CardContent>
      </Card>
    </a>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4">
      <h2 className="text-xl font-extrabold">{titulo}</h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function ContenidoDelTema({
  codigo,
  contenidos,
}: {
  codigo: string;
  contenidos: ReadonlyArray<Contenido>;
}) {
  const de = (tipo: Contenido["tipo"]) => contenidos.filter((contenido) => contenido.tipo === tipo);
  const protocolos = de("protocolo");
  const casos = de("caso");
  const tarjetas = de("tarjeta");
  const cursos = de("curso");
  const materiales = contenidos.filter(
    (contenido) => !["protocolo", "caso", "tarjeta", "curso"].includes(contenido.tipo),
  );

  if (contenidos.length === 0) {
    return <p className="text-muted-foreground">Este tema todavía no tiene contenido publicado.</p>;
  }
  return (
    <div className="grid gap-10">
      {cursos.length === 0 ? null : (
        <Grupo titulo={`${ICONO_TIPO.curso}s (${cursos.length})`}>
          {cursos.map((contenido) => (
            <EnlaceAContenido key={contenido.id} contenido={contenido} />
          ))}
        </Grupo>
      )}
      {materiales.length === 0 ? null : (
        <Grupo titulo={`${ICONO_TIPO.material} (${materiales.length})`}>
          {materiales.map((contenido) => (
            <EnlaceAContenido key={contenido.id} contenido={contenido} />
          ))}
        </Grupo>
      )}
      {protocolos.length === 0 ? null : (
        <Grupo titulo={`Protocolos (${protocolos.length})`}>
          {protocolos.map((contenido) => (
            <Protocolo key={contenido.id} contenido={contenido} />
          ))}
        </Grupo>
      )}
      {casos.length === 0 ? null : (
        <Grupo titulo={`Casos prácticos (${casos.length})`}>
          {casos.map((contenido) => (
            <Caso key={contenido.id} contenido={contenido} />
          ))}
        </Grupo>
      )}
      {tarjetas.length === 0 ? null : (
        <Grupo titulo={`Tarjetas (${tarjetas.length})`}>
          {tarjetas.map((contenido) => (
            <Tarjeta key={contenido.id} contenido={contenido} />
          ))}
        </Grupo>
      )}
      <p className="text-sm text-muted-foreground">
        Incluye contenido de otros temas en el que {codigo} aparece como tema relacionado.
      </p>
    </div>
  );
}

const nombreDelTema = (ejes: ReadonlyArray<EjeConTemas>, codigo: string) =>
  ejes.flatMap((eje) => eje.temas).find((tema) => tema.codigo === codigo)?.nombre ?? codigo;

/** One topic of the matrix and its published protocols, cases and cards. */
export function Tema({ codigo }: { codigo: string }) {
  const ejes = useAtomValue(ejesAtom);
  const contenidos = useAtomValue(contenidosDelTema(codigo));

  return (
    <div className="grid gap-8">
      <Resultado resultado={ejes}>
        {(lista) => (
          <Titulo volver={{ href: "?vista=temas", texto: "Todos los temas" }}>
            {nombreDelTema(lista, codigo)}
          </Titulo>
        )}
      </Resultado>
      <Resultado resultado={contenidos}>
        {(lista) => <ContenidoDelTema codigo={codigo} contenidos={lista} />}
      </Resultado>
    </div>
  );
}
