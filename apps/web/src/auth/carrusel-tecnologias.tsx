import type { ReactNode } from "react";

interface TecnologiaItem {
  readonly nombre: string;
  readonly href: string;
  readonly logo: ReactNode;
}

function LogoCroma() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <rect x="2" y="7" width="3" height="10" rx="1.5" fill="#E11D48" />
      <rect x="6.5" y="4" width="3" height="16" rx="1.5" fill="#F59E0B" />
      <rect x="11" y="6" width="3" height="12" rx="1.5" fill="#10B981" />
      <rect x="15.5" y="3" width="3" height="18" rx="1.5" fill="#2563EB" />
      <rect x="20" y="8" width="2.5" height="8" rx="1.25" fill="#6366F1" />
    </svg>
  );
}

function LogoTypesafe() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <path d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z" fill="#EC4899" />
      <path d="M12 2.5L20.5 7.4L12 12.2L3.5 7.4L12 2.5Z" fill="#F472B6" />
      <path d="M12 12.2L20.5 7.4V16.6L12 21.5V12.2Z" fill="#14B8A6" />
      <path d="M12 12.2L3.5 7.4V16.6L12 21.5V12.2Z" fill="#0F766E" />
    </svg>
  );
}

function LogoEffect() {
  return (
    <svg aria-hidden="true" viewBox="0 0 180 180" className="size-5 shrink-0" fill="none">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M159.997 61.2667C160.058 63.2159 159.249 64.9497 157.408 65.9741L139.241 76.0758L155.742 85.3565C157.604 86.4034 158.595 88.3813 158.44 90.3561C158.584 92.3912 157.804 94.2215 155.922 95.2819L93.4411 130.239C92.1387 130.972 90.6802 131.293 89.3417 130.925C88.7428 130.761 88.2007 130.56 87.6313 130.239L25.258 95.1599C23.396 94.113 22.4059 92.1321 22.5612 90.1573C22.4172 88.1222 23.1962 86.295 25.0785 85.2345L41.7611 75.8528L23.7754 65.8506C21.7513 64.6 20.9421 61.0362 21.0032 61.0362C20.9421 59.087 21.7513 57.3531 23.5921 56.3288L87.3847 20.8554C88.7678 20.2555 90.8439 19.9238 91.6583 20.1455C92.2787 20.3144 92.8514 20.655 93.4343 20.9789L157.225 56.4523C159.189 58.2133 160.021 60.5135 159.997 61.2667ZM37.8397 90.1603L90.5 120.386L143.16 90.3561L128.595 81.9958L93.3958 101.384C92.0633 102.125 91.0792 102.542 89.6313 102.252C89.0038 102.15 88.1871 101.707 87.6042 101.384L52.4787 81.812L37.8397 90.1603Z"
        fill="#6366F1"
      />
      <path
        d="M25.5536 118.558C26.9879 116.145 30.1597 115.33 32.6385 116.708L90.5 149.546L148.532 116.826C151.011 115.446 154.503 116.421 155.617 118.676C156.67 121.434 156.177 124.188 153.691 125.57L93.3958 159.019C92.138 159.719 90.9246 160.238 89.6313 159.887C88.58 159.527 88.0061 159.241 87.6042 159.019L27.4819 125.454C24.9933 124.07 24.1162 120.984 25.5536 118.558Z"
        fill="#4338CA"
      />
    </svg>
  );
}

function LogoReact() {
  return (
    <svg aria-hidden="true" viewBox="-11.5 -10.23174 23 20.46348" className="size-5 shrink-0">
      <circle cx="0" cy="0" r="2.05" fill="#087EA4" />
      <g stroke="#087EA4" strokeWidth="1.15" fill="none">
        <ellipse rx="11" ry="4.2" />
        <ellipse rx="11" ry="4.2" transform="rotate(60)" />
        <ellipse rx="11" ry="4.2" transform="rotate(120)" />
      </g>
    </svg>
  );
}

function LogoUiSdk() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#0070F3" fillOpacity="0.14" />
      <path d="M12 5.5L18.5 16.75H5.5L12 5.5Z" fill="#0070F3" />
      <path d="M12 10.6L15.1 16H8.9L12 10.6Z" fill="#38BDF8" />
    </svg>
  );
}

function LogoAzure() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <path d="M13.05 3L5.6 19.65H2.2L9.2 7.1L13.05 3Z" fill="#0078D4" />
      <path d="M13.75 3.6L21.8 19.65H14.2L10.35 12.1L13.75 3.6Z" fill="#50E6FF" />
      <path d="M5.6 19.65L10.35 12.1L14.2 19.65H5.6Z" fill="#005BA1" />
    </svg>
  );
}

const TECNOLOGIAS: ReadonlyArray<TecnologiaItem> = [
  { nombre: "Croma", href: "https://usecroma.com/es", logo: <LogoCroma /> },
  { nombre: "Typesafe", href: "https://typesafe.ai", logo: <LogoTypesafe /> },
  { nombre: "Effect-ts", href: "https://effect.website", logo: <LogoEffect /> },
  { nombre: "React", href: "https://react.dev", logo: <LogoReact /> },
  { nombre: "UI-SDK", href: "https://ui-sdk.dev", logo: <LogoUiSdk /> },
  { nombre: "Azure", href: "https://azure.microsoft.com", logo: <LogoAzure /> },
];

function GrupoLogos({ duplicado = false }: { readonly duplicado?: boolean }) {
  return (
    <ul
      aria-hidden={duplicado}
      className="flex shrink-0 items-center gap-8 pr-8 sm:gap-12 sm:pr-12"
    >
      {TECNOLOGIAS.map((tecnologia) => (
        <li key={tecnologia.nombre} className="shrink-0">
          <a
            href={tecnologia.href}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={duplicado ? -1 : 0}
            className="focus-ring inline-flex items-center gap-2.5 rounded-md px-1.5 py-1 text-sm font-bold tracking-tight text-foreground opacity-55 grayscale transition-[filter,opacity,transform] duration-200 hover:scale-[1.03] hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0"
          >
            {tecnologia.logo}
            <span>{tecnologia.nombre}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function PistaLogos({ duplicado = false }: { readonly duplicado?: boolean }) {
  return (
    <div aria-hidden={duplicado} className="flex shrink-0 items-center">
      <GrupoLogos duplicado={duplicado} />
      <GrupoLogos duplicado />
    </div>
  );
}

/**
 * Franja con el stack de la hackathon: en gris, toma color al pasar el cursor y se pausa con el
 * foco. Con `prefers-reduced-motion` se muestra como una fila fija.
 */
export function CarruselTecnologias() {
  return (
    <section
      aria-label="Tecnologías usadas en Emplea-a"
      className="mt-6 grid gap-3 border-y border-border py-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Construido con
        </span>
        <span className="font-mono text-[11px] text-muted-foreground/80">
          Stack de la hackathon 2026
        </span>
      </div>

      <div className="hidden overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] motion-safe:block">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]">
          <PistaLogos />
          <PistaLogos duplicado />
        </div>
      </div>

      <ul className="hidden flex-wrap items-center gap-x-8 gap-y-3 motion-reduce:flex">
        {TECNOLOGIAS.map((tecnologia) => (
          <li key={tecnologia.nombre}>
            <a
              href={tecnologia.href}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex items-center gap-2.5 rounded-md px-1.5 py-1 text-sm font-bold tracking-tight text-foreground opacity-65 grayscale transition-[filter,opacity] duration-200 hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0"
            >
              {tecnologia.logo}
              <span>{tecnologia.nombre}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
