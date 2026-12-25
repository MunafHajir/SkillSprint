"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { seeded, type Flight, type Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Strategy = "counter" | "central" | "uuid" | "snowflake";
type Params = { strategy: Strategy; servers: number; ticketDown: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "One server, one counter",
    caption: (
      <>
        Snip&apos;s photos get IDs from an <b>auto-increment counter</b>: 1001, 1002, 1003… With one server and one
        database, that&apos;s perfect: short, ordered, never repeated.
      </>
    ),
    preset: { strategy: "counter", servers: 1, ticketDown: false },
  },
  {
    title: "Three servers, three counters",
    caption: (
      <>
        Snip now creates photos on <b>3 servers</b> (each with its own shard), and each keeps its own counter. They all
        start at 1001, so the same ID is handed out <b>three times</b> (red). Two photos with one ID means broken links and
        wrong images.
      </>
    ),
    preset: { strategy: "counter", servers: 3, ticketDown: false },
  },
  {
    title: "One central counter",
    caption: (
      <>
        Fix one: a <b>ticket server</b> hands out every number. No duplicates, nicely ordered. But every new photo now
        needs an <b>extra network trip</b>, and every server waits on this one machine.
      </>
    ),
    preset: { strategy: "central", servers: 3, ticketDown: false },
  },
  {
    title: "…and when it goes down",
    caption: (
      <>
        The ticket server crashes. Nobody can get an ID, so <b>nobody can post a photo</b>, even though all three app
        servers and their databases are fine. It&apos;s a <b>single point of failure</b>.
      </>
    ),
    preset: { strategy: "central", servers: 3, ticketDown: true },
  },
  {
    title: "Random UUIDs",
    caption: (
      <>
        Fix two: each server makes a <b>random 128-bit UUID</b>. No coordination at all, and a clash is practically
        impossible. The costs: IDs are long, and they&apos;re in <b>random order</b>, so you can&apos;t sort by them and
        inserts land all over the index.
      </>
    ),
    preset: { strategy: "uuid", servers: 3, ticketDown: false },
  },
  {
    title: "Snowflake IDs",
    caption: (
      <>
        Fix three: pack <b>time + machine number + sequence</b> into one 64-bit number (bar below). Time comes first, so
        newer photos get bigger IDs. The machine number makes clashes impossible, and nobody has to ask anyone for
        permission.
      </>
    ),
    preset: { strategy: "snowflake", servers: 3, ticketDown: false },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare all four with 1 and 3 servers. Which ones need an extra trip per photo? Which can you sort by time? Which
        stop working if one machine dies?
      </>
    ),
    preset: { strategy: "counter", servers: 2, ticketDown: false },
  },
];

const W = 800;
const H = 420;
const SERVER_X = 100;
const TICKET: Pt = { x: 300, y: 210 };
const TABLE = { x: 470, y: 44, w: 310 };
const ROWS = 9;
const LEG = 520;
const EVERY = 520;
const RUN_MS = 9000;
const BASE_MS = 1_766_640_000_000; // a fixed "now" so the demo looks the same every run
const EPOCH = 1_700_000_000_000;

const serverY = (i: number, n: number) => (n === 1 ? 210 : n === 2 ? [140, 280][i] : [90, 210, 330][i]);

type Made = { server: number; at: number; done: number; id: string; failed?: boolean; ms: number };
type Run = { total: number; flights: Flight[]; made: Made[] };

function snowflake(ms: number, machine: number, seq: number) {
  return ((BigInt(ms - EPOCH) << BigInt(22)) | (BigInt(machine) << BigInt(12)) | BigInt(seq)).toString();
}

function buildRun(p: Params, seed: number): Run {
  const r = seeded(seed);
  const flights: Flight[] = [];
  const made: Made[] = [];
  const counters = [1001, 1001, 1001];
  let central = 5001;
  const seqs = [0, 0, 0];
  let k = 0;
  for (let t = 250; t < RUN_MS - 1800; t += EVERY) {
    const s = Math.floor(r() * p.servers);
    const y = serverY(s, p.servers);
    const from: Pt = { x: SERVER_X + 52, y };
    const toTable: Pt = { x: TABLE.x - 8, y: 120 };
    const ms = BASE_MS + t;
    let id: string;
    let start = t;
    if (p.strategy === "central") {
      if (!p.ticketDown) flights.push({ id: `a${k}`, start: t, dur: LEG, path: [from, { x: TICKET.x - 50, y: TICKET.y - 8 }], label: "next id?", color: "#c2389a" });
      if (p.ticketDown) {
        flights.push({ id: `x${k}`, start: t, dur: LEG, path: [from, { x: TICKET.x - 50, y: TICKET.y - 8 }], label: "next id?", color: "#c2389a", lostAt: 0.95 });
        made.push({ server: s, at: t, done: t + LEG, id: "—", failed: true, ms });
        k++;
        continue;
      }
      id = String(central++);
      flights.push({ id: `b${k}`, start: t + LEG + 80, dur: LEG, path: [{ x: TICKET.x - 50, y: TICKET.y + 8 }, { x: from.x, y: from.y + 12 }], label: id, color: PACKET_COLORS.response });
      start = t + 2 * LEG + 160;
    } else if (p.strategy === "counter") {
      id = String(counters[s]++);
    } else if (p.strategy === "uuid") {
      const hex = () => Math.floor(r() * 0xffff).toString(16).padStart(4, "0");
      id = `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-…`;
    } else {
      // the sequence restarts at 0 every millisecond; here no server makes two IDs in the same ms
      id = snowflake(ms, s + 1, seqs[s]);
    }
    flights.push({ id: `c${k}`, start, dur: LEG, path: [{ x: from.x, y: from.y - 6 }, toTable], label: p.strategy === "snowflake" ? `…${id.slice(-6)}` : id.length > 12 ? id.slice(0, 9) + "…" : id, color: PACKET_COLORS.request });
    made.push({ server: s, at: t, done: start + LEG, id, ms });
    k++;
  }
  return { total: RUN_MS, flights, made };
}

function BitBar({ id }: { id: string }) {
  const n = BigInt(id);
  const time = n >> BigInt(22);
  const machine = (n >> BigInt(12)) & BigInt(1023);
  const seq = n & BigInt(4095);
  const x = TABLE.x;
  const w = TABLE.w;
  const parts = [
    // widths aren't to scale: the 10- and 12-bit parts would be too thin to label
    { bits: 41, share: 0.5, label: "time (ms)", value: time.toString(), color: "#e6eeff", stroke: "#2f6fea" },
    { bits: 10, share: 0.22, label: "machine", value: machine.toString(), color: "#fbe8f3", stroke: "#c2389a" },
    { bits: 12, share: 0.28, label: "sequence", value: seq.toString(), color: "#fff1d6", stroke: "#c77700" },
  ];
  let cx = x;
  return (
    <g>
      <text x={x} y={328} fontSize={11} fontWeight={800} fill="#5b6272" letterSpacing={0.5}>
        LATEST ID, TAKEN APART (64 BITS)
      </text>
      {parts.map((p) => {
        const pw = p.share * w;
        const g = (
          <g key={p.label}>
            <rect x={cx} y={338} width={pw - 3} height={30} rx={6} fill={p.color} stroke={p.stroke} strokeWidth={2} />
            <text x={cx + (pw - 3) / 2} y={357} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
              {p.value}
            </text>
            <text x={cx + (pw - 3) / 2} y={383} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#1f2430">
              {p.label}
            </text>
            <text x={cx + (pw - 3) / 2} y={396} textAnchor="middle" fontSize={10} fill="#5b6272">
              {p.bits} bits
            </text>
          </g>
        );
        cx += pw;
        return g;
      })}
    </g>
  );
}

export default function UniqueIdsScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback((seed: number) => buildRun(params, seed), [params]);
  const { run, t, restart } = useLoopRun(build, 800);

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

  const done = run.made.filter((m) => m.done <= t);
  const saved = done.filter((m) => !m.failed);
  const seen = new Map<string, number>();
  saved.forEach((m) => seen.set(m.id, (seen.get(m.id) ?? 0) + 1));
  const dupIds = new Set([...seen.entries()].filter(([, c]) => c > 1).map(([id]) => id));
  const dupRows = saved.filter((m) => dupIds.has(m.id)).length;
  const rows = done.slice(-ROWS);
  const failed = done.filter((m) => m.failed).length;
  const lastSnow = params.strategy === "snowflake" ? saved.at(-1) : undefined;
  const n = params.servers;
  const sortable = params.strategy === "central" || params.strategy === "snowflake" || (params.strategy === "counter" && n === 1);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="App servers creating photo IDs into a shared photos table">
          {Array.from({ length: n }).map((_, i) => (
            <line key={i} x1={SERVER_X + 52} y1={serverY(i, n)} x2={TABLE.x - 8} y2={120} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          ))}

          {Array.from({ length: n }).map((_, i) => {
            const y = serverY(i, n);
            return (
              <g key={i} transform={`translate(${SERVER_X} ${y})`}>
                <rect x={-52} y={-30} width={104} height={60} rx={14} fill="#f3f6ff" stroke="#2f6fea" strokeWidth={2.5} />
                <text x={0} y={-6} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
                  Server {i + 1}
                </text>
                <text x={0} y={14} textAnchor="middle" fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
                  {params.strategy === "counter" ? "own counter" : params.strategy === "uuid" ? "random" : params.strategy === "snowflake" ? `machine ${i + 1}` : "asks for IDs"}
                </text>
              </g>
            );
          })}

          {params.strategy === "central" && (
            <g transform={`translate(${TICKET.x} ${TICKET.y})`}>
              <rect x={-50} y={-34} width={100} height={68} rx={14} fill={params.ticketDown ? "#ece8e1" : "#fbe8f3"} stroke={params.ticketDown ? "#9a948a" : "#c2389a"} strokeWidth={2.5} />
              <text x={0} y={-8} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                Ticket server
              </text>
              <text x={0} y={12} textAnchor="middle" fontSize={11} fontWeight={700} fill={params.ticketDown ? "#d64545" : "#a12a7f"} fontFamily="var(--font-geist-mono)">
                {params.ticketDown ? "down ✕" : "next: " + (5001 + saved.length)}
              </text>
            </g>
          )}

          {/* the photos table */}
          <g transform={`translate(${TABLE.x} ${TABLE.y})`}>
            <text x={0} y={-12} fontSize={12} fontWeight={800} fill="#1f2430">
              photos table (newest at the bottom)
            </text>
            <rect x={0} y={0} width={TABLE.w} height={22} rx={5} fill="#f1ece3" />
            <text x={10} y={15} fontSize={10.5} fontWeight={800} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              id
            </text>
            <text x={TABLE.w - 10} y={15} textAnchor="end" fontSize={10.5} fontWeight={800} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              made by
            </text>
            {rows.map((m, i) => {
              const dup = !m.failed && dupIds.has(m.id);
              return (
                <g key={`${m.at}`} transform={`translate(0 ${22 + i * 26})`}>
                  <rect x={0} y={0} width={TABLE.w} height={26} fill={m.failed ? "#f7f4ef" : dup ? "#fdecec" : "#fff"} stroke={dup ? "#d64545" : "#e7e1d7"} strokeWidth={dup ? 2 : 1} />
                  <text x={10} y={17} fontSize={11} fontWeight={700} fill={m.failed ? "#8a8f9c" : dup ? "#d64545" : "#1f2430"} fontFamily="var(--font-geist-mono)">
                    {m.failed ? "no ID: photo not saved" : m.id}
                    {dup ? "  ← duplicate!" : ""}
                  </text>
                  <text x={TABLE.w - 10} y={17} textAnchor="end" fontSize={11} fill="#5b6272">
                    server {m.server + 1}
                  </text>
                </g>
              );
            })}
          </g>

          {lastSnow && <BitBar id={lastSnow.id} />}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="How IDs are made"
            value={params.strategy}
            options={[
              { value: "counter", label: "Counter per server" },
              { value: "central", label: "Central counter" },
              { value: "uuid", label: "UUID" },
              { value: "snowflake", label: "Snowflake" },
            ]}
            onChange={(v) => set("strategy", v)}
          />
          <Choice label="App servers" value={params.servers} options={[1, 2, 3].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set("servers", v)} />
          <Toggle label="Ticket server goes down" checked={params.ticketDown} onChange={(v) => set("ticketDown", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Photos sharing an ID" value={String(dupRows)} tone={dupRows ? "bad" : "good"} />
          <Metric label="Extra trips per photo" value={params.strategy === "central" ? "1" : "0"} tone={params.strategy === "central" ? "warn" : "good"} />
          <Metric label="Sortable by time" value={sortable ? "yes" : "no"} tone={sortable ? "good" : undefined} />
          <Metric label={failed ? "Photos that failed" : "ID size"} value={failed ? String(failed) : params.strategy === "uuid" ? "128 bits" : "64 bits"} tone={failed ? "bad" : undefined} />
        </div>
      }
    />
  );
}
