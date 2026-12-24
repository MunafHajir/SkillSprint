"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Query = "email" | "city" | "insert";
type Params = { rows: number; index: boolean; query: Query };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "A table with a million users",
    caption: (
      <>
        Each square is a <b>page</b> of Snip&apos;s <code>users</code> table. Maya logs in, so we need the row with her
        email. With no index, the database reads <b>every page</b>, checking each row: a <b>full table scan</b>.
      </>
    ),
    preset: { rows: 1_000_000, index: false, query: "email" },
  },
  {
    title: "Bigger table, slower scan",
    caption: (
      <>
        Snip grows to <b>100 million</b> users. The scan has 100× more rows to read, so it takes about 100× longer. Every
        login now waits seconds.
      </>
    ),
    preset: { rows: 100_000_000, index: false, query: "email" },
  },
  {
    title: "Add an index",
    caption: (
      <>
        Create an <b>index on email</b>: a sorted B-tree on the left. The database starts at the top, picks the right
        branch at each level, and lands on the <b>one page</b> it needs. About 3 steps instead of a million rows.
      </>
    ),
    preset: { rows: 1_000_000, index: true, query: "email" },
  },
  {
    title: "It barely grows",
    caption: (
      <>
        Back to 100 million users, now with the index: just <b>one extra step</b>. The scan grew 100×, the index walk grew
        by one level. That&apos;s why indexes matter more the bigger you get.
      </>
    ),
    preset: { rows: 100_000_000, index: true, query: "email" },
  },
  {
    title: "Only for its own column",
    caption: (
      <>
        Now search by <b>city</b>. The email index is no help here: its order is by email, not city. The database is back
        to a <b>full scan</b>. You&apos;d need an index on city for this query.
      </>
    ),
    preset: { rows: 1_000_000, index: true, query: "city" },
  },
  {
    title: "Indexes aren't free",
    caption: (
      <>
        Add a new user. Without the index, that&apos;s one write to the table. With it, the database must also insert the
        email into the <b>right spot in the index</b>: two writes, plus the space the index takes.
      </>
    ),
    preset: { rows: 1_000_000, index: true, query: "insert" },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Change the table size and switch the index on and off for each query. When does an index save the most? When does
        it cost you?
      </>
    ),
    preset: { rows: 10_000, index: false, query: "email" },
  },
];

const W = 800;
const H = 420;
const GRID = { x: 372, y: 58, cols: 10, rows: 10, w: 38, h: 26, gap: 4 };
const PAGES = GRID.cols * GRID.rows;
const TARGET = 73; // the page holding Maya's row
const SCAN_MS = 3000;
const HOP_MS = 520;
const NS_PER_ROW = 90; // rough: SQLite on a laptop scans ~10M rows/s

const levelsFor = (rows: number) => Math.max(2, Math.ceil(Math.log(rows) / Math.log(200)));
const fmtRows = (n: number) => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}k`);
const fmtTime = (ms: number) => (ms < 1 ? `${ms.toFixed(2)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

type Run = { total: number; scan: boolean; levels: number; insert: boolean };

function buildRun(p: Params): Run {
  const levels = levelsFor(p.rows);
  if (p.query === "insert") return { total: 3000, scan: false, levels, insert: true };
  const scan = p.query === "city" || !p.index;
  return { total: scan ? SCAN_MS + 1200 : levels * HOP_MS + 1600, scan, levels, insert: false };
}

function Tree({ levels, t, hops, insert }: { levels: number; t: number; hops: boolean; insert: boolean }) {
  // draw at most 4 levels; the path goes through the middle-right branch
  const rowsY = Array.from({ length: levels }, (_, i) => 76 + (i * 250) / Math.max(1, levels - 1));
  const counts = rowsY.map((_, i) => (i === 0 ? 1 : Math.min(5, 2 + i)));
  const pathIdx = counts.map((c) => Math.floor(c / 2));
  const xFor = (lvl: number, i: number) => {
    const c = counts[lvl];
    return 175 + (i - (c - 1) / 2) * (c > 4 ? 62 : 78);
  };
  const reached = (lvl: number) => insert ? t > 600 + lvl * 300 : hops && t >= 300 + lvl * HOP_MS;
  return (
    <g>
      <text x={20} y={34} fontSize={12} fontWeight={800} fill="#1f2430">
        Index on email (B-tree)
      </text>
      {rowsY.map((y, lvl) =>
        lvl === 0
          ? null
          : Array.from({ length: counts[lvl] }).map((_, i) => {
              const on = i === pathIdx[lvl] && reached(lvl);
              return (
                <line
                  key={`l${lvl}-${i}`}
                  x1={xFor(lvl - 1, pathIdx[lvl - 1])}
                  y1={rowsY[lvl - 1] + 14}
                  x2={xFor(lvl, i)}
                  y2={y - 14}
                  stroke={on ? "#c2389a" : "#e2dbcf"}
                  strokeWidth={on ? 3 : 2}
                />
              );
            }),
      )}
      {rowsY.map((y, lvl) =>
        Array.from({ length: counts[lvl] }).map((_, i) => {
          const onPath = i === pathIdx[lvl];
          const on = onPath && reached(lvl);
          const leaf = lvl === levels - 1;
          const fill = on ? (insert && leaf ? "#fff1d6" : "#fbe8f3") : "#fff";
          const stroke = on ? (insert && leaf ? "#c77700" : "#c2389a") : "#d9d1c3";
          const label = lvl === 0 ? "a … z" : leaf ? (onPath ? "maya@ → p73" : "…") : onPath ? "m … n" : "…";
          return (
            <g key={`n${lvl}-${i}`} transform={`translate(${xFor(lvl, i)} ${y})`}>
              <rect x={-30} y={-14} width={60} height={28} rx={7} fill={fill} stroke={stroke} strokeWidth={on ? 2.5 : 1.5} />
              <text x={0} y={4} textAnchor="middle" fontSize={leaf && onPath ? 9 : 10} fontWeight={700} fill="#1f2430" fontFamily="var(--font-geist-mono)">
                {label}
              </text>
            </g>
          );
        }),
      )}
    </g>
  );
}

export default function IndexesScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1000);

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

  const scanK = run.scan ? Math.min(1, Math.max(0, (t - 200) / SCAN_MS)) : 0;
  const scannedPages = Math.floor(scanK * PAGES);
  const hopsDone = run.scan || run.insert ? 0 : Math.min(run.levels, Math.max(0, Math.floor((t - 300) / HOP_MS) + 1));
  const found = !run.scan && !run.insert && hopsDone >= run.levels && t >= 300 + run.levels * HOP_MS;
  const insertDone = run.insert && t > 800;

  const rowsRead = run.insert ? 0 : run.scan ? Math.round(scanK * params.rows) : found ? 1 : 0;
  const fullTime = run.scan ? (params.rows * NS_PER_ROW) / 1e6 : 0.08;
  const writes = params.index ? 2 : 1;
  const indexMb = params.index ? Math.round((params.rows * 40) / 1e6) : 0;

  const queryText =
    params.query === "email" ? "SELECT * FROM users WHERE email = 'maya@snip.app'" : params.query === "city" ? "SELECT * FROM users WHERE city = 'Lima'" : "INSERT INTO users (email, …) VALUES ('new@snip.app', …)";

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A table drawn as pages, scanned page by page or found through a B-tree index">
          {params.index ? (
            <Tree levels={run.levels} t={t} hops={!run.scan} insert={run.insert} />
          ) : (
            <g>
              <text x={20} y={34} fontSize={12} fontWeight={800} fill="#1f2430">
                No index on email
              </text>
              <text x={175} y={190} textAnchor="middle" fontSize={12.5} fill="#8a8f9c">
                Nothing to look up in.
              </text>
              <text x={175} y={210} textAnchor="middle" fontSize={12.5} fill="#8a8f9c">
                The only way is to read every page.
              </text>
            </g>
          )}

          <text x={GRID.x} y={34} fontSize={12} fontWeight={800} fill="#1f2430">
            Table: users · {fmtRows(params.rows)} rows · each square = a page
          </text>
          {Array.from({ length: PAGES }).map((_, i) => {
            const col = i % GRID.cols;
            const row = Math.floor(i / GRID.cols);
            const scanned = run.scan && i < scannedPages;
            const sweeping = run.scan && i === scannedPages && scanK < 1;
            const hit = (found && i === TARGET) || (insertDone && i === PAGES - 1);
            const cityHit = run.scan && params.query === "city" && scanned && i % 5 === 2;
            let fill = "#fff";
            let stroke = "#e2dbcf";
            if (scanned) {
              fill = "#e6eeff";
              stroke = "#b9ccf5";
            }
            if (cityHit) {
              fill = "#cfe0ff";
              stroke = "#2f6fea";
            }
            if (sweeping) {
              fill = "#2f6fea";
              stroke = "#2f6fea";
            }
            if (hit) {
              fill = run.insert ? "#fff1d6" : "#fbe8f3";
              stroke = run.insert ? "#c77700" : "#c2389a";
            }
            return (
              <rect
                key={i}
                x={GRID.x + col * (GRID.w + GRID.gap)}
                y={GRID.y + row * (GRID.h + GRID.gap)}
                width={GRID.w}
                height={GRID.h}
                rx={4}
                fill={fill}
                stroke={stroke}
                strokeWidth={hit ? 2.5 : 1}
              />
            );
          })}
          {found && (
            <text x={GRID.x + (TARGET % 10) * (GRID.w + GRID.gap) + GRID.w / 2} y={GRID.y + Math.floor(TARGET / 10) * (GRID.h + GRID.gap) + 17} textAnchor="middle" fontSize={10} fontWeight={800} fill="#a12a7f">
              p73
            </text>
          )}

          <rect x={20} y={H - 50} width={W - 40} height={38} rx={12} fill="#1f2430" />
          <text x={36} y={H - 26} fontSize={12} fontWeight={700} fill="#fff" fontFamily="var(--font-geist-mono)">
            {queryText}
          </text>
        </svg>
      }
      settings={
        <>
          <Choice
            label="Query"
            value={params.query}
            options={[
              { value: "email", label: "Find by email" },
              { value: "city", label: "Find by city" },
              { value: "insert", label: "Add a user" },
            ]}
            onChange={(v) => set("query", v)}
          />
          <Choice
            label="Rows in the table"
            value={params.rows}
            options={[
              { value: 10_000, label: "10k" },
              { value: 1_000_000, label: "1M" },
              { value: 100_000_000, label: "100M" },
            ]}
            onChange={(v) => set("rows", v)}
          />
          <Toggle label="Index on email" checked={params.index} onChange={(v) => set("index", v)} />
        </>
      }
      metrics={
        params.query === "insert" ? (
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Places written" value={String(writes)} tone={writes > 1 ? "warn" : undefined} />
            <Metric label="Index size (rough)" value={params.index ? `${indexMb} MB` : "–"} />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Rows read" value={rowsRead.toLocaleString("en-US")} tone={run.scan && scanK >= 1 ? "bad" : found ? "good" : undefined} />
            <Metric label="Index steps" value={run.scan ? "–" : String(hopsDone)} />
            <Metric label="Time (rough)" value={fmtTime(fullTime)} tone={fullTime > 1000 ? "bad" : fullTime > 50 ? "warn" : "good"} />
            <Metric label="How it searched" value={run.scan ? "full scan" : "index"} tone={run.scan ? "warn" : "good"} />
          </div>
        )
      }
    />
  );
}
