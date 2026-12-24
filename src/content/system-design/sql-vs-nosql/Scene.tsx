"use client";

import { useCallback, useState } from "react";
import { Choice, Metric } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Query = "none" | "open" | "rename" | "byMo" | "add";

const QUERY_LABEL: Record<Query, string> = {
  none: "",
  open: "Open photo 10 with its comments",
  rename: "Mo changes their name to Moe",
  byMo: "Show every comment Mo wrote",
  add: "Add a comment to photo 11",
};

const STEPS: (StoryStep & { query: Query })[] = [
  {
    title: "Same data, two shapes",
    caption: (
      <>
        Snip&apos;s users, photos and comments, stored two ways. On the left, <b>tables</b>: each fact once, rows point to
        each other by ID. On the right, <b>documents</b>: each photo is one JSON-like document with its comments, and the
        commenters&apos; names, copied inside.
      </>
    ),
    query: "none",
  },
  {
    title: "Open a photo page",
    caption: (
      <>
        Show photo 10 with its comments. The tables need a <b>join</b>: the photo, its comments, and the users who wrote
        them, from three tables. The document version reads <b>one document</b>. This is where documents shine.
      </>
    ),
    query: "open",
  },
  {
    title: "Mo changes their name",
    caption: (
      <>
        Mo becomes Moe. In the tables, that&apos;s <b>one row</b>. In the documents, Mo&apos;s name was <b>copied</b> into
        every photo Mo owns and every comment Mo wrote, so <b>three documents</b> must be updated (and forgetting one
        leaves stale names around).
      </>
    ),
    query: "rename",
  },
  {
    title: "A question you didn't plan for",
    caption: (
      <>
        Product wants a new page: every comment Mo ever wrote. The tables answer with one simple query on{" "}
        <code>comments</code>. The documents keep comments <b>inside photos</b>, so we must open <b>every photo</b> to find
        them (or build and maintain a second copy).
      </>
    ),
    query: "byMo",
  },
  {
    title: "Some things cost the same",
    caption: (
      <>
        Adding a comment is one insert in the tables, and one update (append to the list) in the document. Not every
        operation favours one side.
      </>
    ),
    query: "add",
  },
  {
    title: "Your turn: pick by access patterns",
    caption: (
      <>
        Try each query and compare the counters. The right choice depends on <b>what your app does most often</b>. For
        data full of relationships and changing questions, tables are the safe default.
      </>
    ),
    query: "open",
  },
];

type Touch = { id: string; write?: boolean };
const SQL_TOUCH: Record<Query, Touch[]> = {
  none: [],
  open: [{ id: "p10" }, { id: "c100" }, { id: "c101" }, { id: "u1" }, { id: "u2" }, { id: "u3" }],
  rename: [{ id: "u1", write: true }],
  byMo: [{ id: "c102" }],
  add: [{ id: "c103", write: true }],
};
const DOC_TOUCH: Record<Query, Touch[]> = {
  none: [],
  open: [{ id: "d10" }],
  rename: [{ id: "d10", write: true }, { id: "d11", write: true }, { id: "d12", write: true }],
  byMo: [{ id: "d10" }, { id: "d11" }, { id: "d12" }],
  add: [{ id: "d11", write: true }],
};

const STEP_MS = 420;
const W = 800;
const H = 420;

const READ = { fill: "#e6eeff", stroke: "#2f6fea" };
const WRITE = { fill: "#fff1d6", stroke: "#c77700" };

function touchedAt(list: Touch[], t: number) {
  const map = new Map<string, boolean>();
  list.forEach((x, i) => {
    if (t >= 400 + i * STEP_MS) map.set(x.id, !!x.write);
  });
  return map;
}

function Table({ x, y, title, cols, rows, touched, widths }: { x: number; y: number; title: string; cols: string[]; rows: { id: string; cells: string[]; ghost?: boolean }[]; touched: Map<string, boolean>; widths: number[] }) {
  const w = widths.reduce((a, b) => a + b, 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <text x={0} y={-6} fontSize={11} fontWeight={800} fill="#5b6272" letterSpacing={0.6}>
        {title.toUpperCase()}
      </text>
      <rect x={0} y={0} width={w} height={20} rx={4} fill="#f1ece3" />
      {cols.map((c, i) => (
        <text key={c} x={widths.slice(0, i).reduce((a, b) => a + b, 0) + 8} y={14} fontSize={10.5} fontWeight={800} fill="#5b6272" fontFamily="var(--font-geist-mono)">
          {c}
        </text>
      ))}
      {rows.map((r, ri) => {
        const hit = touched.get(r.id);
        const st = hit === undefined ? null : hit ? WRITE : READ;
        if (r.ghost && hit === undefined) return null;
        return (
          <g key={r.id} transform={`translate(0 ${20 + ri * 20})`}>
            <rect x={0} y={0} width={w} height={20} fill={st ? st.fill : "#fff"} stroke={st ? st.stroke : "#e7e1d7"} strokeWidth={st ? 2 : 1} />
            {r.cells.map((c, i) => (
              <text key={i} x={widths.slice(0, i).reduce((a, b) => a + b, 0) + 8} y={14} fontSize={11} fill="#1f2430" fontFamily="var(--font-geist-mono)">
                {c}
              </text>
            ))}
          </g>
        );
      })}
    </g>
  );
}

function Doc({ x, y, id, lines, touched, w = 340 }: { x: number; y: number; id: string; lines: string[]; touched: Map<string, boolean>; w?: number }) {
  const hit = touched.get(id);
  const st = hit === undefined ? null : hit ? WRITE : READ;
  const h = 14 + lines.length * 16;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={0} y={0} width={w} height={h} rx={10} fill={st ? st.fill : "#fff"} stroke={st ? st.stroke : "#d9d1c3"} strokeWidth={st ? 2.5 : 1.5} />
      {lines.map((l, i) => (
        <text key={i} x={12} y={20 + i * 16} fontSize={11} fill="#1f2430" fontFamily="var(--font-geist-mono)" style={{ whiteSpace: "pre" }}>
          {l}
        </text>
      ))}
    </g>
  );
}

export default function SqlVsNosqlScene() {
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState<Query>(STEPS[0].query);
  const build = useCallback(() => ({ total: 400 + Math.max(SQL_TOUCH[query].length, DOC_TOUCH[query].length) * STEP_MS + 1200 }), [query]);
  const { t, restart } = useLoopRun(build, 900);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setQuery(STEPS[next].query);
    restart();
  };

  const sql = touchedAt(SQL_TOUCH[query], t);
  const doc = touchedAt(DOC_TOUCH[query], t);
  const renamed = query === "rename";
  const moSql = renamed && sql.has("u1") ? "Moe" : "Mo";
  const moDoc = (id: string) => (renamed && doc.has(id) ? "Moe" : "Mo");
  const added = query === "add";

  const sqlReads = [...sql.values()].filter((v) => !v).length;
  const sqlWrites = [...sql.values()].filter((v) => v).length;
  const docReads = [...doc.values()].filter((v) => !v).length;
  const docWrites = [...doc.values()].filter((v) => v).length;
  const tablesHit = new Set([...sql.keys()].map((k) => k[0])).size;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Snip's data as relational tables and as documents, with the rows or documents each query touches highlighted">
          <text x={20} y={22} fontSize={13} fontWeight={800} fill="#1f2430">
            Tables (SQL)
          </text>
          <text x={430} y={22} fontSize={13} fontWeight={800} fill="#1f2430">
            Documents (NoSQL)
          </text>
          <line x1={410} y1={12} x2={410} y2={H - 60} stroke="#e7e1d7" strokeWidth={2} />

          <Table
            x={20}
            y={52}
            title="users"
            cols={["id", "name"]}
            widths={[50, 110]}
            touched={sql}
            rows={[
              { id: "u1", cells: ["1", moSql] },
              { id: "u2", cells: ["2", "Ana"] },
              { id: "u3", cells: ["3", "Raj"] },
            ]}
          />
          <Table
            x={200}
            y={52}
            title="photos"
            cols={["id", "user", "title"]}
            widths={[44, 50, 96]}
            touched={sql}
            rows={[
              { id: "p10", cells: ["10", "1", "cat"] },
              { id: "p11", cells: ["11", "2", "beach"] },
              { id: "p12", cells: ["12", "1", "lunch"] },
            ]}
          />
          <Table
            x={20}
            y={170}
            title="comments"
            cols={["id", "photo", "user", "text"]}
            widths={[52, 62, 52, 204]}
            touched={sql}
            rows={[
              { id: "c100", cells: ["100", "10", "2", "cute!"] },
              { id: "c101", cells: ["101", "10", "3", "lol"] },
              { id: "c102", cells: ["102", "11", "1", "wow"] },
              { id: "c103", cells: ["103", "11", "3", "nice"], ghost: true },
            ]}
          />

          <Doc x={430} y={36} id="d10" touched={doc} lines={[`{ _id: 10, title: "cat",`, `  owner: "${moDoc("d10")}",`, `  comments: [ Ana: "cute!",`, `              Raj: "lol" ] }`]} />
          <Doc
            x={430}
            y={124}
            id="d11"
            touched={doc}
            lines={[`{ _id: 11, title: "beach",`, `  owner: "Ana",`, `  comments: [ ${moDoc("d11")}: "wow"${added && doc.has("d11") ? "," : " ] }"}`, ...(added && doc.has("d11") ? [`              Raj: "nice" ] }`] : [])]}
          />
          <Doc x={430} y={added && doc.has("d11") ? 228 : 212} id="d12" touched={doc} lines={[`{ _id: 12, title: "lunch",`, `  owner: "${moDoc("d12")}",`, `  comments: [] }`]} />

          {query !== "none" && (
            <g>
              <rect x={20} y={H - 50} width={W - 40} height={38} rx={12} fill="#1f2430" />
              <text x={36} y={H - 26} fontSize={13} fontWeight={800} fill="#fff">
                {QUERY_LABEL[query]}
              </text>
              <g fontSize={11} fontWeight={700}>
                <rect x={W - 250} y={H - 41} width={12} height={12} rx={3} fill={READ.fill} stroke={READ.stroke} />
                <text x={W - 233} y={H - 31} fill="#cfd3dc">read</text>
                <rect x={W - 190} y={H - 41} width={12} height={12} rx={3} fill={WRITE.fill} stroke={WRITE.stroke} />
                <text x={W - 173} y={H - 31} fill="#cfd3dc">written</text>
              </g>
            </g>
          )}
        </svg>
      }
      settings={
        <Choice
          label="Query"
          value={query === "none" ? "open" : query}
          options={[
            { value: "open", label: "Open a photo" },
            { value: "rename", label: "Rename Mo" },
            { value: "byMo", label: "Mo's comments" },
            { value: "add", label: "Add a comment" },
          ]}
          onChange={(v) => {
            setQuery(v);
            restart();
          }}
        />
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Tables: rows touched" value={String(sqlReads + sqlWrites)} />
          <Metric label="Documents touched" value={String(docReads + docWrites)} />
          <Metric label="Tables joined" value={query === "open" && tablesHit > 1 ? String(tablesHit) : "–"} />
          <Metric label="Copies to keep in sync" value={query === "rename" ? `${docWrites} docs` : "–"} tone={query === "rename" && docWrites > 1 ? "warn" : undefined} />
        </div>
      }
    />
  );
}
