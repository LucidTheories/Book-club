"use client";
/** 1–5 stars. Tap a star to rate; tap the same star again to clear. Read-only without onChange. */
export function Stars({ value, onChange, size = "md" }: { value: number | null; onChange?: (v: number | null) => void; size?: "sm" | "md" }) {
  if (!onChange) {
    if (!value) return null;
    return (
      <span className={size === "sm" ? "text-sm" : "text-lg"} aria-label={`${value} out of 5 stars`}>
        <span className="text-[#F2B33D]">{"★".repeat(value)}</span>
        <span className="text-lavender">{"★".repeat(5 - value)}</span>
      </span>
    );
  }
  return (
    <div role="radiogroup" aria-label="Rating" className="flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(value === n ? null : n)}
          className={`flex h-11 w-11 items-center justify-center text-3xl transition active:scale-90 ${
            value && n <= value ? "text-[#F2B33D]" : "text-lavender"
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
