/**
 * Open-loop request simulator for Stage 2 scenes (latency, scaling, load balancing).
 *
 * Requests arrive at a steady rate whether or not earlier ones finished (like real
 * users), optionally pass a load balancer, wait in a server's queue, get processed
 * in one of its slots, and travel back. Pure functions: tick(state, params, dt).
 */

export type ServerSpec = { workers: number; processMs: number; up: boolean };
export type Strategy = "round-robin" | "least-busy" | "random";

export type ClusterParams = {
  /** new requests per second */
  ratePerSec: number;
  servers: ServerSpec[];
  strategy: Strategy;
  /** skip servers that are down (a real load balancer's health checks) */
  healthChecks: boolean;
  /** a request waiting longer than this gives up (counts as failed) */
  timeoutMs: number;
  /** one-way travel time, client → server (visual and counted in latency) */
  travelMs: number;
};

export type Phase = "to" | "queue" | "work" | "back" | "fail";

export type SimReq = {
  id: number;
  born: number;
  server: number;
  phase: Phase;
  phaseStart: number;
  workMs: number;
};

export type Sample = { t: number; throughput: number; p95: number; errors: number };

export type ClusterState = {
  t: number;
  nextId: number;
  /** time of the next arrival (ms) */
  acc: number;
  rr: number;
  seed: number;
  reqs: SimReq[];
  /** completions in the last WINDOW ms */
  done: { at: number; latency: number; server: number }[];
  failed: number[];
  servedBy: number[];
  totalServed: number;
  totalFailed: number;
  history: Sample[];
  lastSample: number;
  /** when the first request finished or failed: rates are measured from here */
  warm: number;
};

export const WINDOW = 5000;
const SAMPLE_EVERY = 500;
const HISTORY = 40; // 20 s of samples

export const initialCluster = (servers = 1): ClusterState => ({
  t: 0,
  nextId: 1,
  acc: 300,
  rr: 0,
  seed: 7,
  reqs: [],
  done: [],
  failed: [],
  servedBy: Array(servers).fill(0),
  totalServed: 0,
  totalFailed: 0,
  history: [],
  lastSample: 0,
  warm: -1,
});

function rand(s: ClusterState) {
  // xorshift; deterministic so runs are repeatable
  let x = s.seed;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  s.seed = x >>> 0 || 1;
  return (s.seed % 10000) / 10000;
}

const load = (s: ClusterState, i: number) => s.reqs.filter((r) => r.server === i && (r.phase === "queue" || r.phase === "work" || r.phase === "to")).length;

function pick(s: ClusterState, p: ClusterParams): number {
  const all = p.servers.map((_, i) => i);
  const pool = p.healthChecks ? all.filter((i) => p.servers[i].up) : all;
  if (!pool.length) return -1;
  if (p.strategy === "random") return pool[Math.floor(rand(s) * pool.length)];
  if (p.strategy === "least-busy") {
    // fewest requests per slot
    return pool.reduce((best, i) => (load(s, i) / p.servers[i].workers < load(s, best) / p.servers[best].workers ? i : best), pool[0]);
  }
  for (let n = 0; n < p.servers.length; n++) {
    const i = (s.rr + n) % p.servers.length;
    if (pool.includes(i)) {
      s.rr = i + 1;
      return i;
    }
  }
  return pool[0];
}

export function percentile(xs: number[], q: number) {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

export function tick(prev: ClusterState, p: ClusterParams, dt: number): ClusterState {
  const s: ClusterState = { ...prev, reqs: prev.reqs.map((r) => ({ ...r })), servedBy: [...prev.servedBy], done: prev.done, failed: prev.failed };
  while (s.servedBy.length < p.servers.length) s.servedBy.push(0);
  s.t += dt;
  const t = s.t;
  const fail = (r: SimReq) => {
    r.phase = "fail";
    r.phaseStart = t;
  };

  // arrivals: random gaps (exponential) averaging 1/rate, like real users
  if (p.ratePerSec <= 0) s.acc = t + 1000;
  while (p.ratePerSec > 0 && t >= s.acc) {
    s.acc += (-Math.log(1 - rand(s) * 0.999) * 1000) / p.ratePerSec;
    const server = pick(s, p);
    const r: SimReq = { id: s.nextId++, born: t, server: Math.max(0, server), phase: "to", phaseStart: t, workMs: 0 };
    if (server < 0) fail(r);
    s.reqs.push(r);
  }

  const done = [...s.done];
  const failed = [...s.failed];

  for (const r of s.reqs) {
    const sv = p.servers[r.server];
    if (r.phase === "to" && t - r.phaseStart >= p.travelMs) {
      if (!sv?.up) fail(r);
      else {
        r.phase = "queue";
        r.phaseStart = t;
      }
    } else if ((r.phase === "queue" || r.phase === "work") && !sv?.up) {
      fail(r); // server died: work in progress is lost
    } else if (r.phase === "queue" && t - r.born > p.timeoutMs) {
      fail(r);
    } else if (r.phase === "work" && t - r.phaseStart >= r.workMs) {
      r.phase = "back";
      r.phaseStart = t;
    }
  }

  // start work in free slots, oldest first
  p.servers.forEach((sv, i) => {
    if (!sv.up) return;
    let busy = s.reqs.filter((r) => r.server === i && r.phase === "work").length;
    const waiting = s.reqs.filter((r) => r.server === i && r.phase === "queue").sort((a, b) => a.born - b.born);
    for (const r of waiting) {
      if (busy >= sv.workers) break;
      r.phase = "work";
      r.phaseStart = t;
      r.workMs = sv.processMs * (0.8 + 0.4 * rand(s));
      busy++;
    }
  });

  // finished trips
  s.reqs = s.reqs.filter((r) => {
    if (r.phase === "back" && t - r.phaseStart >= p.travelMs) {
      done.push({ at: t, latency: t - r.born, server: r.server });
      s.servedBy[r.server]++;
      s.totalServed++;
      return false;
    }
    if (r.phase === "fail" && t - r.phaseStart >= p.travelMs) {
      failed.push(t);
      s.totalFailed++;
      return false;
    }
    return true;
  });

  if (s.warm < 0 && (done.length || failed.length)) s.warm = t;
  s.done = done.filter((d) => t - d.at <= WINDOW);
  s.failed = failed.filter((f) => t - f <= WINDOW);

  if (s.warm >= 0 && t - s.warm >= 1000 && t - s.lastSample >= SAMPLE_EVERY) {
    s.lastSample = t;
    const span = spanSec(s);
    s.history = [...s.history, { t, throughput: s.done.length / span, p95: percentile(s.done.map((d) => d.latency), 0.95), errors: s.failed.length / span }].slice(-HISTORY);
  }
  return s;
}

/** Summary numbers for the metrics panel, over the last WINDOW. */
const spanSec = (s: ClusterState) => Math.max(1, Math.min(WINDOW, s.t - Math.max(0, s.warm))) / 1000;

export function stats(s: ClusterState) {
  const span = spanSec(s);
  const lat = s.done.map((d) => d.latency);
  return {
    throughput: s.done.length / span,
    p50: percentile(lat, 0.5),
    p95: percentile(lat, 0.95),
    errorsPerSec: s.failed.length / span,
    waiting: s.reqs.filter((r) => r.phase === "queue").length,
  };
}

/** Requests per second the servers can finish at most. */
export const capacity = (servers: ServerSpec[]) => servers.filter((x) => x.up).reduce((sum, x) => sum + (x.workers * 1000) / x.processMs, 0);
