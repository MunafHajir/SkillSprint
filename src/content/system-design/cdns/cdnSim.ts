/**
 * CDN simulation: users in five regions load files from one origin server, either directly or
 * through an edge server near them that caches files for a while (TTL).
 *
 * Times are real milliseconds (what we report); the scene plays them SLOW× slower so you can follow.
 */

import type { Pt } from "@/components/scene/path";

export const SLOW = 6;
export const FILES = 6;
const ORIGIN_WORK = 20; // ms the origin spends per request
const EDGE_RTT = 20; // round trip user ↔ nearby edge

export type Region = { name: string; user: Pt; edge: Pt; rtt: number };

export const ORIGIN: Pt = { x: 215, y: 120 };

export const REGIONS: Region[] = [
  { name: "New York", user: { x: 90, y: 250 }, edge: { x: 150, y: 210 }, rtt: 15 },
  { name: "São Paulo", user: { x: 250, y: 330 }, edge: { x: 295, y: 285 }, rtt: 120 },
  { name: "London", user: { x: 470, y: 80 }, edge: { x: 420, y: 120 }, rtt: 80 },
  { name: "Mumbai", user: { x: 640, y: 215 }, edge: { x: 575, y: 225 }, rtt: 190 },
  { name: "Sydney", user: { x: 730, y: 335 }, edge: { x: 665, y: 315 }, rtt: 230 },
];

export type CdnParams = {
  cdn: boolean;
  /** requests per second from each region */
  ratePerRegion: number;
  /** how long an edge keeps a file, in (scene) seconds */
  ttlSec: number;
  /** share of requests that are personal (a cart, a feed) and can't be cached */
  personal: number;
  originDown: boolean;
};

type Leg = { from: Pt; to: Pt; real: number; back: boolean };
export type Kind = "hit" | "miss" | "personal" | "direct";

export type CdnReq = {
  id: number;
  region: number;
  file: number;
  kind: Kind;
  legs: Leg[];
  leg: number;
  legStart: number;
  born: number;
  failed: boolean;
  /** leg index after which the edge stores the file */
  storeAfter: number;
  /** real ms spent waiting at the edge for a fetch already under way */
  waited: number;
};

export type CdnState = {
  t: number;
  nextId: number;
  nextArrival: number[];
  seed: number;
  reqs: CdnReq[];
  /** edge caches: region -> file -> stored at (scene ms) */
  edges: Map<number, number>[];
  /** fetches under way: region -> file -> scene time the file arrives at the edge */
  pending: Map<number, number>[];
  done: { at: number; region: number; real: number; kind: Kind; failed: boolean }[];
  originHits: number[];
  history: { avg: number; originLoad: number }[];
  lastSample: number;
};

const WINDOW = 6000;

/** `warm`: every edge starts with a fresh copy of every file. */
export const initialCdn = (warm = false): CdnState => ({
  t: 0,
  nextId: 1,
  nextArrival: REGIONS.map((_, i) => 150 + i * 170),
  seed: 5,
  reqs: [],
  edges: REGIONS.map(() => new Map(warm ? Array.from({ length: FILES }, (_, f) => [f, 0] as [number, number]) : [])),
  pending: REGIONS.map(() => new Map()),
  done: [],
  originHits: [],
  history: [],
  lastSample: 0,
});

function rand(s: CdnState) {
  let x = s.seed;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  s.seed = x >>> 0 || 1;
  return (s.seed % 100000) / 100000;
}

/** Real milliseconds a request takes, end to end. */
export function realLatency(kind: Kind, rtt: number) {
  if (kind === "hit") return EDGE_RTT;
  if (kind === "direct") return rtt + ORIGIN_WORK;
  return EDGE_RTT + rtt + ORIGIN_WORK;
}

function plan(s: CdnState, p: CdnParams, region: number): CdnReq {
  const r = REGIONS[region];
  const file = Math.floor(rand(s) * FILES);
  const personal = rand(s) < p.personal;
  const half = (ms: number) => ms / 2;
  let kind: Kind;
  let legs: Leg[];
  let storeAfter = -1;
  if (!p.cdn) {
    kind = "direct";
    legs = [
      { from: r.user, to: ORIGIN, real: half(r.rtt) + ORIGIN_WORK, back: false },
      { from: ORIGIN, to: r.user, real: half(r.rtt), back: true },
    ];
  } else {
    const stored = s.edges[region].get(file);
    const fresh = stored !== undefined && s.t - stored <= p.ttlSec * 1000;
    const arriving = s.pending[region].get(file);
    kind = personal ? "personal" : fresh || (arriving !== undefined && !p.originDown) ? "hit" : "miss";
    if (kind === "hit" && !fresh && arriving !== undefined) {
      // another user's request is already fetching this file: wait for it at the edge (request coalescing)
      const toEdge = { from: r.user, to: r.edge, real: half(EDGE_RTT), back: false };
      const wait = Math.max(0, arriving - (s.t + legDur(toEdge)));
      legs = [toEdge, { from: r.edge, to: r.edge, real: wait / SLOW, back: false }, { from: r.edge, to: r.user, real: half(EDGE_RTT), back: true }];
      return { id: s.nextId++, region, file, kind, legs, leg: 0, legStart: s.t, born: s.t, failed: false, storeAfter: -1, waited: wait / SLOW };
    }
    if (kind === "hit") {
      legs = [
        { from: r.user, to: r.edge, real: half(EDGE_RTT), back: false },
        { from: r.edge, to: r.user, real: half(EDGE_RTT), back: true },
      ];
    } else {
      legs = [
        { from: r.user, to: r.edge, real: half(EDGE_RTT), back: false },
        { from: r.edge, to: ORIGIN, real: half(r.rtt) + ORIGIN_WORK, back: false },
        { from: ORIGIN, to: r.edge, real: half(r.rtt), back: true },
        { from: r.edge, to: r.user, real: half(EDGE_RTT), back: true },
      ];
      if (kind === "miss") {
        storeAfter = 2;
        if (!p.originDown) s.pending[region].set(file, s.t + legs.slice(0, 3).reduce((a, l) => a + legDur(l), 0));
      }
    }
  }
  return { id: s.nextId++, region, file, kind, legs, leg: 0, legStart: s.t, born: s.t, failed: false, storeAfter, waited: 0 };
}

/** Scene duration of a leg, with a floor so short hops stay visible. */
export const legDur = (l: Leg) => (l.from === l.to ? l.real * SLOW : Math.max(140, l.real * SLOW));

export function tickCdn(prev: CdnState, p: CdnParams, dt: number): CdnState {
  const s: CdnState = { ...prev, reqs: prev.reqs.map((r) => ({ ...r })), edges: prev.edges.map((m) => new Map(m)), pending: prev.pending.map((m) => new Map(m)), nextArrival: [...prev.nextArrival] };
  s.t += dt;
  const t = s.t;
  const done = [...s.done];
  const originHits = [...s.originHits];

  if (!p.cdn) s.edges.forEach((m) => m.clear());
  s.pending.forEach((m) => m.forEach((at, f) => at < t && m.delete(f)));

  REGIONS.forEach((_, i) => {
    while (p.ratePerRegion > 0 && t >= s.nextArrival[i]) {
      s.nextArrival[i] += (-Math.log(1 - rand(s) * 0.999) * 1000) / p.ratePerRegion;
      s.reqs.push(plan(s, p, i));
    }
    if (p.ratePerRegion <= 0) s.nextArrival[i] = t + 500;
  });

  s.reqs = s.reqs.filter((r) => {
    const leg = r.legs[r.leg];
    if (t - r.legStart < legDur(leg)) return true;
    // finished this leg
    if (leg.to === ORIGIN) {
      originHits.push(t);
      if (p.originDown) r.failed = true;
    }
    if (r.leg === r.storeAfter) {
      if (!r.failed) s.edges[r.region].set(r.file, t);
      s.pending[r.region].delete(r.file);
    }
    r.leg++;
    r.legStart = t;
    if (r.leg >= r.legs.length) {
      const real = realLatency(r.kind, REGIONS[r.region].rtt) + r.waited;
      done.push({ at: t, region: r.region, real, kind: r.kind, failed: r.failed });
      return false;
    }
    return true;
  });

  s.done = done.filter((d) => t - d.at <= WINDOW);
  s.originHits = originHits.filter((h) => t - h <= WINDOW);

  if (s.done.length && t - s.lastSample >= 500) {
    s.lastSample = t;
    const st = cdnStats(s);
    s.history = [...s.history, { avg: st.avg, originLoad: st.originLoad }].slice(-40);
  }
  return s;
}

export function cdnStats(s: CdnState) {
  const ok = s.done.filter((d) => !d.failed);
  const span = Math.max(1000, Math.min(WINDOW, s.t)) / 1000;
  const cacheable = s.done.filter((d) => d.kind === "hit" || d.kind === "miss");
  const byRegion = REGIONS.map((_, i) => {
    const mine = ok.filter((d) => d.region === i).slice(-8);
    return mine.length ? mine.reduce((a, d) => a + d.real, 0) / mine.length : 0;
  });
  return {
    avg: ok.length ? ok.reduce((a, d) => a + d.real, 0) / ok.length : 0,
    hitRate: cacheable.length ? cacheable.filter((d) => d.kind === "hit").length / cacheable.length : 0,
    originLoad: s.originHits.length / span,
    failedRecent: s.done.filter((d) => d.failed).length,
    byRegion,
  };
}
