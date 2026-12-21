// The weather outside your buddy's window, from the ZIP code you saved.
// Uses two free services that need no key: Zippopotam (ZIP → place) and
// Open-Meteo (place → weather, sunrise and sunset).
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUsZip, parseForecast, parseZip, type WeatherReport } from "@/lib/sky";

const HEADERS = { "User-Agent": "BookwormBuddies/1.0", Accept: "application/json" };
const FRESH_FOR = 15 * 60 * 1000; // weather doesn't change much in 15 minutes
const cache = new Map<string, { at: number; report: WeatherReport }>();

async function getJson(url: string) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`weather service returned ${res.status}`);
  return res.json();
}

async function weatherForZip(zip: string): Promise<WeatherReport | null> {
  const hit = cache.get(zip);
  if (hit && Date.now() - hit.at < FRESH_FOR) return hit.report;
  const where = parseZip((await getJson(`https://api.zippopotam.us/us/${zip}`)) ?? {});
  if (!where) return null;
  const params = new URLSearchParams({
    latitude: where.lat.toFixed(3),
    longitude: where.lon.toFixed(3),
    current: "weather_code,is_day,temperature_2m",
    daily: "sunrise,sunset",
    timezone: "auto",
    forecast_days: "1",
    temperature_unit: "fahrenheit",
  });
  const report = parseForecast(where.place, (await getJson(`https://api.open-meteo.com/v1/forecast?${params}`)) ?? {});
  cache.set(zip, { at: Date.now(), report });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return report;
}

export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const { data: settings } = await supabase.from("room_settings").select("zip").eq("user_id", userId).maybeSingle();
  const zip = (settings?.zip as string | null | undefined) ?? null;
  if (!zip || !isUsZip(zip)) return NextResponse.json({ zip: null, report: null });

  try {
    const report = await weatherForZip(zip);
    if (!report) return NextResponse.json({ zip, report: null, error: "We couldn't find that ZIP code." });
    return NextResponse.json({ zip, report });
  } catch {
    return NextResponse.json({ zip, report: null, error: "The weather service isn't answering right now." });
  }
}
