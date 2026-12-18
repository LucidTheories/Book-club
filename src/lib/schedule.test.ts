import { describe, expect, it } from "vitest";
import {
  availableDates,
  balancedChapterSplit,
  buildSchedule,
  chapterLengths,
  formatDate,
  isCaughtUp,
  pagesForChapters,
  pickDates,
  readingEstimate,
  readingTime,
  scheduleText,
  splitEvenly,
} from "./schedule";

describe("formatDate", () => {
  it("formats like 'Wed Jan 6'", () => {
    expect(formatDate("2027-01-06")).toBe("Wed Jan 6");
    expect(formatDate("2027-01-06T00:00:00.000Z")).toBe("Wed Jan 6");
  });
});

describe("availableDates", () => {
  it("finds every Wednesday in the window", () => {
    // Start Wed Jan 6 2027, 4 weeks → window ends Tue Feb 2
    expect(availableDates("2027-01-06", 4, 3)).toEqual([
      "2027-01-06", "2027-01-13", "2027-01-20", "2027-01-27",
    ]);
  });
  it("skips ahead to the first matching weekday", () => {
    // Start Mon Jan 4 2027, meet Fridays
    expect(availableDates("2027-01-04", 2, 5)).toEqual(["2027-01-08", "2027-01-15"]);
  });
  it("handles month and year boundaries", () => {
    expect(availableDates("2026-12-28", 2, 4)).toEqual(["2026-12-31", "2027-01-07"]);
  });
});

describe("pickDates", () => {
  const six = ["a", "b", "c", "d", "e", "f"];
  it("keeps first and last and spreads the rest", () => {
    expect(pickDates(six, 3)).toEqual(["a", "d", "f"]);
    expect(pickDates(six, 6)).toEqual(six);
  });
  it("uses the last date for a single meeting", () => {
    expect(pickDates(six, 1)).toEqual(["f"]);
  });
});

describe("splitEvenly", () => {
  it("gives extra chapters to the earliest meetings", () => {
    expect(splitEvenly(31, 3)).toEqual([[1, 11], [12, 21], [22, 31]]);
  });
  it("splits evenly when it divides", () => {
    expect(splitEvenly(30, 2)).toEqual([[1, 15], [16, 30]]);
  });
});

describe("buildSchedule", () => {
  it("builds the example schedule", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 4, weekday: 3, meetings: 2, mode: "chapters", total: 30,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.meetings.map((m) => `Meeting ${m.number}, ${formatDate(m.date)}: ${m.reading}`)).toEqual([
      "Meeting 1, Wed Jan 6: Chapters 1–15",
      "Meeting 2, Wed Jan 27: Chapters 16–30",
    ]);
  });

  it("explains when there aren't enough meeting days", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 4, weekday: 3, meetings: 5, mode: "chapters", total: 30,
    });
    expect(r).toEqual({
      ok: false,
      error:
        "Only 4 Wednesdays fit between Wed Jan 6 and Tue Feb 2, but you asked for 5 meetings. Use fewer meetings or more weeks.",
    });
  });

  it("splits by pages", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 3, weekday: 3, meetings: 3, mode: "pages", total: 301,
    });
    expect(r.ok && r.meetings.map((m) => m.reading)).toEqual(["Pages 1–101", "Pages 102–201", "Pages 202–301"]);
  });

  it("never puts chapter titles in the schedule (no spoilers)", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "chapters", total: 3,
    });
    expect(r.ok && r.meetings.map((m) => m.reading)).toEqual(["Chapters 1–2", "Chapter 3"]);
    expect(r.ok && Object.keys(r.meetings[0])).not.toContain("detail");
  });

  it("uses chapter start pages when known", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "chapters", total: 3,
      totalPages: 60, chapterStartPages: [1, 18, 40],
    });
    expect(r.ok && r.meetings.map((m) => m.pages)).toEqual([39, 21]);
  });

  it("estimates pages per meeting from the page count otherwise", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 3, weekday: 3, meetings: 3, mode: "chapters", total: 31, totalPages: 310,
    });
    expect(r.ok && r.meetings.map((m) => m.pages)).toEqual([110, 100, 100]);
  });

  it("knows exact pages when splitting by pages, and nothing when there's no page count", () => {
    const byPages = buildSchedule({ startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "pages", total: 101 });
    expect(byPages.ok && byPages.meetings.map((m) => m.pages)).toEqual([51, 50]);
    const unknown = buildSchedule({ startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "chapters", total: 10 });
    expect(unknown.ok && unknown.meetings.map((m) => m.pages)).toEqual([null, null]);
  });

  it("rejects more meetings than chapters", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 10, weekday: 3, meetings: 5, mode: "chapters", total: 3,
    });
    expect(r.ok).toBe(false);
  });

  it("rejects a bad date", () => {
    const r = buildSchedule({
      startDate: "2027-02-30", weeks: 4, weekday: 3, meetings: 2, mode: "chapters", total: 10,
    });
    expect(r).toEqual({ ok: false, error: "Pick a start date." });
  });
});

describe("isCaughtUp", () => {
  const meetings = [
    { id: "m1", meet_date: "2027-01-06" },
    { id: "m2", meet_date: "2027-01-13" },
    { id: "m3", meet_date: "2027-01-20" },
  ];
  it("only counts meetings up to today", () => {
    expect(isCaughtUp(meetings, new Set(["m1", "m2"]), "2027-01-13")).toBe(true);
    expect(isCaughtUp(meetings, new Set(["m1"]), "2027-01-13")).toBe(false);
    expect(isCaughtUp(meetings, new Set(), "2027-01-01")).toBe(true);
  });
});

describe("scheduleText", () => {
  it("makes chat-ready text, sorted by meeting number (after host edits)", () => {
    const text = scheduleText(
      { name: "Cozy Readers", book_title: "Dune", book_author: "Frank Herbert" },
      [
        { number: 2, meet_date: "2027-01-20", reading: "Chapters 8–15", pages: 46 },
        { number: 1, meet_date: "2027-01-06", reading: "Chapters 1–7", is_done: true },
      ],
      "https://example.com/join/ABC123",
    );
    expect(text).toBe(
      [
        "📚 Cozy Readers: Dune by Frank Herbert",
        "",
        "Meeting 1, Wed Jan 6: Chapters 1–7 ✅",
        "Meeting 2, Wed Jan 20: Chapters 8–15 (~46 pages, ~1 h 10 min)",
        "",
        "Join us: https://example.com/join/ABC123",
      ].join("\n"),
    );
  });
});

describe("reading time", () => {
  it("estimates at 40 pages an hour, rounded to 5 minutes", () => {
    expect(readingTime(10)).toBe("15 min");
    expect(readingTime(1)).toBe("5 min");
    expect(readingTime(46)).toBe("1 h 10 min");
    expect(readingTime(80)).toBe("2 h");
  });
  it("describes a meeting's reading", () => {
    expect(readingEstimate(46)).toBe("about 46 pages · about 1 h 10 min");
    expect(readingEstimate(101, true)).toBe("101 pages · about 2 h 30 min");
    expect(readingEstimate(null)).toBeNull();
  });
  it("adds up to the whole book when estimating", () => {
    const parts = [pagesForChapters(1, 11, 31, 333), pagesForChapters(12, 21, 31, 333), pagesForChapters(22, 31, 31, 333)];
    expect(parts.reduce((a, b) => a! + b!, 0)).toBe(333);
  });
});

describe("balance by pages, ending at chapter breaks", () => {
  it("works out each chapter's length", () => {
    expect(chapterLengths([1, 11, 61, 71], 100)).toEqual([10, 50, 10, 30]);
    expect(chapterLengths([1, 50, 40], 100)).toBeNull(); // out of order
    expect(chapterLengths([1, 120], 100)).toBeNull(); // past the end
    expect(chapterLengths([1, 50], null)).toBeNull();
  });

  it("picks the grouping with the most even page counts", () => {
    // 10, 50, 10, 10, 10, 10 pages: 60|40 beats 70|30 and 10|90
    expect(balancedChapterSplit([10, 50, 10, 10, 10, 10], 2)).toEqual([[1, 2], [3, 6]]);
    expect(balancedChapterSplit([20, 20, 20, 20, 20, 20], 3)).toEqual([[1, 2], [3, 4], [5, 6]]);
    // one chapter per meeting when there are exactly as many
    expect(balancedChapterSplit([5, 90, 5], 3)).toEqual([[1, 1], [2, 2], [3, 3]]);
  });

  it("handles a long book quickly", () => {
    const lengths = Array.from({ length: 300 }, (_, i) => 5 + ((i * 37) % 40));
    const ranges = balancedChapterSplit(lengths, 50);
    expect(ranges).toHaveLength(50);
    expect(ranges[0][0]).toBe(1);
    expect(ranges[49][1]).toBe(300);
    for (let i = 1; i < 50; i++) expect(ranges[i][0]).toBe(ranges[i - 1][1] + 1);
  });

  it("uses it in the schedule, with exact page counts", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "chapters", total: 6,
      totalPages: 100, chapterStartPages: [1, 11, 61, 71, 81, 91], balanceByPages: true,
    });
    expect(r.ok && r.meetings.map((m) => `${m.reading} = ${m.pages}`)).toEqual(["Chapters 1–2 = 60", "Chapters 3–6 = 40"]);
  });

  it("falls back to an even chapter split without usable start pages", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "chapters", total: 6,
      totalPages: 100, chapterStartPages: null, balanceByPages: true,
    });
    expect(r.ok && r.meetings.map((m) => m.reading)).toEqual(["Chapters 1–3", "Chapters 4–6"]);
  });
});
