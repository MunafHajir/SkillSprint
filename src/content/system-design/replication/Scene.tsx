"use client";

import { useCallback, useState } from "react";
import { Metric, Slider, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, Laptop, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Params = { lag: number; ryw: boolean; crash: boolean; sync: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "One leader, two followers",
    caption: (
      <>
        Snip&apos;s database now has three copies. Every <b>write</b> goes to the <b>leader</b>, which copies it to two{" "}
        <b>followers</b>. Reads go to a follower. Mo posts photo #7, then reloads the feed. The copy arrives quickly, so
        the feed shows it.
      </>
    ),
    preset: { lag: 40, ryw: false, crash: false, sync: false },
  },
  {
    title: "Replication lag",
    caption: (
      <>
        The followers are busy and fall <b>400 ms behind</b>. Mo posts, the leader says &quot;saved&quot;, Mo reloads…
        and the read hits a follower that <b>doesn&apos;t have #7 yet</b>. &quot;Where&apos;s my photo?!&quot; Nothing is
        lost; it&apos;s just not there yet.
      </>
    ),
    preset: { lag: 400, ryw: false, crash: false, sync: false },
  },
  {
    title: "Read your own writes",
    caption: (
      <>
        Fix: for a few seconds after Mo writes, send <b>Mo&apos;s reads to the leader</b>. Mo sees the photo right away.
        Everyone else can keep reading from followers and tolerate a little lag.
      </>
    ),
    preset: { lag: 400, ryw: true, crash: false, sync: false },
  },
  {
    title: "The leader dies",
    caption: (
      <>
        Mo posts, the leader says &quot;saved&quot;, and then the leader <b>crashes</b> before copying #7 anywhere.
        Follower 1 is <b>promoted</b> to leader. Mo reloads: <b>the photo is gone for good</b>, even though Snip said it
        was saved. That&apos;s the risk of <b>asynchronous</b> replication.
      </>
    ),
    preset: { lag: 400, ryw: true, crash: true, sync: false },
  },
  {
    title: "Synchronous replication",
    caption: (
      <>
        Now the leader only says &quot;saved&quot; after <b>follower 1 confirms</b> it has the copy. The same crash
        happens, follower 1 is promoted, and #7 is still there. The price: <b>every write takes longer</b>, because it
        waits for an extra round trip.
      </>
    ),
    preset: { lag: 400, ryw: true, crash: true, sync: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        How much lag can you add before Mo&apos;s reload misses the photo? Which combination of settings survives the crash
        with the fastest write?
      </>
    ),
    preset: { lag: 200, ryw: false, crash: false, sync: false },
  },
];

const W = 800;
const H = 420;
const MO: Pt = { x: 84, y: 210 };
const LEADER: Pt = { x: 380, y: 210 };
const F1: Pt = { x: 660, y: 104 };
const F2: Pt = { x: 660, y: 320 };
const SCALE = 5; // animation ms per model ms
const LEG = 100 * SCALE; // one network hop = 100 model ms… slowed down to watch
const T0 = 300;

type Db = "leader" | "f1" | "f2";
type Run = {
  total: number;
  flights: Flight[];
  has: Record<Db, number>; // when each replica gets #7
  crashAt: number;
  promoteAt: number;
  ackAt: number;
  readAt: number;
  readTarget: Db;
  readOk: boolean;
  writeMs: number;
};

const pos: Record<Db, Pt> = { leader: LEADER, f1: F1, f2: F2 };

function edge(a: Pt, b: Pt, dy = 0): Pt[] {
  // from the side of a facing b, to the side of b facing a
  const dir = Math.sign(b.x - a.x) || 1;
  return [
    { x: a.x + dir * (a === MO ? 44 : 58), y: a.y + dy },
    { x: b.x - dir * (b === MO ? 44 : 58), y: b.y + dy },
  ];
}

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  const lag = p.lag * SCALE;
  const req = PACKET_COLORS.request;
  const ok = PACKET_COLORS.response;
  const copy = "#c2389a";

  const arrive = T0 + LEG; // leader has #7
  flights.push({ id: "w", start: T0, dur: LEG, path: edge(MO, LEADER, -10), label: "POST photo #7", color: req });
  const has: Record<Db, number> = { leader: arrive, f1: Infinity, f2: Infinity };

  let ackStart: number;
  if (p.sync) {
    flights.push({ id: "c1", start: arrive, dur: LEG, path: edge(LEADER, F1, -8), label: "copy #7", color: copy });
    has.f1 = arrive + LEG;
    flights.push({ id: "k1", start: arrive + LEG, dur: LEG, path: edge(F1, LEADER, 8), label: "got it", color: ok });
    ackStart = arrive + 2 * LEG + 60;
  } else {
    ackStart = arrive + 80;
  }
  const ackAt = ackStart + LEG;
  flights.push({ id: "a", start: ackStart, dur: LEG, path: edge(LEADER, MO, 10), label: "saved ✓", color: ok });

  const crashAt = p.crash ? ackAt + 100 : Infinity;
  const promoteAt = crashAt + 3 * SCALE * 30;

  // asynchronous copies (to f2 always; to f1 too when not sync), unless the leader dies first
  const asyncTargets: Db[] = p.sync ? ["f2"] : ["f1", "f2"];
  for (const d of asyncTargets) {
    const start = arrive + lag;
    if (start >= crashAt) continue;
    flights.push({ id: `c-${d}`, start, dur: LEG, path: edge(LEADER, pos[d], d === "f1" ? -8 : 8), label: "copy #7", color: copy });
    has[d] = start + LEG;
  }

  // Mo reloads right after "saved"
  const readStart = ackAt + 200;
  const readTarget: Db = p.crash ? "f1" : p.ryw ? "leader" : "f1";
  const readAt = readStart + LEG;
  const readOk = has[readTarget] <= readAt;
  flights.push({ id: "r", start: readStart, dur: LEG, path: edge(MO, pos[readTarget], -10), label: "GET feed", color: req });
  flights.push({
    id: "rb",
    start: readAt + 120,
    dur: LEG,
    path: edge(pos[readTarget], MO, 10),
    label: readOk ? "#5 #6 #7 ✓" : "#5 #6 (no #7)",
    color: readOk ? ok : PACKET_COLORS.fail,
  });

  return {
    total: readAt + 120 + LEG + 900,
    flights,
    has,
    crashAt,
    promoteAt,
    ackAt,
    readAt,
    readTarget,
    readOk,
    writeMs: Math.round((ackAt - T0) / SCALE),
  };
}

function Replica({ at, title, role, photos, down, active, promoted }: { at: Pt; title: string; role: string; photos: string[]; down: boolean; active: boolean; promoted: boolean }) {
  const stroke = down ? "#9a948a" : promoted || role === "writes + reads" ? "#c2389a" : "#2f6fea";
  const fill = down ? "#ece8e1" : promoted || role === "writes + reads" ? "#fbe8f3" : "#e6eeff";
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <path d="M-58 -34 v68 a58 14 0 0 0 116 0 v-68" fill={fill} stroke={active ? "#1f2430" : stroke} strokeWidth={active ? 3 : 2.5} />
      <ellipse cx={0} cy={-34} rx={58} ry={14} fill="#fff" stroke={active ? "#1f2430" : stroke} strokeWidth={active ? 3 : 2.5} />
      <text x={0} y={-4} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
        {title}
      </text>
      <text x={0} y={22} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={down ? "#d64545" : "#1f2430"} fontFamily="var(--font-geist-mono)">
        {down ? "crashed ✕" : photos.join(" ")}
      </text>
      <text x={0} y={66} textAnchor="middle" fontSize={11} fill="#5b6272">
        {down ? "" : promoted ? "promoted: now takes writes" : role}
      </text>
    </g>
  );
}

export default function ReplicationScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1400);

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

  const photos = (d: Db) => (t >= run.has[d] ? ["#5", "#6", "#7"] : ["#5", "#6"]);
  const leaderDown = t >= run.crashAt;
  const promoted = t >= run.promoteAt;
  const status =
    t >= run.readAt + 120 + LEG
      ? run.readOk
        ? { text: "my photo ✓", tone: "ok" as const }
        : { text: run.crashAt < Infinity ? "photo lost!" : "where's my photo?", tone: "fail" as const }
      : t >= run.ackAt
        ? { text: "saved ✓", tone: "ok" as const }
        : t > T0
          ? { text: "posting…", tone: "wait" as const }
          : undefined;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Mo writing to a leader database that copies changes to two followers">
          {[F1, F2].map((f, i) => (
            <line key={i} x1={LEADER.x + 58} y1={LEADER.y} x2={f.x - 58} y2={f.y} stroke="#f0d3e6" strokeWidth={3} strokeDasharray="4 6" />
          ))}
          <line x1={MO.x + 44} y1={MO.y} x2={LEADER.x - 58} y2={LEADER.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          <path d={`M${MO.x + 30} ${MO.y - 40} Q 380 0 ${F1.x - 58} ${F1.y - 8}`} fill="none" stroke="#e7e1d7" strokeWidth={2} strokeDasharray="3 7" opacity={0.6} />

          <text x={(LEADER.x + F1.x) / 2 + 10} y={(LEADER.y + F1.y) / 2 - 12} textAnchor="middle" fontSize={11} fontWeight={700} fill="#a12a7f">
            {params.sync ? "sync to follower 1" : `lag ${params.lag} ms`}
          </text>

          <Laptop x={MO.x} y={MO.y} label="Mo" status={status} />
          <Replica at={LEADER} title="Leader" role="writes + reads" photos={photos("leader")} down={leaderDown} active={run.readTarget === "leader" && t >= run.readAt - 200 && t < run.readAt + 400} promoted={false} />
          <Replica at={F1} title="Follower 1" role="reads" photos={photos("f1")} down={false} active={run.readTarget === "f1" && t >= run.readAt - 200 && t < run.readAt + 400} promoted={promoted} />
          <Replica at={F2} title="Follower 2" role="reads" photos={photos("f2")} down={false} active={false} promoted={false} />

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Slider label="Replication lag" value={params.lag} min={0} max={600} step={20} format={(v) => `${v} ms`} onChange={(v) => set("lag", v)} />
          <Toggle label="Read your own writes (Mo reads from the leader)" checked={params.ryw} onChange={(v) => set("ryw", v)} />
          <Toggle label="Synchronous copy to follower 1" checked={params.sync} onChange={(v) => set("sync", v)} />
          <Toggle label="Leader crashes after saying &quot;saved&quot;" checked={params.crash} onChange={(v) => set("crash", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Write took" value={`${run.writeMs} ms`} tone={run.writeMs > 300 ? "warn" : "good"} />
          <Metric label="Mo's reload showed #7" value={run.readOk ? "yes" : "no"} tone={run.readOk ? "good" : "bad"} />
          <Metric label="Copies of #7 after the crash" value={params.crash ? String((["f1", "f2"] as Db[]).filter((d) => run.has[d] < Infinity).length) : "–"} tone={params.crash ? ((["f1", "f2"] as Db[]).some((d) => run.has[d] < Infinity) ? "good" : "bad") : undefined} />
          <Metric label="Mo's reload read from" value={run.readTarget === "leader" ? "leader" : promoted || params.crash ? "new leader" : "follower 1"} />
        </div>
      }
    />
  );
}
