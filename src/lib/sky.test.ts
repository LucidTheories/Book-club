import { describe, expect, it } from "vitest";
import { isUsZip, minutesAtOffset, minutesOf, parseForecast, parseZip, roughSun, skyPhase, sunProgress, weatherFromCode, roomLight } from "./sky";

const H = (h: number, m = 0) => h * 60 + m;

describe("skyPhase", () => {
  const rise = H(7), set = H(17, 30);
  it("moves through dawn, day, sunset, dusk and night", () => {
    expect(skyPhase(H(3), rise, set)).toBe("night");
    expect(skyPhase(H(6, 30), rise, set)).toBe("dawn");
    expect(skyPhase(H(12), rise, set)).toBe("day");
    expect(skyPhase(H(17, 0), rise, set)).toBe("sunset");
    expect(skyPhase(H(17, 55), rise, set)).toBe("dusk");
    expect(skyPhase(H(18, 30), rise, set)).toBe("night");
    expect(skyPhase(H(23, 59), rise, set)).toBe("night");
  });
});

describe("weatherFromCode", () => {
  it("sorts weather codes into skies", () => {
    expect(weatherFromCode(0)).toBe("clear");
    expect(weatherFromCode(2)).toBe("cloudy");
    expect(weatherFromCode(45)).toBe("fog");
    expect(weatherFromCode(61)).toBe("rain");
    expect(weatherFromCode(81)).toBe("rain");
    expect(weatherFromCode(73)).toBe("snow");
    expect(weatherFromCode(86)).toBe("snow");
    expect(weatherFromCode(95)).toBe("storm");
    expect(weatherFromCode(undefined)).toBe("clear");
  });
});

describe("time helpers", () => {
  it("reads local times and offsets", () => {
    expect(minutesOf("2026-12-21T07:12")).toBe(H(7, 12));
    expect(minutesOf(undefined)).toBeNull();
    // 20:00 UTC is 12:00 in Los Angeles in winter (UTC-8)
    expect(minutesAtOffset(new Date("2026-12-21T20:00:00Z"), -8 * 3600)).toBe(H(12));
    expect(minutesAtOffset(new Date("2026-12-21T02:30:00Z"), -8 * 3600)).toBe(H(18, 30));
  });

  it("knows roughly when the sun is up in each month", () => {
    expect(roughSun(11).sunset).toBeLessThan(roughSun(5).sunset);
    expect(sunProgress(H(12, 15), H(7), H(17, 30))).toBeCloseTo(0.5, 1);
  });

  it("only takes 5-digit US ZIP codes", () => {
    expect(isUsZip("90210")).toBe(true);
    expect(isUsZip(" 02134 ")).toBe(true);
    expect(isUsZip("9021")).toBe(false);
    expect(isUsZip("SW1A 1AA")).toBe(false);
  });
});

describe("parsing", () => {
  it("turns a ZIP lookup into a place", () => {
    expect(
      parseZip({ places: [{ "place name": "Beverly Hills", "state abbreviation": "CA", latitude: "34.0901", longitude: "-118.4065" }] }),
    ).toEqual({ place: "Beverly Hills, CA", lat: 34.0901, lon: -118.4065 });
    expect(parseZip({})).toBeNull();
  });

  it("turns a forecast into a weather report", () => {
    expect(
      parseForecast("Beverly Hills, CA", {
        utc_offset_seconds: -28800,
        current: { weather_code: 3, is_day: 1, temperature_2m: 68.4 },
        daily: { sunrise: ["2026-12-21T06:55"], sunset: ["2026-12-21T16:48"] },
      }),
    ).toEqual({
      place: "Beverly Hills, CA",
      weather: "cloudy",
      temperatureF: 68,
      isDay: true,
      utcOffsetSeconds: -28800,
      sunrise: H(6, 55),
      sunset: H(16, 48),
    });
  });
});

describe("roomLight", () => {
  const rise = 7 * 60, set = 17 * 60;
  it("lamp is off in the day and fully on at night", () => {
    expect(roomLight(12 * 60, rise, set)).toEqual({ lamp: 0, windowRim: 0, lampRim: 0 });
    expect(roomLight(23 * 60, rise, set)).toEqual({ lamp: 1, windowRim: 0, lampRim: 1 });
    expect(roomLight(2 * 60, rise, set)).toEqual({ lamp: 1, windowRim: 0, lampRim: 1 });
  });
  it("lamp fades up gradually through the sunset", () => {
    const a = roomLight(set - 30, rise, set).lamp;
    const b = roomLight(set, rise, set).lamp;
    const c = roomLight(set + 30, rise, set).lamp;
    expect(0 < a && a < b && b < c && c < 1).toBe(true);
  });
  it("window light on the buddy at sunset hands over to the lamp at night", () => {
    expect(roomLight(set, rise, set).windowRim).toBe(1);
    expect(roomLight(set, rise, set).lampRim).toBe(0);
    const later = roomLight(set + 40, rise, set);
    expect(later.windowRim).toBeLessThan(0.5);
    expect(later.lampRim).toBeGreaterThan(0.5);
  });
  it("runs backwards at dawn", () => {
    expect(roomLight(rise, rise, set).lamp).toBeLessThan(1);
    expect(roomLight(rise, rise, set).windowRim).toBe(1);
    expect(roomLight(rise + 90, rise, set)).toEqual({ lamp: 0, windowRim: 0, lampRim: 0 });
  });
});
