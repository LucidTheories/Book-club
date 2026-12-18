"use client";
import { use, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";
import { Button, Card, Field, Notice, inputClass } from "@/components/ui";

export function LoginForm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = use(searchParams);
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const linkError = params.error === "link";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setStatus("idle");
      setError(
        error.status === 429
          ? "OMG, so many people have tried to sign in lately! Our cups runneth over, but your sign-in spout runneth dry. ☕ Please try again in an hour. I should have pleaded for more sign-in links to hand out by then."
          : error.message,
      );
      return;
    }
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
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Email me a sign-in link"}
        </Button>
      </form>
    </Card>
  );
}
