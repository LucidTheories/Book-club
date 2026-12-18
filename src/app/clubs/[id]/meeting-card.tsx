"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, isValidIsoDate, readingEstimate } from "@/lib/schedule";
import type { Meeting } from "@/lib/types";
import { Avatar, Button, Field, Notice, inputClass } from "@/components/ui";
import type { MemberInfo } from "./data";

export function MeetingCard({
  clubId,
  meeting,
  isHost,
  isNext,
  mine,
  readers,
  memberCount,
  commentCount,
  exactPages,
}: {
  clubId: string;
  meeting: Meeting;
  isHost: boolean;
  isNext: boolean;
  mine: boolean;
  readers: MemberInfo[];
  memberCount: number;
  commentCount: number;
  exactPages: boolean; // true when the club splits by pages
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [checked, setChecked] = useState(mine);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(meeting.meet_date);
  const [reading, setReading] = useState(meeting.reading);
  const [detail, setDetail] = useState(meeting.detail ?? "");
  const [pages, setPages] = useState(meeting.pages ? String(meeting.pages) : "");
  const [saving, setSaving] = useState(false);

  const refresh = () => startTransition(() => router.refresh());

  async function toggleRead() {
    const next = !checked;
    setChecked(next); // show it right away; undo if saving fails
    setError(null);
    const supabase = createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub ?? "";
    const { error } = next
      ? await supabase.from("progress").insert({ meeting_id: meeting.id })
      : await supabase.from("progress").delete().eq("meeting_id", meeting.id).eq("user_id", userId);
    if (error) {
      setChecked(!next);
      setError("Couldn't save that. Check your connection and try again.");
    } else refresh();
  }

  async function toggleDone() {
    const { error } = await createClient().from("meetings").update({ is_done: !meeting.is_done }).eq("id", meeting.id);
    if (error) setError(error.message);
    else refresh();
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidIsoDate(date)) return setError("Pick a date.");
    if (!reading.trim()) return setError("Add what to read.");
    const pageNumber = pages.trim() ? Number(pages) : null;
    if (pageNumber !== null && (!Number.isInteger(pageNumber) || pageNumber < 1)) return setError("Pages must be a whole number.");
    setSaving(true);
    const { error } = await createClient()
      .from("meetings")
      .update({ meet_date: date, reading: reading.trim(), detail: detail.trim() || null, pages: pageNumber })
      .eq("id", meeting.id);
    setSaving(false);
    if (error) return setError(error.message);
    setError(null);
    setEditing(false);
    refresh();
  }

  return (
    <article
      className={`rounded-3xl bg-white p-4 shadow-soft ${isNext ? "ring-2 ring-plum" : ""} ${meeting.is_done ? "opacity-90" : ""}`}
      aria-label={`Meeting ${meeting.number}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
            Meeting {meeting.number}
            {isNext && <span className="ml-2 rounded-full bg-plum px-2 py-0.5 text-white">Up next</span>}
            {meeting.is_done && <span className="ml-2 rounded-full bg-mint px-2 py-0.5 text-[#1f5a3d]">Done ✓</span>}
          </p>
          <h3 className="mt-1 text-xl font-semibold">{formatDate(meeting.meet_date)}</h3>
          <p className="font-bold">{meeting.reading}</p>
          {meeting.pages && <p className="text-sm text-ink-soft">{readingEstimate(meeting.pages, exactPages)}</p>}
          {meeting.detail && <p className="text-sm text-ink-soft">{meeting.detail}</p>}
        </div>
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          onClick={toggleRead}
          className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3 font-heading text-sm font-medium transition ${
            checked ? "bg-plum text-white" : "bg-lavender-soft text-plum ring-2 ring-lavender"
          }`}
        >
          <span aria-hidden className={`flex h-6 w-6 items-center justify-center rounded-full ${checked ? "bg-white text-plum" : "bg-white"}`}>
            {checked ? "✓" : ""}
          </span>
          {checked ? "Read" : "I read it"}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center">
          <div className="flex -space-x-2">
            {readers.slice(0, 6).map((r) => (
              <Avatar key={r.userId} name={r.name} id={r.userId} size="sm" />
            ))}
          </div>
          <span className="ml-2 text-xs font-bold text-ink-soft">
            {readers.length}/{memberCount} read
          </span>
        </div>
        <Link
          href={`/clubs/${clubId}/meetings/${meeting.number}`}
          className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-bold text-plum hover:bg-lavender-soft"
        >
          💬 {commentCount > 0 ? `${commentCount} ${commentCount === 1 ? "comment" : "comments"}` : "Discuss"}
        </Link>
      </div>

      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}

      {isHost && !editing && (
        <div className="mt-3 flex gap-2 border-t border-lavender pt-3">
          <Button variant="ghost" onClick={() => setEditing(true)}>Edit</Button>
          <Button variant={meeting.is_done ? "ghost" : "peach"} onClick={toggleDone}>
            {meeting.is_done ? "Mark not done" : "Mark meeting done"}
          </Button>
        </div>
      )}

      {isHost && editing && (
        <form onSubmit={saveEdit} className="mt-3 space-y-3 border-t border-lavender pt-3">
          <Field label="Date">
            <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Reading">
            <input className={inputClass} value={reading} maxLength={200} onChange={(e) => setReading(e.target.value)} />
          </Field>
          <Field label="Pages (optional)" hint="Used for the reading-time estimate.">
            <input type="number" inputMode="numeric" min={1} className={inputClass} value={pages} placeholder="e.g. 45" onChange={(e) => setPages(e.target.value)} />
          </Field>
          <Field label="Note (optional)">
            <input className={inputClass} value={detail} maxLength={400} placeholder="e.g. bring snacks!" onChange={(e) => setDetail(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            <Button type="button" variant="ghost" onClick={() => { setEditing(false); setDate(meeting.meet_date); setReading(meeting.reading); setDetail(meeting.detail ?? ""); setPages(meeting.pages ? String(meeting.pages) : ""); }}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </article>
  );
}
