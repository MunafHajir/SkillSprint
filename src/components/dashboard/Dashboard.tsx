"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { categories, getCategory } from "@/content/categories";
import { isTopicBuilt } from "@/content/registry";
import { LAYER_META, LAYER_ORDER } from "@/content/types";
import { layerStyles } from "@/components/learn/layerStyles";
import { useStats } from "@/components/shell/useStats";
import { allLayers, badges, growth, growthHistory, localDay, nextStep, progressPct, recentWins } from "@/lib/progress/derive";
import { progressActions, useHydrated, useProgress } from "@/lib/progress/store";
import { GrowthChart } from "./GrowthChart";

function Tile({ label, children, sub }: { label: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-5">
      <p className="text-sm font-medium text-ink-soft">{label}</p>
      <div className="mt-1 text-2xl font-extrabold tracking-tight">{children}</div>
      {sub && <div className="mt-3 text-sm text-ink-soft">{sub}</div>}
    </div>
  );
}

function Bar({ pct, className }: { pct: number; className: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-[#efeae1]">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** Same shape as the real page so nothing jumps when progress loads. */
function Skeleton() {
  const block = "animate-pulse rounded-3xl bg-line/50 motion-reduce:animate-none";
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your dashboard">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-line/50 motion-reduce:animate-none" />
      <div className={`${block} h-36`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className={`${block} h-36`} />
        <div className={`${block} h-36`} />
        <div className={`${block} h-36`} />
      </div>
    </div>
  );
}

const WEEKDAY = (d: Date) => d.toLocaleDateString(undefined, { weekday: "narrow" });

function timeAgo(iso: string, now = Date.now()) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export function Dashboard() {
  const progress = useProgress();
  const hydrated = useHydrated();
  const { xp, level, streak } = useStats();

  const data = useMemo(() => {
    const layers = allLayers(categories);
    const sd = getCategory("system-design")!;
    const next = nextStep(sd, progress, (t) => isTopicBuilt(sd.slug, t));
    const stageNo = next?.topic.stage ?? 1;
    const inStage = layers.filter((l) => l.category === sd.slug && l.stage === stageNo);
    return {
      layers,
      sd,
      next,
      stage: {
        title: sd.stages.find((s) => s.number === stageNo)?.title ?? "",
        done: inStage.filter((l) => progress.layers[l.key]?.completedAt).length,
        total: inStage.length,
      },
      pct: progressPct(layers, progress),
      done: layers.filter((l) => progress.layers[l.key]?.completedAt).length,
      growth: growth(layers, progress),
      history: growthHistory(layers, progress),
      badges: badges(categories, progress),
      wins: recentWins(categories, progress),
    };
  }, [progress]);

  const [showLocked, setShowLocked] = useState(false);

  if (!hydrated) return <Skeleton />;
  if (data.done === 0) return <Welcome firstHref={data.next ? `/learn/${data.sd.slug}/${data.next.topic.slug}` : `/learn/${data.sd.slug}`} firstTitle={data.next?.topic.title} />;

  const earned = data.badges.filter((b) => b.earned);
  const locked = data.badges.filter((b) => !b.earned);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { label: WEEKDAY(d), on: streak.days.has(localDay(d)), today: i === 6 };
  });
  const toNext = level.next - xp;
  const next = data.next;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{data.done ? "Good to see you again" : "Your dashboard"}</h1>
        <p className="mt-1 text-ink-soft">How much you know, understand and can do, and how it&apos;s changing.</p>
      </div>

      {/* next action */}
      <section className="flex flex-wrap items-center gap-5 rounded-3xl bg-ink p-6 text-white sm:p-7">
        <div className="min-w-[240px] flex-1">
          {next ? (
            <>
              <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#ffb27a]">
                {data.done ? (next.started ? "Pick up where you left off" : "Up next") : "Start here"}
              </p>
              <h2 className="mt-1.5 text-2xl font-extrabold">
                {next.topic.title} · {LAYER_META[next.layer].label}
              </h2>
              <p className="mt-1 text-sm text-[#cfd3dc]">
                Stage {next.topic.stage} · +{LAYER_META[next.layer].baseXp} XP
                {toNext <= LAYER_META[next.layer].baseXp && ` · gets you to level ${level.level + 1}`}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#ffb27a]">All caught up</p>
              <h2 className="mt-1.5 text-2xl font-extrabold">You&apos;ve finished every topic built so far</h2>
              <p className="mt-1 text-sm text-[#cfd3dc]">Retake a few checks to grow your scores while new topics land.</p>
            </>
          )}
        </div>
        <Link
          href={next ? `/learn/${data.sd.slug}/${next.topic.slug}` : `/learn/${data.sd.slug}`}
          className="flex h-12 items-center rounded-full bg-[#ff9f43] px-6 text-base font-extrabold text-ink transition-transform hover:-translate-y-0.5"
        >
          {next ? (data.done ? "Continue →" : "Start →") : "Open the roadmap →"}
        </Link>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Tile
          label="Streak"
          sub={
            <>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold">
                {week.map((d, i) => (
                  <div key={i}>
                    <span className={d.today ? "text-ink" : ""}>{d.label}</span>
                    <span
                      className={`mt-1 block h-6 rounded-md ${d.on ? "bg-[#ff7a2f]" : d.today ? "border-2 border-dashed border-[#ffb27a]" : "bg-[#efeae1]"}`}
                    />
                  </div>
                ))}
              </div>
              <p className="mt-2">
                {streak.learnedToday ? "You learned today." : `Complete a part today to ${streak.current ? "keep" : "start"} it.`} Best: {streak.longest}
              </p>
            </>
          }
        >
          {streak.current} {streak.current === 1 ? "day" : "days"}
        </Tile>
        <Tile
          label="Level"
          sub={
            <>
              <Bar pct={level.pct * 100} className="bg-concept" />
              <p className="mt-2">
                {xp} XP · {toNext} to level {level.level + 1}
              </p>
            </>
          }
        >
          Lv {level.level}
        </Tile>
        <Tile
          label={next ? "Next badge" : "Progress"}
          sub={
            next ? (
              <>
                <Bar pct={(data.stage.done / data.stage.total) * 100} className="bg-good" />
                <p className="mt-2">
                  {data.stage.done} of {data.stage.total} parts in Stage {next.topic.stage}
                </p>
              </>
            ) : (
              `${data.done} of ${data.layers.length} parts complete`
            )
          }
        >
          <span className="text-xl">{next ? `Stage Clear: ${data.stage.title}` : `${data.pct}%`}</span>
        </Tile>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Recent wins</h2>
          {data.wins.length ? (
            <ul className="mt-3 divide-y divide-line">
              {data.wins.map((w, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${layerStyles[w.type].bg}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{w.topicTitle}</span> · {LAYER_META[w.type].label}{" "}
                    {w.kind === "complete" ? "complete" : "check"}
                    <span className="block text-xs text-ink-soft">{timeAgo(w.at)}</span>
                  </span>
                  <b className={w.kind === "complete" || (w.score ?? 0) >= 67 ? "text-good" : "text-ink-soft"}>
                    {w.kind === "complete" ? `+${w.xp} XP` : `${w.score}%`}
                  </b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">Finish a part or take a check and it shows up here.</p>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Growth</h2>
          <p className="text-sm text-ink-soft">Grows when you pass checks, not just when you click complete.</p>
          <div className="mt-4 space-y-3.5">
            {LAYER_ORDER.map((l) => (
              <div key={l} className="grid grid-cols-[96px_1fr_36px] items-center gap-3 text-sm">
                <span className={`font-bold ${layerStyles[l].text}`}>{LAYER_META[l].label}</span>
                <Bar pct={data.growth[l]} className={layerStyles[l].bg} />
                <span className="text-right font-mono font-bold">{data.growth[l]}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
        <h2 className="mb-1 text-xl font-bold">Growth over time</h2>
        <p className="mb-4 text-sm text-ink-soft">Growth scores at the end of each day you took a check.</p>
        <GrowthChart data={data.history} />
      </section>

      <section>
        <h2 className="text-xl font-bold">
          Badges <span className="text-base font-medium text-ink-soft">· {earned.length}/{data.badges.length}</span>
        </h2>
        {earned.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {earned.map((b) => (
              <div key={b.id} className="rounded-3xl border-2 border-ink bg-card p-4 shadow-[3px_3px_0_0_var(--ink)]">
                <div className="text-3xl">{b.icon}</div>
                <p className="mt-2 font-bold leading-tight">{b.title}</p>
                <p className="mt-0.5 text-xs text-ink-soft">{b.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">Your first badge comes with your first finished part.</p>
        )}
        {locked.length > 0 && (
          <div className="mt-4">
            <button onClick={() => setShowLocked((v) => !v)} aria-expanded={showLocked} className="text-sm font-semibold underline">
              {showLocked ? "Hide" : "Show"} {locked.length} badges still to unlock
            </button>
            {showLocked && (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {locked.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-card/60 px-3 py-2 text-sm">
                    <span className="text-xl opacity-40 grayscale" aria-hidden>
                      {b.icon}
                    </span>
                    <span>
                      <b>{b.title}</b> <span className="text-ink-soft">· {b.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <Backup />
    </div>
  );
}

const PART_TEXT = {
  knowledge: "A short, plain-language explanation of the idea.",
  concept: "An animated scene you step through, then play with.",
  skill: "A small lab you run on your own computer.",
} as const;

/** First visit: explain the idea and get the learner into topic 1. Gone after the first finished part. */
function Welcome({ firstHref, firstTitle }: { firstHref: string; firstTitle?: string }) {
  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-ink p-6 text-white sm:p-9">
        <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#ffb27a]">Welcome to SkillSprint</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
          Learn system design by watching it work.
        </h1>
        <p className="mt-3 max-w-2xl text-[#cfd3dc]">
          18 short topics, from a single server to systems that serve millions. Every topic comes in up to three parts:
        </p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {LAYER_ORDER.map((l, i) => (
            <li key={l} className="rounded-2xl bg-white/[0.07] p-4">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full text-base font-extrabold text-white ${layerStyles[l].bg}`}>
                {i + 1}
              </span>
              <p className="mt-3 text-lg font-extrabold">{LAYER_META[l].label}</p>
              <p className="text-sm text-[#cfd3dc]">{PART_TEXT[l]}</p>
            </li>
          ))}
        </ol>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link
            href={firstHref}
            className="flex h-12 items-center rounded-full bg-[#ff9f43] px-6 text-base font-extrabold text-ink transition-transform hover:-translate-y-0.5"
          >
            Start{firstTitle ? `: ${firstTitle}` : ""} →
          </Link>
          <span className="text-sm text-[#cfd3dc]">About 10 minutes per part. Your progress is saved in this browser.</span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Earn XP", "Every finished part earns XP and levels you up."],
          ["Keep a streak", "Learn something each day to grow your streak."],
          ["Watch yourself grow", "Checks show how well each idea stuck."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-3xl border border-line bg-card p-5">
            <p className="font-bold">{t}</p>
            <p className="mt-1 text-sm text-ink-soft">{d}</p>
          </div>
        ))}
      </section>

      <Backup />
    </div>
  );
}

function Backup() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const exportFile = () => {
    const blob = new Blob([progressActions.exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `skillsprint-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg({ text: "Progress exported.", ok: true });
  };

  const importFile = async (file: File) => {
    try {
      progressActions.importJson(await file.text());
      setMsg({ text: "Progress imported.", ok: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Could not read that file.", ok: false });
    }
  };

  return (
    <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
      <h2 className="text-xl font-bold">Backup</h2>
      <p className="text-sm text-ink-soft">
        Your progress is saved only in this browser. Export it to keep a copy or move it to another device.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={exportFile} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
          Export progress
        </button>
        <button onClick={() => fileRef.current?.click()} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">
          Import progress
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importFile(f);
            e.target.value = "";
          }}
        />
        {confirmReset ? (
          <span className="flex items-center gap-2 text-sm">
            Erase all progress?
            <button
              onClick={() => {
                progressActions.reset();
                setConfirmReset(false);
                setMsg({ text: "Progress reset.", ok: true });
              }}
              className="rounded-full bg-bad px-3 py-1.5 font-semibold text-white"
            >
              Yes, reset
            </button>
            <button onClick={() => setConfirmReset(false)} className="font-semibold underline">
              Cancel
            </button>
          </span>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="ml-auto text-sm text-ink-soft underline">
            Reset progress
          </button>
        )}
      </div>
      {msg && <p className={`mt-3 text-sm font-medium ${msg.ok ? "text-good" : "text-bad"}`}>{msg.text}</p>}
    </section>
  );
}
