import { useAtomValue } from "@effect/atom-react";
import type { Contenido, ProtocoloConCasos } from "@govtech/domain/catalogo";
import {
  Badge,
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
import { Check, ChevronDown, X } from "lucide-react";
import { protocoloAtom } from "./atoms.ts";
import { EtiquetasContenido, NOMBRE_COMPETENCIA, Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoDetalle } from "./esqueletos.tsx";
import { NombreTema, useEnlace } from "./navegacion.tsx";

function CasoPractico({ caso }: { caso: Contenido }) {
  const cuerpo = caso.cuerpo;
  const enlace = useEnlace();
  if (cuerpo.tipo !== "caso") {
    return null;
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{caso.titulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <p>
          <strong>Situación:</strong> {cuerpo.situacion}
        </p>
        <Collapsible>
          <CollapsibleTrigger>
            <span>¿Qué se espera?</span>
            <ChevronDown aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-2">
            <p>{cuerpo.accionEsperada}</p>
            {cuerpo.erroresComunes.length === 0 ? null : (
              <ul className="grid gap-1">
                {cuerpo.erroresComunes.map((error) => (
                  <li key={error}>✗ {error}</li>
                ))}
              </ul>
            )}
          </CollapsibleContent>
        </Collapsible>
        <SourceNote>{caso.fuenteRef}</SourceNote>
        <div className="flex flex-wrap gap-2">
          <a
            href={enlace({ vista: "sesion", caso: caso.id, modo: "chat" })}
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            Practicar este caso
          </a>
          <a
            href={enlace({ vista: "sesion", caso: caso.id, modo: "voz" })}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Practicar por voz
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

function Detalle({ datos }: { datos: ProtocoloConCasos }) {
  const { protocolo, casos } = datos;
  const cuerpo = protocolo.cuerpo;
  const enlace = useEnlace();
  if (cuerpo.tipo !== "protocolo") {
    return null;
  }
  return (
    <article className="grid gap-8">
      <Titulo
        migas={[
          { texto: "Explorar", href: enlace({ vista: "temas" }) },
          {
            texto: <NombreTema codigo={protocolo.clasificacion.tema} />,
            href: enlace({ vista: "tema", tema: protocolo.clasificacion.tema }),
          },
          { texto: protocolo.codigo },
        ]}
      >
        {protocolo.titulo}
      </Titulo>
      <EtiquetasContenido contenido={protocolo} />

      <section className="grid gap-2">
        <h2 className="text-xl font-extrabold">De qué se trata</h2>
        <p className="max-w-3xl">{cuerpo.definicion}</p>
        <div className="flex flex-wrap gap-2">
          {protocolo.clasificacion.competencias.map((item) => (
            <Badge key={item.competencia} variant="good">
              {NOMBRE_COMPETENCIA[item.competencia]}
            </Badge>
          ))}
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-xl font-extrabold">¿Qué hacer?</h2>
        <ol className="grid max-w-3xl list-decimal gap-2 pl-6">
          {cuerpo.queHacer.map((accion) => (
            <li key={accion}>{accion}</li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {cuerpo.frasesSugeridas.length === 0 ? null : (
          <section className="grid content-start gap-3 rounded-2xl border border-good-border bg-good p-4 text-good-foreground">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Check aria-hidden className="size-5" /> Frases que ayudan
            </h2>
            <ul className="grid gap-1">
              {cuerpo.frasesSugeridas.map((frase) => (
                <li key={frase}>«{frase}»</li>
              ))}
            </ul>
          </section>
        )}
        {cuerpo.frasesEvitar.length === 0 ? null : (
          <section className="grid content-start gap-3 rounded-2xl border border-improve-border bg-improve p-4 text-improve-foreground">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <X aria-hidden className="size-5" /> Frases que debes evitar
            </h2>
            <ul className="grid gap-1">
              {cuerpo.frasesEvitar.map((frase) => (
                <li key={frase}>«{frase}»</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {casos.length === 0 ? null : (
        <section className="grid gap-4">
          <h2 className="text-xl font-extrabold">Casos prácticos</h2>
          {casos.map((caso) => (
            <CasoPractico key={caso.id} caso={caso} />
          ))}
        </section>
      )}

      {cuerpo.marcoNormativo.length === 0 ? null : (
        <section className="grid gap-2">
          <h2 className="text-xl font-extrabold">Marco normativo</h2>
          <ul className="grid max-w-3xl gap-1 text-sm">
            {cuerpo.marcoNormativo.map((norma) => (
              <li key={norma.norma}>{norma.norma}</li>
            ))}
          </ul>
        </section>
      )}

      <SourceNote>{protocolo.fuenteRef}</SourceNote>
    </article>
  );
}

/** A Manual V3 protocol with what to do, phrases, cases and its legal frame. */
export function Protocolo({ codigo }: { codigo: string }) {
  const resultado = useAtomValue(protocoloAtom(codigo));
  return (
    <Resultado resultado={resultado} cargando={<EsqueletoDetalle etiqueta="Cargando protocolo…" />}>
      {(datos) => <Detalle datos={datos} />}
    </Resultado>
  );
}
