import type { SupabaseClient } from "@supabase/supabase-js";
import type { Club, Meeting } from "@/lib/types";
import { isBuddyKind, type BuddyKind } from "@/lib/buddy";

export type MemberInfo = {
  userId: string;
  name: string;
  role: "host" | "member";
  buddy: { kind: BuddyKind; equipped: string[] } | null;
};

/** Everything the club page needs. RLS makes all of these empty for non-members. */
export async function loadClub(supabase: SupabaseClient, clubId: string) {
  const { data: club } = await supabase.from("clubs").select("*").eq("id", clubId).maybeSingle<Club>();
  if (!club) return null;

  const [{ data: meetings }, { data: memberRows }] = await Promise.all([
    supabase.from("meetings").select("*").eq("club_id", clubId).order("number").returns<Meeting[]>(),
    supabase.from("club_members").select("user_id, role, joined_at").eq("club_id", clubId).order("joined_at"),
  ]);
  const meetingIds = (meetings ?? []).map((m) => m.id);
  const userIds = (memberRows ?? []).map((m) => m.user_id as string);

  const [{ data: profiles }, { data: progress }, { data: comments }, { data: buddies }] = await Promise.all([
    supabase.from("profiles").select("id, display_name").in("id", userIds),
    supabase.from("progress").select("meeting_id, user_id").in("meeting_id", meetingIds),
    supabase.from("comments").select("meeting_id").in("meeting_id", meetingIds),
    supabase.from("buddies").select("user_id, kind, equipped").in("user_id", userIds),
  ]);
  const buddyOf = new Map((buddies ?? []).map((b) => [b.user_id as string, b]));

  const nameOf = new Map((profiles ?? []).map((p) => [p.id as string, p.display_name as string]));
  const members: MemberInfo[] = (memberRows ?? []).map((m) => ({
    userId: m.user_id as string,
    role: m.role as "host" | "member",
    name: nameOf.get(m.user_id as string) ?? "Reader",
    buddy: (() => {
      const b = buddyOf.get(m.user_id as string);
      return b && isBuddyKind(b.kind) ? { kind: b.kind, equipped: (b.equipped as string[]) ?? [] } : null;
    })(),
  }));
  members.sort((a, b) => (a.role === b.role ? 0 : a.role === "host" ? -1 : 1));

  const commentCounts: Record<string, number> = {};
  for (const c of comments ?? []) commentCounts[c.meeting_id] = (commentCounts[c.meeting_id] ?? 0) + 1;

  return {
    club,
    meetings: meetings ?? [],
    members,
    progress: (progress ?? []) as Array<{ meeting_id: string; user_id: string }>,
    commentCounts,
  };
}
