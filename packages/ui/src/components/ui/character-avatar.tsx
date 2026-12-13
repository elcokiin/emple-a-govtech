import type { CSSProperties, ReactNode } from "react";
import { cn } from "cn";

/*
 * Illustrated face of the simulated person in a voice practice (flat SVG, no images, no network).
 * The look comes from the name, so the same name always gets the same face. `state` animates it:
 * talking moves the mouth (at a syllable rhythm, or with `mouth` when the screen measures the audio),
 * listening pulses the ring with the microphone `level`, thinking looks up with three dots, idle blinks.
 * With reduced motion the face stays still. Skin, hair and shirt colors are illustration data,
 * not theme roles.
 */

type CharacterState = "idle" | "talking" | "listening" | "thinking";
type Hairstyle = "short" | "side" | "buzz" | "bald" | "long" | "bob" | "curly" | "bun";
type Role = "citizen-man" | "citizen-woman";

interface CharacterLook {
  skin: string;
  shade: string;
  hair: string;
  hairstyle: Hairstyle;
  shirt: string;
  older: boolean;
  glasses: boolean;
  moustache: boolean;
  headset: boolean;
}

type NonEmpty<T> = readonly [T, ...T[]];

/** Same index into a list that is never empty. */
function pick<T>(list: NonEmpty<T>, index: number): T {
  return list[index % list.length] ?? list[0];
}

const SKINS: NonEmpty<readonly [string, string]> = [
  ["#F2CBA8", "#DDAE88"],
  ["#E3B08A", "#C9946F"],
  ["#C98E6B", "#AE7553"],
  ["#AD7550", "#93603F"],
  ["#8C5B3C", "#744A30"],
  ["#6E4530", "#5A3826"],
];
const HAIRS: NonEmpty<string> = ["#1E1611", "#33221A", "#4E3322", "#6E4428", "#2B2320"];
const GREYS: NonEmpty<string> = ["#BDB7AD", "#D6D1C8", "#A39D93"];
const SHIRTS: NonEmpty<string> = [
  "#225495",
  "#366FBA",
  "#17633A",
  "#5A513C",
  "#AC0926",
  "#C77F00",
  "#65449A",
];
const STYLES_WOMAN: NonEmpty<Hairstyle> = ["long", "bob", "curly", "bun"];
const STYLES_MAN: NonEmpty<Hairstyle> = ["short", "side", "buzz"];

/** 32-bit FNV-1a: the same name always gives the same number. */
function hashName(s: string) {
  let h = 0x811c9dc5;
  for (const ch of s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Fixed look for a name. `age` (when the case gives it) decides grey hair; otherwise the name does. */
function characterLook(seed: string, role: Role = "citizen-woman", age?: number): CharacterLook {
  const h = hashName(seed);
  const bits = (from: number) => h >>> from;
  const older = age !== undefined ? age >= 55 : bits(20) % 4 === 0;
  const [skin, shade] = pick(SKINS, bits(0));
  const list = role === "citizen-man" ? STYLES_MAN : STYLES_WOMAN;
  return {
    skin,
    shade,
    hair: older ? pick(GREYS, bits(4)) : pick(HAIRS, bits(4)),
    // Older men sometimes have little hair on top.
    hairstyle: role === "citizen-man" && older && bits(14) % 2 === 0 ? "bald" : pick(list, bits(8)),
    shirt: pick(SHIRTS, bits(11)),
    older,
    glasses: older ? bits(17) % 2 === 0 : bits(17) % 6 === 0,
    moustache: role === "citizen-man" && bits(24) % 4 === 0,
    headset: false,
  };
}

/** Age when the case text says it («doña Gloria, 62 años»). */
function ageFromCase(text: string | undefined) {
  const m = /(\d{2,3})\s*años/i.exec(text ?? "");
  return m ? Number(m[1]) : undefined;
}

function HairBack({ a }: { a: CharacterLook }) {
  const f = { fill: a.hair };
  switch (a.hairstyle) {
    case "long":
      return (
        <path
          {...f}
          d="M36 58C36 36 46 28 60 28s24 8 24 30l2 34c-8 4-16 2-20-2H54c-4 4-12 6-20 2z"
        />
      );
    case "bob":
      return (
        <path
          {...f}
          d="M37 60C36 38 46 29 60 29s24 9 23 31l1 16c-6 3-12 2-14-2H50c-2 4-8 5-14 2z"
        />
      );
    case "curly":
      return (
        <g {...f}>
          {[
            [42, 44, 10],
            [52, 34, 11],
            [66, 33, 11],
            [78, 43, 10],
            [36, 57, 9],
            [84, 57, 9],
            [37, 71, 8],
            [83, 71, 8],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
          ))}
        </g>
      );
    case "bun":
      return <circle {...f} cx="60" cy="25" r="9" />;
    default:
      return null;
  }
}

function HairFront({ a }: { a: CharacterLook }) {
  const f = { fill: a.hair };
  switch (a.hairstyle) {
    case "short":
      return (
        <path {...f} d="M40 56C40 38 50 31 60 31s20 7 20 25c-3-9-8-14-14-15-8 4-17 6-26 15z" />
      );
    case "side":
      return (
        <path
          {...f}
          d="M40 56C39 39 49 31 61 31c11 0 20 8 19 24-2-9-6-14-10-15-8 0-18 3-26 6-2 3-3 6-4 10z"
        />
      );
    case "buzz":
      return <path {...f} d="M41 50c1-12 9-17 19-17s18 5 19 17c-7-7-31-7-38 0z" />;
    case "bald":
      return (
        <g {...f}>
          <path d="M40 61c-1-8 1-13 4-15l1 13z" />
          <path d="M80 61c1-8-1-13-4-15l-1 13z" />
        </g>
      );
    case "curly":
      return (
        <g {...f}>
          <circle cx="48" cy="38" r="7" />
          <circle cx="60" cy="34" r="8" />
          <circle cx="72" cy="38" r="7" />
        </g>
      );
    default:
      // long, bob and bun: side fringe.
      return (
        <path {...f} d="M40 55c1-16 10-23 20-23s19 6 20 22c-6-7-13-12-20-13-6 4-13 8-20 14z" />
      );
  }
}

/**
 * Face of the simulated person. Pure render: the call screen owns the state. `talking` moves the
 * mouth at a syllable rhythm, or follows `mouth` (0 to 1) when the screen measures the audio;
 * `listening` pulses the ring with `level` (0 to 1, the microphone); `thinking` looks up with three
 * dots; idle blinks.
 * The label never says AI: these are practice characters, and only the evaluation is marked as AI.
 */
type AvatarStyle = CSSProperties & { [key: `--${string}`]: string | number };

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function CharacterAvatar({
  name,
  label,
  role = "citizen-woman",
  age,
  seed,
  look,
  state = "idle",
  level = 0,
  mouth,
  size = 140,
  className,
}: {
  name: string;
  /** Screen reader text. Defaults to «{name}, personaje de práctica». */
  label?: string;
  role?: Role;
  age?: number;
  /** What decides the look (defaults to the name). */
  seed?: string;
  /** Fixed look, for a character that must always look the same. */
  look?: CharacterLook;
  state?: CharacterState;
  level?: number;
  /** How open the mouth is (0 to 1) when the screen measures the playing audio. */
  mouth?: number;
  size?: number;
  className?: string;
}) {
  const a = look ?? characterLook(seed ?? name, role, age);
  const key = hashName(seed ?? name);
  const clipId = `character-avatar-clip-${key}`;

  const style: AvatarStyle = {
    "--level": state === "listening" ? clamp(level) : 0,
    "--blink-delay": `${-(key % 4000) / 1000}s`,
    width: size,
    height: size,
  };
  if (state === "talking" && mouth !== undefined) style["--mouth"] = clamp(mouth);

  const eyes: ReactNode = (
    <g className="character-avatar__gaze">
      <g className="character-avatar__eyes">
        <ellipse cx="52" cy="56" rx="2.3" ry="2.7" />
        <ellipse cx="68" cy="56" rx="2.3" ry="2.7" />
      </g>
    </g>
  );

  return (
    <span
      role="img"
      aria-label={label ?? `${name}, personaje de práctica`}
      data-slot="character-avatar"
      data-state={state}
      data-mouth={state === "talking" && mouth !== undefined ? "measured" : undefined}
      data-look={`${a.hairstyle}|${a.older ? "older" : "younger"}`}
      className={cn("character-avatar relative inline-flex shrink-0 rounded-full", className)}
      style={style}
    >
      <span className="character-avatar__ring" aria-hidden="true" />
      <svg
        className="relative block size-full rounded-full"
        viewBox="0 0 120 120"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="60" cy="60" r="60" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <circle className="fill-card" cx="60" cy="60" r="60" />
          <HairBack a={a} />
          <path fill={a.shirt} d="M18 124c3-24 20-36 42-36s39 12 42 36z" />
          <path className="fill-white/90" d="M52 89l8 9 8-9z" />
          <rect fill={a.shade} x="53" y="70" width="14" height="19" rx="4" />
          <circle fill={a.skin} cx="41" cy="58" r="4" />
          <circle fill={a.skin} cx="79" cy="58" r="4" />
          <ellipse fill={a.skin} cx="60" cy="56" rx="19" ry="22" />
          <HairFront a={a} />
          <g
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
            stroke={a.older ? "#8E846D" : a.hair}
          >
            <path d="M48 50.5c2.2-1.4 5-1.5 7-.4" />
            <path d="M65 50.1c2-1.1 4.8-1 7 .4" />
          </g>
          {eyes}
          <circle fill="#E79B8A" opacity="0.4" cx="47" cy="64" r="3.2" />
          <circle fill="#E79B8A" opacity="0.4" cx="73" cy="64" r="3.2" />
          <path
            fill="none"
            stroke={a.shade}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M60 57v6.5c0 1-1 1.6-2.4 1.6"
          />
          {a.moustache ? (
            <path
              fill={a.hair}
              d="M52 68.2c3-2.6 5.6-2.8 8-1.4 2.4-1.4 5-1.2 8 1.4-3.2.6-5.6.2-8-.6-2.4.8-4.8 1.2-8 .6z"
            />
          ) : null}
          <path className="character-avatar__smile" d="M54 69.5c3.5 3 8.5 3 12 0" />
          <ellipse className="character-avatar__mouth" cx="60" cy="70.5" rx="5" ry="4.2" />
          {a.glasses ? (
            <g fill="none" className="stroke-foreground" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="52" cy="56" r="5.6" />
              <circle cx="68" cy="56" r="5.6" />
              <path d="M57.6 56h4.8M46.4 55.2l-5-1.2M73.6 55.2l5-1.2" />
            </g>
          ) : null}
          {a.headset ? (
            <g className="character-avatar__headset">
              <path d="M38 55a22 22 0 0 1 44 0" />
              <rect x="34" y="51" width="7" height="12" rx="3.5" />
              <path d="M38 62c2 8 8 11 15 11" />
              <circle cx="54" cy="73" r="2.6" />
            </g>
          ) : null}
        </g>
      </svg>
      <span className="character-avatar__thinking" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

export { ageFromCase, CharacterAvatar, characterLook, hashName };
export type { CharacterLook, CharacterState, Hairstyle };
