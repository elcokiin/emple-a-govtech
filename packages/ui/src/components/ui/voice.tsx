import type { ComponentProps } from "react";
import { cn } from "cn";
import { MicIcon, PauseIcon } from "lucide-react";

const bars = [35, 100, 60, 35, 85, 60, 35, 100, 60, 85, 100, 60] as const;

type Speaker = "person" | "citizen";

/** Shows whose turn it is. Decorative: always put the words next to it. */
function VoiceWave({
  speaker,
  className,
  ...props
}: ComponentProps<"span"> & { speaker: Speaker }) {
  return (
    <span
      data-slot="voice-wave"
      aria-hidden="true"
      className={cn("flex h-9 items-center gap-1", className)}
      {...props}
    >
      {bars.map((height, index) => (
        <span
          key={`${index}-${height}`}
          className={cn(
            "w-1 rounded-full motion-safe:animate-voice",
            speaker === "person" ? "bg-primary" : "bg-stamp",
          )}
          style={{ height: `${height}%`, animationDelay: `${index * -130}ms` }}
        />
      ))}
    </span>
  );
}

/** Practice only: the microphone is never used with real citizens and the audio is not stored. */
function MicButton({
  listening,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { listening: boolean }) {
  const Icon = listening ? PauseIcon : MicIcon;

  return (
    <button
      data-slot="mic-button"
      type={type}
      aria-label={listening ? "Terminar de hablar" : "Hablar"}
      className={cn(
        "grid size-19 shrink-0 cursor-pointer place-items-center rounded-full focus-ring",
        listening
          ? "bg-primary text-primary-foreground hover:bg-primary-hover"
          : "border-2 border-control bg-sunken text-foreground hover:bg-border",
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="size-8" />
    </button>
  );
}

export { MicButton, VoiceWave };
