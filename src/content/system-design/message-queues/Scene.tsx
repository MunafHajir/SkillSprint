"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Mode = "inline" | "queue";
type Params = { mode: Mode; workers: number; burst: boolean; crash: boolean; poison: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Doing it while the user waits",
    caption: (
      <>
        Every upload needs about <b>1.2 s</b> of work (thumbnails, a scan). Right now the app server does that{" "}
        <b>before answering</b>, so each user stares at a spinner the whole time. The app server can do 2 at once.
      </>
    ),
    preset: { mode: "inline", workers: 2, burst: false, crash: false, poison: false },
  },
  {
    title: "A burst of uploads",
    caption: (
      <>
        A popular event: uploads jump to <b>5 per second</b> for a few seconds. The app server falls behind, waits grow
        and grow, and some users <b>give up</b> (red). The same server is also needed for every other page.
      </>
    ),
    preset: { mode: "inline", workers: 2, burst: true, crash: false, poison: false },
  },
  {
    title: "Put the work on a queue",
    caption: (
      <>
        Now the app just puts a message <b>&quot;resize photo 7&quot;</b> on a <b>queue</b> and answers{" "}
        <b>straight away</b>. One worker takes messages off the queue and does them. During the burst the queue grows (that&apos;s{" "}
        <b>lag</b>), then drains. Nobody waits and nothing falls over.
      </>
    ),
    preset: { mode: "queue", workers: 1, burst: true, crash: false, poison: false },
  },
  {
    title: "Add workers",
    caption: (
      <>
        Three workers share the same queue. They don&apos;t need to know about each other: each just takes the next
        message. The queue drains about three times faster, and <b>lag</b> stays small.
      </>
    ),
    preset: { mode: "queue", workers: 3, burst: true, crash: false, poison: false },
  },
  {
    title: "A worker crashes mid-job",
    caption: (
      <>
        Worker 1 dies while resizing a photo. It never <b>acknowledged</b> the message, so after a short{" "}
        <b>visibility timeout</b> the message reappears on the queue (marked ↻) and another worker does it. Nothing is
        lost, though the job runs twice, so it must be safe to repeat.
      </>
    ),
    preset: { mode: "queue", workers: 3, burst: false, crash: true, poison: false },
  },
  {
    title: "A message that always fails",
    caption: (
      <>
        Photo 5 is corrupt: every attempt fails. Retrying forever would waste workers, so after <b>3 attempts</b> it moves
        to a <b>dead-letter queue</b> for a person to look at, and everything else carries on.
      </>
    ),
    preset: { mode: "queue", workers: 2, burst: false, crash: false, poison: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        With the burst on, how many workers keep lag under 2 seconds? Compare the users&apos; wait in both modes. Try a
        crash and a poison message together.
      </>
    ),
    preset: { mode: "queue", workers: 1, burst: true, crash: false, poison: false },
  },
];

const SIM_S = 14;
const TICK = 0.1;
const WORK = 1.2;
const POISON_WORK = 0.6;
const GIVE_UP = 5;
const VISIBILITY = 2;
const CRASH = [3.5, 8];
const POISON_ID = 5;

type Job = { id: number; at: number; attempts: number; retried: boolean };
type WorkerState = { job: Job | null; until: number; down: boolean };
type Frame = { t: number; queue: Job[]; workers: { job: Job | null; down: boolean }[]; done: number; dead: number[]; waitingUsers: number; gaveUp: number };
type Run = { total: number; frames: Frame[]; avgWait: number; maxLag: number; gaveUp: number; done: number; dead: number };

function simulate(p: Params): Run {
  const arrivals: number[] = [];
  for (let t = 0.3; t < SIM_S - 3; t += 1) arrivals.push(+t.toFixed(2));
  if (p.burst) for (let t = 2.5; t < 6; t += 0.2) arrivals.push(+t.toFixed(2));
  arrivals.sort((a, b) => a - b);

  const frames: Frame[] = [];
  const waits: number[] = [];
  let maxLag = 0;
  let done = 0;
  let gaveUp = 0;
  const dead: number[] = [];
  const queue: Job[] = [];
  const inflight: { job: Job; worker: number; claimedAt: number }[] = [];
  const nWorkers = p.mode === "inline" ? 2 : p.workers;
  const workers: WorkerState[] = Array.from({ length: nWorkers }, () => ({ job: null, until: 0, down: false }));
  let nextArrival = 0;
  let nextId = 1;

  for (let step = 0; step <= SIM_S / TICK; step++) {
    const now = +(step * TICK).toFixed(2);
    while (nextArrival < arrivals.length && arrivals[nextArrival] <= now) {
      queue.push({ id: nextId++, at: arrivals[nextArrival], attempts: 0, retried: false });
      nextArrival++;
      if (p.mode === "queue") waits.push(0.15); // answered as soon as the message is queued
    }
    // inline: users give up if they've waited too long
    if (p.mode === "inline") {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (now - queue[i].at > GIVE_UP) {
          queue.splice(i, 1);
          gaveUp++;
        }
      }
    }
    // crash: worker 1 dies holding its job, comes back later
    if (p.mode === "queue" && p.crash) {
      const w = workers[0];
      if (now >= CRASH[0] && now < CRASH[1] && !w.down) {
        w.down = true;
        if (w.job) inflight.push({ job: w.job, worker: 0, claimedAt: now });
        w.job = null;
      }
      if (now >= CRASH[1]) w.down = false;
    }
    // abandoned jobs become visible again
    for (let i = inflight.length - 1; i >= 0; i--) {
      if (now - inflight[i].claimedAt >= VISIBILITY) {
        const j = inflight.splice(i, 1)[0].job;
        queue.unshift({ ...j, retried: true });
      }
    }
    // finish work
    workers.forEach((w) => {
      if (w.job && now >= w.until) {
        const j = w.job;
        w.job = null;
        if (p.poison && j.id === POISON_ID) {
          if (j.attempts >= 3) dead.push(j.id);
          else queue.push({ ...j, retried: true });
        } else {
          done++;
          if (p.mode === "inline") waits.push(now - j.at);
        }
      }
    });
    // start work
    workers.forEach((w) => {
      if (!w.down && !w.job && queue.length) {
        const j = queue.shift()!;
        j.attempts += 1;
        w.job = j;
        w.until = now + (p.poison && j.id === POISON_ID ? POISON_WORK : WORK);
      }
    });
    const oldest = queue.length ? now - Math.min(...queue.map((q) => q.at)) : 0;
    maxLag = Math.max(maxLag, oldest);
    frames.push({
      t: now,
      queue: queue.map((q) => ({ ...q })),
      workers: workers.map((w) => ({ job: w.job ? { ...w.job } : null, down: w.down })),
      done,
      dead: [...dead],
      waitingUsers: p.mode === "inline" ? queue.length + workers.filter((w) => w.job).length : 0,
      gaveUp,
    });
  }
  return { total: SIM_S * 1000, frames, avgWait: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0, maxLag, gaveUp, done, dead: dead.length };
}

const W = 800;
const H = 420;
const APP = { x: 210, y: 200 };
const Q = { x: 300, y: 178, w: 270, h: 48 };
const WK_X = 668;

export default function MessageQueuesScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => simulate(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1500);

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

  const frame = run.frames[Math.min(run.frames.length - 1, Math.floor(t / (TICK * 1000)))];
  const inline = params.mode === "inline";
  const n = frame.workers.length;
  const wy = (i: number) => (n === 1 ? 200 : 70 + (i * 260) / (n - 1));
  const lag = frame.queue.length ? frame.t - Math.min(...frame.queue.map((q) => q.at)) : 0;
  const maxChips = 9;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Uploads handled inline by the app server or through a queue and workers">
          {/* users */}
          <g transform="translate(70 200)">
            {[-30, 0, 30].map((dy, i) => (
              <g key={i} transform={`translate(${i === 1 ? -12 : 0} ${dy})`}>
                <circle cx={0} cy={-7} r={7} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
                <path d="M-11 12 q11 -14 22 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
              </g>
            ))}
            <text x={0} y={64} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
              Uploads
            </text>
            <text x={0} y={80} textAnchor="middle" fontSize={11} fill={inline && frame.waitingUsers > 2 ? "#d64545" : "#5b6272"}>
              {inline ? `${frame.waitingUsers} waiting` : "answered at once"}
            </text>
          </g>
          <line x1={104} y1={200} x2={APP.x - 56} y2={APP.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />

          {/* app server */}
          <g transform={`translate(${APP.x} ${APP.y})`}>
            <rect x={-56} y={-46} width={112} height={92} rx={16} fill="#f3f6ff" stroke="#2f6fea" strokeWidth={2.5} />
            <text x={0} y={-22} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
              App server
            </text>
            <text x={0} y={-4} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              {inline ? "does the work itself" : "queues it, answers"}
            </text>
            {inline &&
              frame.workers.map((w, i) => (
                <g key={i} transform={`translate(${-44 + i * 46} 10)`}>
                  <rect width={42} height={24} rx={6} fill={w.job ? "#2f6fea" : "#fff"} stroke="#2f6fea" />
                  <text x={21} y={16} textAnchor="middle" fontSize={10} fontWeight={800} fill={w.job ? "#fff" : "#8a8f9c"}>
                    {w.job ? `#${w.job.id}` : "free"}
                  </text>
                </g>
              ))}
          </g>

          {inline ? (
            <g>
              <text x={Q.x} y={Q.y - 14} fontSize={11.5} fontWeight={800} fill="#5b6272">
                USERS WAITING IN LINE AT THE APP SERVER
              </text>
              {frame.queue.slice(0, maxChips).map((j, i) => (
                <g key={j.id} transform={`translate(${Q.x + i * 30} ${Q.y + 10})`}>
                  <circle cx={12} cy={12} r={11} fill={frame.t - j.at > 3 ? "#fdecec" : "#e6eeff"} stroke={frame.t - j.at > 3 ? "#d64545" : "#2f6fea"} strokeWidth={2} />
                  <text x={12} y={16} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#1f2430">
                    {j.id}
                  </text>
                </g>
              ))}
              {frame.queue.length > maxChips && (
                <text x={Q.x + maxChips * 30 + 4} y={Q.y + 27} fontSize={11} fontWeight={800} fill="#d64545">
                  +{frame.queue.length - maxChips}
                </text>
              )}
              <text x={Q.x} y={Q.y + 80} fontSize={11.5} fontWeight={700} fill={frame.gaveUp ? "#d64545" : "#5b6272"}>
                {frame.gaveUp ? `${frame.gaveUp} users gave up after waiting ${GIVE_UP} s` : "each user waits for their own photo to finish"}
              </text>
            </g>
          ) : (
            <g>
              <line x1={APP.x + 56} y1={APP.y} x2={Q.x} y2={Q.y + Q.h / 2} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
              <rect x={Q.x} y={Q.y} width={Q.w} height={Q.h} rx={12} fill="#fffdf8" stroke="#c2389a" strokeWidth={2.5} />
              <text x={Q.x} y={Q.y - 12} fontSize={11.5} fontWeight={800} fill="#a12a7f">
                QUEUE · {frame.queue.length} messages · oldest {lag.toFixed(1)} s
              </text>
              {frame.queue.slice(0, maxChips).map((j, i) => (
                <g key={`${j.id}-${j.attempts}`} transform={`translate(${Q.x + Q.w - 34 - i * 28} ${Q.y + 10})`}>
                  <rect width={26} height={28} rx={5} fill={j.retried ? "#fff1d6" : "#fbe8f3"} stroke={j.retried ? "#c77700" : "#c2389a"} strokeWidth={1.5} />
                  <text x={13} y={18} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#1f2430">
                    {j.retried ? `↻${j.id}` : j.id}
                  </text>
                </g>
              ))}
              <text x={Q.x + Q.w} y={Q.y + Q.h + 16} textAnchor="end" fontSize={10.5} fill="#5b6272">
                oldest → next to be taken
              </text>

              {/* dead-letter queue */}
              {params.poison && (
                <g transform={`translate(${Q.x + 40} ${Q.y + 120})`}>
                  <rect width={190} height={44} rx={10} fill={frame.dead.length ? "#fdecec" : "#fff"} stroke="#d64545" strokeWidth={2} strokeDasharray={frame.dead.length ? undefined : "4 4"} />
                  <text x={12} y={18} fontSize={11} fontWeight={800} fill="#d64545">
                    DEAD-LETTER QUEUE
                  </text>
                  <text x={12} y={34} fontSize={11} fill="#1f2430">
                    {frame.dead.length ? `photo ${frame.dead.join(", ")} (failed 3 times)` : "empty"}
                  </text>
                </g>
              )}

              {/* workers */}
              {frame.workers.map((w, i) => (
                <g key={i}>
                  <line x1={Q.x + Q.w} y1={Q.y + Q.h / 2} x2={WK_X - 62} y2={wy(i)} stroke="#e7e1d7" strokeWidth={2} strokeDasharray="4 6" />
                  <g transform={`translate(${WK_X} ${wy(i)})`}>
                    <rect x={-62} y={-26} width={124} height={52} rx={12} fill={w.down ? "#ece8e1" : w.job ? "#e6f6ef" : "#fff"} stroke={w.down ? "#9a948a" : w.job ? "#1f9d63" : "#d9d1c3"} strokeWidth={2.5} />
                    <text x={0} y={-6} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#1f2430">
                      Worker {i + 1}
                    </text>
                    <text x={0} y={12} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={w.down ? "#d64545" : w.job ? (params.poison && w.job.id === POISON_ID ? "#d64545" : "#17784b") : "#8a8f9c"}>
                      {w.down ? "crashed ✕" : w.job ? (params.poison && w.job.id === POISON_ID ? `photo ${w.job.id}: failing` : w.job.retried ? `redoing #${w.job.id} ↻` : `resizing #${w.job.id}`) : "idle"}
                    </text>
                  </g>
                </g>
              ))}
            </g>
          )}

          <text x={W - 20} y={H - 16} textAnchor="end" fontSize={12} fontWeight={800} fill="#17784b">
            photos done: {frame.done}
          </text>
        </svg>
      }
      settings={
        <>
          <Choice
            label="Where the slow work happens"
            value={params.mode}
            options={[
              { value: "inline", label: "While the user waits" },
              { value: "queue", label: "On a queue" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          <Choice label="Workers" value={params.workers} options={[1, 2, 3, 4].map((v) => ({ value: v, label: String(v) }))} onChange={(v) => set("workers", v)} />
          <Toggle label="Burst of uploads" checked={params.burst} onChange={(v) => set("burst", v)} />
          <Toggle label="Worker 1 crashes mid-job" checked={params.crash} onChange={(v) => set("crash", v)} />
          <Toggle label="A corrupt photo (always fails)" checked={params.poison} onChange={(v) => set("poison", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Average user wait" value={`${run.avgWait.toFixed(1)} s`} tone={run.avgWait > 2 ? "bad" : run.avgWait > 0.5 ? "warn" : "good"} />
          <Metric label="Users who gave up" value={String(run.gaveUp)} tone={run.gaveUp ? "bad" : "good"} />
          <Metric label="Worst queue lag" value={inline ? "–" : `${run.maxLag.toFixed(1)} s`} tone={run.maxLag > 4 ? "warn" : undefined} />
          <Metric label="Dead-lettered" value={String(run.dead)} tone={run.dead ? "warn" : undefined} />
        </div>
      }
    />
  );
}
