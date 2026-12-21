"use client";
// Draws a buddy in the chibi paper-craft style, wearing its cosmetics.
import { useId } from "react";
import { BUDDY_NAMES, cosmetic, type BuddyKind } from "@/lib/buddy";
import { BODIES, CHEEKS, GLASSES, HEAD_ANCHOR, ITEMS, NECK_ANCHOR, SLEEP_BODIES } from "./art";

const HAND_AT = "translate(168 132)";
const PAL_AT = "translate(40 54) scale(1.2)";

/** The paper shadow and paper grain every picture uses. */
export function PaperFilters({ ly, gr }: { ly: string; gr: string }) {
  return (
    <>
      <filter id={ly} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="1.3" dy="2.6" stdDeviation="1.3" floodColor="#3B2F55" floodOpacity=".32" />
      </filter>
      <filter id={gr} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4" result="n" />
        <feColorMatrix in="n" type="saturate" values="0" result="g" />
        <feComponentTransfer in="g" result="l">
          <feFuncR type="linear" slope=".22" intercept=".84" />
          <feFuncG type="linear" slope=".22" intercept=".84" />
          <feFuncB type="linear" slope=".22" intercept=".84" />
        </feComponentTransfer>
        <feBlend in="SourceGraphic" in2="l" mode="multiply" result="b" />
        <feComposite in="b" in2="SourceAlpha" operator="in" />
      </filter>
    </>
  );
}

const CHEEK_MARK = "<!--cheeks-->";

/** Which item is worn in each spot (the last one put on wins). */
function bySlot(equipped: string[]) {
  const map = new Map<string, string>();
  for (const itemId of equipped) {
    const slot = itemId === "glasses" ? "face" : itemId === "rosy_cheeks" ? "cheeks" : ITEMS[itemId]?.slot;
    if (slot) map.set(slot, itemId);
  }
  return map;
}

export function buddyLabel(kind: BuddyKind, equipped: string[]) {
  const wearing = [...bySlot(equipped).values()].map((i) => cosmetic(i)?.name.toLowerCase()).filter(Boolean);
  return `${BUDDY_NAMES[kind]} buddy${wearing.length ? ` with ${wearing.join(", ")}` : ""}`;
}

/** The buddy's layers in a 200x200 box, using filters defined elsewhere. */
export function BuddyLayers({
  kind,
  equipped,
  ly,
  gr,
  animate = false,
  asleep = false,
  shadow = true,
}: {
  kind: BuddyKind;
  equipped: string[];
  ly: string;
  gr: string;
  animate?: boolean;
  asleep?: boolean;
  shadow?: boolean;
}) {
  const fill = (svg: string) => svg.replaceAll("__LY__", ly);
  const slots = bySlot(equipped);
  const item = (slot: string) => (slots.get(slot) ? ITEMS[slots.get(slot)!] : null);
  // Asleep in bed, held things, glows and pals are put away.
  const aura = asleep ? null : item("aura");
  const hand = asleep ? null : item("hand");
  const pal = asleep ? null : item("pal");
  const head = item("head");
  const neck = item("neck");
  const back = item("back");
  const glasses = slots.has("face") && !asleep;
  const cheeks = slots.has("cheeks");
  const [hx, hy] = HEAD_ANCHOR[kind];
  const [nx, ny, ns] = NECK_ANCHOR[kind];

  return (
    <>
      {aura?.back ? <g dangerouslySetInnerHTML={{ __html: fill(aura.back) }} /> : null}
      {shadow && <ellipse cx="100" cy="189" rx="46" ry="6" fill="#2D2440" opacity=".10" />}
      <g className={animate ? "buddy-bob" : undefined}>
        <g filter={`url(#${gr})`}>
          {back && <g dangerouslySetInnerHTML={{ __html: fill(back.front) }} />}
          {/* The cheeks go in at a marked spot in the body, so whiskers and eye rings stay on top. */}
          <g dangerouslySetInnerHTML={{ __html: fill((asleep ? SLEEP_BODIES[kind] : BODIES[kind]).replace(CHEEK_MARK, cheeks ? CHEEKS[kind] : "")) }} />
          {glasses && <g dangerouslySetInnerHTML={{ __html: GLASSES[kind] }} />}
          {neck && <g transform={`translate(${nx} ${ny}) scale(${ns})`} dangerouslySetInnerHTML={{ __html: fill(neck.front) }} />}
          {head && <g transform={`translate(${hx} ${hy})`} dangerouslySetInnerHTML={{ __html: fill(head.front) }} />}
          {hand && <g transform={HAND_AT} dangerouslySetInnerHTML={{ __html: fill(hand.front) }} />}
        </g>
      </g>
      {pal && (
        <g transform={PAL_AT}>
          <g className={animate ? "buddy-float" : undefined} dangerouslySetInnerHTML={{ __html: fill(pal.front) }} />
        </g>
      )}
      {aura && <g className={animate ? "twinkle-all" : undefined} dangerouslySetInnerHTML={{ __html: fill(aura.front) }} />}
    </>
  );
}

export function BuddyArt({
  kind,
  equipped = [],
  size = 160,
  className = "",
  label,
  animate = false,
}: {
  kind: BuddyKind;
  equipped?: string[];
  size?: number | string;
  className?: string;
  label?: string;
  /** Gentle idle bounce (skipped for people who prefer less motion). */
  animate?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const alt = label ?? buddyLabel(kind, equipped);
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
    >
      <defs>
        <PaperFilters ly={`ly${id}`} gr={`gr${id}`} />
      </defs>
      <BuddyLayers kind={kind} equipped={equipped} ly={`ly${id}`} gr={`gr${id}`} animate={animate} />
    </svg>
  );
}
