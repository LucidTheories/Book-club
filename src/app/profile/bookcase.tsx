"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GENRE_LABELS, cleanGenres, spineColor } from "@/lib/buddy";
import { formatDate } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/client";
import { BookCover, Button, Field, Notice, inputClass } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { Stars } from "./stars";
import type { ShelfBook } from "./data";

const ROW = 128; // spine area (116) + shelf board (12)

/** A wooden bookcase. Each spine is a book you've read; tap one to open it. */
export function Bookcase({
  books,
  notes,
  editable,
  ownerName,
  heading = true,
}: {
  books: ShelfBook[];
  notes: Record<string, string>;
  editable: boolean;
  ownerName: string;
  heading?: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = books.find((b) => b.id === openId) ?? null;

  return (
    <section aria-label={editable ? "Your bookcase" : `${ownerName}'s bookcase`}>
      <div className="mb-2 flex items-baseline justify-between">
        {heading ? <h2 className="text-xl font-semibold">{editable ? "My bookcase" : "Bookcase"}</h2> : <span />}
        <span className="text-sm font-bold text-ink-soft">
          {books.length} {books.length === 1 ? "book" : "books"}
        </span>
      </div>
      <div className="rounded-3xl bg-[#B97F55] p-3 shadow-soft">
        <div
          className="relative rounded-2xl bg-[#7A4E33] px-2"
          style={{
            minHeight: ROW * 2,
            backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${ROW - 12}px, #D29A6C ${ROW - 12}px ${ROW - 4}px, #B97F55 ${ROW - 4}px ${ROW}px)`,
          }}
        >
          {books.length === 0 && (
            <p className="absolute inset-x-4 top-10 rounded-2xl bg-cream/95 p-3 text-center text-sm">
              {editable ? "Empty for now! Feed your buddy a book and it lands here." : "No books here yet."}
            </p>
          )}
          <ul className="flex flex-wrap gap-x-1">
            {books.map((b) => (
              <li key={b.id} className="flex items-end" style={{ height: ROW, paddingBottom: 12 }}>
                <Spine book={b} onOpen={() => setOpenId(b.id)} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      {open && (
        <BookSheet
          key={open.id}
          book={open}
          note={notes[open.id] ?? ""}
          editable={editable}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}

function Spine({ book, onOpen }: { book: ShelfBook; onOpen: () => void }) {
  let h = 0;
  for (const ch of book.id) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  const height = 92 + (h % 24);
  const width = book.pages ? Math.min(52, Math.max(40, 36 + Math.round(book.pages / 60))) : 44;
  const color = spineColor(book.title);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${book.title}${book.author ? ` by ${book.author}` : ""}`}
      className="relative flex flex-col items-center overflow-hidden rounded-t-md rounded-b-sm py-2 shadow-[1.5px_2px_2px_rgba(59,47,85,0.35)] transition hover:-translate-y-1 active:-translate-y-1"
      style={{ height, width, background: color }}
    >
      <span aria-hidden className="absolute inset-x-0 top-2 h-1.5 bg-white/45" />
      <span aria-hidden className="absolute inset-x-0 bottom-2 h-1.5 bg-white/45" />
      <span
        className="mt-3.5 max-h-[calc(100%-30px)] overflow-hidden text-ellipsis whitespace-nowrap font-heading text-[11px] font-semibold leading-none text-ink/85"
        style={{ writingMode: "vertical-rl" }}
      >
        {book.title}
      </span>
      {book.club_id && (
        <span aria-hidden className="absolute bottom-4 text-[10px]">
          ⭐
        </span>
      )}
    </button>
  );
}

function BookSheet({ book, note, editable, onClose }: { book: ShelfBook; note: string; editable: boolean; onClose: () => void }) {
  const router = useRouter();
  const [rating, setRating] = useState(book.rating);
  const [review, setReview] = useState(book.review ?? "");
  const [notes, setNotes] = useState(note);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const genres = cleanGenres(book.genres);

  function flash(msg: string) {
    setSaved(msg);
    setTimeout(() => setSaved(null), 1800);
  }

  async function saveBook(changes: { rating?: number | null; review?: string | null }) {
    setError(null);
    const { error } = await createClient().from("shelf_books").update(changes).eq("id", book.id);
    if (error) setError("Couldn't save. Please try again.");
    else {
      flash("Saved ✓");
      router.refresh();
    }
  }

  async function saveNotes() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const body = notes.trim();
    const { error } = body
      ? await supabase.from("shelf_notes").upsert({ book_id: book.id, body }, { onConflict: "book_id" })
      : await supabase.from("shelf_notes").delete().eq("book_id", book.id);
    setBusy(false);
    if (error) setError("Couldn't save your notes. Please try again.");
    else {
      flash("Notes saved ✓");
      router.refresh();
    }
  }

  async function remove() {
    setBusy(true);
    const { error } = await createClient().from("shelf_books").delete().eq("id", book.id);
    setBusy(false);
    if (error) {
      setError("Couldn't remove it. Please try again.");
      return;
    }
    onClose();
    router.refresh();
  }

  return (
    <Sheet title={book.title} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex gap-4">
          <BookCover src={book.cover_url} title={book.title} size="lg" />
          <div className="min-w-0 space-y-1.5 text-sm">
            {book.author && <p className="font-bold">{book.author}</p>}
            <p className="text-ink-soft">Finished {formatDate(book.finished_on)}</p>
            {book.pages && <p className="text-ink-soft">{book.pages} pages</p>}
            {book.club_id && <p className="inline-block rounded-full bg-peach px-2 py-0.5 text-xs font-bold">⭐ Club read</p>}
            {genres.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {genres.map((g) => (
                  <span key={g} className="rounded-full bg-lavender px-2 py-0.5 text-xs font-bold text-plum">
                    {GENRE_LABELS[g]}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {editable ? (
          <>
            <div>
              <p className="mb-1 text-sm font-bold">Your rating</p>
              <Stars
                value={rating}
                onChange={(v) => {
                  setRating(v);
                  saveBook({ rating: v });
                }}
              />
            </div>
            <Field label="Your review" hint="Clubmates can read this. Keep spoilers out!">
              <textarea className={`${inputClass} min-h-24`} value={review} maxLength={2000} onChange={(e) => setReview(e.target.value)} />
            </Field>
            <Button variant="soft" className="w-full" onClick={() => saveBook({ review: review.trim() || null })}>
              Save review
            </Button>
            <Field label="🔒 Private notes" hint="Only you can see these. Spoilers welcome here.">
              <textarea className={`${inputClass} min-h-28 bg-[#FFFDF5]`} value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <Button variant="soft" className="w-full" onClick={saveNotes} disabled={busy}>
              Save notes
            </Button>
            {saved && <Notice tone="success">{saved}</Notice>}
            {error && <Notice tone="error">{error}</Notice>}
            {!confirmRemove ? (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                className="min-h-11 w-full rounded-full text-sm font-bold text-ink-soft hover:bg-lavender-soft"
              >
                Remove from bookcase
              </button>
            ) : (
              <div className="space-y-2 rounded-2xl bg-white p-3">
                <p className="text-sm">Take this book off your bookcase? Your notes on it go too. Rewards you&apos;ve already picked stay.</p>
                <div className="flex gap-2">
                  <Button variant="soft" className="flex-1" onClick={() => setConfirmRemove(false)}>
                    Keep it
                  </Button>
                  <Button variant="danger" className="flex-1" onClick={remove} disabled={busy}>
                    Remove
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            <Stars value={book.rating} />
            {book.review ? (
              <blockquote className="rounded-2xl bg-white p-3 text-sm shadow-soft">{book.review}</blockquote>
            ) : (
              <p className="text-sm text-ink-soft">No review yet.</p>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
