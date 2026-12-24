"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Slider } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Mode = "naive" | "atomic" | "lock";
type Params = { mode: Mode; gap: number; pay: number };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "The last seat",
    caption: (
      <>
        One seat left at Snip&apos;s meetup. Each purchase <b>reads</b> the seat count, <b>charges the card</b>, then{" "}
        <b>writes</b> the new count. Ana buys first; Raj comes along later, reads 0, and is told it&apos;s sold out. All
        good.
      </>
    ),
    preset: { mode: "naive", gap: 420, pay: 200 },
  },
  {
    title: "At the same moment",
    caption: (
      <>
        Now Raj taps Buy just <b>40 ms</b> after Ana. Both <b>read 1</b> before either writes. Both pay, both write 0, both
        get a ticket: <b>two tickets for one seat</b>. Nothing crashed, and the data is still wrong.
      </>
    ),
    preset: { mode: "naive", gap: 40, pay: 200 },
  },
  {
    title: "The race window",
    caption: (
      <>
        The danger zone is the time between each <b>read</b> and its <b>write</b> (shaded). Any purchase that starts
        inside someone else&apos;s window causes trouble. A slower payment means a <b>bigger window</b>, and more
        double-sold seats in a rush.
      </>
    ),
    preset: { mode: "naive", gap: 160, pay: 300 },
  },
  {
    title: "Check and change in one step",
    caption: (
      <>
        Fix one: let the database do the check. <code>UPDATE … SET seats_left = seats_left - 1 WHERE seats_left &gt; 0</code>{" "}
        is <b>one atomic statement</b>. Whoever runs it first gets the seat. The other changes <b>0 rows</b>, so they
        know it&apos;s sold out.
      </>
    ),
    preset: { mode: "atomic", gap: 40, pay: 200 },
  },
  {
    title: "Or take a lock",
    caption: (
      <>
        Fix two: Ana&apos;s <b>transaction locks</b> the row before reading. Raj&apos;s transaction has to <b>wait</b>{" "}
        (striped) until Ana commits. Then he reads the real value, 0. Correct, but Raj waited the whole time Ana was
        paying, which is why locks should be held briefly.
      </>
    ),
    preset: { mode: "lock", gap: 40, pay: 200 },
  },
  {
    title: "Your turn",
    caption: (
      <>
        With no protection, find the largest gap that still sells two tickets. How does payment time change it? Then try
        the same gap with each fix.
      </>
    ),
    preset: { mode: "naive", gap: 120, pay: 200 },
  },
];

const W = 800;
const H = 420;
const X0 = 170;
const X1 = 770;
const MODEL_MS = 880;
const ANIM_MS = 4200;
const READ = 30;
const WRITE = 30;
const LANES = { Ana: 104, Raj: 312 } as const;
const DB_Y = 208;

type Seg = { kind: "read" | "pay" | "write" | "wait" | "try"; from: number; to: number; text?: string };
type Buyer = { name: "Ana" | "Raj"; start: number; segs: Seg[]; got: boolean; doneAt: number; window?: [number, number] };
type Run = { total: number; buyers: Buyer[]; changes: { at: number; seats: number }[] };

function buildRun(p: Params): Run {
  const starts = { Ana: 0, Raj: p.gap };
  let seats = 1;
  const changes: { at: number; seats: number }[] = [];

  if (p.mode === "naive") {
    const buyers = (["Ana", "Raj"] as const).map((name) => {
      const s = starts[name];
      return { name, s, readAt: s + READ, writeAt: s + READ + p.pay };
    });
    // reads see the value at read time, writes set read-1
    const events = buyers
      .flatMap((b) => [
        { at: b.readAt, b, kind: "read" as const },
        { at: b.writeAt, b, kind: "write" as const },
      ])
      .sort((a, b) => a.at - b.at);
    const seen: Record<string, number> = {};
    for (const e of events) {
      if (e.kind === "read") seen[e.b.name] = seats;
      else if (seen[e.b.name] > 0) {
        seats = seen[e.b.name] - 1;
        changes.push({ at: e.at + WRITE, seats });
      }
    }
    return {
      total: ANIM_MS,
      changes,
      buyers: buyers.map((b) => ({
        name: b.name,
        start: b.s,
        got: seen[b.name] > 0,
        doneAt: b.writeAt + WRITE,
        window: [b.readAt - READ, b.writeAt + WRITE] as [number, number],
        segs: [
          { kind: "read", from: b.s, to: b.readAt, text: `read ${seen[b.name]}` },
          { kind: "pay", from: b.readAt, to: b.writeAt, text: "checking card" },
          ...(seen[b.name] > 0 ? [{ kind: "write" as const, from: b.writeAt, to: b.writeAt + WRITE, text: `write ${seen[b.name] - 1}` }] : []),
        ],
      })),
    };
  }

  if (p.mode === "atomic") {
    const order = (["Ana", "Raj"] as const).map((name) => ({ name, at: starts[name] + p.pay })).sort((a, b) => a.at - b.at);
    const result: Record<string, boolean> = {};
    for (const o of order) {
      result[o.name] = seats > 0;
      if (seats > 0) {
        seats -= 1;
        changes.push({ at: o.at + WRITE, seats });
      }
    }
    return {
      total: ANIM_MS,
      changes,
      buyers: order.map((o) => ({
        name: o.name,
        start: starts[o.name],
        got: result[o.name],
        doneAt: o.at + WRITE,
        segs: [
          { kind: "pay", from: starts[o.name], to: o.at, text: "checking card" },
          { kind: "try", from: o.at, to: o.at + WRITE, text: result[o.name] ? "1 row changed" : "0 rows" },
        ],
      })),
    };
  }

  // lock: Ana's transaction holds the row; Raj waits for COMMIT
  const first = p.gap >= 0 ? "Ana" : "Raj";
  const second = first === "Ana" ? "Raj" : "Ana";
  const aStart = starts[first];
  const aRelease = aStart + READ + p.pay + WRITE;
  const bStart = starts[second];
  const bBegin = Math.max(bStart, aRelease);
  changes.push({ at: aRelease, seats: 0 });
  const buyers: Buyer[] = [
    {
      name: first,
      start: aStart,
      got: true,
      doneAt: aRelease,
      segs: [
        { kind: "read", from: aStart, to: aStart + READ, text: "lock, read 1" },
        { kind: "pay", from: aStart + READ, to: aRelease - WRITE, text: "checking card" },
        { kind: "write", from: aRelease - WRITE, to: aRelease, text: "write 0, commit" },
      ],
    },
    {
      name: second,
      start: bStart,
      got: false,
      doneAt: bBegin + READ,
      segs: [
        ...(bBegin > bStart ? [{ kind: "wait" as const, from: bStart, to: bBegin, text: "waiting for the lock" }] : []),
        { kind: "read", from: bBegin, to: bBegin + READ, text: "read 0" },
      ],
    },
  ];
  return { total: ANIM_MS, changes, buyers };
}

const x = (ms: number) => X0 + (Math.min(ms, MODEL_MS) / MODEL_MS) * (X1 - X0);

const SEG_STYLE: Record<Seg["kind"], { fill: string; stroke: string; text: string }> = {
  read: { fill: "#e6eeff", stroke: "#2f6fea", text: "#1f2430" },
  pay: { fill: "#f1ece3", stroke: "#b8ad9c", text: "#5b6272" },
  write: { fill: "#fff1d6", stroke: "#c77700", text: "#1f2430" },
  try: { fill: "#fff1d6", stroke: "#c77700", text: "#1f2430" },
  wait: { fill: "url(#waitStripes)", stroke: "#c2389a", text: "#a12a7f" },
};

export default function TransactionsScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1800);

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

  const now = (Math.min(t, ANIM_MS * 0.86) / (ANIM_MS * 0.86)) * MODEL_MS; // model time at the playhead
  const seatsNow = run.changes.filter((c) => c.at <= now).at(-1)?.seats ?? 1;
  const ticketsNow = run.buyers.filter((b) => b.got && b.doneAt <= now).length;
  const allDone = run.buyers.every((b) => b.doneAt <= now);
  const tickets = run.buyers.filter((b) => b.got).length;
  // Raj reads before Ana writes: the two purchases overlap
  const overlap = params.mode === "naive" && params.gap < params.pay;
  const waited = run.buyers.flatMap((b) => b.segs).filter((s) => s.kind === "wait").reduce((a, s) => a + s.to - s.from, 0);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A timeline of two people buying the last seat at the same time">
          <defs>
            <pattern id="waitStripes" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#fbe8f3" />
              <rect width="3" height="8" fill="#f0c3df" />
            </pattern>
          </defs>

          {/* time axis */}
          {[0, 200, 400, 600, 800].map((ms) => (
            <g key={ms}>
              <line x1={x(ms)} y1={40} x2={x(ms)} y2={H - 40} stroke="#efe9df" />
              <text x={x(ms)} y={H - 22} textAnchor="middle" fontSize={11} fill="#8a8f9c" fontFamily="var(--font-geist-mono)">
                {ms} ms
              </text>
            </g>
          ))}

          {/* race windows */}
          {params.mode === "naive" &&
            run.buyers.map((b) =>
              b.window ? (
                <rect key={`w${b.name}`} x={x(b.window[0])} y={LANES[b.name] - 34} width={Math.max(0, x(b.window[1]) - x(b.window[0]))} height={68} rx={10} fill={overlap ? "#d64545" : "#5b6272"} opacity={0.07} />
              ) : null,
            )}

          {/* lanes */}
          {(["Ana", "Raj"] as const).map((name) => {
            const b = run.buyers.find((q) => q.name === name)!;
            const y = LANES[name];
            const finished = b.doneAt <= now;
            return (
              <g key={name}>
                <circle cx={52} cy={y - 6} r={13} fill={name === "Ana" ? "#e6eeff" : "#fff1d6"} stroke={name === "Ana" ? "#2f6fea" : "#c77700"} strokeWidth={2.5} />
                <path d={`M30 ${y + 22} q22 -22 44 0`} fill={name === "Ana" ? "#e6eeff" : "#fff1d6"} stroke={name === "Ana" ? "#2f6fea" : "#c77700"} strokeWidth={2.5} />
                <text x={52} y={y + 44} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
                  {name}
                </text>
                <line x1={X0} y1={y} x2={X1} y2={y} stroke="#e2dbcf" strokeWidth={2} strokeDasharray="3 6" />
                {b.segs.map((s, i) => {
                  if (now < s.from) return null;
                  const st = SEG_STYLE[s.kind];
                  const to = Math.min(s.to, now);
                  const w = Math.max(2, x(to) - x(s.from));
                  return (
                    <g key={i}>
                      <rect x={x(s.from)} y={y - 15} width={w} height={30} rx={8} fill={st.fill} stroke={st.stroke} strokeWidth={2} />
                      {s.text && now >= s.from + 10 && (
                        <text x={x(s.from) + 6} y={s.kind === "read" || s.kind === "write" || s.kind === "try" ? y - 22 : y + 4} fontSize={11} fontWeight={800} fill={st.text}>
                          {s.text}
                        </text>
                      )}
                    </g>
                  );
                })}
                {finished && (
                  <g transform={`translate(${Math.min(x(b.doneAt) + 12, X1 - 96)} ${y})`}>
                    <rect x={0} y={-14} width={96} height={28} rx={14} fill={b.got ? "#1f9d63" : "#5b6272"} />
                    <text x={48} y={5} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#fff">
                      {b.got ? "ticket ✓" : "sold out"}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* the database */}
          <g transform={`translate(${X0} ${DB_Y})`}>
            <rect x={0} y={-24} width={X1 - X0} height={48} rx={12} fill="#fffdf8" stroke="#d9d1c3" strokeWidth={2} />
            <text x={14} y={-4} fontSize={10.5} fontWeight={800} fill="#8a8f9c" letterSpacing={0.6}>
              DATABASE
            </text>
            <text x={14} y={14} fontSize={13} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
              seats_left = {seatsNow}
            </text>
            <text x={X1 - X0 - 14} y={14} textAnchor="end" fontSize={13} fontWeight={800} fill={ticketsNow > 1 ? "#d64545" : "#1f2430"} fontFamily="var(--font-geist-mono)">
              tickets sold = {ticketsNow}
            </text>
          </g>

          {/* playhead */}
          <line x1={x(now)} y1={40} x2={x(now)} y2={H - 40} stroke="#1f2430" strokeWidth={1.5} opacity={0.35} />

          {allDone && (
            <g transform={`translate(${W / 2} 24)`}>
              <rect x={-170} y={-14} width={340} height={28} rx={14} fill={tickets > 1 ? "#d64545" : "#1f9d63"} />
              <text x={0} y={5} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#fff">
                {tickets > 1 ? "2 tickets for 1 seat: oversold!" : "1 ticket for 1 seat ✓"}
              </text>
            </g>
          )}
        </svg>
      }
      settings={
        <>
          <Choice
            label="Protection"
            value={params.mode}
            options={[
              { value: "naive", label: "None" },
              { value: "atomic", label: "Atomic update" },
              { value: "lock", label: "Lock the row" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          <Slider label="Raj taps Buy after" value={params.gap} min={0} max={450} step={10} format={(v) => `${v} ms`} onChange={(v) => set("gap", v)} />
          <Slider label="Card payment takes" value={params.pay} min={60} max={350} step={10} format={(v) => `${v} ms`} onChange={(v) => set("pay", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Tickets sold" value={String(tickets)} tone={tickets > 1 ? "bad" : "good"} />
          <Metric label="Seats left at the end" value={String(run.changes.at(-1)?.seats ?? 1)} />
          <Metric label="Read before the other wrote" value={params.mode === "naive" ? (overlap ? "yes" : "no") : "safe"} tone={overlap ? "bad" : "good"} />
          <Metric label="Time spent waiting" value={`${Math.round(waited)} ms`} tone={waited > 0 ? "warn" : undefined} />
        </div>
      }
    />
  );
}
