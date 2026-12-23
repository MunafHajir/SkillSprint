"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { categories } from "@/content/categories";
import { LAYER_META, LAYER_ORDER } from "@/content/types";
import { layerStyles } from "@/components/learn/layerStyles";
import { useStats } from "@/components/site/Header";
import { allLayers, badges, growth, growthHistory, progressPct } from "@/lib/progress/derive";
import { progressActions, useHydrated, useProgress } from "@/lib/progress/store";
import { GrowthChart } from "./GrowthChart";

function Tile({ label, children, sub }: { label: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-line bg-card p-5">
      <p className="text-sm font-medium text-ink-soft">{label}</p>
      <div className="mt-1 text-3xl font-extrabold tracking-tight">{children}</div>
      {sub && <div className="mt-2 text-sm text-ink-soft">{sub}</div>}
    </div>
  );
}

export function Dashboard() {
  const progress = useProgress();
  const hydrated = useHydrated();
  const { xp, level, streak } = useStats();

  const data = useMemo(() => {
    const layers = allLayers(categories);
    return {
      layers,
      pct: progressPct(layers, progress),
      done: layers.filter((l) => progress.layers[l.key]?.completedAt).length,
      growth: growth(layers, progress),
      history: growthHistory(layers, progress),
      badges: badges(categories, progress),
    };
  }, [progress]);

  if (!hydrated) return <div className="h-96" />;

  const earned = data.badges.filter((b) => b.earned).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Your dashboard</h1>
        <p className="mt-1 text-ink-soft">How much you know, understand and can do, and how it&apos;s changing.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Tile
          label="Level"
          sub={
            <>
              <div className="h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-ink" style={{ width: `${Math.round(level.pct * 100)}%` }} />
              </div>
              <p className="mt-1.5">
                {xp} XP · {level.next - xp} XP to level {level.level + 1}
              </p>
            </>
          }
        >
          Lv {level.level}
        </Tile>
        <Tile
          label="Streak"
          sub={
            streak.learnedToday
              ? `✓ You learned today · best ${streak.longest} days`
              : `Complete a layer today to ${streak.current ? "keep" : "start"} it · best ${streak.longest} days`
          }
        >
          🔥 {streak.current} {streak.current === 1 ? "day" : "days"}
        </Tile>
        <Tile label="Progress" sub={`${data.done} of ${data.layers.length} layers complete`}>
          {data.pct}%
        </Tile>
      </div>

      <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
        <h2 className="text-xl font-bold">Growth</h2>
        <p className="text-sm text-ink-soft">
          Your best check scores, averaged over every layer of that type in the roadmap. Completing a layer without passing
          its check adds progress but not growth.
        </p>
        <div className="mt-5 space-y-4">
          {LAYER_ORDER.map((l) => (
            <div key={l} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[140px_1fr_48px]">
              <span className="font-semibold">
                {layerStyles[l].icon} {LAYER_META[l].label}
              </span>
              <div className="h-3 overflow-hidden rounded-full bg-line/70 max-sm:order-last max-sm:col-span-2">
                <div className={`h-full rounded-full ${layerStyles[l].bg}`} style={{ width: `${data.growth[l]}%` }} />
              </div>
              <span className="text-right font-mono font-bold">{data.growth[l]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
        <h2 className="mb-1 text-xl font-bold">Growth over time</h2>
        <p className="mb-4 text-sm text-ink-soft">Growth scores at the end of each day you took a check.</p>
        <GrowthChart data={data.history} />
      </section>

      <section>
        <h2 className="text-xl font-bold">
          Badges <span className="text-base font-medium text-ink-soft">· {earned}/{data.badges.length}</span>
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-3xl border-2 p-4 ${b.earned ? "border-ink bg-card shadow-[3px_3px_0_0_var(--ink)]" : "border-dashed border-line bg-card/50"}`}
            >
              <div className={`text-3xl ${b.earned ? "" : "opacity-30 grayscale"}`}>{b.icon}</div>
              <p className="mt-2 font-bold leading-tight">{b.title}</p>
              <p className="mt-0.5 text-xs text-ink-soft">{b.earned ? "Earned" : b.description}</p>
            </div>
          ))}
        </div>
      </section>

      <Backup />

      {data.done === 0 && (
        <p className="text-center">
          <Link href="/learn/system-design" className="font-semibold underline">
            Start your first topic →
          </Link>
        </p>
      )}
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
