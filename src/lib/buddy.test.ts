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
  it("follows the level plan: small touches first, legendary at level 10", () => {
    expect(rewardOptions("u", 2, {}, []).map((c) => c.id).sort()).toEqual(["bow_tie", "daisy_chain", "scarf"]);
    expect(rewardOptions("u", 5, {}, []).every((c) => c.slot === "pal")).toBe(true);
    expect(rewardOptions("u", 6, {}, []).every((c) => c.slot === "aura")).toBe(true);
    expect(rewardOptions("u", 10, {}, []).map((c) => c.id).sort()).toEqual(["crown", "twinkles", "wings"]);
  });

  it("offers three things you don't have yet, the same ones each time", () => {
    const a = rewardOptions("user-1", 3, { mystery: 3 }, ["quill"]);
    const b = rewardOptions("user-1", 3, { mystery: 3 }, ["quill"]);
    expect(a).toHaveLength(3);
    expect(a.map((c) => c.id)).toEqual(b.map((c) => c.id));
    expect(a.map((c) => c.id)).not.toContain("quill");
    expect(a.every((c) => c.slot === "hand")).toBe(true);
  });

  it("leans toward the genres you read when a level has more than three", () => {
    let mysteryPicks = 0;
    for (let i = 0; i < 40; i++) {
      mysteryPicks += rewardOptions(`reader-${i}`, 3, { mystery: 10 }, []).some((c) => c.id === "magnifier") ? 1 : 0;
    }
    expect(mysteryPicks).toBeGreaterThan(30);
  });

  it("fills gaps with other things for the same spot", () => {
    const picks = rewardOptions("x", 2, {}, ["scarf", "bow_tie"]);
    expect(picks).toHaveLength(3); // daisy chain, then two other things so there's still a choice
    expect(picks[0].id).toBe("daisy_chain");
    const hats = rewardOptions("x", 8, {}, ["wizard_hat", "top_hat", "detective_hat", "grad_cap"]);
    expect(hats).toHaveLength(3);
    expect(hats.map((c) => c.slot)).toContain("head");
  });

  it("never offers glasses (everyone has them) and offers anything after level 10", () => {
    for (let level = 2; level < 30; level++) {
      expect(rewardOptions("x", level, {}, []).map((c) => c.id)).not.toContain("glasses");
    }
    const all = COSMETICS.map((c) => c.id);
    expect(rewardOptions("x", 30, {}, all.filter((id) => id !== "bee"))).toHaveLength(1);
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
