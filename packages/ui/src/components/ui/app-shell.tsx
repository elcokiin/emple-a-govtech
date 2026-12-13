import type { ReactNode } from "react";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";

/** One destination in the shell navigation. `href` is a real link, not a handler. */
export interface AppShellNavItem {
  readonly id: string;
  readonly label: string;
  readonly shortLabel?: string | undefined;
  readonly href: string;
  readonly icon: LucideIcon;
  readonly badge?: string | undefined;
  readonly active?: boolean | undefined;
  readonly mobilePrimary?: boolean | undefined;
}

/** A labelled group of destinations. Sections are rendered in order. */
export interface AppShellSection {
  readonly id: string;
  readonly title: string;
  readonly items: ReadonlyArray<AppShellNavItem>;
}

export interface AppShellProps {
  readonly sections: ReadonlyArray<AppShellSection>;
  readonly navLabel?: string | undefined;
  readonly header?: ReactNode;
  readonly sidebarHeader?: ReactNode;
  readonly sidebarFooter?: ReactNode;
  /** Full focus for a live simulation: no sidebar and no mobile tab bar. */
  readonly immersive?: boolean | undefined;
  readonly children: ReactNode;
  readonly className?: string | undefined;
}

const MAX_MOBILE_ITEMS = 5;

/**
 * App frame: sticky sidebar from `lg`, bottom tab bar below, and an immersive
 * mode that drops both so a simulation call or chat owns the screen.
 */
function AppShell({
  sections,
  navLabel = "Navegación principal",
  header,
  sidebarHeader,
  sidebarFooter,
  immersive = false,
  children,
  className,
}: AppShellProps) {
  const mobileItems = sections
    .flatMap((section) => section.items)
    .filter((item) => item.mobilePrimary === true)
    .slice(0, MAX_MOBILE_ITEMS);

  return (
    <div
      data-slot="app-shell"
      data-immersive={immersive ? "" : undefined}
      className={cn("min-h-svh bg-background text-foreground", className)}
    >
      <a
        href="#contenido-principal"
        className="focus-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-foreground focus:px-4 focus:py-2 focus:text-background focus:font-extrabold"
      >
        Saltar al contenido
      </a>
      {header}
      <div className={cn(immersive ? "min-h-svh" : "lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]")}>
        {immersive ? null : (
          <aside className="hidden border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:max-h-svh lg:flex-col lg:gap-4 lg:overflow-y-auto lg:border-r lg:px-3 lg:py-4">
            {sidebarHeader === undefined ? null : <div className="min-w-0">{sidebarHeader}</div>}
            <nav aria-label={navLabel} className="grid content-start gap-5">
              {sections.map((section) => (
                <div key={section.id} className="grid gap-1.5">
                  <p className="px-3 text-xs font-extrabold tracking-wide text-muted-foreground uppercase">
                    {section.title}
                  </p>
                  <ul className="grid gap-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;

                      return (
                        <li key={item.id}>
                          <a
                            href={item.href}
                            aria-current={item.active === true ? "page" : undefined}
                            className={cn(
                              "focus-ring flex min-h-11 items-center gap-2.5 rounded-xl px-3 font-semibold",
                              item.active === true
                                ? "bg-foreground font-extrabold text-background"
                                : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                            )}
                          >
                            <Icon aria-hidden="true" className="size-5 shrink-0" />
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                            {item.badge === undefined ? null : (
                              <span className="inline-flex shrink-0 items-center rounded-full bg-sidebar-accent px-2 py-0.5 text-xs font-extrabold text-sidebar-accent-foreground">
                                {item.badge}
                              </span>
                            )}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            {sidebarFooter === undefined ? null : (
              <div className="mt-auto border-t border-sidebar-border pt-4">{sidebarFooter}</div>
            )}
          </aside>
        )}
        <main
          id="contenido-principal"
          tabIndex={-1}
          className={cn("min-w-0", immersive ? "flex min-h-svh flex-col" : "pb-20 lg:pb-8")}
        >
          {children}
        </main>
      </div>
      {immersive || mobileItems.length === 0 ? null : (
        <nav
          aria-label={navLabel}
          className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t-2 border-border bg-background lg:hidden"
        >
          {mobileItems.map((item) => {
            const Icon = item.icon;

            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={item.active === true ? "page" : undefined}
                className={cn(
                  "focus-ring -mt-0.5 grid min-h-15 justify-items-center gap-0.5 border-t-4 border-transparent px-1 py-2.5 text-xs font-semibold text-muted-foreground",
                  item.active === true && "border-primary font-extrabold text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-6" />
                <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
              </a>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export { AppShell };
