// Talking to the free Open Library API (https://openlibrary.org/developers/api).
// The parse* functions are pure so they can be tested with saved sample data.
import { genresFromSubjects, type Genre } from "./buddy";

const OL = "https://openlibrary.org";
const HEADERS = { "User-Agent": "BookwormBuddies/1.0", Accept: "application/json" };

export type BookSearchResult = {
  workKey: string; // e.g. "OL45804W"
  title: string;
  author: string | null;
  coverUrl: string | null;
  pages: number | null;
  year: number | null;
};

export type BookDetails = {
  workKey: string | null;
  editionKey: string | null;
  title: string;
  author: string | null;
  coverUrl: string | null;
  pages: number | null;
  chapters: string[]; // empty when Open Library has no usable table of contents
  chapterStartPages: number[] | null; // page each chapter starts on, when the list has them
};

type TocEntry = { level?: number; label?: string; title?: string; pagenum?: string } | string;

type Edition = {
  key?: string;
  title?: string;
  subtitle?: string;
  authors?: Array<{ key: string }>;
  covers?: number[];
  number_of_pages?: number;
  table_of_contents?: TocEntry[];
  works?: Array<{ key: string }>;
};

export function coverUrl(coverId: number | null | undefined, size: "S" | "M" | "L" = "M"): string | null {
  return coverId && coverId > 0 ? `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg` : null;
}

export function lastKeyPart(key: string | undefined | null): string | null {
  if (!key) return null;
  const part = key.split("/").filter(Boolean).pop();
  return part ?? null;
}

/** Digits (and a final X) only, if it looks like an ISBN-10 or ISBN-13. */
export function normalizeIsbn(input: string): string | null {
  const cleaned = input.replace(/[\s-]/g, "").toUpperCase();
  return /^(\d{9}[\dX]|\d{13})$/.test(cleaned) ? cleaned : null;
}

// Front and back matter that shouldn't count as a chapter.
const NOT_A_CHAPTER =
  /^(contents|table of contents|copyright|dedication|epigraph|title page|half title|acknowledg(e)?ments?|about the authors?|also by|index|notes|bibliography|further reading|glossary|credits|praise for|cover|map|maps|illustrations|list of illustrations)\b/i;

/**
 * Turn Open Library's table_of_contents into a flat list of chapter names.
 * Some books nest chapters under "Part One" etc.; we keep the level with the
 * most entries, which is nearly always the chapters.
 */
export type TocChapter = { name: string; page: number | null };

/**
 * Turn Open Library's table_of_contents into a flat list of chapters (name + start
 * page when listed). Some books nest chapters under "Part One" etc.; we keep the
 * level with the most entries, which is nearly always the chapters.
 */
export function parseTocChapters(toc: TocEntry[] | undefined | null): TocChapter[] {
  if (!Array.isArray(toc)) return [];
  const entries = toc
    .map((e) => {
      if (typeof e === "string") return { level: 0, name: e.trim(), page: null as number | null };
      const title = (e.title ?? "").trim();
      const label = (e.label ?? "").trim();
      const page = /^\d+$/.test((e.pagenum ?? "").trim()) ? Number(e.pagenum) : null;
      return { level: typeof e.level === "number" ? e.level : 0, name: title || label, page };
    })
    .filter((e) => e.name && !NOT_A_CHAPTER.test(e.name));

  if (entries.length === 0) return [];

  const counts = new Map<number, number>();
  for (const e of entries) counts.set(e.level, (counts.get(e.level) ?? 0) + 1);
  let bestLevel = entries[0].level;
  for (const [level, count] of counts) {
    if (count > (counts.get(bestLevel) ?? 0)) bestLevel = level;
  }
  const chapters = entries
    .filter((e) => e.level === bestLevel)
    .map((e) => ({ name: e.name.slice(0, 200), page: e.page }));
  // A single entry isn't a useful chapter list.
  return chapters.length >= 2 ? chapters : [];
}

export function parseToc(toc: TocEntry[] | undefined | null): string[] {
  return parseTocChapters(toc).map((c) => c.name);
}

/** Start pages, only if every chapter has one and they go up in order. */
export function usableStartPages(chapters: TocChapter[], totalPages: number | null): number[] | null {
  if (chapters.length < 2) return null;
  const pages = chapters.map((c) => c.page);
  if (pages.some((p) => p === null || p < 1)) return null;
  const nums = pages as number[];
  for (let i = 1; i < nums.length; i++) if (nums[i] <= nums[i - 1]) return null;
  if (totalPages && nums[nums.length - 1] > totalPages) return null;
  return nums;
}

type SearchDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  first_publish_year?: number;
};

export function parseSearch(json: { docs?: SearchDoc[] }): BookSearchResult[] {
  return (json.docs ?? [])
    .filter((d) => d.key && d.title)
    .map((d) => ({
      workKey: lastKeyPart(d.key)!,
      title: d.title!,
      author: d.author_name?.[0] ?? null,
      coverUrl: coverUrl(d.cover_i),
      pages: d.number_of_pages_median ?? null,
      year: d.first_publish_year ?? null,
    }));
}

/** From a work's editions, pick the best: one with a chapter list, else one with a page count. */
export function pickBestEdition(editions: Edition[]): Edition | null {
  if (editions.length === 0) return null;
  const withToc = editions
    .map((e) => ({ e, n: parseToc(e.table_of_contents).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  if (withToc.length > 0) return withToc[0].e;
  return editions.find((e) => e.number_of_pages) ?? editions[0];
}

export function editionToDetails(edition: Edition, fallback: Partial<BookDetails> = {}): BookDetails {
  const toc = parseTocChapters(edition.table_of_contents);
  const pages = edition.number_of_pages ?? fallback.pages ?? null;
  return {
    workKey: lastKeyPart(edition.works?.[0]?.key) ?? fallback.workKey ?? null,
    editionKey: lastKeyPart(edition.key),
    title: fallback.title ?? edition.title ?? "Untitled",
    author: fallback.author ?? null,
    coverUrl: coverUrl(edition.covers?.[0]) ?? fallback.coverUrl ?? null,
    pages,
    chapters: toc.map((c) => c.name),
    chapterStartPages: usableStartPages(toc, edition.number_of_pages ?? null),
  };
}

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10000), redirect: "follow" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
  return (await res.json()) as T;
}

async function authorName(key: string | undefined): Promise<string | null> {
  if (!key) return null;
  const author = await getJson<{ name?: string; personal_name?: string }>(`${OL}${key}.json`);
  return author?.name ?? author?.personal_name ?? null;
}

export async function searchBooks(query: string): Promise<BookSearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    limit: "8",
    fields: "key,title,author_name,cover_i,number_of_pages_median,first_publish_year",
  });
  const json = await getJson<{ docs?: SearchDoc[] }>(`${OL}/search.json?${params}`);
  return json ? parseSearch(json) : [];
}

export async function bookByIsbn(isbn: string): Promise<BookDetails | null> {
  const edition = await getJson<Edition>(`${OL}/isbn/${isbn}.json`);
  if (!edition) return null;
  let author = await authorName(edition.authors?.[0]?.key);
  let details = editionToDetails(edition, { author });

  // This printing has no chapter list? Another edition of the same book might.
  const workKey = details.workKey;
  if (details.chapters.length === 0 && workKey) {
    const fromWork = await bookByWork(workKey).catch(() => null);
    if (fromWork && fromWork.chapters.length > 0) {
      author = author ?? fromWork.author;
      // Use that edition's pages too, so chapter page numbers match the page count.
      details = {
        ...details,
        author,
        chapters: fromWork.chapters,
        chapterStartPages: fromWork.chapterStartPages,
        pages: fromWork.pages ?? details.pages,
      };
    }
  }
  return details;
}

export async function bookByWork(workKey: string): Promise<BookDetails | null> {
  const work = await getJson<{ title?: string; covers?: number[]; authors?: Array<{ author?: { key: string } }> }>(
    `${OL}/works/${workKey}.json`,
  );
  if (!work) return null;
  const [editions, author] = await Promise.all([
    getJson<{ entries?: Edition[] }>(`${OL}/works/${workKey}/editions.json?limit=50`),
    authorName(work.authors?.[0]?.author?.key),
  ]);
  const best = pickBestEdition(editions?.entries ?? []);
  const fallback = { workKey, title: work.title, author, coverUrl: coverUrl(work.covers?.[0]) };
  if (!best) {
    return { ...fallback, title: work.title ?? "Untitled", editionKey: null, pages: null, chapters: [], chapterStartPages: null };
  }
  return editionToDetails(best, fallback);
}

/** Our genres for a book, from the subjects Open Library lists for it. */
export async function bookGenres(workKey: string): Promise<Genre[]> {
  const work = await getJson<{ subjects?: unknown }>(`${OL}/works/${workKey}.json`);
  return genresFromSubjects(work?.subjects);
}
