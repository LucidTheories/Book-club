"use client";
import { useState } from "react";
import { buttonClass } from "./ui";

/** Copies text to the clipboard (or opens the phone's share sheet if copying isn't allowed). */
export function CopyButton({
  text,
  label,
  variant = "soft",
  className = "",
}: {
  text: string | (() => string); // a function lets the text be built when tapped
  label: string;
  variant?: "primary" | "soft" | "peach" | "ghost";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const value = typeof text === "function" ? text() : text;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      if (navigator.share) await navigator.share({ text: value }).catch(() => {});
      else window.prompt("Copy this:", value);
    }
  }

  return (
    <button type="button" onClick={copy} className={buttonClass(variant, className)} aria-live="polite">
      {copied ? "Copied! ✓" : label}
    </button>
  );
}
