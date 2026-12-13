import type { ComponentProps } from "react";
import { cn } from "cn";

/** Chat surface. Bubbles go inside, in order. */
function Conversation({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="conversation"
      className={cn("grid content-start gap-2 bg-sunken px-3 py-3.5 grain", className)}
      {...props}
    />
  );
}

/** `own` marks what the person practicing wrote. The short corner points to the speaker. */
function Bubble({ className, own = false, ...props }: ComponentProps<"p"> & { own?: boolean }) {
  return (
    <p
      data-slot="bubble"
      className={cn(
        "max-w-[88%] rounded-2xl px-3 py-2 text-[0.9375rem] leading-snug text-foreground",
        own ? "justify-self-end rounded-tr-sm bg-bubble-own" : "rounded-tl-sm bg-bubble",
        own ? undefined : "justify-self-start",
        className,
      )}
      {...props}
    />
  );
}

function TypingBubble({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="flex min-h-10 items-center gap-1.5 justify-self-start rounded-2xl rounded-tl-sm bg-bubble px-3"
    >
      <span className="size-2 rounded-full bg-muted-foreground motion-safe:animate-pulse" />
      <span className="size-2 rounded-full bg-muted-foreground motion-safe:animate-pulse motion-safe:[animation-delay:200ms]" />
      <span className="size-2 rounded-full bg-muted-foreground motion-safe:animate-pulse motion-safe:[animation-delay:400ms]" />
    </div>
  );
}

const moods = ["Muy molesta", "Molesta", "Más tranquila", "Tranquila"] as const;
type Mood = (typeof moods)[number];

/** How the simulated citizen feels. Only for AI characters, never for real people. */
function MoodMeter({ mood, className, ...props }: ComponentProps<"div"> & { mood: Mood }) {
  const level = moods.indexOf(mood);

  return (
    <div data-slot="mood-meter" className={cn("grid gap-1.5", className)} {...props}>
      <p className="flex justify-between gap-3">
        <span>Cómo se siente</span>
        <strong className="font-extrabold">{mood}</strong>
      </p>
      <div aria-hidden="true" className="grid grid-cols-4 gap-1">
        {moods.map((step, index) => (
          <span
            key={step}
            className={cn("h-2 rounded-sm", index <= level ? "bg-foreground" : "bg-border")}
          />
        ))}
      </div>
    </div>
  );
}

export { Bubble, Conversation, MoodMeter, TypingBubble };
