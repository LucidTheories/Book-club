"use client";
// The sky seen through the buddy-room window: sun, sunset, moon and stars,
// drifting clouds, rain, snow, fog or a storm. Drawn in room coordinates
// (the window glass spans x 37–95, y 51–130).
import type { Phase, Weather } from "@/lib/sky";

const SKIES: Record<"clear" | "grey", Record<Phase, string[]>> = {
  clear: {
    dawn: ["#8FA8EE", "#F7B8C4", "#FFE1A8"],
    day: ["#5DB8F2", "#B9E4FF"],
    sunset: ["#5A4FB3", "#E7739C", "#FF9F6B", "#FFD27A"],
    dusk: ["#272463", "#6A4FA8", "#D87FA0"],
    night: ["#121038", "#27236A"],
  },
  grey: {
    dawn: ["#8E8CB8", "#CFA9B8", "#E6CDB4"],
    day: ["#93A9BF", "#D3DEE8"],
    sunset: ["#5D5590", "#B57C98", "#D9A086"],
    dusk: ["#2A2850", "#544A7C", "#8E6F92"],
    night: ["#1A1934", "#302E55"],
  },
};

// Fixed "random" spots for stars, rain and snow, so the sky doesn't jump around.
const STARS = [
  [42, 58, 0.9], [50, 70, 0.6], [58, 56, 0.7], [72, 62, 0.5], [88, 74, 0.8], [46, 86, 0.6], [62, 80, 0.9],
  [80, 88, 0.5], [92, 58, 0.6], [54, 104, 0.5], [70, 100, 0.7], [86, 110, 0.6], [40, 118, 0.5], [76, 120, 0.4],
];
const DROPS = Array.from({ length: 16 }, (_, i) => [39 + ((i * 37) % 56), 50 + ((i * 23) % 70), (i * 0.13) % 1]);

function Cloud({ y, scale, color, duration, delay, opacity = 1 }: { y: number; scale: number; color: string; duration: number; delay: number; opacity?: number }) {
  return (
    <g className="cloud-drift" style={{ animationDuration: `${duration}s`, animationDelay: `${-delay}s` }}>
      <g transform={`translate(0 ${y}) scale(${scale})`} opacity={opacity}>
        <ellipse cx="0" cy="0" rx="11" ry="5.5" fill={color} />
        <ellipse cx="6" cy="-3.5" rx="7" ry="5.5" fill={color} />
        <ellipse cx="-5" cy="-2" rx="5.5" ry="4.5" fill={color} />
      </g>
    </g>
  );
}

export function Sky({ phase, weather, progress, id }: { phase: Phase; weather: Weather; progress: number; id: string }) {
  const grey = weather !== "clear";
  const stops = SKIES[grey ? "grey" : "clear"][phase];
  const dark = phase === "night" || phase === "dusk";
  const showSun = (phase === "day" || phase === "dawn") && (weather === "clear" || weather === "cloudy");
  const showSunset = phase === "sunset" && (weather === "clear" || weather === "cloudy");
  const showStars = dark && (weather === "clear" || weather === "cloudy");
  const cloudColor = dark ? "#4B4886" : weather === "clear" ? "#FFFFFF" : weather === "cloudy" ? "#F2F5F8" : "#A7B0C0";
  const sunX = 42 + progress * 48;
  const sunY = 120 - Math.sin(Math.PI * progress) * 52;

  const clouds =
    weather === "clear"
      ? [[62, 1, 48, 6], [84, 0.8, 60, 34]]
      : weather === "cloudy"
        ? [[58, 1.3, 50, 4], [72, 1.1, 64, 30], [90, 1.2, 56, 18], [106, 0.9, 70, 44]]
        : [[56, 1.4, 70, 8], [64, 1.3, 80, 40], [72, 1.2, 76, 24]];

  return (
    <g>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="51" x2="0" y2="130" gradientUnits="userSpaceOnUse">
          {stops.map((c, i) => (
            <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
          ))}
        </linearGradient>
        <radialGradient id={`glow${id}`}>
          <stop offset="0" stopColor="#FFF6C8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFF6C8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`setglow${id}`}>
          <stop offset="0" stopColor="#FFE2A0" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#FFB878" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FF9F7A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="30" y="44" width="72" height="92" fill={`url(#sky${id})`} />

      {showSun && (
        <g>
          <circle cx={sunX} cy={sunY} r="17" fill={`url(#glow${id})`} />
          <circle cx={sunX} cy={sunY} r="7" fill="#FFF0A0" />
        </g>
      )}
      {showSunset && (
        <g>
          <circle cx="68" cy="122" r="34" fill={`url(#setglow${id})`} />
          <circle cx="68" cy="124" r="12" fill="#FFB35C" />
          <rect x="30" y="114" width="72" height="3" fill="#FFD9A0" opacity=".6" />
          <rect x="30" y="121" width="72" height="2" fill="#FFC890" opacity=".5" />
        </g>
      )}
      {showStars && (
        <g>
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" className="twinkle" style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />
          ))}
          <path d="M48 64 Q49 68 53 69 Q49 70 48 74 Q47 70 43 69 Q47 68 48 64Z" fill="#FFF6C8" className="twinkle" style={{ animationDelay: "0.6s" }} />
          <path d="M78 98 Q78.8 101 82 102 Q78.8 103 78 106 Q77.2 103 74 102 Q77.2 101 78 98Z" fill="#FFF6C8" className="twinkle" style={{ animationDelay: "1.5s" }} />
          {phase === "night" && <path d="M82 58 A10 10 0 1 0 90 74 A8 8 0 1 1 82 58Z" fill="#FFF3C0" />}
        </g>
      )}

      {clouds.map(([y, scale, duration, delay], i) => (
        <Cloud key={i} y={y} scale={scale} color={cloudColor} duration={duration} delay={delay} opacity={dark ? 0.8 : 0.95} />
      ))}

      {(weather === "rain" || weather === "storm") &&
        DROPS.map(([x, y, d], i) => (
          <line key={i} x1={x} y1={y} x2={x - 2} y2={y + 7} stroke="#D6E6FF" strokeWidth="1.2" strokeLinecap="round" className="rain-fall" style={{ animationDelay: `${-d}s` }} />
        ))}
      {weather === "snow" &&
        DROPS.map(([x, y, d], i) => (
          <circle key={i} cx={x} cy={y - 10} r={i % 3 === 0 ? 1.6 : 1.1} fill="#FFFFFF" className="snow-fall" style={{ animationDelay: `${-d * 4}s` }} />
        ))}
      {weather === "fog" && (
        <g opacity=".7">
          <rect x="20" y="88" width="90" height="9" rx="4.5" fill="#FFFFFF" className="fog-drift" />
          <rect x="10" y="104" width="90" height="8" rx="4" fill="#FFFFFF" className="fog-drift" style={{ animationDelay: "-4s" }} />
          <rect x="24" y="118" width="90" height="10" rx="5" fill="#FFFFFF" className="fog-drift" style={{ animationDelay: "-7s" }} />
        </g>
      )}
      {weather === "storm" && <rect x="30" y="44" width="72" height="92" fill="#FFFFFF" className="lightning" />}
    </g>
  );
}
