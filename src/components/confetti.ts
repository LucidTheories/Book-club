"use client";
// A tiny confetti burst made of colored dots. No library needed.
const COLORS = ["#6B55D0", "#FFD9C7", "#E6E0FF", "#D6F2E3", "#FFE7A8", "#FFB59E"];

export function confettiBurst(origin: HTMLElement | null) {
  if (!origin || typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const rect = origin.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement("span");
    const size = 6 + Math.random() * 6;
    Object.assign(dot.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      width: `${size}px`,
      height: `${size * (Math.random() > 0.5 ? 1 : 0.5)}px`,
      background: COLORS[i % COLORS.length],
      borderRadius: Math.random() > 0.4 ? "999px" : "2px",
      pointerEvents: "none",
      zIndex: "9999",
    });
    document.body.appendChild(dot);
    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 70;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 30;
    const anim = dot.animate(
      [
        { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 40}px)) scale(0.8) rotate(${Math.random() * 360}deg)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 300, easing: "cubic-bezier(.2,.7,.4,1)" },
    );
    anim.onfinish = () => dot.remove();
  }
}
