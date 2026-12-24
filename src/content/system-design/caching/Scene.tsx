"use client";

import { useRef, useState } from "react";
import { useTicker } from "@/components/scene/useTicker";
import { Metric, Slider, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { Sparkline } from "@/components/scene/Sparkline";
import { along, type Pt } from "@/components/scene/path";
import { cacheStats, DB_SLOTS, DB_WORK, initialCache, TRAVEL, tickCache, type CacheParams, type CacheState, type CReq } from "./cacheSim";

const W = 800;
const H = 420;
const USERS: Pt = { x: 84, y: 210 };
const APP: Pt = { x: 290, y: 210 };
const CACHE_IN: Pt = { x: 470, y: 110 };
const DB_IN: Pt = { x: 470, y: 330 };
const DB_CAP = (DB_SLOTS * 1000) / DB_WORK;

const STEPS: (StoryStep & { preset: CacheParams })[] = [
  {
    title: "Every request asks the database",
    caption: (
      <>
        Users look at products. With no cache, the app asks the <b>database</b> every time. Each query takes 0.3 s and the
        database can run 4 at once: at most about <b>13 queries per second</b>.
      </>
    ),
    preset: { ratePerSec: 6, cacheSize: 0, ttlMs: 20000, priceChanges: false, invalidate: false },
  },
  {
    title: "A busy day",
    caption: (
      <>
        Traffic jumps to <b>18 req/s</b>. The database can&apos;t keep up: queries <b>queue</b> and every page gets
        slower. Notice most requests ask for the same few popular products, again and again.
      </>
    ),
    preset: { ratePerSec: 18, cacheSize: 0, ttlMs: 20000, priceChanges: false, invalidate: false },
  },
  {
    title: "Add a cache",
    caption: (
      <>
        Now the app checks a <b>cache</b> (fast memory) first. The first request for a product is a <b>miss</b>: it goes
        to the database and the answer is saved. Every later request for it is a <b>hit</b>, answered from memory. Watch
        the hit rate climb and the database calm down.
      </>
    ),
    preset: { ratePerSec: 18, cacheSize: 12, ttlMs: 20000, priceChanges: false, invalidate: false },
  },
  {
    title: "A small cache still helps",
    caption: (
      <>
        This cache only has room for <b>3 products</b>. When it&apos;s full, it throws out the one used least recently
        (<b>LRU</b>). The popular products mostly stay in, so even this tiny cache answers about half of all requests.
      </>
    ),
    preset: { ratePerSec: 18, cacheSize: 3, ttlMs: 20000, priceChanges: false, invalidate: false },
  },
  {
    title: "The catch: old answers",
    caption: (
      <>
        Prices now change in the database every couple of seconds. The cache doesn&apos;t know, and keeps serving the
        saved copy for up to 20 s (its <b>TTL</b>). Orange dots are users shown an <b>old price</b>.
      </>
    ),
    preset: { ratePerSec: 12, cacheSize: 12, ttlMs: 20000, priceChanges: true, invalidate: false },
  },
  {
    title: "Fix it: forget on change",
    caption: (
      <>
        When a price changes, the app also <b>deletes</b> that product from the cache (<b>invalidation</b>). The next
        request is a miss and fetches the new price. Old answers stop. (A short TTL also helps, but costs more misses.)
      </>
    ),
    preset: { ratePerSec: 12, cacheSize: 12, ttlMs: 20000, priceChanges: true, invalidate: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Find the smallest cache that keeps the database under its limit at 20 req/s. Then turn on price changes: how
        short must the TTL be to keep old answers rare without invalidation?
      </>
    ),
    preset: { ratePerSec: 20, cacheSize: 0, ttlMs: 10000, priceChanges: false, invalidate: false },
  },
];

function where(r: CReq, t: number, waitingIndex: number): Pt {
  const k = (dur: number) => Math.min(1, (t - r.legStart) / dur);
  switch (r.leg) {
    case "toApp":
      return along([USERS, APP], k(TRAVEL.user));
    case "toCache":
      return along([APP, CACHE_IN], k(TRAVEL.cache));
    case "fromCache":
      return along([CACHE_IN, APP], k(TRAVEL.cache));
    case "toDb":
      return along([APP, DB_IN], k(TRAVEL.db));
    case "dbQueue":
      return { x: 456 - Math.min(waitingIndex, 12) * 12, y: 372 };
    case "dbWork":
      return { x: 600, y: 336 };
    case "fromDb":
      return along([DB_IN, APP], k(TRAVEL.db));
    case "toUser":
      return along([APP, USERS], k(TRAVEL.user));
  }
}

function color(r: CReq) {
  const answering = r.leg === "fromCache" || r.leg === "fromDb" || r.leg === "toUser";
  if (!answering) return "#2f6fea";
  if (r.stale) return "#c77700";
  return r.hit ? "#1f9d63" : "#c2389a";
}

const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(2)} s` : "–");

export default function CachingScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<CacheParams>(STEPS[0].preset);
  const [sim, setSim] = useState<CacheState>(() => initialCache());
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useTicker((dt) => setSim((s) => tickCache(s, paramsRef.current, dt)));

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setParams(STEPS[next].preset);
    setSim(initialCache());
  };
  const set = <K extends keyof CacheParams>(k: K, v: CacheParams[K]) => setParams((p) => ({ ...p, [k]: v }));

  const st = cacheStats(sim);
  const t = sim.t;
  const queue = sim.reqs.filter((r) => r.leg === "dbQueue").sort((a, b) => a.legStart - b.legStart);
  const working = sim.reqs.filter((r) => r.leg === "dbWork").length;
  const cached = [...sim.cache.entries()].sort((a, b) => a[0] - b[0]);
  const dbHot = st.dbLoad > DB_CAP * 0.9;
  const latestChange = sim.flash.filter((f) => t - f.at < 1200).at(-1);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Users asking an app server, which checks a cache before the database">
          {/* wires */}
          <g stroke="#e3dccf" strokeWidth={3} fill="none">
            <path d={`M${USERS.x} ${USERS.y} L${APP.x} ${APP.y}`} />
            <path d={`M${APP.x} ${APP.y} L${CACHE_IN.x} ${CACHE_IN.y}`} opacity={params.cacheSize ? 1 : 0.35} strokeDasharray={params.cacheSize ? undefined : "4 6"} />
            <path d={`M${APP.x} ${APP.y} L${DB_IN.x} ${DB_IN.y}`} />
          </g>

          {/* users */}
          <g transform={`translate(${USERS.x} ${USERS.y})`}>
            {[-30, 0, 30].map((dy, i) => (
              <g key={i} transform={`translate(${i === 1 ? -12 : 0} ${dy})`}>
                <circle cy={-8} r={8} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
                <path d="M-13 14 q13 -16 26 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
              </g>
            ))}
            <text y={64} textAnchor="middle" fontSize={13} fontWeight={700} fill="#1f2430">
              Users
            </text>
            <text y={80} textAnchor="middle" fontSize={12} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              {params.ratePerSec} req/s
            </text>
          </g>

          {/* app server */}
          <g transform={`translate(${APP.x} ${APP.y})`}>
            <rect x={-56} y={-38} width={112} height={76} rx={14} fill="#dfe9ff" stroke="#2f6fea" strokeWidth={2.5} />
            <text y={-14} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
              App server
            </text>
            <text y={26} textAnchor="middle" fontSize={11} fill="#5b6272">
              {params.cacheSize ? "cache first" : "no cache"}
            </text>
          </g>

          {/* cache */}
          <g opacity={params.cacheSize ? 1 : 0.4}>
            <rect x={470} y={34} width={300} height={152} rx={16} fill="#e9f7f0" stroke="#1f9d63" strokeWidth={2.5} strokeDasharray={params.cacheSize ? undefined : "6 6"} />
            <text x={486} y={56} fontSize={13} fontWeight={800} fill="#1f2430">
              Cache
            </text>
            <text x={754} y={56} textAnchor="end" fontSize={11} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              {params.cacheSize ? `${sim.cache.size}/${params.cacheSize} · fast (memory)` : "off"}
            </text>
            {Array.from({ length: params.cacheSize }).map((_, i) => {
              const x = 486 + (i % 6) * 46;
              const y = 68 + Math.floor(i / 6) * 56;
              const entry = cached[i];
              if (!entry) return <rect key={i} x={x} y={y} width={38} height={44} rx={8} fill="#fff" stroke="#b9dcc9" strokeDasharray="3 3" />;
              const [key, e] = entry;
              const stale = e.version !== sim.versions[key];
              const life = Math.max(0, 1 - (t - e.storedAt) / params.ttlMs);
              return (
                <g key={i}>
                  <rect x={x} y={y} width={38} height={44} rx={8} fill={stale ? "#fff1d6" : "#fff"} stroke={stale ? "#c77700" : "#1f9d63"} strokeWidth={2} />
                  <text x={x + 19} y={y + 22} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                    #{key + 1}
                  </text>
                  <text x={x + 19} y={y + 33} textAnchor="middle" fontSize={8.5} fontWeight={700} fill={stale ? "#a86400" : "#5b6272"}>
                    {stale ? "old" : `v${e.version + 1}`}
                  </text>
                  <rect x={x + 5} y={y + 37} width={28 * life} height={3} rx={1.5} fill={stale ? "#c77700" : "#1f9d63"} />
                </g>
              );
            })}
            {params.cacheSize === 0 && (
              <text x={620} y={120} textAnchor="middle" fontSize={13} fill="#5b6272">
                no cache yet
              </text>
            )}
          </g>

          {/* database */}
          <g>
            <path d="M470 300 v74 a130 18 0 0 0 260 0 v-74" fill="#f3eefc" stroke="#6d4bc4" strokeWidth={2.5} />
            <ellipse cx={600} cy={300} rx={130} ry={18} fill="#ebe3fb" stroke="#6d4bc4" strokeWidth={2.5} />
            <text x={600} y={305} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
              Database
            </text>
            <text x={600} y={404} textAnchor="middle" fontSize={11} fill={dbHot ? "#a86400" : "#5b6272"} fontWeight={dbHot ? 700 : 400}>
              {st.dbLoad.toFixed(1)} of max {DB_CAP.toFixed(0)} queries/s · 0.3 s each
            </text>
            {Array.from({ length: DB_SLOTS }).map((_, k) => (
              <rect key={k} x={562 + k * 20} y={330} width={14} height={14} rx={3} fill={k < working ? "#6d4bc4" : "#fff"} stroke={k < working ? "#6d4bc4" : "#cbbdf0"} strokeWidth={1.5} />
            ))}
            {queue.length > 12 && (
              <text x={456 - 12 * 12} y={392} fontSize={11} fontWeight={700} fill="#a86400">
                +{queue.length - 12} waiting
              </text>
            )}
            {latestChange && (
              <text x={600} y={268} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#a86400">
                price of #{latestChange.key + 1} changed
              </text>
            )}
          </g>

          {/* requests */}
          {sim.reqs.map((r) => {
            if (r.leg === "dbWork") return null;
            const p = where(r, t, queue.indexOf(r));
            return <circle key={r.id} cx={p.x} cy={p.y} r={5.5} fill={color(r)} stroke="#fff" strokeWidth={1.5} />;
          })}

          {/* legend */}
          <g fontSize={11} fill="#5b6272" transform="translate(40 44)">
            {[
              ["#2f6fea", "asking"],
              ["#1f9d63", "answer from cache"],
              ["#c2389a", "answer from database"],
              ["#c77700", "old price"],
            ].map(([c, label], i) => (
              <g key={label} transform={`translate(${[0, 62, 186, 330][i]} 0)`}>
                <circle cx={5} cy={-4} r={5} fill={c} />
                <text x={14} y={0}>
                  {label}
                </text>
              </g>
            ))}
          </g>
        </svg>
      }
      settings={
        <>
          <Slider label="Requests arriving" value={params.ratePerSec} min={1} max={30} step={1} format={(v) => `${v} req/s`} onChange={(v) => set("ratePerSec", v)} />
          <Slider label="Cache size" value={params.cacheSize} min={0} max={12} format={(v) => (v ? `${v} products` : "off")} onChange={(v) => set("cacheSize", v)} />
          <Slider label="TTL (keep answers for)" value={params.ttlMs} min={1000} max={30000} step={1000} format={(v) => `${v / 1000} s`} onChange={(v) => set("ttlMs", v)} />
          <Toggle label="Prices change" checked={params.priceChanges} onChange={(v) => set("priceChanges", v)} />
          <Toggle label="Delete from cache on change" checked={params.invalidate} onChange={(v) => set("invalidate", v)} />
        </>
      }
      metrics={
        <div className="space-y-2">
          <Sparkline label="Cache hit rate" values={sim.history.map((h) => h.hitRate * 100)} format={(v) => `${v.toFixed(0)}%`} max={100} />
          <Sparkline
            label="Database load (queries per second)"
            values={sim.history.map((h) => h.dbLoad)}
            format={(v) => `${v.toFixed(1)}/s`}
            reference={DB_CAP}
            referenceLabel="database limit"
          />
          <div className="grid grid-cols-2 gap-2">
            <Metric label="p50 latency" value={secs(st.p50)} />
            <Metric label="p95 latency" value={secs(st.p95)} tone={st.p95 > 3000 ? "bad" : st.p95 > 1500 ? "warn" : "good"} />
            <Metric label="Hit rate" value={`${Math.round(st.hitRate * 100)}%`} tone={st.hitRate > 0.7 ? "good" : undefined} />
            <Metric label="Old prices shown" value={String(sim.totalStale)} tone={sim.totalStale ? "warn" : undefined} />
          </div>
        </div>
      }
    />
  );
}
