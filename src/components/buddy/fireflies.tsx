"use client";
// At dusk and at night, now and then one or two fireflies drift into the room,
// blink around for a bit and float back out.
import { useEffect, useRef, useState } from "react";

type Fly = { key: number; path: string; dur: number; delay: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A wavy path that comes in from one side, loops around the room and leaves. */
function flightPath(): string {
  const fromLeft = Math.random() < 0.5;
  const sx = fromLeft ? -12 : 412;
  const ex = Math.random() < 0.7 ? (fromLeft ? 412 : -12) : sx; // usually leaves by the other side
  const pts: Array<[number, number]> = [[sx, rand(110, 230)]];
  const stops = 3 + Math.floor(Math.random() * 2);
  for (let i = 1; i <= stops; i++) {
    const t = i / (stops + 1);
    const x = fromLeft ? 40 + t * 320 : 360 - t * 320;
    pts.push([Math.round(x + rand(-30, 30)), Math.round(rand(80, 250))]);
  }
  pts.push([ex, rand(60, 200)]);
  // Smooth curve through the points.
  let d = `M${pts[0][0]} ${Math.round(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    const cx = (px + x) / 2 + rand(-20, 20);
    const cy = Math.min(py, y) - rand(10, 40);
    d += ` Q${Math.round(cx)} ${Math.round(cy)} ${Math.round(x)} ${Math.round(y)}`;
  }
  return d;
}

export function Fireflies({ on, id }: { on: boolean; id: string }) {
  const [flies, setFlies] = useState<Fly[]>([]);

  useEffect(() => {
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let next = 0;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    function visit() {
      const count = Math.random() < 0.4 ? 2 : 1;
      const batch: Fly[] = Array.from({ length: count }, (_, i) => ({
        key: next++,
        path: flightPath(),
        dur: rand(11, 16),
        delay: i * rand(1.2, 3),
      }));
      setFlies((f) => [...f, ...batch]);
      const longest = Math.max(...batch.map((b) => b.dur + b.delay));
      timers.push(setTimeout(() => setFlies((f) => f.filter((x) => !batch.includes(x))), longest * 1000 + 300));
      timers.push(setTimeout(visit, longest * 1000 + rand(8000, 22000)));
    }
    timers.push(setTimeout(visit, rand(2500, 7000)));
    return () => {
      timers.forEach(clearTimeout);
      setFlies([]);
    };
  }, [on]);

  if (!on) return null;
  return (
    <g aria-hidden pointerEvents="none">
      <defs>
        <radialGradient id={`ff-glow${id}`}>
          <stop offset="0" stopColor="#F6FFB0" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="#E3FF7A" stopOpacity="0.35" />
          <stop offset="1" stopColor="#E3FF7A" stopOpacity="0" />
        </radialGradient>
      </defs>
      {flies.map((f) => (
        <Firefly key={f.key} fly={f} glow={`ff-glow${id}`} />
      ))}
    </g>
  );
}

/** One firefly. Its flight starts when it appears (not when the page loaded). */
function Firefly({ fly, glow }: { fly: Fly; glow: string }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const start = setTimeout(() => {
      ref.current?.querySelectorAll<SVGAnimationElement>("animate, animateMotion").forEach((a) => a.beginElement());
    }, fly.delay * 1000);
    return () => clearTimeout(start);
  }, [fly.delay]);
  return (
    <g ref={ref} opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.9;1" dur={`${fly.dur}s`} begin="indefinite" fill="freeze" />
      <animateMotion path={fly.path} dur={`${fly.dur}s`} begin="indefinite" fill="freeze" />
      <g className="firefly-blink" style={{ animationDelay: `${(fly.key * 0.7) % 2}s` }}>
        <circle r="9" fill={`url(#${glow})`} />
        <circle r="1.7" fill="#FBFFD6" />
      </g>
    </g>
  );
}
