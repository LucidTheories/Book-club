import { io } from "next/cache";
import { Suspense } from "react";
import { requireUser } from "@/lib/supabase/server";
import { BackLink, Card, Skeleton } from "@/components/ui";
import { BuddyPicker } from "./buddy-picker";
import { BuddyRoom } from "./buddy-room";
import { todayLocal } from "@/lib/schedule";
import { fillMissingGenres, loadNextMeeting, loadShelf } from "./data";

export default function ProfilePage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <MyProfile />
    </Suspense>
  );
}

async function MyProfile() {
  const { supabase, userId } = await requireUser("/profile");
  await io(); // "today" is worked out fresh for each visit
  const [shelf, nextMeeting] = await Promise.all([loadShelf(supabase, userId, true), loadNextMeeting(supabase, todayLocal())]);
  await fillMissingGenres(supabase, shelf.books);

  if (!shelf.buddy) {
    return (
      <div className="space-y-4">
        <BackLink href="/">My clubs</BackLink>
        <Card className="bg-lavender-soft">
          <h1 className="text-2xl font-semibold">Meet your reading buddy 🥚</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Pick a buddy and feed it the books you finish. Every few books it levels up, and you choose a reward: a hat, a
            glow, a little pal… What shows up depends on the genres you read.
          </p>
        </Card>
        <BuddyPicker userId={userId} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackLink href="/">My clubs</BackLink>
      <BuddyRoom
        userId={userId}
        buddy={shelf.buddy}
        unlocks={shelf.unlocks}
        books={shelf.books}
        notes={shelf.notes}
        nextMeeting={nextMeeting}
        ownerName={shelf.name ?? "You"}
        editable
      />
    </div>
  );
}
