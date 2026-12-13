import { cn } from "cn";

interface ScoreBarProps {
  readonly label: string;
  /** Rubric score from 0 to 100. */
  readonly value: number;
  readonly level?: string | undefined;
  /** Force the tone; by default the score decides (`>= 70` is good). */
  readonly tone?: "good" | "improve" | undefined;
  readonly className?: string | undefined;
}

interface ScoreSummaryProps {
  readonly label: string;
  /** Overall score from 0 to 100. */
  readonly value: number;
  /** Override the qualitative level derived from the score. */
  readonly level?: string | undefined;
  readonly className?: string | undefined;
}

const GOOD_FROM = 70;

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function qualitativeLevel(value: number): string {
  if (value >= 85) return "Destacado";
  if (value >= GOOD_FROM) return "Competente";
  if (value >= 50) return "En desarrollo";
  return "Inicial";
}

/** One rubric criterion: label, score and an accessible bar. */
function ScoreBar({ label, value, level, tone, className }: ScoreBarProps) {
  const score = clampScore(value);
  const good = tone === undefined ? score >= GOOD_FROM : tone === "good";

  return (
    <div data-slot="score-bar" className={cn("grid gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="leading-snug font-extrabold text-balance">{label}</p>
        <p className="flex shrink-0 items-baseline gap-1">
          <span className="text-lg font-extrabold tabular-nums">{score}</span>
          <span className="text-sm font-semibold text-muted-foreground">de 100</span>
        </p>
      </div>
      {level === undefined ? null : (
        <p className="text-sm font-semibold text-muted-foreground">{level}</p>
      )}
      <div
        role="progressbar"
        aria-label={`${label}: ${score} de 100`}
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-3 overflow-hidden rounded-full bg-sunken"
      >
        <div
          aria-hidden="true"
          style={{ width: `${score}%` }}
          className={cn(
            "h-full rounded-full",
            good ? "bg-good-foreground" : "bg-improve-foreground",
          )}
        />
      </div>
    </div>
  );
}

/** Overall score card. Green at `>= 70`, amber below, with the qualitative level. */
function ScoreSummary({ label, value, level, className }: ScoreSummaryProps) {
  const score = clampScore(value);
  const good = score >= GOOD_FROM;

  return (
    <div
      data-slot="score-summary"
      className={cn(
        "flex items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3",
        good
          ? "border-good-border bg-good text-good-foreground"
          : "border-improve-border bg-improve text-improve-foreground",
        className,
      )}
    >
      <div className="grid min-w-0 gap-0.5">
        <p className="leading-tight font-extrabold text-balance">{label}</p>
        <p className="text-sm font-semibold">{level ?? qualitativeLevel(score)}</p>
      </div>
      <p className="flex shrink-0 items-baseline gap-1 whitespace-nowrap">
        <span className="text-3xl leading-none font-extrabold tabular-nums">{score}</span>
        <span className="text-sm font-semibold">de 100</span>
      </p>
    </div>
  );
}

export { ScoreBar, ScoreSummary };
