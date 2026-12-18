"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Notice } from "@/components/ui";

export function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setBusy(true);
    const { data, error } = await createClient().rpc("join_club", { p_code: code });
    if (error) {
      setBusy(false);
      return setError(error.message);
    }
    router.push(`/clubs/${data}`);
    router.refresh();
  }

  return (
    <div className="mt-5 space-y-3">
      <Button className="w-full" onClick={join} disabled={busy}>
        {busy ? "Joining…" : "Join the club"}
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
