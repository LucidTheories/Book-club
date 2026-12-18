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
  reading: string; // e.g. "Chapters 1–15" (never chapter titles: they can spoil the book)
  pages: number | null; // how many pages to read for this meeting, when we can tell
};

export type ScheduleInput = {
  startDate: string;
  weeks: number;
  weekday: number; // 0 = Sunday … 6 = Saturday
  meetings: number;
  mode: SplitMode;
  total: number; // number of chapters or pages
  totalPages?: number | null; // the book's page count (used to estimate pages per chapter)
  chapterStartPages?: number[] | null; // page each chapter starts on, if known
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

/** Typical reading pace used for time estimates. */
export const PAGES_PER_HOUR = 40;

/**
 * Pages in chapters s..e. Uses each chapter's start page when we know them;
 * otherwise shares the book's page count evenly across the chapters.
 */
export function pagesForChapters(
  s: number,
  e: number,
  totalChapters: number,
  totalPages: number | null | undefined,
  starts?: number[] | null,
): number | null {
  if (starts && starts.length === totalChapters) {
    const first = starts[s - 1];
    const last = e < totalChapters ? starts[e] - 1 : totalPages;
    if (last && last >= first) return last - first + 1;
  }
  if (!totalPages || totalPages < 1) return null;
  // Rounding the running total keeps the meetings adding up to the whole book.
  const upTo = (chapter: number) => Math.round((totalPages * chapter) / totalChapters);
  return Math.max(1, upTo(e) - upTo(s - 1));
}

/** "25 min", "1 h 10 min", "2 h" at PAGES_PER_HOUR, rounded to 5 minutes. */
export function readingTime(pages: number): string {
  const minutes = Math.max(5, Math.round(((pages * 60) / PAGES_PER_HOUR) / 5) * 5);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** "about 45 pages · about 1 h 10 min" (pages are exact when splitting by pages). */
export function readingEstimate(pages: number | null | undefined, exactPages = false): string | null {
  if (!pages || pages < 1) return null;
  const p = `${exactPages ? "" : "about "}${pages} ${pages === 1 ? "page" : "pages"}`;
  return `${p} · about ${readingTime(pages)}`;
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
      pages: mode === "pages" ? e - s + 1 : pagesForChapters(s, e, total, input.totalPages, input.chapterStartPages),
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
  meetings: Array<{ number: number; meet_date: string; reading: string; pages?: number | null; is_done?: boolean }>,
  joinUrl?: string,
): string {
  const by = club.book_author ? ` by ${club.book_author}` : "";
  const lines = [`📚 ${club.name}: ${club.book_title}${by}`, ""];
  for (const m of [...meetings].sort((a, b) => a.number - b.number)) {
    const extra = m.pages ? ` (~${m.pages} pages, ~${readingTime(m.pages)})` : "";
    lines.push(`Meeting ${m.number}, ${formatDate(m.meet_date)}: ${m.reading}${extra}${m.is_done ? " ✅" : ""}`);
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
