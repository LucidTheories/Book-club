"use client";
import { useCallback, useEffect, useState } from "react";
import { formatCountdown } from "@/lib/cooldown";
import { createClient } from "@/lib/supabase/client";

export type EmailSlots = { used: number; limit: number; nextFreeAt: number | null };

/** Live "sign-in links left this hour" numbers. Refreshes itself. */
export function useEmailSlots() {
  const [slots, setSlots] = useState<EmailSlots | null>(null);
  const [now, setNow] = useState(0);

  const refresh = useCallback(async () => {
    const { data, error } = await createClient().rpc("email_slots");
    const row = Array.isArray(data) ? data[0] : null;
    if (error || !row) return setSlots(null); // counter not set up: just hide it
    setSlots({
      used: row.used,
      limit: row.slot_limit,
      nextFreeAt: row.next_free_at ? new Date(row.next_free_at).getTime() : null,
    });
    setNow(Date.now());
  }, []);

  // Load now, re-check every 30 seconds and whenever the page comes back into view.
  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const poll = setInterval(refresh, 30_000);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Tick every second for the countdown; re-check the moment a slot should free up.
  useEffect(() => {
    if (!slots?.nextFreeAt) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (slots.nextFreeAt && t >= slots.nextFreeAt) refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [slots, refresh]);

  return { slots, now, refresh };
}

export function EmailSlotsBadge({ slots, now }: { slots: EmailSlots; now: number }) {
  const left = Math.max(slots.limit - slots.used, 0);
  const wait = slots.nextFreeAt && slots.used > 0 ? formatCountdown(slots.nextFreeAt - now) : null;
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ${left > 0 ? "bg-lavender-soft" : "bg-peach-soft"}`}
      aria-live="polite"
    >
      <span aria-hidden className="flex shrink-0 gap-0.5 text-lg">
        {Array.from({ length: slots.limit }).map((_, i) => (
          <span key={i} className={i < left ? "" : "opacity-25 grayscale"}>☕</span>
        ))}
      </span>
      <span>
        <strong className="font-heading tabular-nums">
          {left} of {slots.limit}
        </strong>{" "}
        sign-in {slots.limit === 1 ? "link" : "links"} left this hour
        {wait && (
          <span className="block text-ink-soft">
            {left > 0 ? "Another refills" : "Next one refills"} in about{" "}
            <strong className="tabular-nums text-ink">{wait}</strong>
          </span>
        )}
      </span>
    </div>
  );
}
