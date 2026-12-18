import { describe, expect, it } from "vitest";
import {
  availableDates,
  buildSchedule,
  formatDate,
  isCaughtUp,
  pickDates,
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

  it("adds chapter titles when we know them", () => {
    const r = buildSchedule({
      startDate: "2027-01-06", weeks: 2, weekday: 3, meetings: 2, mode: "chapters", total: 3,
      chapterNames: ["Arrival", "The Storm", "Home"],
    });
    expect(r.ok && r.meetings.map((m) => m.detail)).toEqual(["Arrival → The Storm", "Home"]);
    expect(r.ok && r.meetings[1].reading).toBe("Chapter 3");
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
        { number: 2, meet_date: "2027-01-20", reading: "Chapters 8–15" },
        { number: 1, meet_date: "2027-01-06", reading: "Chapters 1–7", is_done: true },
      ],
      "https://example.com/join/ABC123",
    );
    expect(text).toBe(
      [
        "📚 Cozy Readers: Dune by Frank Herbert",
        "",
        "Meeting 1, Wed Jan 6: Chapters 1–7 ✅",
        "Meeting 2, Wed Jan 20: Chapters 8–15",
        "",
        "Join us: https://example.com/join/ABC123",
      ].join("\n"),
    );
  });
});
