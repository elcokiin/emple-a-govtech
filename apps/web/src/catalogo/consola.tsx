import { useAtomValue } from "@effect/atom-react";
import type { Contenido, EjeConTemas } from "@govtech/domain/catalogo";
import { cn } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { CheckCheck, ListOrdered, type LucideIcon, Plus, Search } from "lucide-react";
import type { ReactNode } from "react";
import type { UsuarioPrueba } from "./api.ts";
import { ejesAtom, enRevisionAtom, publicadosAtom } from "./atoms.ts";
import { Resultado, Titulo } from "./comunes.tsx";
import { EsqueletoLista } from "./esqueletos.tsx";
import { useEnlace } from "./navegacion.tsx";

function VerComo({ usuario }: { usuario: UsuarioPrueba }) {
  const enlace = useEnlace();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Ver como">
      <span className="text-muted-foreground">Ver como:</span>
      {(["revisor", "autor"] satisfies ReadonlyArray<UsuarioPrueba>).map((opcion) => (
        <a
          key={opcion}
          href={enlace({ usuario: opcion })}
          aria-current={opcion === usuario ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center rounded-full px-4 font-bold focus-ring",
            opcion === usuario
              ? "bg-foreground text-background"
              : "border-2 border-control bg-background",
          )}
        >
          {opcion === "autor" ? "Autor" : "Revisor"}
        </a>
      ))}
    </div>
  );
}

function PorAtender({ usuario }: { usuario: UsuarioPrueba }) {
  const enRevision = useAtomValue(enRevisionAtom(usuario));
  const enlace = useEnlace();
  const revision = enlace({ vista: "revision" });
  const cantidad = AsyncResult.isSuccess(enRevision) ? enRevision.value.length : null;
  const pendientes: ReadonlyArray<{ texto: string; href: string }> =
    usuario === "revisor"
      ? [
          ...(cantidad === null || cantidad === 0
            ? []
            : [
                {
                  texto:
                    cantidad === 1
                      ? "1 contenido para revisar"
                      : `${cantidad} contenidos para revisar`,
                  href: revision,
                },
              ]),
          { texto: "Permisos de uso del material", href: `${revision}#permisos` },
        ]
      : [
          ...(cantidad === null || cantidad === 0
            ? []
            : [
                {
                  texto:
                    cantidad === 1
                      ? "1 contenido en revisión"
                      : `${cantidad} contenidos en revisión`,
                  href: revision,
                },
              ]),
          { texto: "Permisos de uso de tu material", href: `${revision}#permisos` },
        ];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-improve-border bg-improve px-4 py-3 text-improve-foreground">
      <strong>Por atender</strong>
      {pendientes.map((pendiente) => (
        <a
          key={pendiente.texto}
          href={pendiente.href}
          className="font-bold underline underline-offset-4 focus-ring"
        >
          {pendiente.texto}
        </a>
      ))}
    </div>
  );
}

function Mosaico({
  href,
  icono: Icono,
  titulo,
  destacado = false,
  children,
}: {
  href: string;
  icono: LucideIcon;
  titulo: string;
  destacado?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={cn(
        "grid min-h-48 content-start gap-3 rounded-2xl bg-card p-5 text-card-foreground transition-colors focus-ring",
        destacado ? "border-2 border-primary" : "border border-border hover:border-control",
      )}
    >
      <span
        className={cn(
          "grid size-12 place-items-center rounded-xl",
          destacado ? "bg-primary text-primary-foreground" : "bg-foreground text-background",
        )}
      >
        <Icono aria-hidden className="size-6" />
      </span>
      <strong className="text-xl font-extrabold">{titulo}</strong>
      <span className="text-muted-foreground">{children}</span>
    </a>
  );
}

const contar = (contenidos: ReadonlyArray<Contenido>, tema: string) =>
  contenidos.filter((contenido) => contenido.clasificacion.tema === tema).length;

function Mosaicos({ usuario }: { usuario: UsuarioPrueba }) {
  const enlace = useEnlace();
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);
  const enRevision = useAtomValue(enRevisionAtom(usuario));
  const temas = AsyncResult.isSuccess(ejes) ? ejes.value.flatMap((eje) => eje.temas).length : null;
  const cantidad = AsyncResult.isSuccess(publicados) ? publicados.value.length : null;
  const porRevisar = AsyncResult.isSuccess(enRevision) ? enRevision.value.length : null;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Mosaico href={enlace({ vista: "temas" })} icono={Search} titulo="Explorar el catálogo">
        {cantidad === null || temas === null
          ? "Microcursos, material, protocolos, casos y tarjetas por eje y tema."
          : `${cantidad} contenidos publicados en ${temas} temas: microcursos, material, protocolos, casos y tarjetas.`}
      </Mosaico>
      <Mosaico
        href={enlace({ vista: "registrar" })}
        icono={Plus}
        titulo="Registrar contenido"
        destacado
      >
        Video, presentación, documento, imagen, audio, enlace o tarjeta, con su permiso de uso.
      </Mosaico>
      <Mosaico
        href={enlace({ vista: "nuevo-curso" })}
        icono={ListOrdered}
        titulo="Armar un microcurso"
      >
        Combina contenido publicado en una ruta corta: 2 horas o menos, 12 lecciones o menos.
      </Mosaico>
      <Mosaico href={enlace({ vista: "revision" })} icono={CheckCheck} titulo="Revisión y permisos">
        {porRevisar === null
          ? "Contenidos para aprobar y permisos de uso del material."
          : `${porRevisar === 1 ? "1 contenido" : `${porRevisar} contenidos`} en revisión y los permisos de uso del material.`}
      </Mosaico>
    </div>
  );
}

function Cobertura({
  ejes,
  publicados,
}: {
  ejes: ReadonlyArray<EjeConTemas>;
  publicados: ReadonlyArray<Contenido>;
}) {
  const enlace = useEnlace();
  const cantidades = ejes
    .flatMap((eje) => eje.temas)
    .map((tema) => ({ tema, cantidad: contar(publicados, tema.codigo) }))
    .toSorted((a, b) => b.cantidad - a.cantidad);
  const maximo = Math.max(1, ...cantidades.map((item) => item.cantidad));
  const vacios = cantidades.filter((item) => item.cantidad === 0).length;
  return (
    <section
      className="grid gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground"
      aria-labelledby="cobertura"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="cobertura" className="text-xl font-extrabold">
          {vacios === 0
            ? "Cobertura de la matriz: todos los temas tienen contenido"
            : `Cobertura de la matriz: ${vacios === 1 ? "1 tema" : `${vacios} temas`} sin contenido`}
        </h2>
        <span className="text-sm text-muted-foreground">Contenidos publicados por tema</span>
      </div>
      <ul className="grid gap-3">
        {cantidades.map(({ tema, cantidad }) => (
          <li
            key={tema.codigo}
            className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)_3rem] items-center gap-3 text-sm"
          >
            <a
              className={cn(
                "underline-offset-4 hover:underline focus-ring",
                cantidad === 0 && "font-bold text-primary",
              )}
              href={enlace({ vista: "tema", tema: tema.codigo })}
            >
              {tema.nombre}
            </a>
            <div className="h-4 rounded-md bg-sunken" aria-hidden>
              <div
                className="h-4 rounded-md bg-foreground"
                style={{ width: `${(cantidad / maximo) * 100}%` }}
              />
            </div>
            <strong className={cn("text-right", cantidad === 0 && "text-primary")}>
              {cantidad}
            </strong>
          </li>
        ))}
      </ul>
      {vacios === 0 ? null : (
        <p className="text-sm text-muted-foreground">
          Los temas en 0 no tienen material en el Manual V3: hay que pedir insumos a la DDCS.
        </p>
      )}
    </section>
  );
}

/** Home of the EHS console: what needs attention, the four catalog tasks and matrix coverage. */
export function Consola({ usuario }: { usuario: UsuarioPrueba }) {
  const ejes = useAtomValue(ejesAtom);
  const publicados = useAtomValue(publicadosAtom);

  return (
    <div className="grid gap-6">
      <Titulo
        descripcion="Lo que practican los Cuidadores de la Confianza, organizado con la Matriz de eje temático 2026."
        acciones={<VerComo usuario={usuario} />}
      >
        Catálogo de contenidos
      </Titulo>
      <PorAtender usuario={usuario} />
      <Mosaicos usuario={usuario} />
      <Resultado
        resultado={ejes}
        cargando={<EsqueletoLista filas={6} etiqueta="Cargando cobertura de la matriz…" />}
      >
        {(lista) => (
          <Resultado
            resultado={publicados}
            cargando={<EsqueletoLista filas={6} etiqueta="Cargando cobertura de la matriz…" />}
          >
            {(contenidos) => <Cobertura ejes={lista} publicados={contenidos} />}
          </Resultado>
        )}
      </Resultado>
    </div>
  );
}
