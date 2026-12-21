// Peek at a clubmate's buddy room and bookcase (tap the bookcase in the room). The database only shows this to
// people who share a club with them, and never shows their private notes.
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/supabase/server";
import { BackLink, Card, Skeleton } from "@/components/ui";
import { BuddyRoom } from "@/app/profile/buddy-room";
import { Bookcase } from "@/app/profile/bookcase";
import { loadShelf } from "@/app/profile/data";

export default function ReaderPage({ params }: PageProps<"/u/[id]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Reader params={params} />
    </Suspense>
  );
}

async function Reader({ params }: { params: PageProps<"/u/[id]">["params"] }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser(`/u/${id}`);
  if (id === userId) redirect("/profile");
  const valid = /^[0-9a-f-]{36}$/i.test(id);
  const shelf = valid ? await loadShelf(supabase, id, false) : null;

  if (!shelf?.name) {
    return (
      <div className="space-y-4">
        <BackLink href="/">My clubs</BackLink>
        <Card className="text-center">
          <p className="font-bold">We couldn&apos;t find that reader</p>
          <p className="mt-1 text-sm text-ink-soft">You can visit the bookcases of people in your clubs.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackLink href="/">My clubs</BackLink>
      <div className="space-y-2">
        <p className="text-sm font-bold text-ink-soft">{shelf.name}&apos;s buddy</p>
        {shelf.buddy ? (
          <BuddyRoom
            userId={id}
            buddy={shelf.buddy}
            unlocks={shelf.unlocks}
            books={shelf.books}
            notes={{}}
            nextMeeting={null}
            ownerName={shelf.name}
            editable={false}
          />
        ) : (
          <Card className="bg-lavender-soft text-center">
            <div aria-hidden className="text-4xl">
              🥚
            </div>
            <p className="mt-1 font-bold">{shelf.name} hasn&apos;t hatched a buddy yet</p>
          </Card>
        )}
      </div>
      {!shelf.buddy && <Bookcase books={shelf.books} notes={{}} editable={false} ownerName={shelf.name} />}
    </div>
  );
}
