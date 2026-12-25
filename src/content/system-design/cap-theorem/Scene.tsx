"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Mode = "cp" | "ap";
type Params = { mode: Mode; partition: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Two regions, one caption",
    caption: (
      <>
        Snip keeps a copy of its data in <b>Mumbai</b> (where the leader lives) and <b>Frankfurt</b>. Mo edits a photo
        caption in Mumbai, then Ana edits it in Frankfurt. In <b>consistent</b> mode every write waits until both regions
        have it, so everyone always sees the same caption. The price: each write takes a <b>cross-region round trip</b>.
      </>
    ),
    preset: { mode: "cp", partition: false },
  },
  {
    title: "Fast, but briefly behind",
    caption: (
      <>
        In <b>available</b> mode each region answers <b>immediately</b> and copies the change to the other a moment later.
        Writes are much faster. For a short while the two regions disagree: that&apos;s <b>eventual consistency</b>.
      </>
    ),
    preset: { mode: "ap", partition: false },
  },
  {
    title: "The cable is cut (choose C)",
    caption: (
      <>
        A <b>network partition</b>: the regions can&apos;t talk. In consistent mode, Frankfurt can&apos;t confirm
        anything with the leader, so it <b>refuses Ana&apos;s edit and her reads</b>. Mumbai carries on. No conflicting
        data, but Frankfurt users get <b>errors</b>.
      </>
    ),
    preset: { mode: "cp", partition: true },
  },
  {
    title: "The cable is cut (choose A)",
    caption: (
      <>
        Same partition, available mode. Both regions <b>keep accepting writes</b>. Nobody gets an error, but now Mumbai
        says &quot;Sunset&quot; and Frankfurt says &quot;Beach day&quot;: <b>two different truths</b>.
      </>
    ),
    preset: { mode: "ap", partition: true },
  },
  {
    title: "Healing the split",
    caption: (
      <>
        When the cable is fixed, the copies must agree again. With <b>last write wins</b>, Ana&apos;s later edit wins
        everywhere and <b>Mo&apos;s edit silently disappears</b>. Consistent mode lost no writes, but it gave Ana errors
        instead. That&apos;s the CAP trade-off.
      </>
    ),
    preset: { mode: "ap", partition: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Try both modes with and without the partition. For a bank balance, which would you pick? For a like counter?
      </>
    ),
    preset: { mode: "cp", partition: false },
  },
];

const W = 800;
const H = 420;
const DB = { mum: { x: 250, y: 190 }, fra: { x: 550, y: 190 } } as const;
const USER = { mum: { x: 92, y: 300 }, fra: { x: 708, y: 300 } } as const;
// real-world-ish latencies shown in the metrics (the animation is slowed down to watch)
const LOCAL_MS = 5;
const CROSS_MS = 75;
const LEG = 520; // one hop inside a region
const XLEG = 900; // across regions (slow)
const CUT_FROM = 1100;
const CUT_TO = 6400;
const MO_WRITE = 1500;
const ANA_WRITE = 3000;
const READS = 4700;
const TOTAL = 8600;

type Side = "mum" | "fra";
type Note = { side: Side; at: number; text: string; tone: "ok" | "fail" | "wait" };
type Change = { side: Side; at: number; value: string };
type Run = { total: number; flights: Flight[]; notes: Note[]; changes: Change[]; errors: number; lost: number; writeMs: { mo: number; ana: number }; mergedAt: number };

const color = { req: PACKET_COLORS.request, ok: PACKET_COLORS.response, fail: PACKET_COLORS.fail, sync: "#c2389a" };

function path(a: Pt, b: Pt, dy = 0): Pt[] {
  return [
    { x: a.x, y: a.y + dy },
    { x: b.x, y: b.y + dy },
  ];
}
const userToDb = (s: Side, dy = 0) => path({ x: USER[s].x + (s === "mum" ? 26 : -26), y: USER[s].y - 20 }, { x: DB[s].x + (s === "mum" ? -40 : 40), y: DB[s].y + 30 }, dy);
const dbToUser = (s: Side) => [...userToDb(s, 12)].reverse();
const across = (from: Side, dy = 0) => path({ x: DB[from].x + (from === "mum" ? 60 : -60), y: DB[from].y }, { x: DB[from === "mum" ? "fra" : "mum"].x + (from === "mum" ? -60 : 60), y: DB[from].y }, dy);

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  const notes: Note[] = [];
  const changes: Change[] = [{ side: "mum", at: 0, value: "cat" }, { side: "fra", at: 0, value: "cat" }];
  const cut = (t: number) => p.partition && t >= CUT_FROM && t < CUT_TO;
  let errors = 0;
  let lost = 0;
  let mergedAt = Infinity;
  const writeMs = { mo: 0, ana: 0 };
  let id = 0;
  const fly = (f: Omit<Flight, "id">) => flights.push({ id: String(id++), ...f });

  // ---- Mo writes "Sunset" in Mumbai (the leader's region) ----
  fly({ start: MO_WRITE, dur: LEG, path: userToDb("mum", -8), label: "caption = Sunset", color: color.req });
  let t = MO_WRITE + LEG;
  changes.push({ side: "mum", at: t, value: "Sunset" });
  if (p.mode === "cp" && !cut(t)) {
    fly({ start: t, dur: XLEG, path: across("mum", -8), label: "Sunset", color: color.sync });
    changes.push({ side: "fra", at: t + XLEG, value: "Sunset" });
    fly({ start: t + XLEG, dur: XLEG, path: across("fra", 8), label: "got it", color: color.ok });
    t += 2 * XLEG;
  } else if (p.mode === "ap" && !cut(t + 300)) {
    fly({ start: t + 300, dur: XLEG, path: across("mum", -8), label: "Sunset", color: color.sync });
    changes.push({ side: "fra", at: t + 300 + XLEG, value: "Sunset" });
  }
  fly({ start: t + 80, dur: LEG, path: dbToUser("mum"), label: "saved ✓", color: color.ok });
  notes.push({ side: "mum", at: t + 80 + LEG, text: "saved ✓", tone: "ok" });
  writeMs.mo = p.mode === "cp" && !cut(MO_WRITE + LEG) ? LOCAL_MS * 2 + CROSS_MS * 2 : LOCAL_MS * 2;

  // ---- Ana writes "Beach day" in Frankfurt ----
  fly({ start: ANA_WRITE, dur: LEG, path: userToDb("fra", -8), label: "caption = Beach day", color: color.req });
  t = ANA_WRITE + LEG;
  if (p.mode === "cp") {
    if (cut(t)) {
      // can't reach the leader: refuse
      fly({ start: t + 300, dur: LEG, path: dbToUser("fra"), label: "error: leader unreachable", color: color.fail });
      notes.push({ side: "fra", at: t + 300 + LEG, text: "error ✕", tone: "fail" });
      errors++;
      writeMs.ana = -1; // refused
    } else {
      fly({ start: t, dur: XLEG, path: across("fra", -8), label: "Beach day → leader", color: color.sync });
      changes.push({ side: "mum", at: t + XLEG, value: "Beach day" });
      fly({ start: t + XLEG, dur: XLEG, path: across("mum", 8), label: "committed", color: color.ok });
      changes.push({ side: "fra", at: t + 2 * XLEG, value: "Beach day" });
      t += 2 * XLEG;
      fly({ start: t + 80, dur: LEG, path: dbToUser("fra"), label: "saved ✓", color: color.ok });
      notes.push({ side: "fra", at: t + 80 + LEG, text: "saved ✓", tone: "ok" });
      writeMs.ana = LOCAL_MS * 2 + CROSS_MS * 2;
    }
  } else {
    changes.push({ side: "fra", at: t, value: "Beach day" });
    fly({ start: t + 80, dur: LEG, path: dbToUser("fra"), label: "saved ✓", color: color.ok });
    notes.push({ side: "fra", at: t + 80 + LEG, text: "saved ✓", tone: "ok" });
    writeMs.ana = LOCAL_MS * 2;
    if (!cut(t + 300)) {
      fly({ start: t + 300, dur: XLEG, path: across("fra", 8), label: "Beach day", color: color.sync });
      changes.push({ side: "mum", at: t + 300 + XLEG, value: "Beach day" });
    }
  }

  // ---- both read ----
  for (const s of ["mum", "fra"] as Side[]) {
    fly({ start: READS, dur: LEG, path: userToDb(s, -8), label: "read caption", color: color.req });
    const at = READS + LEG;
    if (p.mode === "cp" && s === "fra" && cut(at)) {
      fly({ start: at + 200, dur: LEG, path: dbToUser(s), label: "error: can't confirm", color: color.fail });
      notes.push({ side: s, at: at + 200 + LEG, text: "error ✕", tone: "fail" });
      errors++;
    } else {
      notes.push({ side: s, at: at + 200 + LEG, text: "__read__", tone: "ok" });
      fly({ start: at + 200, dur: LEG, path: dbToUser(s), label: "__read__", color: color.ok });
    }
  }

  // ---- the cable is fixed ----
  if (p.partition) {
    if (p.mode === "cp") {
      fly({ start: CUT_TO + 100, dur: XLEG, path: across("mum", -8), label: "catch up: Sunset", color: color.sync });
      changes.push({ side: "fra", at: CUT_TO + 100 + XLEG, value: "Sunset" });
      mergedAt = CUT_TO + 100 + XLEG;
    } else {
      fly({ start: CUT_TO + 100, dur: XLEG, path: across("mum", -8), label: "Sunset (12:01)", color: color.sync });
      fly({ start: CUT_TO + 100, dur: XLEG, path: across("fra", 8), label: "Beach day (12:02)", color: color.sync });
      changes.push({ side: "mum", at: CUT_TO + 100 + XLEG, value: "Beach day" });
      changes.push({ side: "fra", at: CUT_TO + 100 + XLEG, value: "Beach day" });
      mergedAt = CUT_TO + 100 + XLEG;
      lost = 1;
    }
  }

  return { total: TOTAL, flights, notes, changes, errors, lost, writeMs, mergedAt };
}

const valueAt = (run: Run, side: Side, t: number) => run.changes.filter((c) => c.side === side && c.at <= t).at(-1)?.value ?? "cat";

function Region({ side, name, value, leader, cut }: { side: Side; name: string; value: string; leader: boolean; cut: boolean }) {
  const db = DB[side];
  const x0 = side === "mum" ? 30 : 420;
  return (
    <g>
      <rect x={x0} y={40} width={350} height={340} rx={22} fill={side === "mum" ? "#f3f6ff" : "#fff8ec"} stroke="#e2dbcf" strokeWidth={2} />
      <text x={x0 + 18} y={68} fontSize={14} fontWeight={800} fill="#1f2430">
        {name}
      </text>
      <g transform={`translate(${db.x} ${db.y})`}>
        <path d="M-60 -34 v68 a60 14 0 0 0 120 0 v-68" fill="#fff" stroke={leader ? "#c2389a" : "#2f6fea"} strokeWidth={2.5} />
        <ellipse cx={0} cy={-34} rx={60} ry={14} fill="#fff" stroke={leader ? "#c2389a" : "#2f6fea"} strokeWidth={2.5} />
        <text x={0} y={-2} textAnchor="middle" fontSize={11} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
          {leader ? "LEADER" : cut ? "CUT OFF" : "COPY"}
        </text>
        <text x={0} y={20} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
          “{value}”
        </text>
      </g>
    </g>
  );
}

function Person({ side, name, note }: { side: Side; name: string; note?: { text: string; tone: Note["tone"] } }) {
  const u = USER[side];
  const fill = side === "mum" ? "#e6eeff" : "#fff1d6";
  const stroke = side === "mum" ? "#2f6fea" : "#c77700";
  const bubble = note?.tone === "fail" ? "#d64545" : note?.tone === "wait" ? "#c2389a" : "#1f9d63";
  const w = note ? Math.max(70, note.text.length * 7 + 18) : 0;
  return (
    <g transform={`translate(${u.x} ${u.y})`}>
      <circle cx={0} cy={-10} r={12} fill={fill} stroke={stroke} strokeWidth={2.5} />
      <path d="M-20 22 q20 -24 40 0" fill={fill} stroke={stroke} strokeWidth={2.5} />
      <text x={0} y={44} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
        {name}
      </text>
      {note && (
        <g transform={`translate(0 -44)`}>
          <rect x={-w / 2} y={-11} width={w} height={22} rx={11} fill={bubble} />
          <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff">
            {note.text}
          </text>
        </g>
      )}
    </g>
  );
}

export default function CapScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1600);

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

  const cut = params.partition && t >= CUT_FROM && t < CUT_TO;
  const mum = valueAt(run, "mum", t);
  const fra = valueAt(run, "fra", t);
  const noteFor = (s: Side) => {
    const n = run.notes.filter((x) => x.side === s && x.at <= t && t - x.at < 1600).at(-1);
    if (!n) return undefined;
    return { text: n.text === "__read__" ? `sees “${valueAt(run, s, n.at)}”` : n.text, tone: n.tone };
  };
  // read labels are resolved at render time from the value the replica held
  const flights = run.flights.map((f) => (f.label === "__read__" ? { ...f, label: `“${valueAt(run, f.path[0].x > 400 ? "fra" : "mum", f.start)}”` } : f));
  const healed = t >= run.mergedAt;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Two regions keeping copies of a caption, with the link between them cut">
          <Region side="mum" name="Mumbai" value={mum} leader cut={false} />
          <Region side="fra" name="Frankfurt" value={fra} leader={false} cut={cut} />

          {/* the cable */}
          <line x1={DB.mum.x + 60} y1={DB.mum.y} x2={DB.fra.x - 60} y2={DB.fra.y} stroke={cut ? "#d64545" : "#c9c0b1"} strokeWidth={4} strokeDasharray={cut ? "10 10" : undefined} />
          {cut && (
            <g transform={`translate(${W / 2} ${DB.mum.y})`}>
              <circle r={18} fill="#fff" stroke="#d64545" strokeWidth={2.5} />
              <text y={6} textAnchor="middle" fontSize={18} fontWeight={800} fill="#d64545">
                ✂
              </text>
              <text y={40} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#d64545">
                partition
              </text>
            </g>
          )}
          {!cut && healed && (
            <text x={W / 2} y={DB.mum.y + 40} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#17784b">
              reconnected
            </text>
          )}

          <Person side="mum" name="Mo" note={noteFor("mum")} />
          <Person side="fra" name="Ana" note={noteFor("fra")} />

          {cut && params.mode === "cp" ? (
            <g transform={`translate(${W / 2} 372)`}>
              <rect x={-160} y={-13} width={320} height={26} rx={13} fill="#fdecec" stroke="#d64545" />
              <text y={5} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#d64545">
                Frankfurt is cut off, so it refuses to answer
              </text>
            </g>
          ) : (
            mum !== fra && (
              <g transform={`translate(${W / 2} 372)`}>
                <rect x={-130} y={-13} width={260} height={26} rx={13} fill="#fff1d6" stroke="#c77700" />
                <text y={5} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#9a5b00">
                  the two regions disagree
                </text>
              </g>
            )
          )}
          {healed && run.lost > 0 && (
            <g transform={`translate(${W / 2} 372)`}>
              <rect x={-150} y={-13} width={300} height={26} rx={13} fill="#fdecec" stroke="#d64545" />
              <text y={5} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#d64545">
                last write wins: Mo&apos;s “Sunset” is gone
              </text>
            </g>
          )}

          <Flights flights={flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="When regions can't agree, prefer"
            value={params.mode}
            options={[
              { value: "cp", label: "Consistency (CP)" },
              { value: "ap", label: "Availability (AP)" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          <Toggle label="Cut the cable (network partition)" checked={params.partition} onChange={(v) => set("partition", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Ana's write took" value={run.writeMs.ana < 0 ? "refused" : `${run.writeMs.ana} ms`} tone={run.writeMs.ana < 0 ? "bad" : run.writeMs.ana > 100 ? "warn" : "good"} />
          <Metric label="Errors shown to users" value={String(run.errors)} tone={run.errors ? "bad" : "good"} />
          <Metric label="Writes lost" value={String(run.lost)} tone={run.lost ? "bad" : "good"} />
          <Metric label="Users can see different captions" value={cut && params.mode === "cp" ? "no (errors)" : mum === fra ? "no" : "yes"} tone={!(cut && params.mode === "cp") && mum !== fra ? "warn" : "good"} />
        </div>
      }
    />
  );
}
