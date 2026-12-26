"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Packet } from "@/components/scene/pieces";
import { easeInOut } from "@/components/scene/path";
import type { Board, Hop, NodeNote, SceneFrame, SceneNode } from "@/content/case-studies/types";
import { currentRate } from "@/lib/speed";
import type { Brand } from "@/content/case-studies/brands";

export const SCENE_W = 920;
export const SCENE_H = 390;
// phones: nodes snake two per row (a U-shape), tables underneath
const NARROW_W = 420;
const NARROW_ROW = 190;
const CARD_W = 136;
const CARD_H = 74;

const visible = (t: number, at = 0, until = Infinity) => t >= at && t < until;

const NOTE_COLOR: Record<NodeNote["tone"], string> = { ok: "#1f9d63", fail: "#d64545", wait: "#c2389a", info: "#5b6272" };
const ROW_COLOR = { ok: "#17784b", fail: "#d64545", info: "#1f2430", muted: "#8a8f9c" } as const;

/** How long a frame takes to play out (ms). */
export function frameDuration(f: SceneFrame) {
  const ends = [
    ...(f.hops ?? []).map((h) => h.at + (h.dur ?? 850)),
    ...(f.notes ?? []).map((n) => n.at ?? 0),
    ...(f.boards ?? []).flatMap((b) => b.rows.map((r) => r.at ?? 0)),
  ];
  return Math.max(0, ...ends) + 250;
}

function NodeCard({ n, dim, brand }: { n: SceneNode; dim: boolean; brand?: Brand }) {
  return (
    <g transform={`translate(${n.x} ${n.y})`} opacity={dim ? 0.28 : 1}>
      <rect x={-CARD_W / 2} y={-CARD_H / 2} width={CARD_W} height={CARD_H} rx={18} fill="#fff" stroke="#1f2430" strokeWidth={2.5} />
      {n.brand && brand ? (
        <svg x={-12 * (brand.scale ?? 1)} y={-17 - 12 * (brand.scale ?? 1)} width={24 * (brand.scale ?? 1)} height={24 * (brand.scale ?? 1)} viewBox="0 0 24 24" role="img" aria-label={brand.title}>
          <path d={brand.path} fill={`#${brand.hex}`} fillRule="evenodd" />
        </svg>
      ) : (
        <text x={0} y={-6} textAnchor="middle" fontSize={24}>
          {n.icon}
        </text>
      )}
      <text x={0} y={18} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
        {n.label}
      </text>
      {n.sub && (
        <text x={0} y={CARD_H / 2 + 18} textAnchor="middle" fontSize={11} fill="#5b6272">
          {n.sub}
        </text>
      )}
    </g>
  );
}

function Note({ n, node }: { n: NodeNote; node: SceneNode }) {
  const w = Math.max(64, n.text.length * 6.6 + 18);
  return (
    <g transform={`translate(${node.x} ${node.y - CARD_H / 2 - 20})`}>
      <rect x={-w / 2} y={-11} width={w} height={22} rx={11} fill={NOTE_COLOR[n.tone]} />
      <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff">
        {n.text}
      </text>
    </g>
  );
}

function BoardView({ b, t }: { b: Board; t: number }) {
  const rows = b.rows.filter((r) => visible(t, r.at, r.until));
  const h = 34 + Math.max(1, rows.length) * 24;
  return (
    <g transform={`translate(${b.x} ${b.y})`}>
      <rect width={b.w} height={h} rx={14} fill="#fffdf8" stroke="#d9d1c3" strokeWidth={2} />
      <text x={12} y={21} fontSize={11} fontWeight={800} fill="#5b6272" letterSpacing={0.6}>
        {b.title.toUpperCase()}
      </text>
      {rows.length === 0 && (
        <text x={12} y={48} fontSize={12} fill="#8a8f9c">
          (nothing yet)
        </text>
      )}
      {rows.map((r, i) => (
        <text key={i} x={12} y={48 + i * 24} fontSize={12.5} fontWeight={700} fill={ROW_COLOR[r.tone ?? "info"]} fontFamily="var(--font-geist-mono)">
          {r.text}
        </text>
      ))}
    </g>
  );
}

function HopView({ h, t, nodes }: { h: Hop; t: number; nodes: Record<string, SceneNode> }) {
  const a = nodes[h.from];
  const b = nodes[h.to];
  const dur = h.dur ?? 850;
  const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const lane = (h.kind === "response" ? 16 : -16) + (h.lane ?? 0);
  // leave from the card edge facing the target, offset into a lane so requests and responses don't overlap
  const sx = Math.sign(b.x - a.x);
  const sy = Math.sign(b.y - a.y);
  const p0 = horizontal ? { x: a.x + (sx * CARD_W) / 2, y: a.y + lane } : { x: a.x + lane * 2.4, y: a.y + (sy * CARD_H) / 2 + sy * 30 };
  const p1 = horizontal ? { x: b.x - (sx * CARD_W) / 2, y: b.y + lane } : { x: b.x + lane * 2.4, y: b.y - (sy * CARD_H) / 2 - sy * 30 };
  const at = (k: number) => ({ x: p0.x + (p1.x - p0.x) * k, y: p0.y + (p1.y - p0.y) * k });
  const k = (t - h.at) / dur;
  if (h.lost) {
    if (k < 0) return null;
    if (k < 0.5) {
      const p = at(easeInOut(k * 2) / 2);
      return <Packet x={p.x} y={p.y} kind={h.kind} text={h.label} />;
    }
    const m = at(0.5);
    return (
      <g transform={`translate(${m.x} ${m.y})`}>
        <text x={0} y={6} textAnchor="middle" fontSize={20}>
          ⚡
        </text>
        <text x={horizontal ? 0 : 26} y={horizontal ? 30 : 6} textAnchor={horizontal ? "middle" : "start"} fontSize={11} fontWeight={800} fill="#d64545">
          lost
        </text>
      </g>
    );
  }
  if (k < 0 || k > 1) return null;
  const p = at(easeInOut(k));
  return <Packet x={p.x} y={p.y} kind={h.kind} text={h.label} />;
}

const narrowQuery = "(max-width: 640px)";
function useNarrow() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(narrowQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(narrowQuery).matches,
    () => false,
  );
}

/** Re-lays a left-to-right scene for phones: two nodes per row, snaking, tables in a row underneath. */
function toNarrow(nodes: SceneNode[], frame: SceneFrame) {
  const placed = nodes.map((n, i) => {
    const row = Math.floor(i / 2);
    const col = row % 2 === 0 ? i % 2 : 1 - (i % 2);
    return { ...n, x: col === 0 ? 100 : 320, y: 80 + row * NARROW_ROW };
  });
  const rows = Math.ceil(nodes.length / 2);
  const boardsY = 80 + (rows - 1) * NARROW_ROW + 82;
  const srcBoards = [...(frame.boards ?? [])].sort((p, q) => p.x - q.x);
  const boards = srcBoards.map((b, i) => ({ ...b, x: 14 + i * 200, y: boardsY, w: 192 }));
  const tallest = Math.max(0, ...srcBoards.map((b) => 34 + Math.max(1, b.rows.length) * 24));
  return { nodes: placed, frame: { ...frame, boards }, w: NARROW_W, h: boardsY + (boards.length ? tallest + 14 : 0) };
}

/**
 * Plays one story beat: packets hop between nodes on a timeline, notes and table rows
 * appear on cue. `playKey` restarts it. With reduced motion it shows the end state.
 */
export function ArchScene({
  nodes,
  frame,
  playKey,
  links,
  brand,
}: {
  nodes: SceneNode[];
  /** logo for nodes marked `brand` */
  brand?: Brand;
  frame: SceneFrame;
  playKey: string | number;
  /** which nodes are wired together; defaults to each node and the next */
  links?: [string, string][];
}) {
  const reduced = useReducedMotion();
  const total = frameDuration(frame);
  const [t, setT] = useState(0);

  useEffect(() => {
    if (reduced) {
      setT(total);
      return;
    }
    let raf = 0;
    let last = performance.now();
    let el = 0;
    const loop = (now: number) => {
      el += Math.min(now - last, 100) * currentRate(); // app-wide speed
      last = now;
      setT(Math.min(el, total));
      if (el < total) raf = requestAnimationFrame(loop);
    };
    setT(0);
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playKey, total, reduced]);

  const narrow = useNarrow();
  const layout = narrow ? toNarrow(nodes, frame) : { nodes, frame, w: SCENE_W, h: SCENE_H };
  nodes = layout.nodes;
  frame = layout.frame;
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const dim = new Set(frame.dim ?? []);

  return (
    <svg viewBox={`0 0 ${layout.w} ${layout.h}`} className="block h-auto w-full" role="img" aria-label="Architecture scene">
      {(links ? links.map(([a, b]) => [byId[a], byId[b]] as const) : nodes.slice(1).map((n, i) => [nodes[i], n] as const)).map(([p, n]) => {
        const horizontal = Math.abs(n.x - p.x) >= Math.abs(n.y - p.y);
        const sx = Math.sign(n.x - p.x);
        const sy = Math.sign(n.y - p.y);
        return (
          <line
            key={`${p.id}-${n.id}`}
            x1={horizontal ? p.x + (sx * CARD_W) / 2 : p.x}
            x2={horizontal ? n.x - (sx * CARD_W) / 2 : n.x}
            y1={horizontal ? p.y : p.y + (sy * CARD_H) / 2}
            y2={horizontal ? n.y : n.y - (sy * CARD_H) / 2}
            stroke="#e2dbcf"
            strokeWidth={2}
            strokeDasharray="5 7"
            opacity={dim.has(n.id) || dim.has(p.id) ? 0.3 : 1}
          />
        );
      })}
      {nodes.map((n) => (
        <NodeCard key={n.id} n={n} dim={dim.has(n.id)} brand={brand} />
      ))}
      {(frame.boards ?? []).map((b) => (
        <BoardView key={b.id} b={b} t={t} />
      ))}
      {(frame.hops ?? []).map((h, i) => (
        <HopView key={i} h={h} t={t} nodes={byId} />
      ))}
      {(frame.notes ?? [])
        .filter((n) => visible(t, n.at, n.until))
        .map((n, i) => (
          <Note key={`${n.node}-${i}`} n={n} node={byId[n.node]} />
        ))}
    </svg>
  );
}
