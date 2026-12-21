import type { createClient } from "@/lib/supabase/server";
import { isBuddyKind, type BuddyKind } from "@/lib/buddy";
import { bookGenres } from "@/lib/openlibrary";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type Buddy = { kind: BuddyKind; name: string; equipped: string[] };
export type Unlock = { level: number; cosmetic: string };
export type ShelfBook = {
  id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  ol_work_key: string | null;
  pages: number | null;
  genres: string[] | null;
  rating: number | null;
  review: string | null;
  finished_on: string;
  club_id: string | null;
  created_at: string;
};

export type ShelfData = {
  name: string | null;
  buddy: Buddy | null;
  unlocks: Unlock[];
  books: ShelfBook[];
  notes: Record<string, string>; // only ever filled in for your own shelf
};

/** Everything on someone's profile that you're allowed to see (the database decides). */
export async function loadShelf(supabase: Supabase, userId: string, own: boolean): Promise<ShelfData> {
  const [{ data: profile }, { data: buddy }, { data: unlocks }, { data: books }, notesResult] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.from("buddies").select("kind, name, equipped").eq("user_id", userId).maybeSingle(),
    supabase.from("buddy_unlocks").select("level, cosmetic").eq("user_id", userId).order("level"),
    supabase
      .from("shelf_books")
      .select("id, title, author, cover_url, ol_work_key, pages, genres, rating, review, finished_on, club_id, created_at")
      .eq("user_id", userId)
      .order("finished_on", { ascending: true })
      .order("created_at", { ascending: true }),
    own ? supabase.from("shelf_notes").select("book_id, body").eq("user_id", userId) : Promise.resolve({ data: [] }),
  ]);

  return {
    name: (profile?.display_name as string | undefined) ?? null,
    buddy:
      buddy && isBuddyKind(buddy.kind)
        ? { kind: buddy.kind, name: buddy.name as string, equipped: (buddy.equipped as string[]) ?? [] }
        : null,
    unlocks: (unlocks ?? []) as Unlock[],
    books: (books ?? []) as ShelfBook[],
    notes: Object.fromEntries(((notesResult.data ?? []) as Array<{ book_id: string; body: string }>).map((n) => [n.book_id, n.body])),
  };
}

/**
 * Finished club books arrive without genres. Look a few up on Open Library
 * (so they count toward rewards) and save them. Never blocks the page for long.
 */
export async function fillMissingGenres(supabase: Supabase, books: ShelfBook[]): Promise<void> {
  const missing = books.filter((b) => b.genres === null).slice(0, 5);
  await Promise.all(
    missing.map(async (b) => {
      try {
        const genres = b.ol_work_key
          ? await Promise.race([
              bookGenres(b.ol_work_key),
              new Promise<never>((_, reject) => setTimeout(() => reject(new Error("slow")), 4000)),
            ])
          : [];
        const { error } = await supabase.from("shelf_books").update({ genres }).eq("id", b.id);
        if (!error) b.genres = genres;
      } catch {
        // Open Library is slow or down: try again next visit.
      }
    }),
  );
}

/** The soonest club meeting coming up, across all your clubs (for the room's calendar). */
export async function loadNextMeeting(
  supabase: Supabase,
  today: string,
): Promise<{ clubId: string; clubName: string; date: string } | null> {
  // The database only shows meetings of clubs you're in.
  const { data: meeting } = await supabase
    .from("meetings")
    .select("club_id, meet_date")
    .eq("is_done", false)
    .gte("meet_date", today)
    .order("meet_date", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!meeting) return null;
  const { data: club } = await supabase.from("clubs").select("name").eq("id", meeting.club_id).maybeSingle();
  return { clubId: meeting.club_id as string, clubName: (club?.name as string | undefined) ?? "Your club", date: meeting.meet_date as string };
}
