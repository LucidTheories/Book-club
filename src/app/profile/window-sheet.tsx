"use client";
// Tap the window: set the ZIP code whose weather shows outside.
import { useState } from "react";
import { WEATHER_WORDS, isUsZip, type WeatherReport } from "@/lib/sky";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { Sheet } from "@/components/sheet";

export type WeatherState = { zip: string | null; report: WeatherReport | null; error?: string };

export function WindowSheet({
  weather,
  onClose,
  onSaved,
}: {
  weather: WeatherState;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [zip, setZip] = useState(weather.zip ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const r = weather.report;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = zip.trim();
    if (!isUsZip(clean)) {
      setError("Please type a 5-digit US ZIP code, like 90210.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().from("room_settings").upsert({ zip: clean }, { onConflict: "user_id" });
    if (error) {
      setBusy(false);
      setError("Couldn't save that just now. Please try again.");
      return;
    }
    await onSaved();
    setBusy(false);
    onClose();
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data } = await supabase.auth.getClaims();
    const { error } = await supabase.from("room_settings").delete().eq("user_id", data?.claims?.sub ?? "");
    if (error) {
      setBusy(false);
      setError("Couldn't remove it just now. Please try again.");
      return;
    }
    await onSaved();
    setBusy(false);
    onClose();
  }

  return (
    <Sheet title="Your window" onClose={onClose}>
      <div className="space-y-4">
        {r ? (
          <p className="rounded-2xl bg-lavender-soft p-3 text-sm">
            Outside in <span className="font-bold">{r.place}</span>: {WEATHER_WORDS[r.weather]}
            {r.temperatureF !== null && <>, {r.temperatureF}°F</>}.
          </p>
        ) : (
          <p className="text-sm text-ink-soft">
            The window follows the time of day: sunrise, blue sky, sunset and stars. Add your ZIP code and it shows your real
            weather too (rain, snow, clouds…).
          </p>
        )}
        {weather.error && <Notice tone="error">{weather.error}</Notice>}
        <form onSubmit={save} className="space-y-3">
          <Field label="ZIP code">
            <input
              className={inputClass}
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              placeholder="90210"
              value={zip}
              onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <p className="text-xs text-ink-soft">Only you can see your ZIP code. Clubmates visiting your room see their own sky.</p>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </form>
        {weather.zip && (
          <Button variant="soft" className="w-full" disabled={busy} onClick={remove}>
            Remove my ZIP code
          </Button>
        )}
      </div>
    </Sheet>
  );
}
