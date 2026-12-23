"use client";

import { useState } from "react";
import { LAYER_META, LAYER_ORDER, type LayerType } from "@/content/types";

type Point = { day: string } & Record<LayerType, number>;

// Validated categorical palette (dataviz validator: all checks pass on #fff).
const COLOR: Record<LayerType, string> = { knowledge: "#2f6fea", concept: "#c2389a", skill: "#c77700" };

const W = 640;
const H = 260;
const M = { top: 16, right: 92, bottom: 30, left: 36 };

const toDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmt = (day: string) => toDate(day).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Growth over time: one 0–100 axis, three lines, direct end labels + legend, hover crosshair, table view. */
export function GrowthChart({ data }: { data: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  if (data.length < 2) {
    return (
      <p className="rounded-2xl bg-paper p-6 text-center text-sm text-ink-soft">
        Take checks on at least two different days to see your growth over time.
      </p>
    );
  }

  const t0 = toDate(data[0].day).getTime();
  const t1 = toDate(data[data.length - 1].day).getTime();
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const x = (day: string) => M.left + (t1 === t0 ? iw / 2 : ((toDate(day).getTime() - t0) / (t1 - t0)) * iw);
  const y = (v: number) => M.top + ih - (v / 100) * ih;

  // direct end labels, nudged apart so they never collide
  const last = data[data.length - 1];
  const ends = LAYER_ORDER.map((l) => ({ l, y: y(last[l]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15);

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * iw + M.left;
    let best = 0;
    data.forEach((d, i) => {
      if (Math.abs(x(d.day) - px) < Math.abs(x(data[best].day) - px)) best = i;
    });
    setHover(best);
  };

  const h = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-sm">
        {LAYER_ORDER.map((l) => (
          <span key={l} className="flex items-center gap-1.5 text-ink-soft">
            <span className="h-0.5 w-4 rounded" style={{ background: COLOR[l] }} />
            {LAYER_META[l].label}
          </span>
        ))}
        <button onClick={() => setTable((t) => !t)} className="ml-auto text-sm font-semibold text-ink-soft underline">
          {table ? "Show chart" : "Show table"}
        </button>
      </div>

      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th className="py-2 font-medium">Day</th>
                {LAYER_ORDER.map((l) => (
                  <th key={l} className="py-2 text-right font-medium">{LAYER_META[l].label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day} className="border-b border-line/60">
                  <td className="py-1.5">{fmt(d.day)}</td>
                  {LAYER_ORDER.map((l) => (
                    <td key={l} className="py-1.5 text-right font-mono">{d[l]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Growth scores over time">
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="#efe9df" />
                <text x={M.left - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#5b6272">{v}</text>
              </g>
            ))}
            <text x={M.left} y={H - 8} fontSize={11} fill="#5b6272">{fmt(data[0].day)}</text>
            <text x={W - M.right} y={H - 8} textAnchor="end" fontSize={11} fill="#5b6272">{fmt(last.day)}</text>

            {LAYER_ORDER.map((l) => (
              <path
                key={l}
                d={data.map((d, i) => `${i ? "L" : "M"}${x(d.day)},${y(d[l])}`).join(" ")}
                fill="none"
                stroke={COLOR[l]}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}

            {ends.map(({ l, y: ly }) => (
              <g key={l}>
                <circle cx={x(last.day)} cy={y(last[l])} r={4} fill={COLOR[l]} stroke="#fff" strokeWidth={2} />
                <text x={W - M.right + 10} y={ly + 4} fontSize={12} fill="#1f2430">
                  {LAYER_META[l].short} · {last[l]}
                </text>
              </g>
            ))}

            {h && (
              <g>
                <line x1={x(h.day)} x2={x(h.day)} y1={M.top} y2={M.top + ih} stroke="#1f2430" strokeOpacity={0.25} />
                {LAYER_ORDER.map((l) => (
                  <circle key={l} cx={x(h.day)} cy={y(h[l])} r={5} fill={COLOR[l]} stroke="#fff" strokeWidth={2} />
                ))}
              </g>
            )}

            <rect
              x={M.left}
              y={M.top}
              width={iw}
              height={ih}
              fill="transparent"
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
            />
          </svg>

          {h && (
            <div
              className="pointer-events-none absolute top-2 rounded-xl border border-line bg-card px-3 py-2 text-xs shadow-md"
              style={{
                left: `${(x(h.day) / W) * 100}%`,
                transform: x(h.day) > W / 2 ? "translateX(calc(-100% - 10px))" : "translateX(10px)",
              }}
            >
              <p className="mb-1 font-semibold">{fmt(h.day)}</p>
              {LAYER_ORDER.map((l) => (
                <p key={l} className="flex items-center gap-2 text-ink">
                  <span className="h-2 w-2 rounded-full" style={{ background: COLOR[l] }} />
                  {LAYER_META[l].label}
                  <span className="ml-auto pl-3 font-mono">{h[l]}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
