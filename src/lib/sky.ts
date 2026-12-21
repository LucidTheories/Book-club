// What the sky outside the buddy-room window looks like: time of day and weather.
// Pure logic, so it can be unit tested.

export type Phase = "dawn" | "day" | "sunset" | "dusk" | "night";
export type Weather = "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";

/** Open-Meteo's weather codes (WMO) sorted into the few skies we draw. */
export function weatherFromCode(code: number | null | undefined): Weather {
  if (code === null || code === undefined || !Number.isFinite(code)) return "clear";
  if (code <= 1) return "clear";
  if (code <= 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  if (code >= 51 && code <= 82) return "rain";
  return "cloudy";
}

export const WEATHER_WORDS: Record<Weather, string> = {
  clear: "Clear skies",
  cloudy: "Cloudy",
  fog: "Foggy",
  rain: "Rainy",
  snow: "Snowy",
  storm: "Stormy",
};

/**
 * Rough sunrise and sunset (minutes after midnight) for each month, for when
 * we don't know where you are. Good enough for a cozy window.
 */
const ROUGH_SUN: Array<[number, number]> = [
  [7 * 60 + 15, 17 * 60 + 5], [6 * 60 + 55, 17 * 60 + 40], [7 * 60 + 15, 19 * 60 + 10], [6 * 60 + 30, 19 * 60 + 40],
  [5 * 60 + 55, 20 * 60 + 5], [5 * 60 + 40, 20 * 60 + 30], [5 * 60 + 55, 20 * 60 + 25], [6 * 60 + 20, 19 * 60 + 55],
  [6 * 60 + 50, 19 * 60 + 5], [7 * 60 + 15, 18 * 60 + 20], [6 * 60 + 50, 16 * 60 + 45], [7 * 60 + 10, 16 * 60 + 35],
];

export function roughSun(month: number): { sunrise: number; sunset: number } {
  const [sunrise, sunset] = ROUGH_SUN[((month % 12) + 12) % 12];
  return { sunrise, sunset };
}

/**
 * The part of the day, from the minutes after midnight and today's sunrise and sunset.
 *   dawn   : 45 min before sunrise to 30 min after
 *   day    : until 50 min before sunset
 *   sunset : the golden hour, until 15 min after sunset
 *   dusk   : the last purple light, until 45 min after sunset
 *   night  : the rest
 */
export function skyPhase(minutes: number, sunrise: number, sunset: number): Phase {
  const m = ((minutes % 1440) + 1440) % 1440;
  if (m < sunrise - 45 || m >= sunset + 45) return "night";
  if (m < sunrise + 30) return "dawn";
  if (m < sunset - 50) return "day";
  if (m < sunset + 15) return "sunset";
  return "dusk";
}

/** How far the sun is across the sky during the day: 0 at sunrise, 1 at sunset. */
export function sunProgress(minutes: number, sunrise: number, sunset: number): number {
  if (sunset <= sunrise) return 0.5;
  return Math.min(1, Math.max(0, (minutes - sunrise) / (sunset - sunrise)));
}

/** Minutes after midnight from an ISO-like local time "2026-12-21T07:12". */
export function minutesOf(localTime: string | null | undefined): number | null {
  const m = /T(\d{2}):(\d{2})/.exec(localTime ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** The time right now somewhere with this offset from UTC, as minutes after midnight. */
export function minutesAtOffset(now: Date, utcOffsetSeconds: number): number {
  const ms = now.getTime() + utcOffsetSeconds * 1000;
  const d = new Date(ms);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function isUsZip(input: string): boolean {
  return /^\d{5}$/.test(input.trim());
}

/** What /api/weather sends back. */
export type WeatherReport = {
  place: string; // e.g. "Beverly Hills, CA"
  weather: Weather;
  temperatureF: number | null;
  isDay: boolean;
  utcOffsetSeconds: number;
  sunrise: number | null; // minutes after midnight, local to the place
  sunset: number | null;
};

type OpenMeteo = {
  utc_offset_seconds?: number;
  current?: { weather_code?: number; is_day?: number; temperature_2m?: number };
  daily?: { sunrise?: string[]; sunset?: string[] };
};

export function parseForecast(place: string, json: OpenMeteo): WeatherReport {
  const t = json.current?.temperature_2m;
  return {
    place,
    weather: weatherFromCode(json.current?.weather_code),
    temperatureF: typeof t === "number" ? Math.round(t) : null,
    isDay: json.current?.is_day !== 0,
    utcOffsetSeconds: typeof json.utc_offset_seconds === "number" ? json.utc_offset_seconds : 0,
    sunrise: minutesOf(json.daily?.sunrise?.[0]),
    sunset: minutesOf(json.daily?.sunset?.[0]),
  };
}

type Zippopotam = { places?: Array<{ "place name"?: string; "state abbreviation"?: string; latitude?: string; longitude?: string }> };

export function parseZip(json: Zippopotam): { place: string; lat: number; lon: number } | null {
  const p = json.places?.[0];
  const lat = Number(p?.latitude);
  const lon = Number(p?.longitude);
  if (!p || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const place = [p["place name"], p["state abbreviation"]].filter(Boolean).join(", ");
  return { place: place || "Your town", lat, lon };
}

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * How the light inside the room changes through the evening (and back at dawn), 0 to 1:
 *   lamp      : fades up through sunset and dusk, fully on at night; fades out at dawn
 *   windowRim : soft light from the window on your buddy while the sky is glowing
 *   lampRim   : the lamp's light on your buddy, taking over as it gets fully dark
 */
export function roomLight(minutes: number, sunrise: number, sunset: number): { lamp: number; windowRim: number; lampRim: number } {
  const m = ((minutes % 1440) + 1440) % 1440;
  const midday = (sunrise + sunset) / 2;
  if (m >= midday || m < sunrise - 120) {
    // the evening (and the night before midnight wraps around)
    const t = m >= midday ? m - sunset : m + 1440 - sunset;
    return {
      lamp: smooth(-50, 45, t),
      windowRim: Math.min(smooth(-50, -15, t), 1 - smooth(15, 60, t)),
      lampRim: smooth(10, 55, t),
    };
  }
  // the morning
  const t = m - sunrise;
  return {
    lamp: 1 - smooth(-45, 30, t),
    windowRim: Math.min(smooth(-50, -10, t), 1 - smooth(30, 70, t)),
    lampRim: 1 - smooth(-50, -5, t),
  };
}
