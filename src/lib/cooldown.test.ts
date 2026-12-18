import { describe, expect, it } from "vitest";
import { HOUR_MS, cooldownFromError, formatCountdown } from "./cooldown";

const NOW = 1_800_000_000_000;

describe("cooldownFromError", () => {
  it("uses the exact seconds when Supabase gives them", () => {
    expect(
      cooldownFromError("For security purposes, you can only request this after 37 seconds.", NOW, null),
    ).toEqual({ until: NOW + 37_000, exact: true });
  });

  it("estimates one hour after the last link this browser sent", () => {
    const lastSent = NOW - 20 * 60 * 1000; // 20 minutes ago
    expect(cooldownFromError("email rate limit exceeded", NOW, lastSent)).toEqual({
      until: lastSent + HOUR_MS,
      exact: false,
    });
  });

  it("falls back to an hour from now when the last send is unknown or too old", () => {
    expect(cooldownFromError("email rate limit exceeded", NOW, null)).toEqual({ until: NOW + HOUR_MS, exact: false });
    expect(cooldownFromError("email rate limit exceeded", NOW, NOW - 2 * HOUR_MS)).toEqual({
      until: NOW + HOUR_MS,
      exact: false,
    });
  });
});

describe("formatCountdown", () => {
  it("formats minutes and seconds", () => {
    expect(formatCountdown(42 * 60_000 + 7_000)).toBe("42:07");
    expect(formatCountdown(59_000)).toBe("0:59");
    expect(formatCountdown(HOUR_MS)).toBe("1:00:00");
  });
  it("rounds up and never goes below zero", () => {
    expect(formatCountdown(500)).toBe("0:01");
    expect(formatCountdown(-5_000)).toBe("0:00");
  });
});
