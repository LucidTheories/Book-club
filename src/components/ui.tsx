import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "soft" | "peach" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-plum text-white hover:bg-plum-dark shadow-soft",
  soft: "bg-lavender text-plum hover:bg-[#d9d1ff]",
  peach: "bg-peach text-ink hover:bg-[#ffcdb6]",
  ghost: "bg-transparent text-plum hover:bg-lavender-soft",
  danger: "bg-white text-[#b4234a] ring-2 ring-[#f6c9d4] hover:bg-[#fff0f3]",
};

/** Every button is at least 44px tall: easy to tap with a thumb. */
export function buttonClass(variant: Variant = "primary", extra = "") {
  return [
    "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-5 py-2",
    "font-heading text-[15px] font-medium transition active:scale-[0.98]",
    "disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    extra,
  ].join(" ");
}

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function LinkButton({ variant = "primary", className = "", ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  // White by default; pass a bg-… class (e.g. bg-lavender-soft) to tint it.
  const bg = /(^|\s)bg-/.test(className) ? "" : "bg-white";
  return <div className={`rounded-3xl p-5 shadow-soft ${bg} ${className}`} {...props} />;
}

export const inputClass =
  "block min-h-11 w-full rounded-2xl border-2 border-lavender bg-white px-4 py-2 text-base text-ink " +
  "placeholder:text-ink-soft/70 focus:border-plum focus:outline-none";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-bold text-ink">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "success"; children: ReactNode }) {
  const tones = {
    info: "bg-lavender-soft text-ink",
    warn: "bg-peach-soft text-ink",
    error: "bg-[#fff0f3] text-[#8a1c3a]",
    success: "bg-mint text-[#1f5a3d]",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-2xl px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function BookCover({ src, title, size = "md" }: { src: string | null; title: string; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "h-16 w-11", md: "h-24 w-16", lg: "h-36 w-24" }[size];
  if (!src) {
    return (
      <div aria-hidden className={`${dims} flex shrink-0 items-center justify-center rounded-xl bg-peach text-2xl`}>
        📖
      </div>
    );
  }
  // Plain <img>: covers come straight from Open Library's free image server.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={`Cover of ${title}`} className={`${dims} shrink-0 rounded-xl bg-peach object-cover shadow-sm`} />;
}

const AVATAR_COLORS = ["bg-peach", "bg-lavender", "bg-mint", "bg-[#ffe7a8]"];

export function Avatar({ name, id, done, size = "md" }: { name: string; id: string; done?: boolean; size?: "sm" | "md" }) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const color = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  const dims = size === "sm" ? "h-8 w-8 text-sm" : "h-10 w-10 text-base";
  return (
    <span
      title={name}
      className={`relative inline-flex ${dims} shrink-0 items-center justify-center rounded-full font-heading font-semibold text-ink ring-2 ring-white ${color}`}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
      {done && (
        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-plum text-[10px] text-white">
          ✓
        </span>
      )}
    </span>
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="text-3xl font-semibold text-ink">{children}</h1>
      {sub && <p className="mt-1 text-ink-soft">{sub}</p>}
    </div>
  );
}

export function BackLink({ href, children = "Back" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-full px-3 font-bold text-plum hover:bg-lavender-soft">
      <span aria-hidden>←</span> {children}
    </Link>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-3xl bg-white/70" />
      ))}
    </div>
  );
}
