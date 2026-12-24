"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { seeded, type Flight, type Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Strategy = "range" | "hash";
type Params = { strategy: Strategy; shards: number; celebrity: boolean; search: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Too much for one database",
    caption: (
      <>
        All of Snip&apos;s users live in <b>one database</b>, and every request lands on it. Its load bar is maxed out, and
        replicas won&apos;t help: every write still goes to this one machine, and the data no longer fits.
      </>
    ),
    preset: { strategy: "hash", shards: 1, celebrity: false, search: false },
  },
  {
    title: "Split by name range",
    caption: (
      <>
        Split users across <b>3 shards</b> by the first letter of their name: A–I, J–R, S–Z. Simple, but look at the
        sizes: far more names start with A–I than S–Z, so <b>shard 1 holds and serves the most</b>.
      </>
    ),
    preset: { strategy: "range", shards: 3, celebrity: false, search: false },
  },
  {
    title: "Split by hash",
    caption: (
      <>
        Instead, <b>hash</b> each user&apos;s ID and take it modulo 3. The hash scatters users evenly, so each shard gets
        about a third of the users <b>and</b> of the traffic.
      </>
    ),
    preset: { strategy: "hash", shards: 3, celebrity: false, search: false },
  },
  {
    title: "The celebrity problem",
    caption: (
      <>
        Zara goes viral, and nearly half of all requests are for her photos. The hash spread <b>users</b> evenly, not{" "}
        <b>traffic</b>: Zara&apos;s shard is now <b>hot</b> while the others idle. Hot keys need extra help, like caching.
      </>
    ),
    preset: { strategy: "hash", shards: 3, celebrity: true, search: false },
  },
  {
    title: "Questions that span shards",
    caption: (
      <>
        &quot;Find everyone named Sam&quot; can&apos;t use the shard key, so the app must ask <b>every shard</b> and merge
        the answers (scatter-gather, in magenta). It&apos;s slower and costs every shard work, so pick a shard key that
        matches your common queries.
      </>
    ),
    preset: { strategy: "hash", shards: 3, celebrity: false, search: true },
  },
  {
    title: "Adding a shard",
    caption: (
      <>
        Snip grows again: 4 shards. With <code>hash % N</code>, changing N from 3 to 4 sends <b>most users</b> to a
        different shard, so most of the data has to move (see the metric). The next topic, consistent hashing, fixes this.
      </>
    ),
    preset: { strategy: "hash", shards: 4, celebrity: false, search: false },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare range and hash with 2, 3 and 4 shards. Which keeps load even? Which moves fewer users when you add a shard?
        Turn on the celebrity with each.
      </>
    ),
    preset: { strategy: "range", shards: 2, celebrity: false, search: false },
  },
];

const USERS = ["Aaron", "Alex", "Amir", "Ana", "Ben", "Carlos", "Chen", "Dev", "Ella", "Fatima", "Grace", "Hana", "Ivan", "Jon", "Kai", "Leo", "Maya", "Mia", "Mo", "Noah", "Priya", "Raj", "Sam", "Sara", "Sofia", "Tom", "Zara"];
const CELEB = "Zara";

const W = 800;
const H = 420;
const APP: Pt = { x: 110, y: 210 };
const BOX_X = 470;
const BOX_W = 310;
const RUN_MS = 7000;
const LEG = 520;

function hashName(name: string) {
  // constants picked so these 27 demo users split evenly (9/9/9 for 3 shards), like a real hash over many users
  let h = 28;
  for (const c of name) h = (h * 37 + c.charCodeAt(0)) % 100003;
  return h;
}

function shardOf(name: string, strategy: Strategy, n: number) {
  if (n === 1) return 0;
  if (strategy === "hash") return hashName(name) % n;
  const letter = name.toUpperCase().charCodeAt(0) - 65; // 0–25
  return Math.min(n - 1, Math.floor((letter * n) / 26));
}

function rangeLabel(i: number, n: number) {
  const from = Math.ceil((i * 26) / n);
  const to = Math.ceil(((i + 1) * 26) / n) - 1;
  return `${String.fromCharCode(65 + from)}–${String.fromCharCode(65 + to)}`;
}

const boxH = (n: number) => (n === 1 ? 200 : n === 2 ? 150 : n === 3 ? 108 : 84);
const shardY = (i: number, n: number) => {
  const gap = n === 1 ? 0 : (H - 40 - n * boxH(n)) / (n - 1);
  return n === 1 ? H / 2 - 10 : 20 + boxH(n) / 2 + i * (boxH(n) + gap);
};

type Req = { at: number; shard: number; arrive: number; search?: boolean };
type Run = { total: number; flights: Flight[]; reqs: Req[] };

function buildRun(p: Params, seed: number): Run {
  const r = seeded(seed);
  const flights: Flight[] = [];
  const reqs: Req[] = [];
  let i = 0;
  for (let t = 200; t < RUN_MS - 1500; t += 150 + r() * 80) {
    const name = p.celebrity && r() < 0.45 ? CELEB : USERS[Math.floor(r() * USERS.length)];
    const s = shardOf(name, p.strategy, p.shards);
    const y = shardY(s, p.shards);
    flights.push({ id: `q${i}`, start: t, dur: LEG, path: [{ x: APP.x + 60, y: APP.y - 6 }, { x: BOX_X - 6, y: y - 6 }], label: name, color: name === CELEB && p.celebrity ? "#c77700" : PACKET_COLORS.request });
    reqs.push({ at: t, shard: s, arrive: t + LEG });
    i++;
  }
  if (p.search && p.shards > 1) {
    for (let t = 900; t < RUN_MS - 2000; t += 1800) {
      for (let s = 0; s < p.shards; s++) {
        const y = shardY(s, p.shards);
        flights.push({ id: `s${t}-${s}`, start: t, dur: LEG, path: [{ x: APP.x + 60, y: APP.y + 8 }, { x: BOX_X - 6, y: y + 8 }], label: "name = Sam?", color: "#c2389a" });
        flights.push({ id: `sb${t}-${s}`, start: t + LEG + 200, dur: LEG, path: [{ x: BOX_X - 6, y: y + 14 }, { x: APP.x + 60, y: APP.y + 14 }], label: s === shardOf("Sam", p.strategy, p.shards) ? "1 Sam" : "none", color: "#c2389a" });
        reqs.push({ at: t, shard: s, arrive: t + LEG, search: true });
      }
    }
  }
  return { total: RUN_MS, flights, reqs };
}

export default function ShardingScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback((seed: number) => buildRun(params, seed), [params]);
  const { run, t, restart } = useLoopRun(build, 400);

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

  const n = params.shards;
  const members = Array.from({ length: n }, (_, s) => USERS.filter((u) => shardOf(u, params.strategy, n) === s));
  const recent = run.reqs.filter((q) => q.arrive <= t && q.arrive > t - 2000);
  const load = Array.from({ length: n }, (_, s) => recent.filter((q) => q.shard === s).length);
  const totalLoad = load.reduce((a, b) => a + b, 0) || 1;
  const maxShare = Math.max(...load) / totalLoad;
  const capacityPerShard = 6; // requests per 2 s one shard handles comfortably
  const moved = n > 1 ? USERS.filter((u) => shardOf(u, params.strategy, n) !== shardOf(u, params.strategy, n - 1)).length : 0;
  const sizes = members.map((m) => m.length);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Snip's users split across database shards, with requests routed by shard key">
          {Array.from({ length: n }).map((_, s) => (
            <line key={s} x1={APP.x + 60} y1={APP.y} x2={BOX_X} y2={shardY(s, n)} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          ))}

          <g transform={`translate(${APP.x} ${APP.y})`}>
            <rect x={-60} y={-44} width={120} height={88} rx={16} fill="#f3f6ff" stroke="#2f6fea" strokeWidth={2.5} />
            <text x={0} y={-12} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
              Snip app
            </text>
            <text x={0} y={8} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              picks the shard
            </text>
            <text x={0} y={24} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#1f2430" fontFamily="var(--font-geist-mono)">
              {n === 1 ? "only one" : params.strategy === "hash" ? `hash(user) % ${n}` : "by first letter"}
            </text>
          </g>

          {members.map((list, s) => {
            const y = shardY(s, n);
            const h = boxH(n);
            const share = load[s] / capacityPerShard;
            const hot = share > 0.95;
            const perRow = 6;
            const chipW = (BOX_W - 24) / perRow;
            return (
              <g key={s} transform={`translate(${BOX_X} ${y - h / 2})`}>
                <rect width={BOX_W} height={h} rx={14} fill={hot ? "#fdecec" : "#fff"} stroke={hot ? "#d64545" : "#2f6fea"} strokeWidth={2.5} />
                <text x={12} y={20} fontSize={12.5} fontWeight={800} fill="#1f2430">
                  {n === 1 ? "Database" : `Shard ${s + 1}`}
                  <tspan fontSize={10.5} fontWeight={600} fill="#5b6272">
                    {n > 1 && params.strategy === "range" ? `  ${rangeLabel(s, n)}` : ""}  · {list.length} users
                  </tspan>
                </text>
                {/* load bar */}
                <rect x={BOX_W - 112} y={10} width={100} height={12} rx={6} fill="#efeae1" />
                <rect x={BOX_W - 112} y={10} width={Math.min(100, share * 100)} height={12} rx={6} fill={hot ? "#d64545" : share > 0.7 ? "#c77700" : "#1f9d63"} />
                {list.map((u, k) => {
                  const row = Math.floor(k / perRow);
                  if (32 + row * 19 + 14 > h) return k === perRow * Math.floor((h - 32) / 19) ? (
                    <text key={u} x={12} y={h - 8} fontSize={10} fill="#5b6272">+{list.length - k} more</text>
                  ) : null;
                  return (
                    <g key={u} transform={`translate(${12 + (k % perRow) * chipW} ${32 + row * 19})`}>
                      <rect width={chipW - 4} height={15} rx={7.5} fill={u === CELEB && params.celebrity ? "#fff1d6" : "#f1ece3"} stroke={u === CELEB && params.celebrity ? "#c77700" : "none"} />
                      <text x={(chipW - 4) / 2} y={11} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#1f2430">
                        {u === CELEB && params.celebrity ? "★ Zara" : u}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="Shard key strategy"
            value={params.strategy}
            options={[
              { value: "range", label: "Name range" },
              { value: "hash", label: "Hash of user" },
            ]}
            onChange={(v) => set("strategy", v)}
          />
          <Choice
            label="Shards"
            value={params.shards}
            options={[1, 2, 3, 4].map((v) => ({ value: v, label: String(v) }))}
            onChange={(v) => set("shards", v)}
          />
          <Toggle label="Zara goes viral (45% of traffic)" checked={params.celebrity} onChange={(v) => set("celebrity", v)} />
          <Toggle label="Search by name (asks every shard)" checked={params.search} onChange={(v) => set("search", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Users per shard" value={sizes.join(" / ")} tone={Math.max(...sizes) - Math.min(...sizes) > 4 ? "warn" : undefined} />
          <Metric label="Busiest shard's share" value={`${Math.round(maxShare * 100)}%`} tone={n > 1 && maxShare > 1.5 / n ? "bad" : undefined} />
          <Metric label={`Users that move (${n - 1}→${n} shards)`} value={n > 1 ? `${moved} of ${USERS.length}` : "–"} tone={moved > USERS.length / 2 ? "bad" : undefined} />
          <Metric label="Shards asked per search" value={params.search ? String(n) : "–"} tone={params.search && n > 1 ? "warn" : undefined} />
        </div>
      }
    />
  );
}
