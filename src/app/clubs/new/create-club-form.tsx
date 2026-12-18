"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BookDetails, BookSearchResult } from "@/lib/openlibrary";
import { WEEKDAYS, buildSchedule, chapterLengths, formatDate, readingEstimate, todayLocal, weekdayOf, type SplitMode } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/client";
import { BookCover, Button, Card, Field, Notice, inputClass } from "@/components/ui";
import { confettiBurst } from "@/components/confetti";
import { DateField } from "@/components/date-field";
import { NumberPicker } from "@/components/number-picker";

type SplitChoice = "toc" | "chapters" | "pages";

function toInt(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : NaN;
}

export function CreateClubForm() {
  const router = useRouter();

  // Step 1: find the book
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BookSearchResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [loadingWork, setLoadingWork] = useState<string | null>(null);
  const [book, setBook] = useState<BookDetails | null>(null);
  const [manual, setManual] = useState(false);

  // Step 2: how to split
  const [split, setSplit] = useState<SplitChoice>("chapters");
  const [chapterCount, setChapterCount] = useState("");
  const [pageCount, setPageCount] = useState("");
  const [balance, setBalance] = useState(false); // end meetings at chapter breaks, even page counts
  const [typedStarts, setTypedStarts] = useState<string[]>([]); // "Chapter N starts on page…"

  // Step 3: club and dates
  const [name, setName] = useState("");
  const [meetings, setMeetings] = useState("4");
  const [startDate, setStartDate] = useState("");
  const [weeks, setWeeks] = useState("4");
  const [weekday, setWeekday] = useState("3");

  // Default the start date to today (in your time zone), once the page is open.
  useEffect(() => {
    const today = todayLocal();
    /* eslint-disable react-hooks/set-state-in-effect -- one-time default in the browser */
    setStartDate(today);
    setWeekday(String(weekdayOf(today)));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Confetti the first time each choice is made (not on later changes).
  const celebrated = useRef(new Set<string>());
  function celebrate(key: string, origin: HTMLElement | null) {
    if (celebrated.current.has(key)) return;
    celebrated.current.add(key);
    confettiBurst(origin);
  }

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  function chooseBook(details: BookDetails) {
    setBook(details);
    setResults(null);
    setSplit(details.chapters.length >= 2 ? "toc" : "chapters");
    setChapterCount("");
    setPageCount(details.pages ? String(details.pages) : "");
    setName((n) => n || `${details.title} Club`.slice(0, 80));
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    setResults(null);
    try {
      const res = await fetch(`/api/books?q=${encodeURIComponent(query.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Search failed.");
      if (json.book) chooseBook(json.book);
      else setResults(json.results);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function pickResult(r: BookSearchResult) {
    setLoadingWork(r.workKey);
    setSearchError(null);
    try {
      const res = await fetch(`/api/books?work=${r.workKey}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Couldn't load that book.");
      const details: BookDetails = json.book;
      chooseBook({
        ...details,
        title: r.title || details.title,
        author: details.author ?? r.author,
        coverUrl: details.coverUrl ?? r.coverUrl,
        pages: details.pages ?? r.pages,
      });
    } catch {
      // Still usable without the extra details.
      chooseBook({ workKey: r.workKey, editionKey: null, title: r.title, author: r.author, coverUrl: r.coverUrl, pages: r.pages, chapters: [], chapterStartPages: null });
    } finally {
      setLoadingWork(null);
    }
  }

  function startManual() {
    setManual(true);
    setResults(null);
    chooseBook({ workKey: null, editionKey: null, title: query.trim(), author: null, coverUrl: null, pages: null, chapters: [], chapterStartPages: null });
    setName("");
  }

  const mode: SplitMode = split === "pages" ? "pages" : "chapters";
  const total = split === "toc" ? (book?.chapters.length ?? 0) : split === "pages" ? toInt(pageCount) : toInt(chapterCount);
  const totalPages = toInt(pageCount) > 0 ? toInt(pageCount) : null;

  // Where each chapter starts: from Open Library when it knows, otherwise typed in.
  const knownStarts = split === "toc" ? (book?.chapterStartPages ?? null) : null;
  const chapterCountForStarts = split === "pages" ? 0 : total > 0 && total <= 300 ? total : 0;
  const typedNumbers = Array.from({ length: chapterCountForStarts }, (_, i) =>
    i === 0 && !typedStarts[0] ? 1 : toInt(typedStarts[i] ?? ""),
  );
  const startsForBalance = knownStarts ?? (typedNumbers.every((n) => n > 0) ? typedNumbers : null);
  const balanceOn = balance && split !== "pages";
  const balanceReady = balanceOn && (chapterLengths(startsForBalance, totalPages)?.length ?? 0) === total;
  const balanceProblem = !balanceOn || balanceReady
    ? null
    : !totalPages
      ? "Add how many pages the book has above."
      : !startsForBalance
        ? "Fill in the page where each chapter starts."
        : "The chapter start pages need to go up in order and stay within the book's page count.";

  const schedule = useMemo(() => {
    if (!book) return null;
    return buildSchedule({
      startDate,
      weeks: toInt(weeks),
      weekday: toInt(weekday),
      meetings: toInt(meetings),
      mode,
      total,
      totalPages,
      // Chapter start pages only fit the chapter list they came from.
      chapterStartPages: balanceOn ? startsForBalance : split === "toc" ? book.chapterStartPages : null,
      balanceByPages: balanceOn,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startsForBalance is derived from typedStarts
  }, [book, startDate, weeks, weekday, meetings, mode, total, totalPages, split, balanceOn, typedStarts]);

  async function create() {
    if (!book || !schedule?.ok) return;
    if (!book.title.trim()) return setCreateError("Give the book a title.");
    if (!name.trim()) return setCreateError("Give your club a name.");
    setCreating(true);
    setCreateError(null);
    const { data, error } = await createClient().rpc("create_club", {
      p_name: name.trim(),
      p_book_title: book.title.trim(),
      p_book_author: book.author?.trim() || null,
      p_cover_url: book.coverUrl,
      p_ol_work_key: book.workKey,
      p_ol_edition_key: book.editionKey,
      p_page_count: totalPages,
      p_split_mode: mode,
      p_unit_total: total,
      p_chapter_names: [], // chapter titles aren't stored: they can spoil the book
      p_start_date: startDate,
      p_weeks: toInt(weeks),
      p_weekday: toInt(weekday),
      p_meetings: schedule.meetings.map((m) => ({
        number: m.number,
        meet_date: m.date,
        reading: m.reading,
        detail: null,
        pages: m.pages,
      })),
    });
    if (error) {
      setCreating(false);
      return setCreateError(error.message);
    }
    router.push(`/clubs/${data}`);
  }

  return (
    <div className="space-y-5">
      {/* STEP 1 — the book */}
      <Card>
        <h2 className="mb-3 text-xl font-semibold">1. Find your book</h2>
        {book ? (
          <div className="space-y-3">
            <div className="flex gap-4">
              <BookCover src={book.coverUrl} title={book.title} size="lg" />
              <div className="min-w-0 flex-1 space-y-2">
                {manual ? (
                  <>
                    <input className={inputClass} placeholder="Book title" value={book.title} aria-label="Book title"
                      onChange={(e) => setBook({ ...book, title: e.target.value })} />
                    <input className={inputClass} placeholder="Author (optional)" value={book.author ?? ""} aria-label="Author"
                      onChange={(e) => setBook({ ...book, author: e.target.value })} />
                  </>
                ) : (
                  <>
                    <p className="font-heading text-lg font-semibold leading-tight">{book.title}</p>
                    {book.author && <p className="text-sm text-ink-soft">{book.author}</p>}
                    <p className="text-sm text-ink-soft">
                      {book.pages ? `${book.pages} pages` : "Page count unknown"}
                      {book.chapters.length >= 2 ? ` · ${book.chapters.length} chapters listed` : " · no chapter list"}
                    </p>
                  </>
                )}
              </div>
            </div>
            <Button variant="ghost" onClick={() => { setBook(null); setManual(false); }}>
              Choose a different book
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <form onSubmit={search} className="flex gap-2">
              <label htmlFor="book-q" className="sr-only">Title or ISBN</label>
              <input id="book-q" className={inputClass} placeholder="Title or ISBN" value={query}
                onChange={(e) => setQuery(e.target.value)} enterKeyHint="search" />
              <Button type="submit" disabled={searching || query.trim().length < 2}>
                {searching ? "…" : "Search"}
              </Button>
            </form>
            {searchError && <Notice tone="error">{searchError}</Notice>}
            {results && results.length === 0 && <Notice tone="warn">No books found. Try another spelling or the ISBN.</Notice>}
            {results && results.length > 0 && (
              <ul className="divide-y divide-lavender">
                {results.map((r) => (
                  <li key={r.workKey}>
                    <button type="button" onClick={() => pickResult(r)} disabled={loadingWork !== null}
                      className="flex min-h-11 w-full items-center gap-3 rounded-2xl py-2 text-left hover:bg-lavender-soft disabled:opacity-60">
                      <BookCover src={r.coverUrl} title={r.title} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{r.title}</span>
                        <span className="block truncate text-sm text-ink-soft">
                          {[r.author, r.year, r.pages ? `${r.pages} pages` : null].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="text-sm font-bold text-plum">{loadingWork === r.workKey ? "Loading…" : "Pick"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={startManual} className="min-h-11 text-sm font-bold text-plum underline-offset-4 hover:underline">
              Can&apos;t find it? Type the book in yourself
            </button>
          </div>
        )}
      </Card>

      {book && (
        <>
          {/* STEP 2 — how to split the reading */}
          <Card>
            <h2 className="mb-3 text-xl font-semibold">2. Split the reading by…</h2>
            <div className="space-y-2" role="radiogroup" aria-label="How to split the reading">
              {book.chapters.length >= 2 && (
                <Choice checked={split === "toc"} onSelect={() => setSplit("toc")}
                  title={`The ${book.chapters.length} chapters in the book`}
                  sub="Titles hidden, so no spoilers" />
              )}
              <Choice checked={split === "chapters"} onSelect={() => setSplit("chapters")}
                title={book.chapters.length >= 2 ? "A different number of chapters" : "Number of chapters"}
                sub={book.chapters.length >= 2 ? "If the list above looks wrong" : "We don't know this book's chapters, so tell us how many"} />
              <Choice checked={split === "pages"} onSelect={() => setSplit("pages")} title="Pages" sub="Split the page count evenly" />
            </div>
            <div className="mt-4 space-y-4">
              {split === "chapters" && (
                <Field label="How many chapters?">
                  <input type="number" inputMode="numeric" min={1} className={inputClass} value={chapterCount}
                    placeholder="e.g. 24" onChange={(e) => setChapterCount(e.target.value)} />
                </Field>
              )}
              <Field
                label={split === "pages" ? "How many pages?" : "How many pages? (optional)"}
                hint={
                  split === "pages"
                    ? book.pages ? "From Open Library. Change it to match your copy." : undefined
                    : "Used to show pages and reading time for each meeting." +
                      (book.pages ? " From Open Library. Change it to match your copy." : "")
                }
              >
                <input type="number" inputMode="numeric" min={1} className={inputClass} value={pageCount}
                  placeholder="e.g. 320" onChange={(e) => setPageCount(e.target.value)} />
              </Field>

              {split !== "pages" && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={balance}
                  onClick={(e) => {
                    const next = !balance;
                    setBalance(next);
                    if (next) celebrate("balance", e.currentTarget);
                  }}
                  className={`flex min-h-11 w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${
                    balance ? "border-plum bg-lavender-soft" : "border-lavender bg-white"
                  }`}
                >
                  <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold ${
                    balance ? "border-plum bg-plum text-white" : "border-ink-soft/40 bg-white"
                  }`}>
                    {balance ? "✓" : ""}
                  </span>
                  <span>
                    <span className="block font-bold">⚖️ Even out the pages</span>
                    <span className="block text-sm text-ink-soft">
                      Every meeting still ends at the end of a chapter, but page counts are as close as possible.
                    </span>
                  </span>
                </button>
              )}

              {balanceOn && knownStarts && (
                <p className="text-sm text-ink-soft">Using the chapter page numbers from Open Library.</p>
              )}

              {balanceOn && !knownStarts && chapterCountForStarts >= 2 && (
                <div className="rounded-2xl bg-peach-soft p-3">
                  <p className="mb-2 text-sm font-bold">Where does each chapter start?</p>
                  <p className="mb-3 text-xs text-ink-soft">
                    Check the contents page of your copy. Just page numbers, no titles, so no spoilers.
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: chapterCountForStarts }, (_, i) => (
                      <label key={i} className="block">
                        <span className="block text-xs font-bold text-ink-soft">Ch. {i + 1}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          aria-label={`Chapter ${i + 1} starts on page`}
                          placeholder={i === 0 ? "1" : "page"}
                          value={typedStarts[i] ?? ""}
                          onChange={(e) =>
                            setTypedStarts((prev) => {
                              const next = [...prev];
                              next[i] = e.target.value;
                              return next;
                            })
                          }
                          className={`${inputClass} px-3 text-center`}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {balanceOn && !knownStarts && total > 300 && (
                <Notice tone="warn">That&apos;s a lot of chapters! Evening out pages works for books with up to 300.</Notice>
              )}
            </div>
          </Card>

          {/* STEP 3 — club and dates */}
          <Card>
            <h2 className="mb-3 text-xl font-semibold">3. Plan the meetings</h2>
            <div className="space-y-4">
              <Field label="Club name">
                <input className={inputClass} value={name} maxLength={80} placeholder="Cozy Readers"
                  onChange={(e) => setName(e.target.value)} />
              </Field>
              <div className="grid grid-cols-2 items-start gap-3">
                <NumberPicker label="Meetings" value={meetings} max={100} unit={["meeting", "meetings"]}
                  onChange={(v, origin) => { setMeetings(v); celebrate("meetings", origin); }} />
                <NumberPicker label="Weeks to finish" value={weeks} max={104} unit={["week", "weeks"]}
                  onChange={(v, origin) => { setWeeks(v); celebrate("weeks", origin); }} />
              </div>
              <DateField label="Start date" value={startDate}
                onChange={(v, origin) => { setStartDate(v); if (v) celebrate("date", origin); }} />
              <Field label="We meet on">
                <select className={inputClass} value={weekday}
                  onChange={(e) => { setWeekday(e.target.value); celebrate("weekday", e.target); }}>
                  {WEEKDAYS.map((d, i) => (
                    <option key={d} value={i}>{d}s</option>
                  ))}
                </select>
              </Field>
            </div>
          </Card>

          {/* PREVIEW */}
          <Card className="bg-lavender-soft">
            <h2 className="mb-3 text-xl font-semibold">Your schedule</h2>
            {schedule && !schedule.ok && <Notice tone="warn">{schedule.error}</Notice>}
            {schedule?.ok && balanceProblem && (
              <div className="mb-3">
                <Notice tone="warn">To even out the pages: {balanceProblem} Until then, chapters are shared out evenly.</Notice>
              </div>
            )}
            {schedule?.ok && (
              <ol className="space-y-2">
                {schedule.meetings.map((m) => (
                  <li key={m.number} className="rounded-2xl bg-white px-4 py-3">
                    <p className="font-bold">
                      Meeting {m.number}, {formatDate(m.date)}: <span className="font-normal">{m.reading}</span>
                    </p>
                    {m.pages && <p className="text-sm text-ink-soft">{readingEstimate(m.pages, mode === "pages" || balanceReady)}</p>}
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-xs text-ink-soft">
              Reading times assume about 40 pages an hour. You can change any meeting&apos;s date or reading later.
            </p>
          </Card>

          {createError && <Notice tone="error">{createError}</Notice>}
          <Button className="w-full" onClick={create} disabled={creating || !schedule?.ok}>
            {creating ? "Creating…" : "Create club"}
          </Button>
        </>
      )}
    </div>
  );
}

function Choice({ checked, onSelect, title, sub }: { checked: boolean; onSelect: () => void; title: string; sub?: string }) {
  return (
    <button type="button" role="radio" aria-checked={checked} onClick={onSelect}
      className={`flex min-h-11 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${
        checked ? "border-plum bg-lavender-soft" : "border-lavender bg-white"
      }`}>
      <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${checked ? "border-plum" : "border-ink-soft/40"}`}>
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-plum" />}
      </span>
      <span className="min-w-0">
        <span className="block font-bold">{title}</span>
        {sub && <span className="block truncate text-sm text-ink-soft">{sub}</span>}
      </span>
    </button>
  );
}
