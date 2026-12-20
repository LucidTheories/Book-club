"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Field, Notice, inputClass } from "@/components/ui";

/** Sign in without an email: Supabase makes a guest account in this browser. */
export function GuestForm({ next }: { next: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const displayName = name.trim().slice(0, 40);
    if (!displayName) return;
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInAnonymously({
      options: { data: { display_name: displayName } },
    });
    if (error) {
      setBusy(false);
      setError(
        /anonymous/i.test(error.message)
          ? "Guest sign-in isn't switched on yet. Please use your email for now."
          : error.message,
      );
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <Card className="bg-lavender-soft">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Or continue as a guest</h2>
          <p className="text-sm text-ink-soft">
            No email needed. Your clubs stay in this browser, and you can save them with an email later.
          </p>
        </div>
        <Field label="What should we call you?" hint="Your clubmates will see this name.">
          <input
            required
            maxLength={40}
            autoComplete="nickname"
            placeholder="Bookworm Bea"
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="peach" className="w-full" disabled={busy || !name.trim()}>
          {busy ? "Making your guest pass…" : "Continue as a guest"}
        </Button>
      </form>
    </Card>
  );
}
