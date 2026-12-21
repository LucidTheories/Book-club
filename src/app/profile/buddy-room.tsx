"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  GENRE_LABELS,
  SLOT_LABELS,
  cosmetic,
  countGenres,
  levelFor,
  rewardOptions,
  takeOff,
  wear,
  type Cosmetic,
} from "@/lib/buddy";
import { createClient } from "@/lib/supabase/client";
import { BuddyArt } from "@/components/buddy/buddy-art";
import { Button, Card, Notice } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { confettiBurst } from "@/components/confetti";
import { AddBookSheet } from "./add-book";
import { BuddyPicker } from "./buddy-picker";
import type { Buddy, ShelfBook, Unlock } from "./data";

export function BuddyRoom({
  userId,
  buddy,
  unlocks,
  books,
  editable,
}: {
  userId: string;
  buddy: Buddy;
  unlocks: Unlock[];
  books: ShelfBook[];
  editable: boolean;
}) {
  const router = useRouter();
  const [equipped, setEquipped] = useState(buddy.equipped);
  const [feeding, setFeeding] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [munch, setMunch] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef<HTMLDivElement>(null);

  // Keep in step when the page reloads its data.
  useEffect(() => setEquipped(buddy.equipped), [buddy.equipped]); // eslint-disable-line react-hooks/set-state-in-effect

  const info = levelFor(books.length);
  const nextReward = (unlocks.at(-1)?.level ?? 1) + 1;
  const rewardReady = editable && nextReward <= info.level;
  const options = rewardReady ? rewardOptions(userId, nextReward, countGenres(books), unlocks.map((u) => u.cosmetic)) : [];

  async function saveEquipped(next: string[]) {
    const before = equipped;
    setEquipped(next);
    setError(null);
    const { error } = await createClient().rpc("set_buddy_equipped", { p_items: next });
    if (error) {
      setEquipped(before);
      setError("Couldn't change outfits just now. Please try again.");
    }
  }

  function fed(title: string) {
    setFeeding(false);
    setMunch(title);
    setTimeout(() => setMunch(null), 2200);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div
        ref={roomRef}
        className="relative overflow-hidden rounded-3xl shadow-soft"
        style={{ background: "linear-gradient(#EFEAFF 0 68%, #FFE3D3 68% 100%)" }}
      >
        {/* A little window and a rug make it feel like a room. */}
        <div aria-hidden className="absolute left-5 top-5 h-16 w-14 rounded-t-full border-4 border-white bg-[#DDF0FF]" />
        <div aria-hidden className="absolute bottom-6 left-1/2 h-8 w-56 -translate-x-1/2 rounded-[50%] bg-[#FFCDB8]" />
        <div className="relative flex flex-col items-center px-4 pb-4 pt-6">
          <div className={munch ? "buddy-munch" : undefined}>
            <BuddyArt kind={buddy.kind} equipped={equipped} size={210} animate />
          </div>
          {munch && (
            <p aria-live="polite" className="float-up absolute left-1/2 top-10 rounded-full bg-white px-3 py-1 font-heading text-sm font-semibold text-plum shadow-soft">
              Yum! +1 book 📖
            </p>
          )}
        </div>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold">{buddy.name}</h1>
            <p className="text-sm text-ink-soft">
              {books.length} {books.length === 1 ? "book" : "books"} read
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-plum px-3 py-1 font-heading text-sm font-semibold text-white">Level {info.level}</span>
        </div>
        <div>
          <div
            className="h-3 overflow-hidden rounded-full bg-lavender"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={info.needed}
            aria-valuenow={info.into}
            aria-label="Progress to the next level"
          >
            <div className="h-full rounded-full bg-plum transition-all" style={{ width: `${(info.into / info.needed) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs font-bold text-ink-soft">
            {info.remaining} more {info.remaining === 1 ? "book" : "books"} to level {info.level + 1}
          </p>
        </div>
        {editable && (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setFeeding(true)}>
              🍪 Feed a book
            </Button>
            <Button variant="soft" onClick={() => setSwitching(true)} aria-label="Change buddy or name">
              ✏️
            </Button>
          </div>
        )}
      </Card>

      {rewardReady && options.length > 0 && (
        <RewardPicker
          level={nextReward}
          options={options}
          buddy={{ ...buddy, equipped }}
          onPicked={async (c, el) => {
            setError(null);
            const supabase = createClient();
            const { error } = await supabase.rpc("claim_buddy_reward", { p_level: nextReward, p_cosmetic: c.id });
            if (error) {
              setError(error.message.includes("ready") || error.message.includes("already") ? error.message : "Couldn't save your pick. Please try again.");
              return;
            }
            confettiBurst(el);
            confettiBurst(roomRef.current);
            await saveEquipped(wear(equipped, c.id));
            router.refresh();
          }}
        />
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {unlocks.length > 0 && (
        <Card>
          <h2 className="mb-1 text-lg font-semibold">{editable ? "Wardrobe" : "Collection"}</h2>
          {editable && <p className="mb-3 text-sm text-ink-soft">Tap to put things on or take them off.</p>}
          <ul className="flex flex-wrap gap-2">
            {unlocks.map((u) => {
              const c = cosmetic(u.cosmetic);
              if (!c) return null;
              const on = equipped.includes(c.id);
              const chip = `inline-flex min-h-11 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-bold ${
                on ? "bg-plum text-white" : "bg-lavender-soft text-ink"
              }`;
              const face = (
                <>
                  <span className="rounded-full bg-white">
                    <ItemThumb buddyKind={buddy.kind} id={c.id} />
                  </span>
                  {c.name}
                </>
              );
              return (
                <li key={c.id}>
                  {editable ? (
                    <button
                      type="button"
                      aria-pressed={on}
                      className={chip}
                      onClick={() => saveEquipped(on ? takeOff(equipped, c.id) : wear(equipped, c.id))}
                    >
                      {face}
                    </button>
                  ) : (
                    <span className={chip}>{face}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {feeding && <AddBookSheet buddyName={buddy.name} onClose={() => setFeeding(false)} onFed={fed} />}
      {switching && (
        <Sheet title="Your buddy" onClose={() => setSwitching(false)}>
          <p className="mb-3 text-sm text-ink-soft">Switching keeps your level, books and wardrobe.</p>
          <BuddyPicker userId={userId} current={buddy} onDone={() => setSwitching(false)} />
        </Sheet>
      )}
    </div>
  );
}

/** A tiny preview of one item, worn by your buddy. */
function ItemThumb({ buddyKind, id }: { buddyKind: Buddy["kind"]; id: string }) {
  return <BuddyArt kind={buddyKind} equipped={[id]} size={36} label="" />;
}

function RewardPicker({
  level,
  options,
  buddy,
  onPicked,
}: {
  level: number;
  options: Cosmetic[];
  buddy: Buddy;
  onPicked: (c: Cosmetic, el: HTMLElement | null) => Promise<void>;
}) {
  const [choice, setChoice] = useState<Cosmetic | null>(null);
  const [busy, setBusy] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <Card className="space-y-3 bg-[#FFF3D6]">
      <div>
        <h2 className="text-xl font-semibold">✨ Level {level}! Pick a reward</h2>
        <p className="text-sm text-ink-soft">Choose how {buddy.name} grows. The genres you read change what shows up.</p>
      </div>
      <div role="radiogroup" aria-label="Rewards" className="grid grid-cols-3 gap-2">
        {options.map((c) => {
          const picked = choice?.id === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setChoice(c)}
              className={`flex flex-col items-center rounded-2xl p-2 text-center transition active:scale-[0.98] ${
                picked ? "bg-white ring-4 ring-plum" : "bg-white/70"
              }`}
            >
              <BuddyArt kind={buddy.kind} equipped={wear(buddy.equipped, c.id)} size={88} />
              <span className="text-sm font-bold leading-tight">{c.name}</span>
              <span className="text-[11px] text-ink-soft">
                {SLOT_LABELS[c.slot]}
                {c.genre !== "any" ? ` · ${GENRE_LABELS[c.genre]}` : ""}
              </span>
            </button>
          );
        })}
      </div>
      <Button
        ref={buttonRef}
        className="w-full"
        disabled={!choice || busy}
        onClick={async () => {
          if (!choice) return;
          setBusy(true);
          await onPicked(choice, buttonRef.current);
          setBusy(false);
        }}
      >
        {busy ? "Saving…" : choice ? `Choose the ${choice.name.toLowerCase()}` : "Tap one to choose"}
      </Button>
    </Card>
  );
}
