import type { ComponentProps } from "react";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

type WeekStampsProps = Omit<ComponentProps<"ul">, "children"> & {
  done: number;
  goal?: number;
};

/** Practices stamped this week. Counts practicing, never the score, and never compares people. */
function WeekStamps({ done, goal = 3, className, ...props }: WeekStampsProps) {
  const slots = Array.from({ length: goal }, (_, index) => index + 1);

  return (
    <ul
      data-slot="week-stamps"
      aria-label={`${done} de ${goal} prácticas esta semana`}
      className={cn("flex gap-3", className)}
      {...props}
    >
      {slots.map((slot) => (
        <li
          key={slot}
          className={cn(
            "grid size-15 place-items-center rounded-full font-extrabold",
            slot <= done
              ? "-rotate-10 border-3 border-stamp text-stamp outline-[1.5px] -outline-offset-7 outline-stamp"
              : "border-2 border-dashed border-muted-foreground text-muted-foreground",
          )}
        >
          {slot <= done ? <CheckIcon aria-hidden="true" className="size-7" /> : slot}
        </li>
      ))}
    </ul>
  );
}

export { WeekStamps };
