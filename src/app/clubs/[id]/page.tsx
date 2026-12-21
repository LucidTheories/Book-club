import Link from "next/link";
import { Suspense } from "react";
import { BuddyArt } from "@/components/buddy/buddy-art";
import { requireUser } from "@/lib/supabase/server";
import { isCaughtUp, todayLocal } from "@/lib/schedule";
import { Avatar, BackLink, BookCover, Card, LinkButton, Skeleton } from "@/components/ui";
import { loadClub } from "./data";
import { ClubActions, ShareButtons } from "./club-actions";
import { MeetingCard } from "./meeting-card";

export default function ClubPage({ params }: PageProps<"/clubs/[id]">) {
  return (
    <div>
      <BackLink href="/">My clubs</BackLink>
      <Suspense fallback={<Skeleton lines={4} />}>
        <Club params={params} />
      </Suspense>
    </div>
  );
}

async function Club({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser(`/clubs/${id}`);
  const data = /^[0-9a-f-]{36}$/i.test(id) ? await loadClub(supabase, id) : null;

  if (!data) {
    return (
      <Card className="text-center">
        <div aria-hidden className="mb-2 text-4xl">🔒</div>
        <h1 className="text-2xl font-semibold">Club not found</h1>
        <p className="mt-2 text-ink-soft">This club doesn&apos;t exist, or you aren&apos;t a member yet. Ask the host for an invite link.</p>
        <LinkButton href="/" className="mt-4">Go to My clubs</LinkButton>
      </Card>
    );
  }

  const { club, meetings, members, progress, commentCounts } = data;
  const today = todayLocal();
  const isHost = members.some((m) => m.userId === userId && m.role === "host");
  const ticksByUser = new Map<string, Set<string>>();
  for (const p of progress) {
    if (!ticksByUser.has(p.user_id)) ticksByUser.set(p.user_id, new Set());
    ticksByUser.get(p.user_id)!.add(p.meeting_id);
  }
  const caughtUp = members.filter((m) => isCaughtUp(meetings, ticksByUser.get(m.userId) ?? new Set(), today));
  const nextMeeting = meetings.find((m) => !m.is_done && m.meet_date >= today) ?? meetings.find((m) => !m.is_done);

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-peach-soft to-lavender-soft">
        <div className="flex gap-4">
          <BookCover src={club.cover_url} title={club.book_title} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold leading-tight">{club.name}</h1>
            <p className="mt-1 font-bold">{club.book_title}</p>
            {club.book_author && <p className="text-sm text-ink-soft">{club.book_author}</p>}
            <p className="mt-2 text-sm text-ink-soft">
              {members.length} {members.length === 1 ? "member" : "members"} · {meetings.length} meetings
            </p>
          </div>
        </div>
        <ShareButtons club={club} meetings={meetings} />
      </Card>

      <Card>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Who&apos;s caught up</h2>
          <span className="text-sm font-bold text-ink-soft">
            {caughtUp.length} of {members.length}
          </span>
        </div>
        <ul className="space-y-2">
          {members.map((m) => {
            const up = caughtUp.includes(m);
            const read = ticksByUser.get(m.userId)?.size ?? 0;
            return (
              <li key={m.userId}>
                <Link
                  href={m.userId === userId ? "/profile" : `/u/${m.userId}`}
                  className="-mx-2 flex min-h-11 items-center gap-3 rounded-2xl px-2 py-1 hover:bg-lavender-soft"
                >
                  {m.buddy ? (
                    <span className="relative h-11 w-11 shrink-0 rounded-full bg-lavender-soft">
                      <BuddyArt kind={m.buddy.kind} equipped={m.buddy.equipped} size={44} label={`${m.name}'s buddy`} />
                      {up && (
                        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-plum text-[10px] text-white">
                          ✓
                        </span>
                      )}
                    </span>
                  ) : (
                    <Avatar name={m.name} id={m.userId} done={up} />
                  )}
                  <span className="min-w-0 flex-1 truncate font-bold">
                    {m.name}
                    {m.userId === userId && <span className="font-normal text-ink-soft"> (you)</span>}
                    {m.role === "host" && <span className="ml-2 rounded-full bg-peach px-2 py-0.5 text-xs">Host</span>}
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${up ? "bg-mint text-[#1f5a3d]" : "bg-peach-soft text-ink-soft"}`}>
                    {up ? "Caught up" : `${read}/${meetings.length} read`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Schedule</h2>
        {meetings.map((m) => (
          <MeetingCard
            key={m.id}
            clubId={club.id}
            meeting={m}
            isHost={isHost}
            isNext={nextMeeting?.id === m.id}
            mine={ticksByUser.get(userId)?.has(m.id) ?? false}
            readers={members.filter((mem) => ticksByUser.get(mem.userId)?.has(m.id))}
            memberCount={members.length}
            commentCount={commentCounts[m.id] ?? 0}
            exactPages={club.split_mode === "pages"}
          />
        ))}
      </section>

      <ClubActions clubId={club.id} isHost={isHost} />
    </div>
  );
}
