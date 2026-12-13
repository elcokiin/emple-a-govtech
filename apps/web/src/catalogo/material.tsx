import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { type Contenido, MIME_POR_FORMATO, urlYouTube } from "@govtech/domain/catalogo";
import { Button, Notice, SourceNote } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { ExternalLink } from "lucide-react";
import { contenidoAtom, materialParaVerAtom, registrarAvanceAtom } from "./atoms.ts";
import { EtiquetasContenido, Resultado, Titulo } from "./comunes.tsx";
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
    <Resultado resultado={archivo}>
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
            className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-control px-4 font-extrabold focus-ring"
          >
            Abrir <ExternalLink aria-hidden className="size-4" />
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
  const texto = contenido.tipo === "video" || contenido.tipo === "audio" ? "Ya lo vi" : "Ya lo leí";
  return (
    <div className="grid gap-3">
      {AsyncResult.match(resultado, {
        onInitial: () => (
          <Button
            className="justify-self-start"
            onClick={() => registrar({ contenidoId: contenido.id, porcentaje: 100, cursoId })}
          >
            {texto}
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
        <details className="rounded-xl bg-sunken p-3">
          <summary className="cursor-pointer font-bold">Ver la transcripción</summary>
          <p className="mt-2 whitespace-pre-line">{cuerpo.transcripcion}</p>
        </details>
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
    <Resultado resultado={contenido}>
      {(valor) => <Detalle contenido={valor} cursoId={cursoId} />}
    </Resultado>
  );
}
