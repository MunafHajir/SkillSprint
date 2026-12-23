"use client";

export type WaterfallPhase = { key: string; label: string; ms: number };

/**
 * Browser-devtools-style timing chart drawn inside a scene's SVG.
 * Each phase is a row; its bar starts where the previous one ended and fills in as `elapsed` passes it.
 * Neutral grey for finished phases, the concept accent for the one happening now (or the one in focus).
 */
export function Waterfall({
  x,
  y,
  width,
  phases,
  elapsed,
  focus,
  rowH = 17,
}: {
  x: number;
  y: number;
  width: number;
  phases: WaterfallPhase[];
  /** model time in ms since the request started */
  elapsed: number;
  focus?: string;
  rowH?: number;
}) {
  const labelW = 92;
  const valueW = 64;
  const barW = width - labelW - valueW;
  const total = phases.reduce((s, p) => s + p.ms, 0) || 1;
  const scale = barW / total;
  let offset = 0;
  return (
    <g transform={`translate(${x} ${y})`}>
      {phases.map((p, i) => {
        const start = offset;
        offset += p.ms;
        const filled = Math.max(0, Math.min(p.ms, elapsed - start));
        const now = elapsed >= start && elapsed < start + p.ms;
        const hot = focus ? focus === p.key : now;
        const cy = i * rowH;
        const skipped = p.ms === 0;
        return (
          <g key={p.key} opacity={focus && !hot ? 0.55 : 1}>
            <text x={labelW - 8} y={cy + rowH / 2 + 4} textAnchor="end" fontSize={11} fontWeight={hot ? 800 : 600} fill={hot ? "#c2389a" : "#5b6272"}>
              {p.label}
            </text>
            <rect x={labelW + start * scale} y={cy + 3} width={Math.max(skipped ? 0 : 2, p.ms * scale)} height={rowH - 6} rx={3} fill="#efeae1" />
            <rect x={labelW + start * scale} y={cy + 3} width={filled * scale} height={rowH - 6} rx={3} fill={hot ? "#c2389a" : "#8a8f9c"} />
            <text x={width - 4} y={cy + rowH / 2 + 4} textAnchor="end" fontSize={11} fontFamily="var(--font-geist-mono)" fill={skipped ? "#9a948a" : "#1f2430"}>
              {skipped ? "skipped" : `${Math.round(filled)} ms`}
            </text>
          </g>
        );
      })}
    </g>
  );
}
