"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Mode = "direct" | "pubsub";
type Params = { mode: Mode; down: boolean; moderation: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Calling everyone directly",
    caption: (
      <>
        When a photo is uploaded, the upload service <b>calls each interested service in turn</b>: thumbnails,
        notifications, search, analytics. Only when all four answer does it tell Mo &quot;uploaded&quot;. Every call adds
        to the wait.
      </>
    ),
    preset: { mode: "direct", down: false, moderation: false },
  },
  {
    title: "One slow neighbour",
    caption: (
      <>
        The notification service is <b>down</b>. The upload service waits for it, times out, and the upload{" "}
        <b>fails</b>, even though the photo, thumbnails and search were fine. Everyone is tied to everyone.
      </>
    ),
    preset: { mode: "direct", down: true, moderation: false },
  },
  {
    title: "Adding a feature",
    caption: (
      <>
        The team wants to run <b>moderation</b> on every upload. With direct calls, the <b>upload service itself</b> must
        change: new code, new tests, a redeploy, and one more call to wait for.
      </>
    ),
    preset: { mode: "direct", down: false, moderation: true },
  },
  {
    title: "Publish an event",
    caption: (
      <>
        Instead, the upload service <b>publishes one event</b>, <code>photo.uploaded</code>, to a topic on a broker, and
        answers Mo straight away. The broker gives <b>every subscriber its own copy</b>, and they all work in parallel.
      </>
    ),
    preset: { mode: "pubsub", down: false, moderation: false },
  },
  {
    title: "Down? It catches up later",
    caption: (
      <>
        Notifications are down again. Their copies simply <b>wait in their subscription</b> (the counter), while the
        others carry on and uploads still succeed. When notifications come back, they work through the backlog.
      </>
    ),
    preset: { mode: "pubsub", down: true, moderation: false },
  },
  {
    title: "New subscriber, no changes",
    caption: (
      <>
        Moderation just <b>subscribes</b> to <code>photo.uploaded</code>. The upload service doesn&apos;t change at all,
        and doesn&apos;t even know moderation exists. That&apos;s <b>loose coupling</b>.
      </>
    ),
    preset: { mode: "pubsub", down: false, moderation: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare upload times and failures in both modes, with notifications up and down, with and without moderation. When
        would you still want a direct call?
      </>
    ),
    preset: { mode: "direct", down: true, moderation: true },
  },
];

const W = 800;
const H = 420;
const UP: Pt = { x: 120, y: 210 };
const BROKER: Pt = { x: 370, y: 210 };
const SUB_X = 650;
const NAMES = ["Thumbnails", "Notifications", "Search", "Analytics", "Moderation"];
const DOWN_UNTIL = 6200;
const UPLOADS = [400, 2700, 5000];
const CALL = 520;
const TIMEOUT = 900;
const MS_PER_CALL = 80;

type Run = { total: number; flights: Flight[]; answers: { at: number; ok: boolean }[]; backlogAt: (t: number) => number; uploadMs: number };

function buildRun(p: Params): Run {
  const n = p.moderation ? 5 : 4;
  const y = (i: number) => 52 + (i * 316) / (n - 1);
  const flights: Flight[] = [];
  const answers: { at: number; ok: boolean }[] = [];
  const deliveriesToNotif: number[] = [];
  let k = 0;
  const fly = (start: number, dur: number, path: Pt[], label: string, color: string, lostAt?: number) => flights.push({ id: String(k++), start, dur, path, label, color, lostAt });
  const isDown = (t: number) => p.down && t < DOWN_UNTIL;
  let uploadMs = 0;

  UPLOADS.forEach((u) => {
    fly(u - 300, 300, [{ x: 30, y: UP.y - 30 }, { x: UP.x - 50, y: UP.y - 10 }], "photo", PACKET_COLORS.request);
    if (p.mode === "direct") {
      let t = u;
      let ok = true;
      let ms = 0;
      for (let i = 0; i < n; i++) {
        const target = { x: SUB_X - 64, y: y(i) };
        const from = { x: UP.x + 50, y: UP.y };
        if (i === 1 && isDown(t)) {
          fly(t, CALL, [from, target], "notify", "#c2389a", 0.95);
          fly(t + TIMEOUT, CALL, [{ x: UP.x + 50, y: UP.y + 10 }, { x: 30, y: UP.y + 40 }], "upload failed", PACKET_COLORS.fail);
          answers.push({ at: t + TIMEOUT + CALL, ok: false });
          ok = false;
          ms += 2000;
          break;
        }
        fly(t, CALL / 2, [from, target], NAMES[i].toLowerCase(), "#c2389a");
        fly(t + CALL / 2, CALL / 2, [target, { x: from.x, y: from.y + 8 }], "ok", PACKET_COLORS.response);
        t += CALL;
        ms += MS_PER_CALL;
      }
      if (ok) {
        fly(t, CALL, [{ x: UP.x - 50, y: UP.y + 10 }, { x: 30, y: UP.y + 40 }], "uploaded ✓", PACKET_COLORS.response);
        answers.push({ at: t + CALL, ok: true });
      }
      uploadMs = Math.max(uploadMs, ms);
    } else {
      fly(u, CALL, [{ x: UP.x + 50, y: UP.y }, { x: BROKER.x - 60, y: BROKER.y }], "photo.uploaded", "#c77700");
      fly(u + 150, CALL, [{ x: UP.x - 50, y: UP.y + 10 }, { x: 30, y: UP.y + 40 }], "uploaded ✓", PACKET_COLORS.response);
      answers.push({ at: u + 150 + CALL, ok: true });
      uploadMs = 20;
      const t = u + CALL;
      for (let i = 0; i < n; i++) {
        const target = { x: SUB_X - 64, y: y(i) };
        if (i === 1 && isDown(t)) {
          deliveriesToNotif.push(t);
          continue;
        }
        fly(t, CALL, [{ x: BROKER.x + 60, y: BROKER.y }, target], "event", "#c77700");
      }
    }
  });
  // notifications come back and work through their backlog
  if (p.mode === "pubsub" && p.down) {
    deliveriesToNotif.forEach((_, i) => fly(DOWN_UNTIL + 200 + i * 450, CALL, [{ x: BROKER.x + 60, y: BROKER.y }, { x: SUB_X - 64, y: y(1) }], "event (late)", "#c77700"));
  }
  const backlogAt = (t: number) => (p.mode === "pubsub" && p.down ? deliveriesToNotif.filter((d) => d <= t).length - deliveriesToNotif.filter((_, i) => DOWN_UNTIL + 200 + i * 450 + CALL <= t).length : 0);
  return { total: 8200, flights, answers, backlogAt, uploadMs };
}

export default function PubSubScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 900);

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

  const n = params.moderation ? 5 : 4;
  const y = (i: number) => 52 + (i * 316) / (n - 1);
  const direct = params.mode === "direct";
  const done = run.answers.filter((a) => a.at <= t);
  const failed = run.answers.filter((a) => !a.ok).length;
  const notifDown = params.down && t < DOWN_UNTIL;
  const backlog = run.backlogAt(t);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="An upload service calling other services directly or publishing an event to subscribers">
          <g transform={`translate(30 ${UP.y})`}>
            <circle cx={0} cy={-36} r={10} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
            <path d="M-16 -8 q16 -18 32 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
            <text x={0} y={12} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430">
              Mo
            </text>
          </g>

          {direct
            ? Array.from({ length: n }).map((_, i) => <line key={i} x1={UP.x + 50} y1={UP.y} x2={SUB_X - 64} y2={y(i)} stroke="#e7e1d7" strokeWidth={2} strokeDasharray="4 6" />)
            : (
              <>
                <line x1={UP.x + 50} y1={UP.y} x2={BROKER.x - 60} y2={BROKER.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
                {Array.from({ length: n }).map((_, i) => (
                  <line key={i} x1={BROKER.x + 60} y1={BROKER.y} x2={SUB_X - 64} y2={y(i)} stroke="#f6dfb8" strokeWidth={2} strokeDasharray="4 6" />
                ))}
              </>
            )}

          <g transform={`translate(${UP.x} ${UP.y})`}>
            <rect x={-50} y={-44} width={100} height={88} rx={16} fill={direct && params.moderation ? "#fff1d6" : "#f3f6ff"} stroke={direct && params.moderation ? "#c77700" : "#2f6fea"} strokeWidth={2.5} />
            <text x={0} y={-14} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
              Upload
            </text>
            <text x={0} y={2} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
              service
            </text>
            <text x={0} y={24} textAnchor="middle" fontSize={10} fontWeight={700} fill={direct && params.moderation ? "#9a5b00" : "#5b6272"}>
              {direct ? (params.moderation ? "code changed!" : `calls ${n} services`) : "publishes 1 event"}
            </text>
          </g>

          {!direct && (
            <g transform={`translate(${BROKER.x} ${BROKER.y})`}>
              <rect x={-60} y={-52} width={120} height={104} rx={16} fill="#fff8ea" stroke="#c77700" strokeWidth={2.5} />
              <text x={0} y={-22} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                Message broker
              </text>
              <text x={0} y={-2} textAnchor="middle" fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
                topic:
              </text>
              <text x={0} y={14} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#9a5b00" fontFamily="var(--font-geist-mono)">
                photo.uploaded
              </text>
              <text x={0} y={36} textAnchor="middle" fontSize={10} fill="#5b6272">
                {n} subscriptions
              </text>
            </g>
          )}

          {Array.from({ length: n }).map((_, i) => {
            const down = i === 1 && notifDown;
            const isNew = i === 4;
            return (
              <g key={i} transform={`translate(${SUB_X} ${y(i)})`}>
                <rect x={-64} y={-24} width={128} height={48} rx={12} fill={down ? "#ece8e1" : isNew ? "#e6f6ef" : "#fff"} stroke={down ? "#9a948a" : isNew ? "#1f9d63" : "#d9d1c3"} strokeWidth={2.5} />
                <text x={0} y={-3} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#1f2430">
                  {NAMES[i]}
                </text>
                <text x={0} y={13} textAnchor="middle" fontSize={10} fontWeight={700} fill={down ? "#d64545" : isNew ? "#17784b" : "#8a8f9c"}>
                  {down ? "down ✕" : isNew ? (direct ? "new: called directly" : "new: just subscribed") : "service"}
                </text>
                {i === 1 && backlog > 0 && (
                  <g transform="translate(-86 0)">
                    <circle r={13} fill="#c77700" />
                    <text y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill="#fff">
                      {backlog}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {backlog > 0 && (
            <text x={SUB_X - 86} y={y(1) + 30} textAnchor="middle" fontSize={10} fontWeight={700} fill="#9a5b00">
              waiting
            </text>
          )}

          <text x={20} y={H - 16} fontSize={12} fontWeight={800} fill={failed && done.some((d) => !d.ok) ? "#d64545" : "#17784b"}>
            uploads answered: {done.filter((d) => d.ok).length} ok{done.some((d) => !d.ok) ? `, ${done.filter((d) => !d.ok).length} failed` : ""}
          </text>

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="How the upload service tells others"
            value={params.mode}
            options={[
              { value: "direct", label: "Direct calls" },
              { value: "pubsub", label: "Publish an event" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          <Toggle label="Notifications service is down (for a while)" checked={params.down} onChange={(v) => set("down", v)} />
          <Toggle label="Add a moderation service" checked={params.moderation} onChange={(v) => set("moderation", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Upload answered after" value={direct ? (failed ? "timeout" : `~${run.uploadMs} ms`) : "~20 ms"} tone={direct ? (failed ? "bad" : "warn") : "good"} />
          <Metric label="Uploads failed" value={String(failed)} tone={failed ? "bad" : "good"} />
          <Metric label="Upload code to change for moderation" value={params.moderation ? (direct ? "yes" : "none") : "–"} tone={params.moderation ? (direct ? "warn" : "good") : undefined} />
          <Metric label="Services the uploader knows" value={direct ? String(n) : "0"} tone={direct ? "warn" : "good"} />
        </div>
      }
    />
  );
}
