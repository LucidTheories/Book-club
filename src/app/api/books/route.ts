// Book search for the "Create club" page.
//   /api/books?q=dune            → list of matches
//   /api/books?q=9780441172719   → one book (ISBN lookup), with chapters if known
//   /api/books?work=OL893415W    → full details for a match, with chapters if known
//   /api/books?genres=OL893415W  → just its genres (for the bookcase)
import { NextResponse, type NextRequest } from "next/server";
import { bookByIsbn, bookByWork, bookGenres, normalizeIsbn, searchBooks } from "@/lib/openlibrary";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  // Only signed-in people can search, so strangers can't use our site as a free proxy.
  const { data } = await (await createClient()).auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const work = request.nextUrl.searchParams.get("work")?.trim() ?? "";
  const genresFor = request.nextUrl.searchParams.get("genres")?.trim() ?? "";

  try {
    if (genresFor) {
      if (!/^OL\d+W$/.test(genresFor)) return NextResponse.json({ error: "Unknown book." }, { status: 400 });
      return NextResponse.json({ genres: await bookGenres(genresFor) });
    }
    if (work) {
      if (!/^OL\d+W$/.test(work)) return NextResponse.json({ error: "Unknown book." }, { status: 400 });
      const book = await bookByWork(work);
      return book
        ? NextResponse.json({ book })
        : NextResponse.json({ error: "We couldn't find that book." }, { status: 404 });
    }

    if (q.length < 2) return NextResponse.json({ error: "Type a title or ISBN." }, { status: 400 });
    if (q.length > 200) return NextResponse.json({ error: "That search is too long." }, { status: 400 });

    const isbn = normalizeIsbn(q);
    if (isbn) {
      const book = await bookByIsbn(isbn);
      return book
        ? NextResponse.json({ book })
        : NextResponse.json({ error: "No book found for that ISBN. Try the title instead." }, { status: 404 });
    }
    return NextResponse.json({ results: await searchBooks(q) });
  } catch {
    return NextResponse.json(
      { error: "Open Library isn't answering right now. Please try again in a moment." },
      { status: 502 },
    );
  }
}
