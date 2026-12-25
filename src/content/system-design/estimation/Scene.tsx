"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Choice, Metric, Slider } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Params = { users: number; uploads: number; views: number; photoMB: number; peak: number };
type Focus = "qps" | "ratio" | "storage" | "bandwidth" | "servers" | undefined;

const BASE: Params = { users: 10_000_000, uploads: 0.2, views: 50, photoMB: 2, peak: 3 };
const STEPS: (StoryStep & { preset: Params; focus?: Focus })[] = [
  {
    title: "Start with users",
    caption: (
      <>
        Snip has <b>10 million daily users</b>. 1 in 5 uploads a photo a day, and each views about 50. To turn
        &quot;per day&quot; into &quot;per second&quot;, divide by about <b>100,000</b> (there are 86,400 seconds in a
        day): <b>~20 uploads</b> and <b>~5,800 views</b> a second.
      </>
    ),
    preset: BASE,
    focus: "qps",
  },
  {
    title: "Reads vs writes",
    caption: (
      <>
        That&apos;s about <b>250 views for every upload</b>. Snip is massively <b>read-heavy</b>, so the design should
        put its effort into fast reads: caching, CDNs, read replicas. Upload speed barely matters by comparison.
      </>
    ),
    preset: BASE,
    focus: "ratio",
  },
  {
    title: "Storage",
    caption: (
      <>
        2 million photos × 2 MB = <b>4 TB of new data a day</b>, about <b>7 PB over 5 years</b>. That rules out keeping
        photos in a database: they belong in <b>object storage</b>, with only small rows in the database.
      </>
    ),
    preset: BASE,
    focus: "storage",
  },
  {
    title: "Bandwidth",
    caption: (
      <>
        5,800 views a second × 2 MB is about <b>90 gigabits a second</b> going out. That&apos;s the dominant cost, and
        exactly why photos are served from a <b>CDN</b> near users, not from Snip&apos;s own servers.
      </>
    ),
    preset: BASE,
    focus: "bandwidth",
  },
  {
    title: "Servers at peak",
    caption: (
      <>
        The busiest hour is about <b>3× the average</b>: ~17,000 requests a second. At ~500 per app server, that&apos;s{" "}
        <b>~35 servers</b>, plus spares so one failing doesn&apos;t hurt. Each square below is one server.
      </>
    ),
    preset: BASE,
    focus: "servers",
  },
  {
    title: "What if Snip grows 10×?",
    caption: (
      <>
        <b>100 million users</b>: every number grows 10×. 350 servers, 40 TB a day, almost a terabit a second of
        downloads. The same quick maths tells you which parts of the design must change, and which can stay.
      </>
    ),
    preset: { ...BASE, users: 100_000_000 },
    focus: "servers",
  },
  {
    title: "Your turn",
    caption: (
      <>
        Change the inputs. What happens to storage and bandwidth if photos shrink to 0.5 MB? Which input changes the server
        count the most?
      </>
    ),
    preset: BASE,
  },
];

const DAY = 86_400;
const PER_SERVER = 500;
const W = 800;
const H = 420;

function calc(p: Params) {
  const writeQps = (p.users * p.uploads) / DAY;
  const readQps = (p.users * p.views) / DAY;
  const peakQps = (writeQps + readQps) * p.peak;
  const tbPerDay = (p.users * p.uploads * p.photoMB) / 1e6;
  const pb5 = (tbPerDay * 365 * 5) / 1000;
  const gbps = (readQps * p.photoMB * 8) / 1000;
  const servers = Math.ceil(peakQps / PER_SERVER);
  return { writeQps, readQps, peakQps, tbPerDay, pb5, gbps, servers, ratio: readQps / writeQps };
}

const fmt = (n: number) => (n >= 1000 ? Math.round(n).toLocaleString("en-US") : n >= 100 ? Math.round(n).toString() : n.toFixed(1));

function Card({ x, y, w, h, title, value, sub, on, children }: { x: number; y: number; w: number; h: number; title: string; value: string; sub: string; on: boolean; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={on ? 1 : 0.45}>
      <rect width={w} height={h} rx={16} fill="#fff" stroke={on ? "#c2389a" : "#d9d1c3"} strokeWidth={on ? 3 : 2} />
      <text x={16} y={26} fontSize={11} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
        {title.toUpperCase()}
      </text>
      <text x={16} y={58} fontSize={24} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
        {value}
      </text>
      <text x={16} y={80} fontSize={11.5} fill="#5b6272">
        {sub}
      </text>
      {children}
    </g>
  );
}

export default function EstimationScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => ({ total: 1500 }), []);
  const { t, restart } = useLoopRun(build, 100000);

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

  const c = calc(params);
  const k = Math.min(1, t / 1200); // numbers count up
  const focus = STEPS[step].focus;
  const on = (f: Focus) => !focus || focus === f;
  const squares = Math.min(c.servers, 400);
  const per = c.servers > 400 ? Math.ceil(c.servers / 400) : 1;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Back-of-the-envelope estimates for Snip: requests, storage, bandwidth and servers">
          <Card x={20} y={20} w={240} h={110} title="Requests per second" value={fmt(c.readQps * k)} sub={`views/s · uploads/s: ${fmt(c.writeQps * k)}`} on={on("qps")} />
          <Card x={280} y={20} w={240} h={110} title="Reads per write" value={`${fmt(c.ratio)} : 1`} sub={c.ratio > 20 ? "read-heavy: cache & CDN" : "balanced"} on={on("ratio")} />
          <Card x={540} y={20} w={240} h={110} title="New storage" value={`${fmt(c.tbPerDay * k)} TB/day`} sub={`${fmt(c.pb5 * k)} PB over 5 years`} on={on("storage")} />
          <Card x={20} y={150} w={370} h={110} title="Download bandwidth" value={`${fmt(c.gbps * k)} Gbit/s`} sub="average, before a CDN" on={on("bandwidth")}>
            <rect x={200} y={44} width={150} height={20} rx={10} fill="#efeae1" />
            <rect x={200} y={44} width={Math.min(150, (Math.log10(Math.max(1, c.gbps)) / 4) * 150) * k} height={20} rx={10} fill="#c2389a" />
          </Card>
          <Card x={410} y={150} w={370} h={110} title="Peak requests per second" value={fmt(c.peakQps * k)} sub={`${params.peak}× the average, the busiest hour`} on={on("servers")} />

          <g transform="translate(20 280)" opacity={on("servers") ? 1 : 0.45}>
            <text x={0} y={12} fontSize={11} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
              APP SERVERS AT PEAK: {c.servers} {per > 1 ? `(each square = ${per})` : "(each square = 1)"} · ~{PER_SERVER} req/s each
            </text>
            {Array.from({ length: Math.round(squares * k) }).map((_, i) => (
              <rect key={i} x={(i % 50) * 15} y={22 + Math.floor(i / 50) * 15} width={12} height={12} rx={3} fill="#2f6fea" />
            ))}
          </g>
        </svg>
      }
      settings={
        <>
          <Choice
            label="Daily users"
            value={params.users}
            options={[
              { value: 1_000_000, label: "1M" },
              { value: 10_000_000, label: "10M" },
              { value: 100_000_000, label: "100M" },
            ]}
            onChange={(v) => set("users", v)}
          />
          <Slider label="Uploads per user per day" value={params.uploads} min={0.05} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(v) => set("uploads", v)} />
          <Slider label="Photos viewed per user per day" value={params.views} min={5} max={200} step={5} onChange={(v) => set("views", v)} />
          <Slider label="Photo size" value={params.photoMB} min={0.25} max={5} step={0.25} format={(v) => `${v} MB`} onChange={(v) => set("photoMB", v)} />
          <Slider label="Peak vs average" value={params.peak} min={1} max={6} step={0.5} format={(v) => `${v}×`} onChange={(v) => set("peak", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Uploads per second" value={fmt(c.writeQps)} />
          <Metric label="Views per second" value={fmt(c.readQps)} />
          <Metric label="Storage, 5 years" value={`${fmt(c.pb5)} PB`} />
          <Metric label="App servers at peak" value={String(c.servers)} />
        </div>
      }
    />
  );
}
