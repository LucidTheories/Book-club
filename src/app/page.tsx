import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/supabase/server";
import { formatDate, readingTime, todayLocal } from "@/lib/schedule";
import { BookCover, Card, LinkButton, Skeleton } from "@/components/ui";
import { JoinForm } from "./_home/join-form";
import { GuestSignOut, SaveGuestCard } from "./_home/guest-bits";
import { NameEditor } from "./_home/name-editor";
import { BuddyArt } from "@/components/buddy/buddy-art";
import { isBuddyKind, levelFor } from "@/lib/buddy";

export default function HomePage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <MyClubs />
    </Suspense>
  );
}

async function MyClubs() {
  const { supabase, userId, isGuest } = await requireUser("/");
  const today = todayLocal();

  const [{ data: profile }, { data: memberships }, { data: buddy }, { data: shelfIds }, { data: lastUnlock }] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.from("club_members").select("club_id, role").eq("user_id", userId),
    supabase.from("buddies").select("kind, name, equipped").eq("user_id", userId).maybeSingle(),
    supabase.from("shelf_books").select("id").eq("user_id", userId),
    supabase.from("buddy_unlocks").select("level").eq("user_id", userId).order("level", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const level = levelFor(shelfIds?.length ?? 0);
  const rewardWaiting = level.level >= (lastUnlock?.level ?? 1) + 1;
  const clubIds = (memberships ?? []).map((m) => m.club_id as string);

  const [{ data: clubs }, { data: meetings }, { data: ticks }] = await Promise.all([
    supabase.from("clubs").select("id, name, book_title, book_author, cover_url, created_at").in("id", clubIds).order("created_at", { ascending: false }),
    supabase.from("meetings").select("id, club_id, number, meet_date, reading, pages, is_done").in("club_id", clubIds).order("number"),
    supabase.from("progress").select("meeting_id").eq("user_id", userId),
  ]);
  const ticked = new Set((ticks ?? []).map((t) => t.meeting_id as string));

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-soft">Welcome back,</p>
          <NameEditor initialName={profile?.display_name ?? "Reader"} />
        </div>
        <div className="flex shrink-0 items-center">
          <Link href="/help" className="flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-lavender-soft">
            Help
          </Link>
          {isGuest ? (
            <GuestSignOut />
          ) : (
            <form action="/auth/signout" method="post">
              <button className="min-h-11 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-lavender-soft">Sign out</button>
            </form>
          )}
        </div>
      </header>

      {isGuest && <SaveGuestCard />}

      <Link href="/profile" className="flex items-center gap-3 rounded-3xl bg-lavender-soft p-3 shadow-soft transition active:scale-[0.99]">
        {buddy && isBuddyKind(buddy.kind) ? (
          <>
            <BuddyArt kind={buddy.kind} equipped={buddy.equipped ?? []} size={72} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-heading text-lg font-semibold">
                {buddy.name} <span className="text-sm text-plum">· Level {level.level}</span>
              </span>
              <span className="block text-sm text-ink-soft">
                {rewardWaiting
                  ? "✨ A reward is waiting for you!"
                  : `${level.remaining} more ${level.remaining === 1 ? "book" : "books"} to level ${level.level + 1}`}
              </span>
            </span>
          </>
        ) : (
          <>
            <span aria-hidden className="flex h-[72px] w-[72px] items-center justify-center text-5xl">🥚</span>
            <span className="min-w-0 flex-1">
              <span className="block font-heading text-lg font-semibold">Meet your reading buddy</span>
              <span className="block text-sm text-ink-soft">Pick one and feed it the books you read</span>
            </span>
          </>
        )}
        <span aria-hidden className="pr-2 text-xl text-plum">›</span>
      </Link>

      <section>
        <h1 className="mb-3 text-3xl font-semibold">My clubs</h1>
        {(clubs ?? []).length === 0 ? (
          <Card className="bg-lavender-soft text-center">
            <div aria-hidden className="mb-2 text-4xl">🌷</div>
            <p className="font-bold">No clubs yet</p>
            <p className="mt-1 text-sm text-ink-soft">Start one for your friends, or join with a code someone shared.</p>
          </Card>
        ) : (
          <ul className="space-y-4">
            {(clubs ?? []).map((club) => {
              const list = (meetings ?? []).filter((m) => m.club_id === club.id);
              const next = list.find((m) => !m.is_done && m.meet_date >= today) ?? list.find((m) => !m.is_done);
              const read = list.filter((m) => ticked.has(m.id)).length;
              const role = memberships?.find((m) => m.club_id === club.id)?.role;
              return (
                <li key={club.id}>
                  <Link href={`/clubs/${club.id}`} className="block rounded-3xl bg-white p-4 shadow-soft transition active:scale-[0.99]">
                    <div className="flex gap-4">
                      <BookCover src={club.cover_url} title={club.book_title} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="truncate text-xl font-semibold">{club.name}</h2>
                          {role === "host" && (
                            <span className="shrink-0 rounded-full bg-peach px-2 py-0.5 text-xs font-bold">Host</span>
                          )}
                        </div>
                        <p className="truncate text-sm text-ink-soft">
                          {club.book_title}
                          {club.book_author ? ` · ${club.book_author}` : ""}
                        </p>
                        <p className="mt-2 text-sm">
                          {next ? (
                            <>
                              <span className="font-bold">Next:</span> {formatDate(next.meet_date)} · {next.reading}
                              {next.pages ? ` · ~${readingTime(next.pages)}` : ""}
                            </>
                          ) : (
                            <span className="font-bold text-[#1f5a3d]">All meetings done 🎉</span>
                          )}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-lavender">
                            <div className="h-full rounded-full bg-plum" style={{ width: `${list.length ? (read / list.length) * 100 : 0}%` }} />
                          </div>
                          <span className="text-xs font-bold text-ink-soft">
                            {read}/{list.length} read
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <LinkButton href="/clubs/new" className="w-full">
        ＋ Create a club
      </LinkButton>

      <Card>
        <h2 className="mb-2 text-lg font-semibold">Got a code?</h2>
        <JoinForm />
      </Card>
    </div>
  );
}
