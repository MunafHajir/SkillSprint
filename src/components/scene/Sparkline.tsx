"use client";

import { useState } from "react";

/**
 * One measure over time: a thin line, the current value as text, an optional dashed
 * reference line (e.g. capacity) and a hover readout. One series per chart:
 * throughput and latency are always separate charts, never two scales in one.
 */
export function Sparkline({
  label,
  values,
  format,
  reference,
  referenceLabel,
  max,
  stepSec = 0.5,
}: {
  label: string;
  values: number[];
  format: (v: number) => string;
  reference?: number;
  referenceLabel?: string;
  /** fixed top of the scale; defaults to the data (and reference) maximum */
  max?: number;
  stepSec?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 300;
  const H = 64;
  const top = Math.max(max ?? 0, ...values, (reference ?? 0) * 1.15, 1e-9);
  const n = Math.max(values.length, 2);
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (v: number) => H - 4 - (Math.min(v, top) / top) * (H - 10);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const current = values.length ? values[values.length - 1] : undefined;
  const shown = hover !== null && values[hover] !== undefined ? hover : null;

  return (
    <figure className="rounded-xl border border-line bg-card px-3 pb-2 pt-2.5">
      <figcaption className="flex items-baseline justify-between gap-2 text-xs text-ink-soft">
        <span>{label}</span>
        <span className="font-mono text-sm font-bold text-ink">
          {shown !== null ? `${format(values[shown])} · ${((values.length - 1 - shown) * stepSec).toFixed(1)}s ago` : current !== undefined ? format(current) : "–"}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 block h-16 w-full touch-none"
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}, last ${Math.round(values.length * stepSec)} seconds. Now ${current !== undefined ? format(current) : "no data"}.`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
          setHover(Math.max(0, Math.min(values.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <line x1={0} x2={W} y1={H - 4} y2={H - 4} stroke="#e7e1d7" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {reference !== undefined && (
          <line x1={0} x2={W} y1={y(reference)} y2={y(reference)} stroke="#8a8f9c" strokeWidth={1} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        )}
        {values.length > 1 && <path d={d} fill="none" stroke="#1f2430" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        {shown !== null && (
          <line x1={x(shown)} x2={x(shown)} y1={0} y2={H} stroke="#5b6272" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {reference !== undefined && referenceLabel && (
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-soft">
          <svg width="16" height="4" aria-hidden>
            <line x1="0" x2="16" y1="2" y2="2" stroke="#8a8f9c" strokeWidth="1.5" strokeDasharray="3 3" />
          </svg>
          {referenceLabel}
        </p>
      )}
    </figure>
  );
}
