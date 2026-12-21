"use client";
// The buddy's room: a window that follows the time of day (and your weather),
// a calendar with your next club meeting, the bookcase in the back, and a pet
// bed where your buddy sometimes naps. Tap the window, calendar or bookcase.
import { useEffect, useId, useState } from "react";
import { spineColor, type BuddyKind } from "@/lib/buddy";
import { minutesAtOffset, roomLight, roughSun, skyPhase, sunProgress, type Phase, type WeatherReport } from "@/lib/sky";
import { BuddyLayers, PaperFilters, buddyLabel } from "./buddy-art";
import { ROOM, SHELF, WINDOW_GLASS } from "./room-art";
import { Fireflies } from "./fireflies";
import { RoomLight } from "./room-light";
import { Sky } from "./sky";

export type RoomBook = { id: string; title: string; pages: number | null };
export type NextMeeting = { clubId: string; clubName: string; date: string } | null;

/** Places on the rug your buddy wanders between (sideways shift, up/down shift). */
const SPOTS: Array<[number, number]> = [[0, 0], [-46, 4], [48, 2], [-20, -6], [26, -4]];

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** Lay the books out as spines on the three shelves (as many as fit). */
function spines(books: RoomBook[]) {
  const out: Array<{ id: string; x: number; y: number; w: number; h: number; color: string; lean: boolean }> = [];
  let i = 0;
  for (const top of SHELF.tops) {
    let x = SHELF.left;
    while (i < books.length) {
      const b = books[i];
      let hash = 0;
      for (const ch of b.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      const w = b.pages ? Math.min(11, Math.max(6, 5 + Math.round(b.pages / 120))) : 8;
      const h = 31 + (hash % 12);
      const lean = hash % 7 === 3;
      if (x + w + (lean ? 6 : 0) > SHELF.right + 4) break;
      out.push({ id: b.id, x, y: top - h, w, h, color: spineColor(b.title), lean });
      x += w + (lean ? 7 : 1.5);
      i++;
    }
  }
  return out;
}

/** Keys that press a button, for parts of the picture that act like buttons. */
function pressable(onPress?: () => void) {
  if (!onPress) return {};
  return {
    role: "button" as const,
    tabIndex: 0,
    className: "room-spot",
    onClick: onPress,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPress();
      }
    },
  };
}

export function Room({
  kind,
  equipped,
  books,
  report,
  nextMeeting,
  munching = false,
  onBookcase,
  onWindow,
  onCalendar,
}: {
  kind: BuddyKind;
  equipped: string[];
  books: RoomBook[];
  report: WeatherReport | null;
  nextMeeting: NextMeeting;
  munching?: boolean;
  onBookcase?: () => void;
  onWindow?: () => void;
  onCalendar?: () => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ly = `rly${uid}`;
  const gr = `rgr${uid}`;
  const fill = (svg: string) => svg.replaceAll("__LY__", ly);

  // Time and sleepiness are worked out in the browser (the server doesn't know your clock).
  const [now, setNow] = useState<Date | null>(null);
  const [asleep, setAsleep] = useState(false);
  const [hop, setHop] = useState(false);
  const [walking, setWalking] = useState(false);
  const [spot, setSpot] = useState(0); // where on the rug your buddy is standing

  // Every so often, your buddy wanders to another spot on the rug.
  useEffect(() => {
    if (asleep || munching) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop: ReturnType<typeof setTimeout>;
    const timer = setTimeout(function wander() {
      setSpot((s) => (s + 1 + Math.floor(Math.random() * (SPOTS.length - 1))) % SPOTS.length);
      setWalking(true);
      stop = setTimeout(() => setWalking(false), 2400);
    }, 9000 + Math.random() * 9000);
    return () => {
      clearTimeout(timer);
      clearTimeout(stop);
    };
  }, [spot, asleep, munching]);

  const sky = (() => {
    if (!now) return null;
    let minutes: number, sunrise: number, sunset: number;
    if (report) {
      minutes = minutesAtOffset(now, report.utcOffsetSeconds);
      const rough = roughSun(new Date(now.getTime() + report.utcOffsetSeconds * 1000).getUTCMonth());
      sunrise = report.sunrise ?? rough.sunrise;
      sunset = report.sunset ?? rough.sunset;
    } else {
      minutes = now.getHours() * 60 + now.getMinutes();
      ({ sunrise, sunset } = roughSun(now.getMonth()));
    }
    const phase: Phase = skyPhase(minutes, sunrise, sunset);
    return {
      phase,
      progress: sunProgress(minutes, sunrise, sunset),
      weather: report?.weather ?? "clear",
      light: roomLight(minutes, sunrise, sunset),
    };
  })();

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);

  // Some of the time when you come by, your buddy is napping (more likely at night).
  const isNight = sky?.phase === "night";
  const [decided, setDecided] = useState(false);
  useEffect(() => {
    if (decided || !sky) return;
    /* eslint-disable react-hooks/set-state-in-effect -- decided once, in the browser */
    setAsleep(Math.random() < (isNight ? 0.7 : 0.25));
    setDecided(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [decided, sky, isNight]);

  // Feeding wakes your buddy up.
  useEffect(() => {
    if (munching) setAsleep(false); // eslint-disable-line react-hooks/set-state-in-effect
  }, [munching]);

  function wake() {
    setAsleep(false);
    setHop(true);
    setTimeout(() => setHop(false), 900);
  }

  const today = now ?? new Date(0);
  const cal = nextMeeting
    ? { month: MONTHS[Number(nextMeeting.date.slice(5, 7)) - 1], day: String(Number(nextMeeting.date.slice(8, 10))), note: "club day" }
    : now
      ? { month: MONTHS[today.getMonth()], day: String(today.getDate()), note: "today" }
      : { month: "", day: "", note: "" };

  const placed = spines(books);
  const label = buddyLabel(kind, equipped);

  const sleepingBuddy = (
    <svg x="4" y="152" width="120" height="120" viewBox="0 0 200 200" overflow="visible">
      <g transform="rotate(-8 100 150)">
        <BuddyLayers kind={kind} equipped={equipped} ly={ly} gr={gr} asleep shadow={false} />
      </g>
    </svg>
  );

  // Drawn twice at dusk and night: once in the room, once more as just its lamp-lit edge.
  const awakeBuddy = (rimOnly: boolean) => (
    <g className="buddy-wander" style={{ transform: `translate(${SPOTS[spot][0]}px, ${SPOTS[spot][1]}px)` }}>
      <svg
        x="114"
        y="112"
        width="172"
        height="172"
        viewBox="0 0 200 200"
        overflow="visible"
        role={rimOnly ? undefined : "img"}
        aria-label={rimOnly ? undefined : label}
      >
        <g className={munching ? "buddy-munch" : hop ? "buddy-hop" : walking ? "buddy-walk" : undefined} style={{ transformOrigin: "100px 190px" }}>
          <BuddyLayers kind={kind} equipped={equipped} ly={ly} gr={gr} animate shadow={!rimOnly} />
        </g>
      </svg>
    </g>
  );

  return (
    <svg viewBox="0 0 400 300" className="block h-auto w-full" role="group" aria-label="Your buddy's room">
      <defs>
        <PaperFilters ly={ly} gr={gr} />
        <clipPath id={`win${uid}`}>
          <path d={WINDOW_GLASS} />
        </clipPath>
        {/* Rim light: a thin warm edge on the side facing the lamp (top right). */}
        <filter id={`rim${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          {/* only the solid shape counts (not the soft paper shadows around it) */}
          <feComponentTransfer in="SourceAlpha" result="solid">
            <feFuncA type="discrete" tableValues="0 0 0 1" />
          </feComponentTransfer>
          <feOffset in="solid" dx="-2.6" dy="2" result="moved" />
          <feComposite in="solid" in2="moved" operator="out" result="edge" />
          <feGaussianBlur in="edge" stdDeviation="0.6" result="soft" />
          <feComposite in="soft" in2="solid" operator="in" result="inside" />
          <feFlood floodColor="#FFD98A" floodOpacity="0.9" />
          <feComposite in2="inside" operator="in" />
        </filter>
        {/* Window rim light: soft rosy light on the side facing the window (top left). */}
        <filter id={`rimw${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feComponentTransfer in="SourceAlpha" result="solid">
            <feFuncA type="discrete" tableValues="0 0 0 1" />
          </feComponentTransfer>
          <feOffset in="solid" dx="3" dy="2.2" result="moved" />
          <feComposite in="solid" in2="moved" operator="out" result="edge" />
          <feGaussianBlur in="edge" stdDeviation="0.7" result="soft" />
          <feComposite in="soft" in2="solid" operator="in" result="inside" />
          <feFlood floodColor="#FFE4EC" floodOpacity="1" />
          <feComposite in2="inside" operator="in" />
        </filter>
        {/* Everything above the front of the pet bed */}
        <clipPath id={`abovebed${uid}`}>
          <path d="M0 0 L140 0 L140 249 L122 249 Q64 290 6 249 L0 249Z" />
        </clipPath>
      </defs>

      <g filter={`url(#${gr})`} dangerouslySetInnerHTML={{ __html: fill(ROOM.wall) }} />

      {/* Window: tap to set your ZIP code for real weather */}
      <g
        {...pressable(onWindow)}
        aria-label={
          onWindow
            ? report
              ? `Window: ${report.place}. Tap to change your ZIP code`
              : "Window. Tap to add your ZIP code for real weather"
            : undefined
        }
      >
        <g clipPath={`url(#win${uid})`}>
          <path d={WINDOW_GLASS} fill="#DDEFFF" />
          {sky && <Sky phase={sky.phase} weather={sky.weather} progress={sky.progress} id={uid} />}
        </g>
        <g filter={`url(#${gr})`} dangerouslySetInnerHTML={{ __html: fill(ROOM.window) }} />
        {onWindow && <path className="room-hover" d="M28 136 L28 74 Q28 42 66 42 Q104 42 104 74 L104 136Z" fill="none" stroke="#6B55D0" strokeWidth="2.5" strokeDasharray="4 4" />}
      </g>

      {/* Calendar: your next club meeting */}
      <g
        {...pressable(onCalendar)}
        aria-label={
          nextMeeting
            ? `Calendar: next meeting of ${nextMeeting.clubName} on ${cal.month} ${cal.day}${onCalendar ? ". Tap to open the club" : ""}`
            : `Calendar: today is ${cal.month} ${cal.day}`
        }
      >
        <g filter={`url(#${gr})`} dangerouslySetInnerHTML={{ __html: fill(ROOM.calendar) }} />
        <text x="200" y="48.5" textAnchor="middle" fontFamily="var(--font-fredoka), sans-serif" fontWeight="600" fontSize="8" fill="#FFFFFF">
          {cal.month}
        </text>
        <text x="200" y="75" textAnchor="middle" fontFamily="var(--font-fredoka), sans-serif" fontWeight="600" fontSize="21" fill="#2D2440">
          {cal.day}
        </text>
        <text x="200" y="85" textAnchor="middle" fontFamily="var(--font-nunito), sans-serif" fontWeight="700" fontSize="5.5" fill={nextMeeting ? "#6B55D0" : "#8C84A0"}>
          {cal.note}
        </text>
        {onCalendar && <rect className="room-hover" x="174" y="34" width="52" height="60" rx="4" fill="none" stroke="#6B55D0" strokeWidth="2" strokeDasharray="4 4" />}
      </g>

      {/* Bookcase: tap to see every book */}
      <g {...pressable(onBookcase)} aria-label={onBookcase ? `Bookcase with ${books.length} books. Tap to look through them` : `Bookcase with ${books.length} books`}>
        <g filter={`url(#${gr})`} dangerouslySetInnerHTML={{ __html: fill(ROOM.bookcase) }} />
        {placed.map((s) => (
          <g key={s.id} transform={s.lean ? `rotate(12 ${s.x + 2} ${s.y + s.h})` : undefined} filter={`url(#${ly})`}>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="1.5" fill={s.color} />
            <rect x={s.x} y={s.y + 5} width={s.w} height="2" fill="#FFFFFF" opacity=".5" />
          </g>
        ))}
        {onBookcase && <rect className="room-hover" x="282" y="26" width="102" height="186" rx="6" fill="none" stroke="#6B55D0" strokeWidth="2.5" strokeDasharray="4 4" />}
      </g>

      <g filter={`url(#${gr})`} dangerouslySetInnerHTML={{ __html: fill(ROOM.floor) }} />

      {asleep ? (
        <g {...pressable(wake)} aria-label={`${label}, fast asleep. Tap to wake up`}>
          <rect x="6" y="150" width="128" height="122" fill="transparent" />
          {sleepingBuddy}
          <g fill="#8B78E6" fontFamily="var(--font-fredoka), sans-serif" fontWeight="600">
            <text x="104" y="176" fontSize="15" className="zzz">z</text>
            <text x="114" y="162" fontSize="11" className="zzz" style={{ animationDelay: "0.8s" }}>z</text>
            <text x="122" y="150" fontSize="8" className="zzz" style={{ animationDelay: "1.6s" }}>z</text>
          </g>
        </g>
      ) : null}

      <g filter={`url(#${gr})`} pointerEvents="none" dangerouslySetInnerHTML={{ __html: fill(ROOM.bedFront) }} />

      {!asleep && awakeBuddy(false)}
      {sky && (
        <RoomLight phase={sky.phase} lamp={sky.light.lamp} id={uid} />
      )}
      {sky &&
        (
          [
            ["rimw", sky.light.windowRim],
            ["rim", sky.light.lampRim],
          ] as const
        ).map(([f, level]) =>
          level > 0.01 ? (
            <g key={f} aria-hidden pointerEvents="none" opacity={level} filter={`url(#${f}${uid})`}>
              {asleep ? <g clipPath={`url(#abovebed${uid})`}>{sleepingBuddy}</g> : awakeBuddy(true)}
            </g>
          ) : null,
        )}
      <Fireflies on={sky?.phase === "night" || sky?.phase === "dusk"} id={uid} />
    </svg>
  );
}
