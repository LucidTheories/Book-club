"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { scheduleText } from "@/lib/schedule";
import type { Club, Meeting } from "@/lib/types";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui";

export function ShareButtons({ club, meetings }: { club: Club; meetings: Meeting[] }) {
  // Built when tapped, so it always uses this site's real address.
  const joinUrl = () => `${window.location.origin}/join/${club.join_code}`;
  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-2">
        <span className="text-sm text-ink-soft">Join code</span>
        <span className="font-heading text-xl font-semibold tracking-[0.25em] text-plum">{club.join_code}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <CopyButton variant="primary" label="Invite friends" text={() => `Join our book club "${club.name}" 📚\n${joinUrl()}\nCode: ${club.join_code}`} />
        <CopyButton variant="soft" label="Copy schedule" text={() => scheduleText(club, meetings, joinUrl())} />
      </div>
    </div>
  );
}

export function ClubActions({ clubId, isHost }: { clubId: string; isHost: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leaveOrDelete() {
    const question = isHost
      ? "Delete this club for everyone? The schedule, ticks and discussions will be gone for good."
      : "Leave this club? You can rejoin later with the code.";
    if (!window.confirm(question)) return;
    setBusy(true);
    const supabase = createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const { error } = isHost
      ? await supabase.from("clubs").delete().eq("id", clubId)
      : await supabase.from("club_members").delete().eq("club_id", clubId).eq("user_id", claims?.claims?.sub ?? "");
    setBusy(false);
    if (error) return setError(error.message);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="pt-4 text-center">
      <Button variant="danger" onClick={leaveOrDelete} disabled={busy}>
        {isHost ? "Delete club" : "Leave club"}
      </Button>
      {error && <p className="mt-2 text-sm text-[#8a1c3a]">{error}</p>}
    </div>
  );
}
