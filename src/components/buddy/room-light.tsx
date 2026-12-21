// The light inside the room follows the sky outside:
//   dawn   : a soft pink wash
//   day    : a sunbeam through the window onto the floor
//   sunset : a warm orange glow, the lamp just coming on
//   dusk   : purple haze, lamp and fairy lights on
//   night  : deep purple, a cozy yellow lamp glow in the corner and twinkling fairy lights
import type { Phase } from "@/lib/sky";
import { WINDOW_GLASS } from "./room-art";

type Mood = { haze: string; dark: number; lamp: number; fairy: number; beam: string | null; beamOpacity: number };

const MOODS: Record<Phase, Mood> = {
  dawn: { haze: "#F7C6DA", dark: 0.32, lamp: 0.25, fairy: 0.4, beam: "#FFE3EC", beamOpacity: 0.25 },
  day: { haze: "#FFFFFF", dark: 0, lamp: 0, fairy: 0, beam: "#FFFFFF", beamOpacity: 0.35 },
  sunset: { haze: "#FFAE8A", dark: 0.4, lamp: 0.55, fairy: 0.5, beam: "#FFC48A", beamOpacity: 0.45 },
  dusk: { haze: "#8C72D6", dark: 0.62, lamp: 0.85, fairy: 0.9, beam: null, beamOpacity: 0 },
  night: { haze: "#4A3A8E", dark: 0.7, lamp: 1, fairy: 1, beam: null, beamOpacity: 0 },
};

const LAMP = { x: 360, y: 40 }; // the little lamp on top of the bookcase
const fade = { transition: "opacity 3s ease" };

/** Little bulbs along the bunting string (the curve M0 10 Q200 46 400 10). */
const BULBS = Array.from({ length: 12 }, (_, i) => {
  const t = (i + 0.5) / 12;
  return { x: Math.round(t * 400), y: Math.round(10 + 72 * t * (1 - t) + 2) };
});

/** Drawn on top of the room's back wall and furniture (under the buddy and the bed front). */
export function RoomLight({ phase, id, focus }: { phase: Phase; id: string; focus: { x: number; y: number } }) {
  const m = MOODS[phase];
  const at = { transform: `translate(${focus.x}px, ${focus.y}px)`, transition: "transform 2.4s ease-in-out" };
  return (
    <g aria-hidden pointerEvents="none">
      <defs>
        {/* Darkness everywhere except near the lamp and the window. */}
        <radialGradient id={`rl-lampHole${id}`} cx={LAMP.x} cy={LAMP.y + 20} r="150" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.35" stopColor="#555" />
          <stop offset="1" stopColor="#FFF" />
        </radialGradient>
        <mask id={`rl-dark${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="300">
          <rect width="400" height="300" fill={`url(#rl-lampHole${id})`} />
          <path d={WINDOW_GLASS} fill="#000" />
          {/* a softer patch around your buddy, so it still stands out in the dark */}
          <g style={at}>
            <ellipse cx="0" cy="0" rx="78" ry="92" fill={`url(#rl-spot${id})`} />
          </g>
        </mask>
        <radialGradient id={`rl-spot${id}`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.6" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`rl-pool${id}`}>
          <stop offset="0" stopColor="#FFE3A0" stopOpacity="0.32" />
          <stop offset="1" stopColor="#FFE3A0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`rl-glow${id}`} cx={LAMP.x} cy={LAMP.y + 6} r="170" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFE08A" stopOpacity="0.8" />
          <stop offset="0.3" stopColor="#FFC970" stopOpacity="0.38" />
          <stop offset="0.7" stopColor="#FFB070" stopOpacity="0.12" />
          <stop offset="1" stopColor="#FFB070" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`rl-cone${id}`} x1="0" y1={LAMP.y} x2="0" y2={LAMP.y + 80} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFE38F" stopOpacity="0.6" />
          <stop offset="1" stopColor="#FFE38F" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`rl-beam${id}`} x1="60" y1="120" x2="170" y2="270" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={m.beam ?? "#FFF"} stopOpacity="1" />
          <stop offset="1" stopColor={m.beam ?? "#FFF"} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`rl-bulb${id}`}>
          <stop offset="0" stopColor="#FFF4C2" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFD27A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sunbeam through the window onto the floor */}
      <path
        d="M37 134 L95 134 L214 262 L120 270Z"
        fill={`url(#rl-beam${id})`}
        opacity={m.beamOpacity}
        style={{ ...fade, mixBlendMode: "screen" }}
      />

      {/* The room dims into a purple haze as it gets dark */}
      <rect
        width="400"
        height="300"
        fill={m.haze}
        mask={`url(#rl-dark${id})`}
        opacity={m.dark}
        style={{ ...fade, mixBlendMode: "multiply" }}
      />

      {/* A faint warm pool of light around your buddy */}
      <g opacity={m.lamp} style={fade}>
        <g style={at}>
          <ellipse cx="0" cy="20" rx="90" ry="70" fill={`url(#rl-pool${id})`} />
        </g>
      </g>

      {/* Warm lamplight in the corner */}
      <g opacity={m.lamp} style={fade}>
        <rect width="400" height="300" fill={`url(#rl-glow${id})`} />
        <path d={`M352 42 L368 42 L392 120 L328 120Z`} fill={`url(#rl-cone${id})`} />
        <path d="M350 42 L370 42 L366 30 L354 30Z" fill="#FFF3B8" />
        <ellipse cx={LAMP.x} cy="43" rx="7" ry="2.2" fill="#FFFBE6" />
      </g>

      {/* Fairy lights along the bunting */}
      <g opacity={m.fairy} style={fade}>
        {BULBS.map((b, i) => (
          <g key={i} className="twinkle" style={{ animationDelay: `${(i * 0.37) % 2.4}s` }}>
            <circle cx={b.x} cy={b.y} r="7" fill={`url(#rl-bulb${id})`} />
            <circle cx={b.x} cy={b.y} r="1.8" fill={i % 3 === 0 ? "#FFE3A3" : i % 3 === 1 ? "#FFD0E0" : "#FFF6D6"} />
          </g>
        ))}
      </g>
    </g>
  );
}
