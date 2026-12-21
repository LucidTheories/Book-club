"use client";
// "Feed your buddy a book": find a book you've read on Open Library and add it to your bookcase.
import { useState } from "react";
import type { BookSearchResult } from "@/lib/openlibrary";
import { cleanGenres } from "@/lib/buddy";
import { createClient } from "@/lib/supabase/client";
import { BookCover, Button, Field, Notice, inputClass } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { Stars } from "./stars";

export function AddBookSheet({
  buddyName,
  onClose,
  onFed,
}: {
  buddyName: string;
  onClose: () => void;
  onFed: (title: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BookSearchResult[] | null>(null);
  const [picked, setPicked] = useState<BookSearchResult | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setError(null);
    setResults(null);
    try {
      const res = await fetch(`/api/books?q=${encodeURIComponent(query.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Search failed.");
      if (json.book) {
        const b = json.book;
        setPicked({ workKey: b.workKey ?? "", title: b.title, author: b.author, coverUrl: b.coverUrl, pages: b.pages, year: null });
      } else setResults(json.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function feed() {
    if (!picked) return;
    setSaving(true);
    setError(null);
    // Genres decide which rewards show up. If the lookup fails, we try again later.
    let genres: string[] | null = null;
    if (/^OL\d+W$/.test(picked.workKey)) {
      try {
        const res = await fetch(`/api/books?genres=${picked.workKey}`);
        if (res.ok) genres = cleanGenres((await res.json()).genres);
      } catch {
        genres = null;
      }
    } else {
      genres = [];
    }
    const { error } = await createClient()
      .from("shelf_books")
      .insert({
        title: picked.title.slice(0, 300),
        author: picked.author?.slice(0, 200) ?? null,
        cover_url: picked.coverUrl,
        ol_work_key: /^OL\d+W$/.test(picked.workKey) ? picked.workKey : null,
        pages: picked.pages && picked.pages > 0 && picked.pages <= 100000 ? picked.pages : null,
        genres,
        rating,
        review: review.trim() || null,
      });
    setSaving(false);
    if (error) {
      if (error.code === "23505") setError(`${picked.title} is already on your bookcase.`);
      else if (/a lot of books/i.test(error.message)) setError(error.message);
      else setError("We couldn't add that book. Please try again.");
      return;
    }
    onFed(picked.title);
  }

  return (
    <Sheet title={`Feed ${buddyName} a book`} onClose={onClose}>
      {!picked ? (
        <div className="space-y-3">
          <p className="text-sm text-ink-soft">Search for a book you&apos;ve finished. Books from your clubs are added for you when you tick the last reading.</p>
          <form onSubmit={search} className="flex gap-2">
            <input
              className={inputClass}
              value={query}
              autoFocus
              placeholder="Title, author or ISBN"
              aria-label="Search for a book"
              onChange={(e) => setQuery(e.target.value)}
            />
            <Button type="submit" disabled={searching || query.trim().length < 2}>
              {searching ? "…" : "Search"}
            </Button>
          </form>
          {error && <Notice tone="error">{error}</Notice>}
          {results && results.length === 0 && <Notice>No books found. Try fewer words, or the author&apos;s name.</Notice>}
          {results && results.length > 0 && (
            <ul className="space-y-2">
              {results.map((r) => (
                <li key={r.workKey}>
                  <button
                    type="button"
                    onClick={() => setPicked(r)}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left shadow-soft active:scale-[0.99]"
                  >
                    <BookCover src={r.coverUrl} title={r.title} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{r.title}</span>
                      <span className="block truncate text-sm text-ink-soft">
                        {[r.author, r.year].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
            <BookCover src={picked.coverUrl} title={picked.title} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{picked.title}</p>
              {picked.author && <p className="truncate text-sm text-ink-soft">{picked.author}</p>}
            </div>
            <button type="button" onClick={() => setPicked(null)} className="min-h-11 rounded-full px-3 text-sm font-bold text-plum hover:bg-lavender-soft">
              Change
            </button>
          </div>
          <div>
            <p className="mb-1 text-sm font-bold">How did you like it? (optional)</p>
            <Stars value={rating} onChange={setRating} />
          </div>
          <Field label="Your review (optional)" hint="Clubmates can read this. Keep spoilers out!">
            <textarea className={`${inputClass} min-h-24`} value={review} maxLength={2000} onChange={(e) => setReview(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button className="w-full" onClick={feed} disabled={saving}>
            {saving ? "Munching…" : `Feed it to ${buddyName} 🍪`}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
