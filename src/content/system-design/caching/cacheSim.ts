/**
 * App → cache → database simulation for the Caching scene.
 *
 * Users ask for products (popular ones far more often). The app checks the cache first; on a miss
 * it asks the database (a few slots, so it can queue) and stores the answer. Prices change in the
 * database now and then; a cached copy older than the change is "stale".
 */

export const PRODUCTS = 12;
export const DB_SLOTS = 4;
export const DB_WORK = 300; // ms per query → database capacity about 13 queries/s

export type CacheParams = {
  ratePerSec: number;
  /** how many products the cache can hold; 0 = no cache */
  cacheSize: number;
  ttlMs: number;
  /** prices change in the database every couple of seconds */
  priceChanges: boolean;
  /** delete a product from the cache when its price changes */
  invalidate: boolean;
};

export type Leg = "toApp" | "toCache" | "fromCache" | "toDb" | "dbQueue" | "dbWork" | "fromDb" | "toUser";

export type CReq = {
  id: number;
  key: number;
  born: number;
  leg: Leg;
  legStart: number;
  work: number;
  hit: boolean;
  stale: boolean;
};

type Entry = { version: number; storedAt: number; usedAt: number };

export type CacheState = {
  t: number;
  nextId: number;
  nextArrival: number;
  nextChange: number;
  seed: number;
  reqs: CReq[];
  versions: number[];
  cache: Map<number, Entry>;
  /** recent finished requests, for rates */
  done: { at: number; latency: number; hit: boolean; stale: boolean }[];
  dbQueries: number[];
  totalStale: number;
  history: { hitRate: number; dbLoad: number; p95: number }[];
  lastSample: number;
  flash: { key: number; at: number }[];
};

export const TRAVEL = { user: 250, cache: 60, db: 150 };
const WINDOW = 5000;

export const initialCache = (): CacheState => ({
  t: 0,
  nextId: 1,
  nextArrival: 200,
  nextChange: 2500,
  seed: 11,
  reqs: [],
  versions: Array(PRODUCTS).fill(0),
  cache: new Map(),
  done: [],
  dbQueries: [],
  totalStale: 0,
  history: [],
  lastSample: 0,
  flash: [],
});

function rand(s: CacheState) {
  let x = s.seed;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  s.seed = x >>> 0 || 1;
  return (s.seed % 100000) / 100000;
}

// Popularity: product k is asked for in proportion to 1/(k+1)^1.5, so a few products get most requests.
const WEIGHTS = Array.from({ length: PRODUCTS }, (_, k) => 1 / (k + 1) ** 1.5);
const TOTAL = WEIGHTS.reduce((a, b) => a + b, 0);
function pickKey(s: CacheState) {
  let r = rand(s) * TOTAL;
  for (let k = 0; k < PRODUCTS; k++) {
    r -= WEIGHTS[k];
    if (r <= 0) return k;
  }
  return PRODUCTS - 1;
}

export function percentile(xs: number[], q: number) {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

export function tickCache(prev: CacheState, p: CacheParams, dt: number): CacheState {
  const s: CacheState = { ...prev, reqs: prev.reqs.map((r) => ({ ...r })), cache: new Map(prev.cache), versions: [...prev.versions] };
  s.t += dt;
  const t = s.t;
  const done = [...s.done];
  const dbQueries = [...s.dbQueries];
  const go = (r: CReq, leg: Leg) => {
    r.leg = leg;
    r.legStart = t;
  };

  // price changes in the database
  if (p.priceChanges && t >= s.nextChange) {
    s.nextChange = t + 1500 + rand(s) * 1500;
    const key = pickKey(s);
    s.versions[key]++;
    s.flash = [...s.flash.filter((f) => t - f.at < 1200), { key, at: t }];
    if (p.invalidate) s.cache.delete(key);
  } else if (!p.priceChanges) s.nextChange = Math.max(s.nextChange, t + 1500);

  // arrivals
  while (p.ratePerSec > 0 && t >= s.nextArrival) {
    s.nextArrival += (-Math.log(1 - rand(s) * 0.999) * 1000) / p.ratePerSec;
    s.reqs.push({ id: s.nextId++, key: pickKey(s), born: t, leg: "toApp", legStart: t, work: 0, hit: false, stale: false });
  }
  if (p.ratePerSec <= 0) s.nextArrival = t + 500;

  // the cache never holds more than it can
  if (p.cacheSize === 0) s.cache.clear();

  for (const r of s.reqs) {
    const age = t - r.legStart;
    switch (r.leg) {
      case "toApp":
        if (age >= TRAVEL.user) go(r, p.cacheSize > 0 ? "toCache" : "toDb");
        break;
      case "toCache":
        if (age >= TRAVEL.cache) {
          const e = s.cache.get(r.key);
          if (e && t - e.storedAt <= p.ttlMs) {
            e.usedAt = t;
            r.hit = true;
            r.stale = e.version !== s.versions[r.key];
            go(r, "fromCache");
          } else {
            if (e) s.cache.delete(r.key); // expired
            go(r, "toDb");
          }
        }
        break;
      case "fromCache":
        if (age >= TRAVEL.cache) go(r, "toUser");
        break;
      case "toDb":
        if (age >= TRAVEL.db) go(r, "dbQueue");
        break;
      case "dbWork":
        if (age >= r.work) go(r, "fromDb");
        break;
      case "fromDb":
        if (age >= TRAVEL.db) {
          if (p.cacheSize > 0) {
            if (!s.cache.has(r.key) && s.cache.size >= p.cacheSize) {
              // full: evict the least recently used product
              let oldest = -1;
              let oldestAt = Infinity;
              for (const [k, e] of s.cache) if (e.usedAt < oldestAt) [oldest, oldestAt] = [k, e.usedAt];
              s.cache.delete(oldest);
            }
            s.cache.set(r.key, { version: s.versions[r.key], storedAt: t, usedAt: t });
          }
          go(r, "toUser");
        }
        break;
    }
  }

  // database slots, oldest first
  let busy = s.reqs.filter((r) => r.leg === "dbWork").length;
  for (const r of s.reqs.filter((x) => x.leg === "dbQueue").sort((a, b) => a.legStart - b.legStart)) {
    if (busy >= DB_SLOTS) break;
    go(r, "dbWork");
    r.work = DB_WORK * (0.8 + 0.4 * rand(s));
    dbQueries.push(t);
    busy++;
  }

  s.reqs = s.reqs.filter((r) => {
    if (r.leg === "toUser" && t - r.legStart >= TRAVEL.user) {
      done.push({ at: t, latency: t - r.born, hit: r.hit, stale: r.stale });
      if (r.stale) s.totalStale++;
      return false;
    }
    return true;
  });

  s.done = done.filter((d) => t - d.at <= WINDOW);
  s.dbQueries = dbQueries.filter((q) => t - q <= WINDOW);

  if (s.done.length && t - s.lastSample >= 500) {
    s.lastSample = t;
    const st = cacheStats(s);
    s.history = [...s.history, { hitRate: st.hitRate, dbLoad: st.dbLoad, p95: st.p95 }].slice(-40);
  }
  return s;
}

export function cacheStats(s: CacheState) {
  const span = Math.max(1000, Math.min(WINDOW, s.t)) / 1000;
  const hits = s.done.filter((d) => d.hit).length;
  return {
    hitRate: s.done.length ? hits / s.done.length : 0,
    dbLoad: s.dbQueries.length / span,
    p50: percentile(
      s.done.map((d) => d.latency),
      0.5,
    ),
    p95: percentile(
      s.done.map((d) => d.latency),
      0.95,
    ),
    waiting: s.reqs.filter((r) => r.leg === "dbQueue").length,
  };
}
