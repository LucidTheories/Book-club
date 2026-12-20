"use client";
import { use, useEffect, useState } from "react";
import { cooldownFromError, formatCountdown, type Cooldown } from "@/lib/cooldown";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";
import { Button, Card, Field, Notice, inputClass } from "@/components/ui";
import { EmailSlotsBadge, useEmailSlots } from "./email-slots";
import { GuestForm } from "./guest-form";

const COOLDOWN_KEY = "bookclub:email-cooldown";
const LAST_SENT_KEY = "bookclub:last-link-sent";

export function LoginForm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = use(searchParams);
  const rawNext = safeNext(typeof params.next === "string" ? params.next : null);
  // When Supabase rejects an email link it adds "error_code=otp_expired" (or similar)
  // to the address. Show our friendly note, and don't carry the error along.
  const supabaseLinkError = /[?&#]error(_code)?=/.test(rawNext);
  const next = supabaseLinkError ? "/" : rawNext;
  const linkError = params.error === "link" || supabaseLinkError;

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<Cooldown | null>(null);
  const [now, setNow] = useState(0);
  const [refilled, setRefilled] = useState(false);
  const { slots, now: slotsNow, refresh: refreshSlots } = useEmailSlots();

  // Pick up a running timer after a reload.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COOLDOWN_KEY) ?? "null") as Cooldown | null;
      /* eslint-disable react-hooks/set-state-in-effect -- restore saved timer once, in the browser */
      if (saved && saved.until > Date.now()) {
        setCooldown(saved);
        setNow(Date.now());
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {}
  }, []);

  // Tick once a second while waiting; unlock the button at zero.
  useEffect(() => {
    if (!cooldown) return;
    const id = setInterval(() => {
      const t = Date.now();
      if (t >= cooldown.until) {
        setCooldown(null);
        setRefilled(true);
        localStorage.removeItem(COOLDOWN_KEY);
      } else setNow(t);
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cooldown) return;
    setStatus("sending");
    setError(null);
    setRefilled(false);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setStatus("idle");
      if (error.status === 429) {
        const t = Date.now();
        const lastSent = Number(localStorage.getItem(LAST_SENT_KEY)) || null;
        let next = cooldownFromError(error.message, t, lastSent);
        // The live counter knows when the next slot frees up: a better estimate.
        if (!next.exact && slots?.nextFreeAt && slots.nextFreeAt > t) next = { until: slots.nextFreeAt, exact: false };
        refreshSlots();
        localStorage.setItem(COOLDOWN_KEY, JSON.stringify(next));
        setCooldown(next);
        setNow(t);
      } else setError(error.message);
      return;
    }
    localStorage.setItem(LAST_SENT_KEY, String(Date.now()));
    refreshSlots();
    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <Card className="text-center">
        <div aria-hidden className="mb-2 text-4xl">💌</div>
        <h2 className="text-xl font-semibold">Check your email</h2>
        <p className="mt-2 text-ink-soft">
          We sent a sign-in link to <strong className="text-ink">{email}</strong>. Tap it on this device to come
          right in.
        </p>
        <Button variant="ghost" className="mt-4" onClick={() => setStatus("idle")}>
          Use a different email
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
    <Card>
      <form onSubmit={onSubmit} className="space-y-4">
        {linkError && (
          <Notice tone="warn">
            That sign-in link didn&apos;t work. It may have expired or been opened in a different browser. Ask for a
            new one below.
          </Notice>
        )}
        <Field label="Your email" hint="No password needed. We'll email you a link.">
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        {slots && !cooldown && <EmailSlotsBadge slots={slots} now={slotsNow} />}
        {error && <Notice tone="error">{error}</Notice>}
        {cooldown && (
          <Notice tone="warn">
            OMG, so many people have tried to sign in lately! Our cups runneth over, but your sign-in spout runneth
            dry. ☕ Please try again in {cooldown.exact ? "" : "about "}
            <strong className="font-heading tabular-nums">{formatCountdown(cooldown.until - now)}</strong>. I should
            have pleaded for more sign-in links to hand out by then.
          </Notice>
        )}
        {refilled && <Notice tone="success">Your sign-in spout is refilled! 🫖 Try again now.</Notice>}
        <Button type="submit" className="w-full" disabled={status === "sending" || cooldown !== null}>
          {status === "sending"
            ? "Sending…"
            : cooldown
              ? `Try again in ${formatCountdown(cooldown.until - now)}`
              : "Email me a sign-in link"}
        </Button>
      </form>
    </Card>
    <GuestForm next={next} />
    </div>
  );
}
