import type { ComponentProps } from "react";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";

type AppNavItem = { label: string; href: string; icon: LucideIcon };

type AppNavProps = Omit<ComponentProps<"nav">, "children"> & {
  items: readonly AppNavItem[];
  current: string;
  /** `bottom` on phones; `top` inside the brand header on wider screens. */
  placement: "bottom" | "top";
};

function AppNav({ items, current, placement, className, ...props }: AppNavProps) {
  const bottom = placement === "bottom";

  return (
    <nav
      data-slot="app-nav"
      aria-label="Principal"
      className={cn(
        bottom
          ? "grid auto-cols-fr grid-flow-col border-t-2 border-border bg-background"
          : "flex flex-wrap gap-1",
        className,
      )}
      {...props}
    >
      {items.map(({ label, href, icon: Icon }) => {
        const active = label === current;

        return (
          <a
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-ring font-semibold",
              bottom
                ? "-mt-0.5 grid min-h-15 justify-items-center gap-0.5 border-t-4 border-transparent px-1 py-2.5 text-sm text-muted-foreground"
                : "inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 py-2 hover:underline",
              active && "font-extrabold",
              active && (bottom ? "border-primary text-foreground" : "bg-foreground text-brand"),
            )}
          >
            <Icon aria-hidden="true" className={bottom ? "size-6" : "size-5"} />
            {label}
          </a>
        );
      })}
    </nav>
  );
}

export { AppNav };
export type { AppNavItem };
