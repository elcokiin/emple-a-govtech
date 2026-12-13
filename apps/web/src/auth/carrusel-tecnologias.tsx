import type { ReactNode } from "react";

interface TecnologiaItem {
  readonly nombre: string;
  readonly href: string;
  readonly logo: ReactNode;
  readonly soloMarca?: boolean;
}

/**
 * Wordmark oficial de CROMA en tipografía de barras verticales, fiel a la identidad visual de la
 * marca y adaptable al tema claro/oscuro mediante `currentColor`.
 */
function LogoCroma() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 162 23"
      className="h-[15px] w-auto shrink-0 text-foreground"
      fill="currentColor"
    >
      <path d="M0 9h1.4v5H0zM3 4h1.4v15H3zM5.3 2h1.6v7H5.3zM5.3 13h1.6v8H5.3zM8 0h1.4v7H8zM8 15h1.4v8H8zM10.8 0h1.4v5h-1.4zM10.8 18h1.4v5h-1.4zM13.3 0h1.6v5h-1.6zM13.3 18h1.6v5h-1.6zM16 0h1.4v5H16zM16 18h1.4v5H16zM18.8 0h1.4v7h-1.4zM18.8 15h1.4v8h-1.4zM21.3 2h1.6v7h-1.6zM21.3 13h1.6v8h-1.6zM24 4h1.4v6H24zM24 13h1.4v6H24zM32 0h1.4v23H32zM34.8 0h1.4v23h-1.4zM37.3 0h1.6v5h-1.6zM37.3 11h1.6v5h-1.6zM40 0h1.4v5H40zM40 11h1.4v5H40zM42.8 0h1.4v5h-1.4zM42.8 11h1.4v5h-1.4zM45.3 0h1.6v5h-1.6zM45.3 11h1.6v5h-1.6zM48 0h1.4v5H48zM48 11h1.4v8H48zM50.8 0h1.4v23h-1.4zM53.3 2h1.6v10h-1.6zM53.3 16h1.6v7h-1.6zM56 20h1.4v3H56zM61.3 7h1.6v9h-1.6zM64.3 2h1.6v19h-1.6zM67 2h1.4v19H67zM69.8 0h1.4v7h-1.4zM69.8 15h1.4v8h-1.4zM72.3 0h1.6v5h-1.6zM72.3 18h1.6v5h-1.6zM75 0h1.4v5H75zM75 18h1.4v5H75zM77.8 0h1.4v5h-1.4zM77.8 18h1.4v5h-1.4zM80.3 0h1.6v7h-1.6zM80.3 16h1.6v7h-1.6zM83 2h1.4v19H83zM85.8 2h1.4v19h-1.4zM88.3 7h1.6v9h-1.6zM96.3 0h1.6v23h-1.6zM99 0h1.4v23H99zM101.8 0h1.4v23h-1.4zM104.3 0h1.6v5h-1.6zM107 0h1.4v19H107zM109.8 4h1.4v19h-1.4zM112.3 13h1.6v10h-1.6zM115 4h1.4v19H115zM117.8 0h1.4v19h-1.4zM120.3 0h1.6v5h-1.6zM123 0h1.4v23H123zM125.8 0h1.4v23h-1.4zM128.3 0h1.6v23h-1.6zM134 18h1.4v5H134zM136.3 11h1.6v12h-1.6zM139 7h1.4v16H139zM141.8 2h1.4v19h-1.4zM144.3 0h1.6v9h-1.6zM144.3 16h1.6v5h-1.6zM147.3 0h1.6v5h-1.6zM147.3 16h1.6v5h-1.6zM150 0h1.4v10H150zM150 15h1.4v6H150zM152.3 2h1.6v19h-1.6zM155.3 9h1.6v14h-1.6zM158 13h1.4v10H158zM160.6 18h1.4v5h-1.4z" />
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

function LogoAiFoundry() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <path d="M4.5 19.5V8.2L10.2 3.5H15.5L9.5 19.5H4.5Z" fill="#0078D4" />
      <path d="M15.5 3.5L20.5 19.5H15.2L12.1 9.8L15.5 3.5Z" fill="#38BDF8" />
      <path d="M10.2 14.5H16.4L17.9 19.5H8.6L10.2 14.5Z" fill="#6366F1" />
    </svg>
  );
}

function LogoDocker() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none">
      <rect x="6.5" y="7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="9.4" y="7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="12.3" y="7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="3.6" y="9.7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="6.5" y="9.7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="9.4" y="9.7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="12.3" y="9.7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="15.2" y="9.7" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <rect x="9.4" y="4.3" width="2.4" height="2.2" rx="0.35" fill="#2496ED" />
      <path
        d="M2.2 12.8H18.4C19.3 12.4 20.1 11.4 20.3 10.3C21.2 10.9 21.8 11.9 21.7 13C22.4 13.1 22.9 13.4 23.2 13.8C22.4 14.7 21.3 15 20.3 14.9C19.3 17.5 16.5 19.4 12.1 19.4C6.5 19.4 2.6 16.8 2.2 12.8Z"
        fill="#2496ED"
      />
      <circle cx="6.2" cy="15.2" r="0.7" fill="#FFFFFF" />
    </svg>
  );
}

const TECNOLOGIAS: ReadonlyArray<TecnologiaItem> = [
  { nombre: "Croma", href: "https://usecroma.com/es", logo: <LogoCroma />, soloMarca: true },
  { nombre: "AI Foundry", href: "https://ai.azure.com", logo: <LogoAiFoundry /> },
  { nombre: "Docker", href: "https://www.docker.com", logo: <LogoDocker /> },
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
            aria-label={tecnologia.soloMarca === true ? tecnologia.nombre : undefined}
            className="focus-ring inline-flex items-center gap-2.5 rounded-md px-1.5 py-1 text-sm font-bold tracking-tight text-foreground opacity-55 grayscale transition-[filter,opacity,transform] duration-200 hover:scale-[1.03] hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0"
          >
            {tecnologia.logo}
            {tecnologia.soloMarca === true ? (
              <span className="sr-only">{tecnologia.nombre}</span>
            ) : (
              <span>{tecnologia.nombre}</span>
            )}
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
 * Franja con el ecosistema tecnológico: en gris, toma color al pasar el cursor y se pausa con el
 * foco. Con `prefers-reduced-motion` se muestra como una fila fija.
 */
export function CarruselTecnologias() {
  return (
    <section
      aria-label="Tecnologías usadas en Emple-a"
      className="mt-6 grid gap-3 border-y border-border py-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Construido con
        </span>
        <span className="font-mono text-[11px] text-muted-foreground/80">
          Ecosistema tecnológico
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
              aria-label={tecnologia.soloMarca === true ? tecnologia.nombre : undefined}
              className="focus-ring inline-flex items-center gap-2.5 rounded-md px-1.5 py-1 text-sm font-bold tracking-tight text-foreground opacity-65 grayscale transition-[filter,opacity] duration-200 hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0"
            >
              {tecnologia.logo}
              {tecnologia.soloMarca === true ? (
                <span className="sr-only">{tecnologia.nombre}</span>
              ) : (
                <span>{tecnologia.nombre}</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
