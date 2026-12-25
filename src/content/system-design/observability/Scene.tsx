"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { seeded } from "@/components/scene/path";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type View = "metrics" | "logs" | "trace";
type Params = { view: View; incident: boolean; ids: boolean; filter: boolean; alert: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "\"Snip is slow, sometimes\"",
    caption: (
      <>
        Mo says the feed is sometimes slow. The dashboard shows the <b>average</b> response time (blue) over the last
        hour. Something happens in the middle, but the average only nudges up a little. Is it even a problem?
      </>
    ),
    preset: { view: "metrics", incident: true, ids: false, filter: false, alert: false },
  },
  {
    title: "Averages hide the pain",
    caption: (
      <>
        Add the <b>p95</b> (magenta) and <b>p99</b> (amber) lines: 95% and 99% of requests are faster than these. During
        the incident, p99 jumps to about <b>900 ms</b>: one request in a hundred is <b>ten times slower</b>, and the
        average hid it completely.
      </>
    ),
    preset: { view: "metrics", incident: true, ids: false, filter: false, alert: false },
  },
  {
    title: "Logs, but which ones?",
    caption: (
      <>
        Time to read the logs. Every service writes lines, but many requests run at once and the lines are all{" "}
        <b>mixed together</b>. Which photo call belonged to Mo&apos;s slow request? There&apos;s no way to tell.
      </>
    ),
    preset: { view: "logs", incident: true, ids: false, filter: false, alert: false },
  },
  {
    title: "Add a request ID",
    caption: (
      <>
        Now the gateway gives every request an <b>ID</b> and passes it to each service it calls, and every log line
        includes it. Filter by the slow request&apos;s ID and its <b>3 lines</b> pop out: photos took 808 ms.
      </>
    ),
    preset: { view: "logs", incident: true, ids: true, filter: true, alert: false },
  },
  {
    title: "Traces: the whole journey",
    caption: (
      <>
        A <b>trace</b> draws that request as a <b>waterfall</b> of spans: the gateway called users (fast), the feed
        service (fast) and photos, and inside photos one <b>database query took 780 ms</b>. The culprit, in one picture.
      </>
    ),
    preset: { view: "trace", incident: true, ids: true, filter: false, alert: false },
  },
  {
    title: "Alert on what users feel",
    caption: (
      <>
        Finally, an <b>alert</b>: page someone when p99 stays above <b>500 ms</b> (the dashed line) for a few minutes.
        It fires during the incident and stays quiet the rest of the time: a symptom users feel, not a CPU blip.
      </>
    ),
    preset: { view: "metrics", incident: true, ids: true, filter: false, alert: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Switch between the three views with and without the incident and request IDs. Which view tells you{" "}
        <i>that</i> something is wrong, which shows <i>where</i>, and which explains <i>why</i>?
      </>
    ),
    preset: { view: "metrics", incident: false, ids: true, filter: false, alert: true },
  },
];

const W = 800;
const H = 420;
const BUCKETS = 60;
const INC = [24, 42];
const ALERT_MS = 500;
const COLORS = { avg: "#2f6fea", p95: "#c2389a", p99: "#c77700" };

function series(incident: boolean) {
  const r = seeded(11);
  return Array.from({ length: BUCKETS }, (_, i) => {
    const bad = incident && i >= INC[0] && i < INC[1];
    const n = () => (r() - 0.5) * 2;
    return {
      avg: (bad ? 128 : 88) + n() * 6,
      p95: (bad ? 290 : 150) + n() * 14,
      p99: (bad ? 880 : 210) + n() * (bad ? 60 : 18),
    };
  });
}

const LOGS = [
  { svc: "gateway", id: "620961e7", path: "/feed", ms: 93 },
  { svc: "users", id: "f6d86fd5", path: "/users/31", ms: 22 },
  { svc: "photos", id: "620961e7", path: "/photos?user=7", ms: 44 },
  { svc: "users", id: "a3b905a2", path: "/users/7", ms: 25 },
  { svc: "photos", id: "f6d86fd5", path: "/photos?user=31", ms: 41 },
  { svc: "users", id: "51e850ef", path: "/users/12", ms: 19 },
  { svc: "gateway", id: "f6d86fd5", path: "/feed", ms: 81 },
  { svc: "photos", id: "a3b905a2", path: "/photos?user=7", ms: 808 },
  { svc: "photos", id: "51e850ef", path: "/photos?user=12", ms: 47 },
  { svc: "gateway", id: "a3b905a2", path: "/feed", ms: 861 },
  { svc: "gateway", id: "51e850ef", path: "/feed", ms: 77 },
];
const SLOW_ID = "a3b905a2";

const SPANS = [
  { name: "gateway  GET /feed", start: 0, ms: 861, depth: 0 },
  { name: "auth  check token", start: 4, ms: 9, depth: 1 },
  { name: "users  GET /users/7", start: 15, ms: 25, depth: 1 },
  { name: "feed  build page", start: 42, ms: 12, depth: 1 },
  { name: "photos  GET /photos", start: 52, ms: 808, depth: 1 },
  { name: "cache  lookup (miss)", start: 54, ms: 3, depth: 2 },
  { name: "db  SELECT photos …", start: 58, ms: 780, depth: 2 },
  { name: "resize urls", start: 840, ms: 18, depth: 2 },
];

export default function ObservabilityScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => ({ total: 4200 }), []);
  const { t, restart } = useLoopRun(build, 2200);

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

  const k = Math.min(1, t / 3600);
  const data = series(params.incident);
  const showTail = step !== 0;
  const plot = { x: 70, y: 46, w: 560, h: 290 };
  const ymax = 1000;
  const xOf = (i: number) => plot.x + (i / (BUCKETS - 1)) * plot.w;
  const yOf = (v: number) => plot.y + plot.h - (Math.min(v, ymax) / ymax) * plot.h;
  const upto = Math.max(1, Math.round(k * BUCKETS));
  const path = (key: "avg" | "p95" | "p99") => data.slice(0, upto).map((d, i) => `${i ? "L" : "M"}${xOf(i)},${yOf(d[key])}`).join(" ");
  const alertFiring = params.alert && params.incident && upto > INC[0] + 3;
  const peak = Math.max(...data.map((d) => d.p99));
  const avgAll = data.reduce((a, d) => a + d.avg, 0) / data.length;

  const logs = params.incident ? LOGS : LOGS.map((l) => (l.id === SLOW_ID && l.svc !== "users" ? { ...l, ms: l.svc === "photos" ? 46 : 92 } : l));
  const visibleLogs = logs.slice(0, Math.max(1, Math.round(k * logs.length)));

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Metrics, logs and a trace for the same slow request">
          {params.view === "metrics" && (
            <g>
              <text x={plot.x} y={plot.y - 18} fontSize={12} fontWeight={800} fill="#1f2430">
                Feed response time, last hour (ms)
              </text>
              {params.incident && <rect x={xOf(INC[0])} y={plot.y} width={xOf(INC[1]) - xOf(INC[0])} height={plot.h} fill="#c77700" opacity={0.06} />}
              {[0, 250, 500, 750, 1000].map((v) => (
                <g key={v}>
                  <line x1={plot.x} x2={plot.x + plot.w} y1={yOf(v)} y2={yOf(v)} stroke="#efe9df" />
                  <text x={plot.x - 8} y={yOf(v) + 4} textAnchor="end" fontSize={11} fill="#5b6272">
                    {v}
                  </text>
                </g>
              ))}
              {params.alert && (
                <g>
                  <line x1={plot.x} x2={plot.x + plot.w} y1={yOf(ALERT_MS)} y2={yOf(ALERT_MS)} stroke="#d64545" strokeWidth={2} strokeDasharray="6 5" />
                  <text x={plot.x + 6} y={yOf(ALERT_MS) - 6} fontSize={10.5} fontWeight={800} fill="#d64545">
                    alert if p99 &gt; {ALERT_MS} ms
                  </text>
                </g>
              )}
              <path d={path("avg")} fill="none" stroke={COLORS.avg} strokeWidth={2.5} />
              {showTail && <path d={path("p95")} fill="none" stroke={COLORS.p95} strokeWidth={2.5} />}
              {showTail && <path d={path("p99")} fill="none" stroke={COLORS.p99} strokeWidth={2.5} />}
              {/* direct end labels */}
              {(["avg", ...(showTail ? ["p95", "p99"] : [])] as ("avg" | "p95" | "p99")[]).map((key) => {
                const d = data[upto - 1];
                return (
                  <text key={key} x={xOf(upto - 1) + 8} y={yOf(d[key]) + 4} fontSize={11.5} fontWeight={800} fill="#1f2430">
                    {key === "avg" ? "average" : key} {Math.round(d[key])}
                  </text>
                );
              })}
              {alertFiring && (
                <g transform={`translate(${plot.x + plot.w + 70} ${plot.y + 30})`}>
                  <rect x={-66} y={-18} width={132} height={36} rx={18} fill="#d64545" />
                  <text y={5} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff">
                    ALERT FIRING
                  </text>
                </g>
              )}
              <text x={plot.x} y={plot.y + plot.h + 22} fontSize={11} fill="#5b6272">
                60 minutes ago
              </text>
              <text x={plot.x + plot.w} y={plot.y + plot.h + 22} textAnchor="end" fontSize={11} fill="#5b6272">
                now
              </text>
            </g>
          )}

          {params.view === "logs" && (
            <g>
              <text x={40} y={34} fontSize={12} fontWeight={800} fill="#1f2430">
                Logs from all services, newest at the bottom{params.filter ? `  ·  filter: requestId = ${SLOW_ID}` : ""}
              </text>
              <rect x={30} y={46} width={740} height={340} rx={12} fill="#1f2430" />
              {visibleLogs.map((l, i) => {
                const match = params.filter && l.id === SLOW_ID;
                const dim = params.filter && !match;
                return (
                  <g key={i} transform={`translate(46 ${74 + i * 28})`} opacity={dim ? 0.25 : 1}>
                    {match && <rect x={-8} y={-17} width={720} height={24} rx={5} fill="#3a3020" />}
                    <text x={0} y={0} fontSize={12} fill={l.ms > 500 ? "#ffb27a" : "#e6e1d6"} fontFamily="var(--font-geist-mono)" style={{ whiteSpace: "pre" }}>
                      {`12:01:0${Math.min(9, Math.floor(i / 2))}  ${l.svc.padEnd(8)}${params.ids ? ` req=${l.id}` : ""}  ${l.path.padEnd(17)} ${String(l.ms).padStart(4)} ms`}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {params.view === "trace" && (
            <g>
              <text x={40} y={34} fontSize={12} fontWeight={800} fill="#1f2430">
                Trace for request {SLOW_ID}: one bar per step (span)
              </text>
              {[0, 200, 400, 600, 800].map((ms) => (
                <g key={ms}>
                  <line x1={250 + ms * 0.52} x2={250 + ms * 0.52} y1={52} y2={370} stroke="#efe9df" />
                  <text x={250 + ms * 0.52} y={388} textAnchor="middle" fontSize={11} fill="#5b6272">
                    {ms} ms
                  </text>
                </g>
              ))}
              {SPANS.map((s, i) => {
                const y = 64 + i * 38;
                const total = params.incident ? s.ms : s.name.startsWith("db") ? 22 : s.name.startsWith("photos") ? 46 : s.name.startsWith("gateway") ? 92 : s.ms;
                const start = params.incident ? s.start : s.name.startsWith("resize") ? 80 : s.start;
                const w = Math.max(3, total * 0.52 * k);
                const slow = total > 500 && !s.name.startsWith("gateway") && !s.name.startsWith("photos");
                return (
                  <g key={s.name}>
                    <text x={40 + s.depth * 16} y={y + 15} fontSize={11.5} fontWeight={s.depth === 0 ? 800 : 600} fill="#1f2430" fontFamily="var(--font-geist-mono)">
                      {s.name}
                    </text>
                    <rect x={250 + start * 0.52} y={y} width={w} height={22} rx={5} fill={slow ? "#c77700" : s.depth === 0 ? "#2f6fea" : s.depth === 1 ? "#7aa2f0" : "#b9ccf5"} />
                    <text x={250 + start * 0.52 + w + 6} y={y + 15} fontSize={11} fontWeight={800} fill={slow ? "#9a5b00" : "#5b6272"}>
                      {Math.round(total * k)} ms
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      }
      settings={
        <>
          <Choice
            label="View"
            value={params.view}
            options={[
              { value: "metrics", label: "Metrics" },
              { value: "logs", label: "Logs" },
              { value: "trace", label: "Trace" },
            ]}
            onChange={(v) => set("view", v)}
          />
          <Toggle label="Slow database incident" checked={params.incident} onChange={(v) => set("incident", v)} />
          <Toggle label="Request IDs in every log line" checked={params.ids} onChange={(v) => set("ids", v)} />
          <Toggle label="Filter logs by the slow request" checked={params.filter} onChange={(v) => set("filter", v && params.ids)} />
          <Toggle label="Alert on p99 > 500 ms" checked={params.alert} onChange={(v) => set("alert", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Average over the hour" value={`${Math.round(avgAll)} ms`} tone="good" />
          <Metric label="Worst p99" value={`${Math.round(peak)} ms`} tone={peak > ALERT_MS ? "bad" : "good"} />
          <Metric label="Can link logs to a request" value={params.ids ? "yes" : "no"} tone={params.ids ? "good" : "warn"} />
          <Metric label="Alert" value={params.alert ? (params.incident ? "fired" : "quiet") : "off"} tone={params.alert && params.incident ? "bad" : undefined} />
        </div>
      }
    />
  );
}
