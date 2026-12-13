import { Card, CardContent, CardHeader, Skeleton, Spinner, cn } from "@govtech/ui";

const indices = (cantidad: number): ReadonlyArray<number> =>
  Array.from({ length: cantidad }, (_, indice) => indice);

/** Card grid placeholder for catalogs, sessions, cases, history and review queues. */
export function EsqueletoTarjetas({
  cantidad = 4,
  columnas = 2,
  etiqueta = "Cargando contenido…",
}: {
  cantidad?: number;
  columnas?: 1 | 2 | 3;
  etiqueta?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        "grid gap-4",
        columnas === 2 && "md:grid-cols-2",
        columnas === 3 && "sm:grid-cols-2 xl:grid-cols-3",
      )}
    >
      <span className="sr-only">{etiqueta}</span>
      {indices(cantidad).map((indice) => (
        <Card key={indice}>
          <CardHeader className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
            <Skeleton className="h-6 w-3/4" />
          </CardHeader>
          <CardContent className="grid gap-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <div className="mt-1 flex gap-2">
              <Skeleton className="h-9 w-32 rounded-lg" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Detail page placeholder: breadcrumb, heading, summary block and list of sections/lessons. */
export function EsqueletoDetalle({ etiqueta = "Cargando detalle…" }: { etiqueta?: string }) {
  return (
    <div role="status" aria-busy="true" className="grid gap-6">
      <span className="sr-only">{etiqueta}</span>
      <div className="grid gap-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-9 w-2/3 max-w-xl" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-36 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>

      <Card>
        <CardHeader className="grid gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-full rounded-full" />
        </CardHeader>
        <CardContent className="grid gap-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {indices(3).map((indice) => (
          <Card key={indice}>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-2/5" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Metrics dashboard placeholder: 4 KPI tiles plus 2 breakdown cards. */
export function EsqueletoPanel({ etiqueta = "Cargando indicadores…" }: { etiqueta?: string }) {
  return (
    <div role="status" aria-busy="true" className="grid gap-6">
      <span className="sr-only">{etiqueta}</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {indices(4).map((indice) => (
          <Card key={indice}>
            <CardHeader className="grid gap-2 py-4">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-8 w-20" />
            </CardHeader>
            <CardContent className="pt-0">
              <Skeleton className="h-3.5 w-4/5" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {indices(2).map((indice) => (
          <Card key={indice}>
            <CardHeader className="grid gap-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-3/4" />
            </CardHeader>
            <CardContent className="grid gap-3">
              {indices(3).map((fila) => (
                <div key={fila} className="grid gap-1.5">
                  <div className="flex justify-between gap-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-12" />
                  </div>
                  <Skeleton className="h-3 w-full rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Compact 3-tile skeleton for the embedded WhatsApp sentiment summary card. */
export function EsqueletoSentimientosCompacto() {
  return (
    <div role="status" aria-busy="true" className="grid gap-4">
      <span className="sr-only">Cargando sentimientos agregados…</span>
      <div className="grid gap-3 sm:grid-cols-3">
        {indices(3).map((indice) => (
          <div key={indice} className="grid gap-2 rounded-xl bg-sunken/60 p-3.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
    </div>
  );
}

/** Horizontal rows / coverage bars placeholder for matrix tables and topic lists. */
export function EsqueletoLista({
  filas = 6,
  etiqueta = "Cargando listado…",
}: {
  filas?: number;
  etiqueta?: string;
}) {
  return (
    <section
      role="status"
      aria-busy="true"
      className="grid gap-4 rounded-2xl border border-border bg-card p-5"
    >
      <span className="sr-only">{etiqueta}</span>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-6 w-64 max-w-full" />
        <Skeleton className="h-4 w-36" />
      </div>
      <div className="grid gap-3">
        {indices(filas).map((indice) => (
          <div
            key={indice}
            className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_2.5rem] items-center gap-3"
          >
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-8 justify-self-end" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Compact inline row placeholder for checklists, permits, attendees and short histories. */
export function EsqueletoListaCompacta({
  filas = 3,
  etiqueta = "Cargando…",
}: {
  filas?: number;
  etiqueta?: string;
}) {
  return (
    <div role="status" aria-busy="true" className="grid gap-2.5">
      <span className="sr-only">{etiqueta}</span>
      {indices(filas).map((indice) => (
        <div
          key={indice}
          className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3"
        >
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Centered learning route placeholder matching the streak, next-step and level cards. */
export function EsqueletoMapa() {
  return (
    <div role="status" aria-busy="true" className="grid gap-6">
      <span className="sr-only">Cargando tu ruta de aprendizaje…</span>
      <Card>
        <CardContent className="grid gap-3 pt-5">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-8 w-16 rounded-full" />
          </div>
          <div className="grid grid-cols-7 gap-2">
            {indices(7).map((dia) => (
              <Skeleton key={dia} className="h-10 rounded-xl" />
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="grid gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-6 w-4/5" />
        </CardHeader>
        <CardContent className="grid gap-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-11 w-40 rounded-lg" />
        </CardContent>
      </Card>

      {indices(2).map((nivel) => (
        <Card key={nivel}>
          <CardHeader className="grid gap-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3 w-full rounded-full" />
          </CardHeader>
          <CardContent className="grid justify-items-center gap-4 py-4">
            {indices(3).map((parada) => (
              <div key={parada} className="flex w-full items-center gap-3">
                <Skeleton className="size-12 shrink-0 rounded-full" />
                <div className="grid flex-1 gap-1.5">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3.5 w-1/3" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Medal grid placeholder for the badges screen. */
export function EsqueletoInsignias() {
  return (
    <div role="status" aria-busy="true" className="mx-auto grid w-full max-w-2xl gap-6">
      <span className="sr-only">Cargando tus insignias…</span>
      <div className="grid gap-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-9 w-52" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-10 w-28 rounded-xl" />
        <Skeleton className="h-10 w-28 rounded-xl" />
        <Skeleton className="h-10 w-28 rounded-xl" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {indices(6).map((indice) => (
          <div
            key={indice}
            className="grid justify-items-center gap-2.5 rounded-2xl border border-border bg-card p-4"
          >
            <Skeleton className="size-20 rounded-full" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Guided wizard/form placeholder with step pills and labeled fields. */
export function EsqueletoFormulario({
  etiqueta = "Preparando formulario…",
}: {
  etiqueta?: string;
}) {
  return (
    <div role="status" aria-busy="true" className="grid gap-5">
      <span className="sr-only">{etiqueta}</span>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-32 rounded-full" />
        <Skeleton className="h-9 w-32 rounded-full" />
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
      <Card>
        <CardHeader className="grid gap-2">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-3/4" />
        </CardHeader>
        <CardContent className="grid gap-4">
          {indices(3).map((campo) => (
            <div key={campo} className="grid gap-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ))}
          <div className="flex justify-end pt-2">
            <Skeleton className="h-12 w-36 rounded-lg" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/** Admin user directory placeholder: 4 role counts, search bar and user cards. */
export function EsqueletoDirectorio() {
  return (
    <div role="status" aria-busy="true" className="grid gap-6">
      <span className="sr-only">Cargando usuarios…</span>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {indices(4).map((indice) => (
          <Card key={indice}>
            <CardContent className="grid gap-2 pt-5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-14" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4">
        <Skeleton className="h-7 w-64" />
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-12 min-w-64 flex-1 rounded-lg" />
          <Skeleton className="h-12 w-24 rounded-lg" />
          <Skeleton className="h-12 w-28 rounded-lg" />
        </div>
        <div className="grid gap-3">
          {indices(4).map((indice) => (
            <Card key={indice}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
                <div className="grid min-w-48 flex-1 gap-2">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-56" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-9 w-40 rounded-lg" />
                  <Skeleton className="h-9 w-44 rounded-lg" />
                  <Skeleton className="h-9 w-24 rounded-lg" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Practice private feedback placeholder matching steps, score summary and feedback sections. */
export function EsqueletoDevolucion() {
  return (
    <div role="status" aria-busy="true" className="grid gap-6">
      <span className="sr-only">Cargando tu devolución privada…</span>
      <div className="grid gap-3">
        <Skeleton className="h-4 w-48" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
        <Skeleton className="h-9 w-2/3 max-w-lg" />
      </div>
      <Card>
        <CardContent className="grid gap-4 pt-6">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-6 w-52" />
            <Skeleton className="h-10 w-24 rounded-xl" />
          </div>
          <Skeleton className="h-3.5 w-full rounded-full" />
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {indices(2).map((indice) => (
          <Card key={indice}>
            <CardHeader className="grid gap-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Media frame placeholder while loading a signed document, video, audio or image URL. */
export function EsqueletoArchivo() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-2xl border border-border bg-card"
    >
      <Skeleton className="absolute inset-0 rounded-none opacity-60" />
      <div className="relative z-10 flex items-center gap-2.5 rounded-full border border-border bg-background/90 px-4 py-2 text-sm font-bold text-foreground shadow-xs">
        <Spinner size="sm" />
        Cargando archivo…
      </div>
    </div>
  );
}

/** Compact sidebar matrix placeholder while the 2026 thematic axes load. */
export function EsqueletoMatrizLateral() {
  return (
    <div role="status" aria-busy="true" className="grid gap-5">
      <span className="sr-only">Cargando matriz de temas…</span>
      {indices(3).map((eje) => (
        <div key={eje} className="grid gap-2">
          <Skeleton className="h-5 w-40" />
          <div className="grid gap-1.5">
            {indices(4).map((tema) => (
              <Skeleton key={tema} className="h-9 w-full rounded-lg" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
