"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Notice, inputClass } from "@/components/ui";

export function CommentForm({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().from("comments").insert({ meeting_id: meetingId, body: body.trim() });
    setBusy(false);
    if (error) return setError("Couldn't post that. Try again.");
    setBody("");
    router.refresh();
  }

  return (
    <form onSubmit={post} className="sticky bottom-3 space-y-2 rounded-3xl bg-white p-3 shadow-soft">
      <label htmlFor="comment" className="sr-only">Write a comment</label>
      <textarea
        id="comment"
        rows={2}
        maxLength={1000}
        className={`${inputClass} resize-none`}
        placeholder="What did you think?"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center justify-between">
        <span className="text-xs text-ink-soft">{body.length}/1000</span>
        <Button type="submit" disabled={busy || !body.trim()}>
          {busy ? "Posting…" : "Post"}
        </Button>
      </div>
    </form>
  );
}

export function DeleteComment({ id, light }: { id: string; light: boolean }) {
  const router = useRouter();
  async function remove() {
    if (!window.confirm("Delete this comment?")) return;
    const { error } = await createClient().from("comments").delete().eq("id", id);
    if (!error) router.refresh();
  }
  return (
    <button type="button" onClick={remove}
      className={`-mb-2 -ml-2 mt-1 min-h-11 rounded-full px-2 text-xs font-bold ${light ? "text-white/80 hover:bg-white/10" : "text-ink-soft hover:bg-lavender-soft"}`}>
      Delete
    </button>
  );
}
