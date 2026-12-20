"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, inputClass } from "@/components/ui";

/** Your name as clubmates see it. Tap the pencil to change it. */
export function NameEditor({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    const supabase = createClient();
    const { data } = await supabase.auth.getClaims();
    const { error } = await supabase.from("profiles").update({ display_name: trimmed }).eq("id", data?.claims?.sub ?? "");
    setBusy(false);
    if (!error) {
      setEditing(false);
      router.refresh();
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="-ml-1 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-1 font-heading text-2xl font-semibold"
        aria-label={`Your name is ${name}. Tap to change it.`}
      >
        <span className="truncate">{name}</span>
        <span aria-hidden className="shrink-0 text-base">✏️</span>
      </button>
    );
  }

  return (
    <form onSubmit={save} className="flex gap-2">
      <input
        className={inputClass}
        value={name}
        maxLength={40}
        autoFocus
        aria-label="Your name"
        onChange={(e) => setName(e.target.value)}
      />
      <Button type="submit" disabled={busy}>
        Save
      </Button>
    </form>
  );
}
