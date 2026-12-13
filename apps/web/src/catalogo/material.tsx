import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { type Contenido, MIME_POR_FORMATO, urlYouTube } from "@govtech/domain/catalogo";
import {
  Button,
  buttonVariants,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Notice,
  SourceNote,
  Spinner,
} from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ChevronDown, ExternalLink } from "lucide-react";
import { contenidoAtom, materialParaVerAtom, registrarAvanceAtom } from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoArchivo, EsqueletoDetalle } from "./esqueletos.tsx";
import { NombreTema, useEnlace } from "./navegacion.tsx";

function VistaDeArchivo({ mime, url, titulo }: { mime: string; url: string; titulo: string }) {
  if (mime.startsWith("image/")) {
    return (
      <img src={url} alt={titulo} className="max-h-[70svh] w-full rounded-2xl object-contain" />
    );
  }
  if (mime === MIME_POR_FORMATO.pdf) {
    return (
      <iframe
        src={url}
        title={titulo}
        className="h-[70svh] w-full rounded-2xl border border-border"
      />
    );
  }
  return (
    <a
      className="font-bold text-info-foreground underline"
      href={url}
      target="_blank"
      rel="noreferrer"
    >
      Abrir el archivo
    </a>
  );
}

function ArchivoFirmado({ id, titulo }: { id: string; titulo: string }) {
  const archivo = useAtomValue(materialParaVerAtom(id));
  return (
    <Resultado resultado={archivo} cargando={<EsqueletoArchivo />}>
      {(ver) => <VistaDeArchivo mime={ver.mime} url={ver.url} titulo={titulo} />}
    </Resultado>
  );
}

function Visor({ contenido }: { contenido: Contenido }) {
  const cuerpo = contenido.cuerpo;
  if (
    cuerpo.tipo === "video" &&
    cuerpo.proveedorVideo === "youtube" &&
    cuerpo.urlExterna !== null
  ) {
    const reproductor = urlYouTube(cuerpo.urlExterna);
    return reproductor === undefined ? null : (
      <iframe
        src={reproductor}
        title={contenido.titulo}
        className="aspect-video w-full rounded-2xl"
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  if (cuerpo.tipo === "enlace" && cuerpo.urlExterna !== null) {
    return (
      <Notice
        title="Este material abre fuera de la app"
        action={
          <a
            href={cuerpo.urlExterna}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Abrir <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        }
      >
        {cuerpo.urlExterna}
      </Notice>
    );
  }
  return <ArchivoFirmado id={contenido.id} titulo={contenido.titulo} />;
}

function MarcarVisto({ contenido, cursoId }: { contenido: Contenido; cursoId: string }) {
  const registrar = useAtomSet(registrarAvanceAtom);
  const resultado = useAtomValue(registrarAvanceAtom);
  const guardando = AsyncResult.isWaiting(resultado);
  const texto = contenido.tipo === "video" || contenido.tipo === "audio" ? "Ya lo vi" : "Ya lo leí";
  return (
    <div className="grid gap-3">
      {AsyncResult.match(resultado, {
        onInitial: () => (
          <Button
            className="justify-self-start"
            disabled={guardando}
            aria-busy={guardando}
            onClick={() => registrar({ contenidoId: contenido.id, porcentaje: 100, cursoId })}
          >
            {guardando ? <Spinner size="sm" /> : null}
            {guardando ? "Guardando avance…" : texto}
          </Button>
        ),
        onFailure: () => (
          <Notice variant="danger" title="No pudimos guardar tu avance">
            Inténtalo otra vez en un momento.
          </Notice>
        ),
        onSuccess: () => (
          <Notice variant="good" title="Guardamos tu avance">
            Solo tú puedes verlo.
          </Notice>
        ),
      })}
      {cursoId === "" ? null : (
        <a
          className="font-bold text-info-foreground underline underline-offset-4"
          href={`?vista=curso&id=${cursoId}`}
        >
          ← Volver al microcurso
        </a>
      )}
    </div>
  );
}

function Detalle({ contenido, cursoId }: { contenido: Contenido; cursoId: string }) {
  const cuerpo = contenido.cuerpo;
  const enlace = useEnlace();
  return (
    <article className="grid gap-6">
      <Titulo
        migas={[
          { texto: "Explorar", href: enlace({ vista: "temas" }) },
          {
            texto: <NombreTema codigo={contenido.clasificacion.tema} />,
            href: enlace({ vista: "tema", tema: contenido.clasificacion.tema }),
          },
          { texto: contenido.codigo },
        ]}
      >
        {contenido.titulo}
      </Titulo>
      <EtiquetasContenido contenido={contenido} />
      <p className="max-w-3xl text-muted-foreground">
        {contenido.descripcion} · {contenido.duracionMin} min
      </p>
      <Visor contenido={contenido} />
      {"transcripcion" in cuerpo && cuerpo.transcripcion !== null ? (
        <Collapsible>
          <CollapsibleTrigger>
            <span>Ver la transcripción</span>
            <ChevronDown aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className="whitespace-pre-line">{cuerpo.transcripcion}</p>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
      <SourceNote>{contenido.fuenteRef}</SourceNote>
      <MarcarVisto contenido={contenido} cursoId={cursoId} />
    </article>
  );
}

/** One published piece of teaching material: video, document, image or link. */
export function Material({ id, cursoId }: { id: string; cursoId: string }) {
  const contenido = useAtomValue(contenidoAtom(id));
  return (
    <Resultado resultado={contenido} cargando={<EsqueletoDetalle etiqueta="Cargando material…" />}>
      {(valor) => <Detalle contenido={valor} cursoId={cursoId} />}
    </Resultado>
  );
}
