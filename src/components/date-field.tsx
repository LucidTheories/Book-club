"use client";
import { useRef } from "react";
import { isValidIsoDate } from "@/lib/schedule";

/**
 * A date box that looks like a button with a calendar icon. The real date input
 * covers it invisibly, so a tap anywhere opens the phone's own calendar.
 */
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string, origin: HTMLElement | null) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pretty = isValidIsoDate(value)
    ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    : "Tap to pick a date";

  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-ink">{label}</span>
      <div
        ref={boxRef}
        className="relative flex min-h-11 w-full items-center gap-3 rounded-2xl border-2 border-lavender bg-lavender-soft px-4 py-2 transition focus-within:border-plum hover:border-plum"
      >
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-plum text-base">📅</span>
        <span className={`flex-1 ${isValidIsoDate(value) ? "font-heading text-lg font-semibold text-ink" : "text-ink-soft"}`}>{pretty}</span>
        <span aria-hidden className="text-sm font-bold text-plum">Change</span>
        <input
          ref={inputRef}
          type="date"
          value={value}
          aria-label={label}
          onClick={() => {
            try { inputRef.current?.showPicker?.(); } catch {}
          }}
          onChange={(e) => onChange(e.target.value, boxRef.current)}
          className="absolute inset-0 h-full w-full min-w-0 cursor-pointer appearance-none opacity-0"
        />
      </div>
    </label>
  );
}
