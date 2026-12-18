import { Suspense } from "react";
import { requireUser } from "@/lib/supabase/server";
import { BookCover, Card, LinkButton, Skeleton } from "@/components/ui";
import { JoinButton } from "./join-button";

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <div className="pt-6">
      <Suspense fallback={<Skeleton lines={1} />}>
        <Invite params={params} />
      </Suspense>
    </div>
  );
}

async function Invite({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { supabase } = await requireUser(`/join/${code}`);
  const { data } = await supabase.rpc("club_preview", { p_code: code });
  const club = (data as Array<{ name: string; book_title: string; book_author: string | null; cover_url: string | null; member_count: number }> | null)?.[0];

  if (!club) {
    return (
      <Card className="text-center">
        <div aria-hidden className="mb-2 text-4xl">🤔</div>
        <h1 className="text-2xl font-semibold">That invite doesn&apos;t work</h1>
        <p className="mt-2 text-ink-soft">Check the link or code with whoever sent it.</p>
        <LinkButton href="/" className="mt-4">Go to My clubs</LinkButton>
      </Card>
    );
  }

  return (
    <Card className="text-center">
      <p className="text-sm font-bold uppercase tracking-wide text-ink-soft">You&apos;re invited to</p>
      <h1 className="mt-1 text-3xl font-semibold">{club.name}</h1>
      <div className="my-5 flex justify-center">
        <BookCover src={club.cover_url} title={club.book_title} size="lg" />
      </div>
      <p className="font-bold">{club.book_title}</p>
      {club.book_author && <p className="text-sm text-ink-soft">{club.book_author}</p>}
      <p className="mt-2 text-sm text-ink-soft">
        {club.member_count} {club.member_count === 1 ? "reader" : "readers"} so far
      </p>
      <JoinButton code={code} />
    </Card>
  );
}
