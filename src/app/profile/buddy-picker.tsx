"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUDDY_KINDS, BUDDY_NAMES, type BuddyKind } from "@/lib/buddy";
import { createClient } from "@/lib/supabase/client";
import { BuddyArt } from "@/components/buddy/buddy-art";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { confettiBurst } from "@/components/confetti";

const BLURBS: Record<BuddyKind, string> = {
  bookworm: "Lives in the margins",
  blob: "Squishy and curious",
  owl: "Up late reading",
  pup: "Fetches every book",
  kitty: "Naps on open pages",
};

/** Choose one of the five buddies and give it a name. Also used to switch later. */
export function BuddyPicker({
  userId,
  current,
  onDone,
}: {
  userId: string;
  current?: { kind: BuddyKind; name: string } | null;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<BuddyKind | null>(current?.kind ?? null);
  const [name, setName] = useState(current?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!kind) return;
    const finalName = name.trim() || BUDDY_NAMES[kind];
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = current
      ? await supabase.from("buddies").update({ kind, name: finalName }).eq("user_id", userId)
      : await supabase.from("buddies").insert({ kind, name: finalName });
    setBusy(false);
    if (error) {
      setError("We couldn't save your buddy. Please try again.");
      return;
    }
    confettiBurst(form.querySelector<HTMLElement>("button[type=submit]"));
    onDone?.();
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div role="radiogroup" aria-label="Pick your buddy" className="grid grid-cols-2 gap-3">
        {BUDDY_KINDS.map((k, i) => {
          const picked = kind === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setKind(k)}
              className={`flex flex-col items-center rounded-3xl p-3 transition active:scale-[0.98] ${
                picked ? "bg-lavender ring-4 ring-plum" : "bg-white shadow-soft"
              } ${i === BUDDY_KINDS.length - 1 ? "col-span-2 mx-auto w-1/2" : ""}`}
            >
              <BuddyArt kind={k} equipped={["rosy_cheeks"]} size={112} animate={picked} />
              <span className="font-heading text-lg font-semibold">{BUDDY_NAMES[k]}</span>
              <span className="text-xs text-ink-soft">{BLURBS[k]}</span>
            </button>
          );
        })}
      </div>

      {kind && (
        <Field label="Give your buddy a name" hint="You can change it any time.">
          <input
            className={inputClass}
            value={name}
            maxLength={24}
            placeholder={BUDDY_NAMES[kind]}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" className="w-full" disabled={!kind || busy}>
        {busy ? "Saving…" : current ? "Save my buddy" : kind ? `Hatch ${name.trim() || BUDDY_NAMES[kind]}! 🥚` : "Pick a buddy above"}
      </Button>
    </form>
  );
}
