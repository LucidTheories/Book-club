// Pure helpers for building a reading schedule. No database or browser code here,
// so it's easy to test. Dates are plain "YYYY-MM-DD" strings, handled in UTC so a
// user's time zone can never shift a meeting to the wrong day.

export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export type SplitMode = "chapters" | "pages";

export type PlannedMeeting = {
  number: number;
  date: string; // YYYY-MM-DD
  startUnit: number; // first chapter/page (1-based)
  endUnit: number; // last chapter/page (inclusive)
  reading: string; // e.g. "Chapters 1–15"
  detail: string | null; // e.g. first → last chapter title, when we know them
};

export type ScheduleInput = {
  startDate: string;
  weeks: number;
  weekday: number; // 0 = Sunday … 6 = Saturday
  meetings: number;
  mode: SplitMode;
  total: number; // number of chapters or pages
  chapterNames?: string[]; // optional titles, one per chapter
};

export type ScheduleResult =
  | { ok: true; meetings: PlannedMeeting[] }
  | { ok: false; error: string };

function parse(iso: string): Date {
  // Accepts "2027-01-06" and also "2027-01-06T00:00:00Z" (only the date part is used).
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

export function isValidIsoDate(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && toIso(parse(iso)) === iso;
}

/** "Wed Jan 6" */
export function formatDate(iso: string): string {
  const d = parse(iso);
  return `${SHORT_DAYS[d.getUTCDay()]} ${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function weekdayOf(iso: string): number {
  return parse(iso).getUTCDay();
}

/** The last day of the reading window: start + weeks*7 - 1 (inclusive). */
export function windowEnd(startDate: string, weeks: number): string {
  return addDays(startDate, weeks * 7 - 1);
}

/** Every chosen weekday from startDate up to the end of the window. */
export function availableDates(startDate: string, weeks: number, weekday: number): string[] {
  const end = windowEnd(startDate, weeks);
  const offset = (weekday - weekdayOf(startDate) + 7) % 7;
  const dates: string[] = [];
  for (let d = addDays(startDate, offset); d <= end; d = addDays(d, 7)) dates.push(d);
  return dates;
}

/** Pick `count` dates spread evenly, always keeping the first and the last. */
export function pickDates(available: string[], count: number): string[] {
  if (count <= 0 || count > available.length) return [];
  if (count === 1) return [available[available.length - 1]];
  const picked: string[] = [];
  for (let i = 0; i < count; i++) {
    picked.push(available[Math.round((i * (available.length - 1)) / (count - 1))]);
  }
  return picked;
}

/** Split `total` units into `parts` ranges as evenly as possible (extras go first). */
export function splitEvenly(total: number, parts: number): Array<[number, number]> {
  const base = Math.floor(total / parts);
  const extra = total % parts;
  const ranges: Array<[number, number]> = [];
  let next = 1;
  for (let i = 0; i < parts; i++) {
    const size = base + (i < extra ? 1 : 0);
    ranges.push([next, next + size - 1]);
    next += size;
  }
  return ranges;
}

export function readingLabel(mode: SplitMode, start: number, end: number): string {
  if (mode === "pages") return start === end ? `Page ${start}` : `Pages ${start}–${end}`;
  return start === end ? `Chapter ${start}` : `Chapters ${start}–${end}`;
}

function chapterDetail(names: string[] | undefined, start: number, end: number): string | null {
  if (!names || names.length === 0) return null;
  const first = names[start - 1];
  const last = names[end - 1];
  if (!first) return null;
  return start === end || !last ? first : `${first} → ${last}`;
}

export function buildSchedule(input: ScheduleInput): ScheduleResult {
  const { startDate, weeks, weekday, meetings, mode, total } = input;

  if (!isValidIsoDate(startDate)) return { ok: false, error: "Pick a start date." };
  if (!Number.isInteger(weeks) || weeks < 1) return { ok: false, error: "Weeks must be at least 1." };
  if (!Number.isInteger(meetings) || meetings < 1) return { ok: false, error: "You need at least 1 meeting." };
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { ok: false, error: "Pick a meeting day." };
  if (!Number.isInteger(total) || total < 1) {
    return { ok: false, error: mode === "pages" ? "Enter the number of pages." : "Enter the number of chapters." };
  }
  if (total < meetings) {
    const unit = mode === "pages" ? "pages" : "chapters";
    return { ok: false, error: `There are only ${total} ${unit} for ${meetings} meetings. Use fewer meetings.` };
  }

  const available = availableDates(startDate, weeks, weekday);
  if (available.length < meetings) {
    const dayName = WEEKDAYS[weekday];
    const end = windowEnd(startDate, weeks);
    const count = available.length;
    return {
      ok: false,
      error:
        `Only ${count} ${dayName}${count === 1 ? "" : "s"} fit between ${formatDate(startDate)} and ${formatDate(end)}, ` +
        `but you asked for ${meetings} meetings. Use fewer meetings or more weeks.`,
    };
  }

  const dates = pickDates(available, meetings);
  const ranges = splitEvenly(total, meetings);
  return {
    ok: true,
    meetings: ranges.map(([s, e], i) => ({
      number: i + 1,
      date: dates[i],
      startUnit: s,
      endUnit: e,
      reading: readingLabel(mode, s, e),
      detail: mode === "chapters" ? chapterDetail(input.chapterNames, s, e) : null,
    })),
  };
}

/** A member is caught up when they've ticked every meeting dated today or earlier. */
export function isCaughtUp(
  meetings: Array<{ id: string; meet_date: string }>,
  tickedMeetingIds: Set<string>,
  today: string,
): boolean {
  return meetings.filter((m) => m.meet_date <= today).every((m) => tickedMeetingIds.has(m.id));
}

/** Plain text for pasting into a group chat. */
export function scheduleText(
  club: { name: string; book_title: string; book_author?: string | null },
  meetings: Array<{ number: number; meet_date: string; reading: string; is_done?: boolean }>,
  joinUrl?: string,
): string {
  const by = club.book_author ? ` by ${club.book_author}` : "";
  const lines = [`📚 ${club.name}: ${club.book_title}${by}`, ""];
  for (const m of [...meetings].sort((a, b) => a.number - b.number)) {
    lines.push(`Meeting ${m.number}, ${formatDate(m.meet_date)}: ${m.reading}${m.is_done ? " ✅" : ""}`);
  }
  if (joinUrl) lines.push("", `Join us: ${joinUrl}`);
  return lines.join("\n");
}

/** Today's date as YYYY-MM-DD in the viewer's local time zone. */
export function todayLocal(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
