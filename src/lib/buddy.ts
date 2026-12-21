// Your reading buddy: which buddies exist, how levels work, and which
// cosmetics (hats, held items, glows, little pals) you can unlock.
// Everything here is plain logic so it can be unit tested.

export const BUDDY_KINDS = ["bookworm", "blob", "owl", "pup", "kitty"] as const;
export type BuddyKind = (typeof BUDDY_KINDS)[number];

export const BUDDY_NAMES: Record<BuddyKind, string> = {
  bookworm: "Bookworm",
  blob: "Blob",
  owl: "Owl",
  pup: "Pup",
  kitty: "Kitty",
};

export function isBuddyKind(value: unknown): value is BuddyKind {
  return typeof value === "string" && (BUDDY_KINDS as readonly string[]).includes(value);
}

// ---------- Genres ----------------------------------------------------------

export const GENRES = ["fantasy", "scifi", "mystery", "romance", "horror", "history", "adventure", "classics"] as const;
export type Genre = (typeof GENRES)[number];

export const GENRE_LABELS: Record<Genre, string> = {
  fantasy: "Fantasy",
  scifi: "Sci-fi",
  mystery: "Mystery",
  romance: "Romance",
  horror: "Spooky",
  history: "True stories",
  adventure: "Adventure",
  classics: "Classics & poetry",
};

// Open Library "subjects" are messy free text. These patterns sort them into our genres.
const GENRE_PATTERNS: Array<[Genre, RegExp]> = [
  ["fantasy", /\b(fantasy|fantastic fiction|magic|wizards?|witch(es|craft)?|dragons?|fairy tales?|fairies|elves|mythology|sword and sorcery|quests?)\b/i],
  ["scifi", /\b(science fiction|sci-fi|space|robots?|aliens?|dystopia[ns]?|time travel|cyberpunk|extraterrestrial|interplanetary|androids?)\b/i],
  ["mystery", /\b(myster(y|ies)|detectives?|crime|thrillers?|suspense|murder|private investigators?|sherlock|whodunit|spies|espionage)\b/i],
  ["romance", /\b(romance|love stor(y|ies)|romantic|love\b|courtship|man-woman relationships)\b/i],
  ["horror", /\b(horror|ghosts?|vampires?|haunted|supernatural|zombies?|monsters?|gothic|occult|werewolves)\b/i],
  ["history", /\b(history|historical|biograph(y|ies)|autobiograph(y|ies)|memoirs?|nonfiction|non-fiction|true crime|science(?! fiction)|essays|politics|war\b|world war)\b/i],
  ["adventure", /\b(adventure( stories| fiction)?|action|survival|exploration|explorers?|pirates?|treasure|voyages?|travel|islands?|wilderness)\b/i],
  ["classics", /\b(classics?|classic literature|poetry|poems|drama|plays|literary fiction|english literature|american literature|shakespeare)\b/i],
];

/** Sort Open Library subjects into our genres (at most 3, most common first). */
export function genresFromSubjects(subjects: unknown): Genre[] {
  if (!Array.isArray(subjects)) return [];
  const counts = new Map<Genre, number>();
  for (const subject of subjects.slice(0, 80)) {
    if (typeof subject !== "string") continue;
    for (const [genre, pattern] of GENRE_PATTERNS) {
      if (pattern.test(subject)) counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || GENRES.indexOf(a[0]) - GENRES.indexOf(b[0]))
    .slice(0, 3)
    .map(([genre]) => genre);
}

export function cleanGenres(list: unknown): Genre[] {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((g): g is Genre => (GENRES as readonly string[]).includes(g as string)))].slice(0, 3);
}

// ---------- Levels ----------------------------------------------------------
// The first two books each give a level, then levels take 2, 2, 3, 3 books,
// and after that 4 books each. (The database has the same rule in buddy_level.)

const STEPS = [1, 1, 2, 2, 3, 3];
const LATER_STEP = 4;

/** How many books it takes to go from `level` to `level + 1`. */
export function booksToNextLevel(level: number): number {
  return STEPS[level - 1] ?? LATER_STEP;
}

export type LevelInfo = {
  level: number;
  /** Books read since reaching this level. */
  into: number;
  /** Books this level takes in total. */
  needed: number;
  /** Books still to read until the next level. */
  remaining: number;
};

export function levelFor(books: number): LevelInfo {
  let level = 1;
  let left = Math.max(0, Math.floor(books));
  while (left >= booksToNextLevel(level)) {
    left -= booksToNextLevel(level);
    level++;
  }
  const needed = booksToNextLevel(level);
  return { level, into: left, needed, remaining: needed - left };
}

// ---------- Cosmetics -------------------------------------------------------

export type Slot = "head" | "face" | "cheeks" | "neck" | "hand" | "aura" | "pal" | "back";
export const SLOT_LABELS: Record<Slot, string> = {
  head: "Hat",
  face: "Face",
  cheeks: "Cheeks",
  neck: "Neck",
  hand: "Held item",
  aura: "Glow",
  pal: "Little pal",
  back: "Back",
};

export type Cosmetic = { id: string; name: string; slot: Slot; genre: Genre | "any" };

/** Everyone starts with these, so they can be worn from day one. */
export const STARTER_ITEMS = ["glasses", "rosy_cheeks"];

export const COSMETICS: Cosmetic[] = [
  { id: "glasses", name: "Reading glasses", slot: "face", genre: "any" },
  { id: "rosy_cheeks", name: "Rosy cheeks", slot: "cheeks", genre: "any" },
  { id: "scarf", name: "Cozy scarf", slot: "neck", genre: "any" },
  { id: "bow_tie", name: "Bow tie", slot: "neck", genre: "classics" },
  { id: "daisy_chain", name: "Daisy chain", slot: "neck", genre: "romance" },
  { id: "wizard_hat", name: "Wizard hat", slot: "head", genre: "fantasy" },
  { id: "sword", name: "Tiny sword", slot: "hand", genre: "fantasy" },
  { id: "star_glow", name: "Star glow", slot: "aura", genre: "fantasy" },
  { id: "antennae", name: "Space antennae", slot: "head", genre: "scifi" },
  { id: "rocket", name: "Toy rocket", slot: "hand", genre: "scifi" },
  { id: "planet", name: "Pocket planet", slot: "pal", genre: "scifi" },
  { id: "detective_hat", name: "Detective cap", slot: "head", genre: "mystery" },
  { id: "magnifier", name: "Magnifying glass", slot: "hand", genre: "mystery" },
  { id: "flower_crown", name: "Flower crown", slot: "head", genre: "romance" },
  { id: "heart_glow", name: "Heart glow", slot: "aura", genre: "romance" },
  { id: "butterfly", name: "Butterfly friend", slot: "pal", genre: "romance" },
  { id: "lantern", name: "Spooky lantern", slot: "hand", genre: "horror" },
  { id: "bat", name: "Bat buddy", slot: "pal", genre: "horror" },
  { id: "moon_glow", name: "Moonlight", slot: "aura", genre: "horror" },
  { id: "grad_cap", name: "Graduation cap", slot: "head", genre: "history" },
  { id: "scroll", name: "Old scroll", slot: "hand", genre: "history" },
  { id: "explorer_hat", name: "Explorer hat", slot: "head", genre: "adventure" },
  { id: "compass", name: "Compass", slot: "hand", genre: "adventure" },
  { id: "top_hat", name: "Top hat", slot: "head", genre: "classics" },
  { id: "quill", name: "Feather quill", slot: "hand", genre: "classics" },
  { id: "bow", name: "Hair bow", slot: "head", genre: "any" },
  { id: "sparkle_glow", name: "Sparkles", slot: "aura", genre: "any" },
  { id: "bee", name: "Bumblebee pal", slot: "pal", genre: "any" },
  { id: "dragon", name: "Tiny dragon", slot: "pal", genre: "fantasy" },
  { id: "ghost", name: "Ghost friend", slot: "pal", genre: "horror" },
  { id: "crown", name: "Royal crown", slot: "head", genre: "any" },
  { id: "wings", name: "Fairy wings", slot: "back", genre: "fantasy" },
  { id: "twinkles", name: "Golden sparkles", slot: "aura", genre: "any" },
];

const BY_ID = new Map(COSMETICS.map((c) => [c.id, c]));
export function cosmetic(id: string): Cosmetic | undefined {
  return BY_ID.get(id);
}

/**
 * What each level offers, so your buddy grows from small touches to legendary.
 * When a level has more than three, the genres you read pick which three show up.
 * After level 10, anything you don't have yet can show up.
 */
export const LEVEL_PLAN: Record<number, { theme: string; items: string[] }> = {
  2: { theme: "A little touch", items: ["scarf", "bow_tie", "daisy_chain"] },
  3: { theme: "Something to hold", items: ["quill", "magnifier", "compass", "scroll", "lantern"] },
  4: { theme: "A first hat", items: ["bow", "flower_crown", "explorer_hat", "antennae", "grad_cap"] },
  5: { theme: "A little pal", items: ["bee", "butterfly", "bat", "planet"] },
  6: { theme: "A glow", items: ["sparkle_glow", "heart_glow", "moon_glow", "star_glow"] },
  7: { theme: "A bigger thing to hold", items: ["sword", "rocket", "lantern", "quill", "magnifier", "compass", "scroll"] },
  8: { theme: "A fancy hat", items: ["wizard_hat", "top_hat", "detective_hat", "grad_cap", "explorer_hat"] },
  9: { theme: "A rare pal", items: ["dragon", "ghost", "planet", "bat", "butterfly", "bee"] },
  10: { theme: "Legendary!", items: ["crown", "wings", "twinkles"] },
};

export function levelTheme(level: number): string {
  return LEVEL_PLAN[level]?.theme ?? "Anything you like";
}

/** A small, repeatable random number generator, so the same level always offers the same three picks. */
function seeded(seedText: string): () => number {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick up to `count` from a list, leaning toward the genres you read, at most two per genre. */
function pickByGenre(list: Cosmetic[], count: number, random: () => number, genreCounts: Partial<Record<Genre, number>>): Cosmetic[] {
  const total = Object.values(genreCounts).reduce((a, b) => a + (b ?? 0), 0) || 1;
  const scored = list
    .map((c) => ({ c, score: (c.genre === "any" ? 0.12 : (genreCounts[c.genre] ?? 0) / total) * 2 + random() }))
    .sort((a, b) => b.score - a.score);
  const picks: Cosmetic[] = [];
  const perGenre = new Map<string, number>();
  for (const { c } of scored) {
    if (picks.length === count) break;
    if ((perGenre.get(c.genre) ?? 0) >= 2) continue;
    picks.push(c);
    perGenre.set(c.genre, (perGenre.get(c.genre) ?? 0) + 1);
  }
  for (const { c } of scored) {
    if (picks.length === count) break;
    if (!picks.includes(c)) picks.push(c);
  }
  return picks;
}

/**
 * The three rewards offered at a level-up. Levels 2-10 follow LEVEL_PLAN; if
 * you already have some of a level's items, the gap is filled with other
 * things for the same body spot, then anything. Never offers what you have.
 */
export function rewardOptions(seed: string, level: number, genreCounts: Partial<Record<Genre, number>>, owned: Iterable<string>): Cosmetic[] {
  const have = new Set([...owned, ...STARTER_ITEMS]);
  const random = seeded(`${seed}:${level}`);
  const unowned = COSMETICS.filter((c) => !have.has(c.id));
  const plan = LEVEL_PLAN[level];
  if (!plan) return pickByGenre(unowned, 3, random, genreCounts);

  const planned = plan.items.map((id) => cosmetic(id)!).filter((c) => !have.has(c.id));
  const picks = pickByGenre(planned, 3, random, genreCounts);
  if (picks.length < 3) {
    const slots = new Set(plan.items.map((id) => cosmetic(id)!.slot));
    const sameSpot = unowned.filter((c) => slots.has(c.slot) && !picks.includes(c));
    picks.push(...pickByGenre(sameSpot, 3 - picks.length, random, genreCounts));
  }
  if (picks.length < 3) {
    picks.push(...pickByGenre(unowned.filter((c) => !picks.includes(c)), 3 - picks.length, random, genreCounts));
  }
  return picks;
}

/** Put on a cosmetic, taking off whatever was in the same slot. */
export function wear(equipped: string[], id: string): string[] {
  const slot = cosmetic(id)?.slot;
  if (!slot) return equipped;
  return [...equipped.filter((e) => cosmetic(e)?.slot !== slot), id];
}

export function takeOff(equipped: string[], id: string): string[] {
  return equipped.filter((e) => e !== id);
}

/** Count genres across the books on a shelf. */
export function countGenres(books: Array<{ genres: string[] | null }>): Partial<Record<Genre, number>> {
  const counts: Partial<Record<Genre, number>> = {};
  for (const b of books) for (const g of cleanGenres(b.genres)) counts[g] = (counts[g] ?? 0) + 1;
  return counts;
}

/** A soft color for a book spine, picked from the title so it stays the same. */
const SPINES = ["#C3AFFF", "#FFC9B0", "#AEE5C4", "#FFE08A", "#A9D6F5", "#F7B6C8", "#D9C7A8", "#B9B3F0"];
export function spineColor(text: string): string {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SPINES[h % SPINES.length];
}
