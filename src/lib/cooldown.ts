// Works out how long to wait after Supabase says "too many sign-in emails".
// Pure functions, so they're easy to test.

export const HOUR_MS = 60 * 60 * 1000;

export type Cooldown = { until: number; exact: boolean };

/**
 * - Short cooldown: Supabase's message includes the seconds ("…after 37 seconds"),
 *   so we know exactly.
 * - Hourly limit: Supabase doesn't say when it resets, so we estimate one hour after
 *   the last link this browser sent (or one hour from now if we don't know).
 */
export function cooldownFromError(message: string, now: number, lastSentAt: number | null): Cooldown {
  const seconds = message.match(/(\d+)\s*seconds?/i);
  if (seconds) return { until: now + Number(seconds[1]) * 1000, exact: true };
  const fromLast = lastSentAt ? lastSentAt + HOUR_MS : 0;
  return { until: fromLast > now ? fromLast : now + HOUR_MS, exact: false };
}

/** "42:07" for minutes and seconds, or "1:00:00" for a full hour. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
