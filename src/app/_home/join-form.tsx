"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Notice, inputClass } from "@/components/ui";

export function JoinForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("join_club", { p_code: code });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/clubs/${data}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="join-code">Join code</label>
        <input
          id="join-code"
          className={`${inputClass} font-heading uppercase tracking-[0.3em]`}
          placeholder="ABC123"
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        />
        <Button type="submit" variant="soft" disabled={busy || code.length !== 6}>
          {busy ? "…" : "Join"}
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
    </form>
  );
}
