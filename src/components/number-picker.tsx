"use client";
import { useId, useRef, useState } from "react";
import { inputClass } from "./ui";

/** A box you tap to open a grid of 1–9 buttons (plus "10+" to type a bigger number). */
export function NumberPicker({
  label,
  value,
  onChange,
  max,
  unit,
}: {
  label: string;
  value: string;
  onChange: (value: string, origin: HTMLElement | null) => void;
  max: number;
  unit: [string, string]; // e.g. ["meeting", "meetings"]
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(Number(value) > 9);
  const boxRef = useRef<HTMLButtonElement>(null);
  const n = Number(value);

  function pick(v: number) {
    setTyping(false);
    setOpen(false);
    onChange(String(v), boxRef.current);
  }

  return (
    <div className="relative">
      <span id={`${id}-label`} className="mb-1.5 block text-sm font-bold text-ink">{label}</span>
      <button
        ref={boxRef}
        type="button"
        aria-expanded={open}
        aria-labelledby={`${id}-label`}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2 text-left transition ${
          open ? "border-plum bg-lavender-soft" : "border-lavender bg-lavender-soft hover:border-plum"
        }`}
      >
        <span className={n > 0 ? "font-heading text-lg font-semibold text-ink" : "text-ink-soft"}>
          {n > 0 ? `${n} ${n === 1 ? unit[0] : unit[1]}` : "Tap to choose"}
        </span>
        <span aria-hidden className={`text-plum transition ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <div className="mt-2 rounded-2xl bg-white p-2 shadow-soft ring-2 ring-lavender" role="group" aria-label={`Choose ${label.toLowerCase()}`}>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: Math.min(9, max) }, (_, i) => i + 1).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={n === v}
                onClick={() => pick(v)}
                className={`min-h-11 rounded-xl font-heading text-lg font-semibold transition active:scale-95 ${
                  n === v ? "bg-plum text-white" : "bg-lavender-soft text-plum hover:bg-lavender"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          {max > 9 &&
            (typing ? (
              <input
                type="number"
                inputMode="numeric"
                min={10}
                max={max}
                autoFocus
                aria-label={`${label} (10 or more)`}
                placeholder={`10–${max}`}
                className={`${inputClass} mt-2`}
                defaultValue={n > 9 ? n : ""}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), (e.target as HTMLInputElement).blur())}
                onBlur={(e) => {
                  const v = Math.floor(Number(e.target.value));
                  if (v >= 1 && v <= max) pick(v);
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => setTyping(true)}
                className={`mt-2 min-h-11 w-full rounded-xl font-heading font-semibold transition ${
                  n > 9 ? "bg-plum text-white" : "bg-peach-soft text-ink hover:bg-peach"
                }`}
              >
                {n > 9 ? `${n} ✓ (change)` : "10 or more…"}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
