import { describe, expect, it } from "vitest";
import { COSMETICS, countGenres, genresFromSubjects, levelFor, rewardOptions, takeOff, wear } from "./buddy";

describe("levelFor", () => {
  it("levels up fast at first, then slows to 4 books a level", () => {
    const levels = Array.from({ length: 21 }, (_, books) => levelFor(books).level);
    //            books: 0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20
    expect(levels).toEqual([1, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 8, 9]);
  });

  it("says how many books are left until the next level", () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, needed: 1, remaining: 1 });
    expect(levelFor(3)).toEqual({ level: 3, into: 1, needed: 2, remaining: 1 });
    expect(levelFor(13)).toEqual({ level: 7, into: 1, needed: 4, remaining: 3 });
  });
});

describe("genresFromSubjects", () => {
  it("sorts messy subjects into genres, most common first", () => {
    expect(
      genresFromSubjects(["Fiction", "Wizards", "Magic", "Schools", "Dragons", "Adventure stories", "Juvenile fiction"]),
    ).toEqual(["fantasy", "adventure"]);
    expect(genresFromSubjects(["Science fiction", "Space colonies", "Love stories"])).toEqual(["scifi", "romance"]);
    expect(genresFromSubjects(["Detective and mystery stories", "Murder"])).toEqual(["mystery"]);
  });

  it("copes with missing or odd data", () => {
    expect(genresFromSubjects(undefined)).toEqual([]);
    expect(genresFromSubjects([42, null, "Cooking"])).toEqual([]);
  });

  it("returns at most three genres", () => {
    expect(genresFromSubjects(["Magic", "Robots", "Murder", "Ghosts", "Poetry"])).toHaveLength(3);
  });
});

describe("rewardOptions", () => {
  it("offers three things you don't have yet, the same ones each time", () => {
    const a = rewardOptions("user-1", 2, { fantasy: 3 }, ["sword"]);
    const b = rewardOptions("user-1", 2, { fantasy: 3 }, ["sword"]);
    expect(a).toHaveLength(3);
    expect(a.map((c) => c.id)).toEqual(b.map((c) => c.id));
    expect(a.map((c) => c.id)).not.toContain("sword");
    expect(new Set(a.map((c) => c.id)).size).toBe(3);
  });

  it("leans toward the genres you read", () => {
    let fantasyPicks = 0;
    for (let level = 2; level < 42; level++) {
      fantasyPicks += rewardOptions("reader", level, { fantasy: 10 }, []).filter((c) => c.genre === "fantasy").length;
    }
    expect(fantasyPicks).toBeGreaterThan(50); // out of 120 picks, with fantasy only 3 of 23 items
  });

  it("never offers more than two from one genre while others are left", () => {
    for (let level = 2; level < 30; level++) {
      const picks = rewardOptions("x", level, { fantasy: 100 }, []);
      expect(picks.filter((c) => c.genre === "fantasy").length).toBeLessThanOrEqual(2);
    }
  });

  it("offers what's left near the end, and nothing once you have it all", () => {
    const all = COSMETICS.map((c) => c.id);
    expect(rewardOptions("x", 30, {}, all.slice(1))).toHaveLength(1);
    expect(rewardOptions("x", 31, {}, all)).toEqual([]);
  });
});

describe("wear / takeOff", () => {
  it("swaps items in the same slot and keeps other slots", () => {
    expect(wear(["wizard_hat", "sword"], "top_hat")).toEqual(["sword", "top_hat"]);
    expect(wear(["sword"], "star_glow")).toEqual(["sword", "star_glow"]);
    expect(takeOff(["sword", "star_glow"], "sword")).toEqual(["star_glow"]);
    expect(wear(["sword"], "not_a_thing")).toEqual(["sword"]);
  });
});

describe("countGenres", () => {
  it("adds up genres across books and ignores unknown ones", () => {
    expect(countGenres([{ genres: ["fantasy", "romance"] }, { genres: ["fantasy", "nope"] }, { genres: null }])).toEqual({
      fantasy: 2,
      romance: 1,
    });
  });
});
