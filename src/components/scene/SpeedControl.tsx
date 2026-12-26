"use client";

import { SPEEDS, setSpeed, useSpeed } from "@/lib/speed";

/** Slow / Normal / Fast for every animated scene; one shared setting. */
export function SpeedControl({ className = "" }: { className?: string }) {
  const speed = useSpeed();
  return (
    <div role="radiogroup" aria-label="Animation speed" className={`inline-flex rounded-full border border-line bg-card p-0.5 text-xs font-semibold ${className}`}>
      {SPEEDS.map((s) => (
        <button
          key={s.id}
          role="radio"
          aria-checked={speed === s.id}
          onClick={() => setSpeed(s.id)}
          className={`rounded-full px-2.5 py-1 transition-colors ${speed === s.id ? "bg-concept text-white" : "text-ink-soft hover:text-ink"}`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
