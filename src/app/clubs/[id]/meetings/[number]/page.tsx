import { Suspense } from "react";
import { requireUser } from "@/lib/supabase/server";
import { formatDate, readingEstimate } from "@/lib/schedule";
import type { Comment, Meeting } from "@/lib/types";
import { Avatar, BackLink, Card, LinkButton, Skeleton } from "@/components/ui";
import { LocalTime } from "@/components/local-time";
import { CommentForm, DeleteComment } from "./discussion";

export default function MeetingPage({ params }: PageProps<"/clubs/[id]/meetings/[number]">) {
  return (
    <Suspense fallback={<Skeleton lines={3} />}>
      <Discussion params={params} />
    </Suspense>
  );
}

async function Discussion({ params }: { params: Promise<{ id: string; number: string }> }) {
  const { id, number } = await params;
  const { supabase, userId } = await requireUser(`/clubs/${id}/meetings/${number}`);
  const n = Number(number);

  const validId = /^[0-9a-f-]{36}$/i.test(id) && Number.isInteger(n);
  const [{ data: meeting }, { data: club }, { data: me }] = validId
    ? await Promise.all([
        supabase.from("meetings").select("*").eq("club_id", id).eq("number", n).maybeSingle<Meeting>(),
        supabase.from("clubs").select("name, book_title, split_mode").eq("id", id).maybeSingle(),
        supabase.from("club_members").select("role").eq("club_id", id).eq("user_id", userId).maybeSingle(),
      ])
    : [{ data: null }, { data: null }, { data: null }];

  if (!meeting || !club) {
    return (
      <Card className="text-center">
        <h1 className="text-2xl font-semibold">Discussion not found</h1>
        <p className="mt-2 text-ink-soft">This meeting doesn&apos;t exist, or you aren&apos;t in this club.</p>
        <LinkButton href="/" className="mt-4">Go to My clubs</LinkButton>
      </Card>
    );
  }

  const { data: comments } = await supabase
    .from("comments")
    .select("id, user_id, body, created_at")
    .eq("meeting_id", meeting.id)
    .order("created_at")
    .returns<Comment[]>();
  const authorIds = [...new Set((comments ?? []).map((c) => c.user_id))];
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", authorIds);
  const nameOf = new Map((profiles ?? []).map((p) => [p.id as string, p.display_name as string]));
  const isHost = me?.role === "host";

  return (
    <div className="space-y-4">
      <BackLink href={`/clubs/${id}`}>{club.name}</BackLink>
      <Card className="bg-lavender-soft">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
          Meeting {meeting.number} · {formatDate(meeting.meet_date)}
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{meeting.reading}</h1>
        {meeting.pages && <p className="text-sm text-ink-soft">{readingEstimate(meeting.pages, club.split_mode === "pages")}</p>}
        <p className="text-sm text-ink-soft">{club.book_title}</p>
      </Card>

      {(comments ?? []).length === 0 ? (
        <p className="py-6 text-center text-ink-soft">No comments yet. Start the conversation! ☕</p>
      ) : (
        <ul className="space-y-3">
          {(comments ?? []).map((c) => {
            const name = nameOf.get(c.user_id) ?? "Reader";
            const own = c.user_id === userId;
            return (
              <li key={c.id} className={`flex gap-3 ${own ? "flex-row-reverse" : ""}`}>
                <Avatar name={name} id={c.user_id} size="sm" />
                <div className={`min-w-0 max-w-[80%] rounded-3xl px-4 py-3 shadow-soft ${own ? "rounded-tr-lg bg-plum text-white" : "rounded-tl-lg bg-white"}`}>
                  <p className={`text-xs font-bold ${own ? "text-white/80" : "text-ink-soft"}`}>
                    {own ? "You" : name} · <LocalTime iso={c.created_at} />
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{c.body}</p>
                  {(own || isHost) && <DeleteComment id={c.id} light={own} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CommentForm meetingId={meeting.id} />
    </div>
  );
}
