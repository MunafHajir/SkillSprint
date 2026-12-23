/** Geometry + scripted "flights" (things moving along a path) shared by Concept scenes. */

export type Pt = { x: number; y: number };

export const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

export const pathLength = (pts: Pt[]) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0);

/** Point a fraction `k` (0–1) of the way along a polyline, by distance. */
export function along(pts: Pt[], k: number): Pt {
  if (pts.length === 1 || k <= 0) return pts[0];
  if (k >= 1) return pts[pts.length - 1];
  let left = pathLength(pts) * k;
  for (let i = 1; i < pts.length; i++) {
    const seg = dist(pts[i - 1], pts[i]);
    if (left <= seg) {
      const f = seg ? left / seg : 0;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f };
    }
    left -= seg;
  }
  return pts[pts.length - 1];
}

/** Something that travels along `path` from `start` for `dur` ms. If `lostAt` is set it vanishes at that fraction. */
export type Flight = {
  id: string;
  start: number;
  dur: number;
  path: Pt[];
  label: string;
  color: string;
  /** fraction of the path where the packet is dropped */
  lostAt?: number;
  /** linear motion (good for multi-hop paths) instead of ease-in-out */
  linear?: boolean;
};

/** Where a flight is at time t, or null if it isn't in the air. */
export function flightAt(f: Flight, t: number): { pos: Pt; k: number } | null {
  if (t < f.start || t >= f.start + f.dur) return null;
  const raw = (t - f.start) / f.dur;
  const k = f.linear ? raw : easeInOut(raw);
  const end = f.lostAt ?? 1;
  return { pos: along(f.path, k * end), k };
}

/** Small deterministic random generator so a run looks the same when replayed with the same seed. */
export function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}
