"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Field, Notice, inputClass } from "@/components/ui";

/** Lets a guest attach an email, so they can sign in from anywhere later. */
export function SaveGuestCard() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const { error } = await createClient().auth.updateUser(
      { email: email.trim() },
      { emailRedirectTo: `${window.location.origin}/auth/confirm?next=/` },
    );
    if (error) {
      setStatus("idle");
      if (error.status === 429)
        setError("Our sign-in spout runneth dry for now. ☕ Please try again in about an hour.");
      else if (/already|registered|exists/i.test(error.message))
        setError("That email already has an account. Sign out and sign in with it instead (your guest clubs won't move over).");
      else setError(error.message);
      return;
    }
    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <Card className="bg-mint/40">
        <p className="font-semibold">💌 Check your email</p>
        <p className="mt-1 text-sm text-ink-soft">
          Tap the link we sent to <strong className="text-ink">{email}</strong> on this device and your account is saved. Until then
          you&apos;re still a guest.
        </p>
      </Card>
    );
  }

  return (
    <Card className="bg-peach-soft">
      <form onSubmit={onSubmit} className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">You&apos;re a guest 👋</h2>
          <p className="text-sm text-ink-soft">
            Save your account with an email so you don&apos;t lose it. Your clubs, ticks and comments all stay.
          </p>
        </div>
        <Field label="Your email">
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
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Save my account"}
        </Button>
      </form>
    </Card>
  );
}

/** Signing out of a guest account loses it for good, so ask first. */
export function GuestSignOut() {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="min-h-11 shrink-0 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-lavender-soft"
      >
        Sign out
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-label="Sign out of guest account?" className="fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-4 sm:items-center">
      <Card className="w-full max-w-sm space-y-3">
        <h2 className="text-lg font-semibold">Leave your guest account?</h2>
        <p className="text-sm text-ink-soft">
          Guest accounts live only in this browser. If you sign out before saving it with an email, you can&apos;t get
          back in, and your clubs will be lost.
        </p>
        <Button className="w-full" onClick={() => setAsking(false)}>
          Stay signed in
        </Button>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="danger" className="w-full">
            Sign out anyway
          </Button>
        </form>
      </Card>
    </div>
  );
}
