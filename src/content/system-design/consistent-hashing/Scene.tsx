"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Method = "modulo" | "ring";
type Params = { method: Method; servers: number; vnodes: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "hash % N",
    caption: (
      <>
        Snip spreads 48 cached photos over <b>4 servers</b> with <code>hash(key) % 4</code>. Each dot is a photo,
        coloured by the server that holds it. The split is nice and even.
      </>
    ),
    preset: { method: "modulo", servers: 4, vnodes: false },
  },
  {
    title: "Add a fifth server",
    caption: (
      <>
        Traffic grows, so add server E: now it&apos;s <code>hash(key) % 5</code>. Almost every answer changes. The ringed
        dots are photos that <b>moved to a different server</b>, which for a cache means a miss. That&apos;s about{" "}
        <b>80%</b>.
      </>
    ),
    preset: { method: "modulo", servers: 5, vnodes: false },
  },
  {
    title: "Put everything on a ring",
    caption: (
      <>
        Consistent hashing bends the hash range into a <b>ring</b>. Servers are hashed onto it (A, B, C, D), and so are
        the photos. Each photo belongs to the <b>next server clockwise</b>, so each server owns the slice before it.
      </>
    ),
    preset: { method: "ring", servers: 4, vnodes: false },
  },
  {
    title: "Add E to the ring",
    caption: (
      <>
        Server E lands at one point and takes over <b>only the photos in its new slice</b>. Every other photo stays put.
        Adding a server now moves roughly 1/N of the keys instead of most of them.
      </>
    ),
    preset: { method: "ring", servers: 5, vnodes: false },
  },
  {
    title: "Lumpy slices",
    caption: (
      <>
        Look at the bars: with one point per server, the gaps between points are random, so <b>C owns a huge slice</b> and
        B a sliver. Moving few keys is great; uneven load is not.
      </>
    ),
    preset: { method: "ring", servers: 5, vnodes: false },
  },
  {
    title: "Virtual nodes",
    caption: (
      <>
        Give each server <b>many points</b> on the ring (8 here; real systems use 100 or more). The slices average out,
        so load evens up. Adding E still moves only its share, now taken a little from <b>every</b> server.
      </>
    ),
    preset: { method: "ring", servers: 5, vnodes: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Go from 3 to 4 to 5 servers with each method. How many photos move each time? Which setting gives the most even
        bars?
      </>
    ),
    preset: { method: "ring", servers: 3, vnodes: false },
  },
];

// validated categorical palette (dataviz default slots 1–5); every server is also labelled by letter
const SERVERS = ["A", "B", "C", "D", "E"] as const;
const COLOR: Record<string, string> = { A: "#257de0", B: "#f47230", C: "#00b894", D: "#f2a600", E: "#ee7fac" };

// hand-placed so the story's points show clearly (one point each is deliberately lumpy)
const ONE_POINT: Record<string, number[]> = { A: [20], B: [50], C: [200], D: [250], E: [320] };
// virtual nodes: 8 hashed points per server (the salt picks a typical, not a lucky, layout)
const VNODES = 8;

const W = 800;
const H = 420;
const C = { x: 240, y: 210 };
const R = 158;
const KEYS = 48;

function fnv(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

const MANY_POINTS: Record<string, number[]> = Object.fromEntries(
  SERVERS.map((s) => [s, Array.from({ length: VNODES }, (_, v) => (fnv(`${s}#${v}:530`) % 3600) / 10)]),
);

const keyList = Array.from({ length: KEYS }, (_, i) => {
  const h = fnv(`photo:${i}`);
  // a good hash spreads millions of keys evenly round the ring; with only 48 demo keys we place them evenly
  // with a little jitter so the picture shows that typical behaviour instead of a lucky or unlucky sample
  return { id: i, angle: (i * 7.5 + ((h % 50) / 10 - 2.5) + 360) % 360, h };
});

function owner(method: Method, n: number, vnodes: boolean, key: { angle: number; h: number }) {
  const servers = SERVERS.slice(0, n);
  if (method === "modulo") return servers[(key.h >>> 8) % n];
  const table = vnodes ? MANY_POINTS : ONE_POINT;
  const points = servers.flatMap((s) => table[s].map((a) => ({ a, s }))).sort((p, q) => p.a - q.a);
  return (points.find((p) => p.a >= key.angle) ?? points[0]).s;
}

const polar = (angle: number, r = R) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: C.x + r * Math.cos(rad), y: C.y + r * Math.sin(rad) };
};

function arc(from: number, to: number, r = R) {
  const sweep = (((to - from) % 360) + 360) % 360;
  const a = polar(from, r);
  const b = polar(from + sweep, r);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

export default function ConsistentHashingScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => ({ total: 2400 }), []);
  const { t, restart } = useLoopRun(build, 0);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setParams(STEPS[next].preset);
    restart();
  };
  const set = <K extends keyof Params>(k: K, v: Params[K]) => {
    setParams((p) => ({ ...p, [k]: v }));
    restart();
  };

  const n = params.servers;
  const servers = SERVERS.slice(0, n);
  const owners = keyList.map((k) => owner(params.method, n, params.vnodes, k));
  const before = keyList.map((k) => owner(params.method, n - 1, params.vnodes, k));
  const moved = owners.filter((o, i) => o !== before[i]).length;
  const counts = servers.map((s) => owners.filter((o) => o === s).length);
  const pulse = 0.5 + 0.5 * Math.sin((t / 2400) * Math.PI * 2);

  const table = params.vnodes ? MANY_POINTS : ONE_POINT;
  const points = params.method === "ring" ? servers.flatMap((s) => table[s].map((a) => ({ a, s }))).sort((p, q) => p.a - q.a) : [];

  const barX = 500;
  const barW = 230;
  const maxCount = Math.max(...counts, KEYS / n);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Photos placed on a hash ring and owned by the next server clockwise">
          {/* the ring */}
          <circle cx={C.x} cy={C.y} r={R} fill="none" stroke="#e7e1d7" strokeWidth={params.method === "ring" ? 4 : 2} strokeDasharray={params.method === "ring" ? undefined : "4 6"} />
          {params.method === "ring" &&
            points.map((p, i) => {
              const prev = points[(i - 1 + points.length) % points.length];
              return <path key={`${p.s}${p.a}`} d={arc(prev.a, p.a)} fill="none" stroke={COLOR[p.s]} strokeWidth={14} opacity={0.28} />;
            })}
          <text x={C.x} y={C.y - 6} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
            {params.method === "ring" ? "Hash ring" : `hash(key) % ${n}`}
          </text>
          <text x={C.x} y={C.y + 14} textAnchor="middle" fontSize={11} fill="#5b6272">
            {params.method === "ring" ? "next server clockwise" : "dots placed by their hash"}
          </text>

          {/* keys */}
          {keyList.map((k, i) => {
            const p = polar(k.angle);
            const wasMoved = owners[i] !== before[i];
            return (
              <g key={k.id}>
                {wasMoved && <circle cx={p.x} cy={p.y} r={10 + pulse * 3} fill="none" stroke="#1f2430" strokeWidth={2} opacity={0.75} />}
                <circle cx={p.x} cy={p.y} r={6.5} fill={COLOR[owners[i]]} stroke="#fff" strokeWidth={2} />
              </g>
            );
          })}

          {/* server points */}
          {points.map((p) => {
            const at = polar(p.a, R + 26);
            const on = polar(p.a, R);
            return (
              <g key={`pt${p.s}${p.a}`}>
                <line x1={on.x} y1={on.y} x2={at.x} y2={at.y} stroke={COLOR[p.s]} strokeWidth={2.5} />
                <circle cx={at.x} cy={at.y} r={params.vnodes ? 8.5 : 12} fill={COLOR[p.s]} stroke="#1f2430" strokeWidth={p.s === "E" && n === 5 ? 2 : 0} />
                <text x={at.x} y={at.y + (params.vnodes ? 3.5 : 4.5)} textAnchor="middle" fontSize={params.vnodes ? 9 : 12} fontWeight={800} fill="#1f2430">
                  {p.s}
                </text>
              </g>
            );
          })}

          {/* bars */}
          <text x={barX - 30} y={60} fontSize={13} fontWeight={800} fill="#1f2430">
            Photos per server
          </text>
          {servers.map((s, i) => {
            const y = 82 + i * 44;
            const w = (counts[i] / maxCount) * barW;
            return (
              <g key={s}>
                <circle cx={barX - 16} cy={y + 9} r={10} fill={COLOR[s]} />
                <text x={barX - 16} y={y + 13} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430">
                  {s}
                </text>
                <rect x={barX} y={y} width={barW} height={18} rx={4} fill="#f1ece3" />
                <rect x={barX} y={y} width={Math.max(2, w)} height={18} rx={4} fill={COLOR[s]} />
                <text x={barX + barW + 8} y={y + 14} fontSize={12} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
                  {counts[i]}
                </text>
              </g>
            );
          })}
          <line x1={barX + (KEYS / n / maxCount) * barW} y1={76} x2={barX + (KEYS / n / maxCount) * barW} y2={82 + n * 44 - 22} stroke="#1f2430" strokeDasharray="3 4" opacity={0.5} />
          <text x={barX + (KEYS / n / maxCount) * barW} y={82 + n * 44 - 6} textAnchor="middle" fontSize={10.5} fill="#5b6272">
            fair share
          </text>
          <g transform={`translate(${barX - 30} ${H - 52})`}>
            <circle cx={8} cy={0} r={6.5} fill="#c9c4bb" />
            <circle cx={8} cy={0} r={11} fill="none" stroke="#1f2430" strokeWidth={2} />
            <text x={26} y={4} fontSize={12} fill="#1f2430">
              = moved when going from {n - 1} to {n} servers
            </text>
          </g>
        </svg>
      }
      settings={
        <>
          <Choice
            label="Method"
            value={params.method}
            options={[
              { value: "modulo", label: "hash % N" },
              { value: "ring", label: "Hash ring" },
            ]}
            onChange={(v) => set("method", v)}
          />
          <Choice
            label="Servers"
            value={params.servers}
            options={[3, 4, 5].map((v) => ({ value: v, label: String(v) }))}
            onChange={(v) => set("servers", v)}
          />
          <Toggle label="Virtual nodes (8 points per server)" checked={params.vnodes} onChange={(v) => set("vnodes", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label={`Photos moved (${n - 1}→${n})`} value={`${moved} of ${KEYS}`} tone={moved > KEYS / 2 ? "bad" : "good"} />
          <Metric label="Share that moved" value={`${Math.round((moved / KEYS) * 100)}%`} tone={moved > KEYS / 2 ? "bad" : "good"} />
          <Metric label="Busiest server" value={`${Math.max(...counts)} photos`} tone={Math.max(...counts) > (KEYS / n) * 1.6 ? "warn" : undefined} />
          <Metric label="Fair share" value={`${Math.round(KEYS / n)} photos`} />
        </div>
      }
    />
  );
}
