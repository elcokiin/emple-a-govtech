import { useAtomValue } from "@effect/atom-react";
import type { Contenido } from "@govtech/domain/catalogo";
import {
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  SourceNote,
} from "@govtech/ui";
import { ChevronDown } from "lucide-react";
import { contenidosDelTema } from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoTarjetas } from "./esqueletos.tsx";
import { EjeDelTema, NombreTema, useEnlace } from "./navegacion.tsx";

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
        <Collapsible>
          <CollapsibleTrigger>
            <span>Ver la respuesta</span>
            <ChevronDown aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-2">
            <p>
              <strong>{correctas.map((opcion) => opcion.texto).join(" · ")}.</strong>{" "}
              {cuerpo.explicacion}
            </p>
            <SourceNote>{contenido.fuenteRef}</SourceNote>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

function Caso({ contenido }: { contenido: Contenido }) {
  const cuerpo = contenido.cuerpo;
  const enlace = useEnlace();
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
          href={enlace({ vista: "protocolo", codigo: cuerpo.protocoloCodigo })}
        >
          Ver el protocolo {cuerpo.protocoloCodigo} y qué hacer
        </a>
        <div className="flex flex-wrap gap-2">
          <a
            href={enlace({ vista: "sesion", caso: contenido.id, modo: "chat" })}
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            Practicar este caso
          </a>
          <a
            href={enlace({ vista: "sesion", caso: contenido.id, modo: "voz" })}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Practicar por voz
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

function Protocolo({ contenido }: { contenido: Contenido }) {
  const enlace = useEnlace();
  return (
    <a
      href={enlace({ vista: "protocolo", codigo: contenido.codigo })}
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
  const enlace = useEnlace();
  const href = enlace({
    vista: contenido.tipo === "curso" ? "curso" : "material",
    id: contenido.id,
  });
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

/** One topic of the matrix and its published content, with the matrix as a side menu. */
export function Tema({ codigo }: { codigo: string }) {
  const contenidos = useAtomValue(contenidosDelTema(codigo));
  const enlace = useEnlace();

  return (
    <div className="grid gap-8">
      <Titulo
        migas={[
          { texto: "Explorar", href: enlace({ vista: "temas" }) },
          { texto: <EjeDelTema codigo={codigo} /> },
          { texto: codigo },
        ]}
        acciones={
          <>
            <a
              href={enlace({ vista: "nuevo-curso" })}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Armar microcurso
            </a>
            <a
              href={enlace({ vista: "registrar" })}
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Nuevo contenido
            </a>
          </>
        }
      >
        <NombreTema codigo={codigo} />
      </Titulo>
      <Resultado
        resultado={contenidos}
        cargando={<EsqueletoTarjetas cantidad={4} etiqueta="Cargando contenidos del tema…" />}
      >
        {(lista) => <ContenidoDelTema codigo={codigo} contenidos={lista} />}
      </Resultado>
    </div>
  );
}
