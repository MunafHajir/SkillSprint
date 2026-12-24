"use client";

import Link from "next/link";
import type { Category, LayerType, TopicMeta } from "@/content/types";
import { LAYER_META } from "@/content/types";
import { isTopicBuilt } from "@/content/registry";
import { layerKey, type ProgressData } from "@/lib/progress/store";
import { layerStyles } from "./layerStyles";

export type LayerState = { type: LayerType; done: boolean; best?: number };

/** What you do in each part, in plain words. */
export const PART_HINT: Record<LayerType, string> = {
  knowledge: "Read a short explanation",
  concept: "Watch it, then play",
  skill: "Try it on your own machine",
};

function Mark({ l, n, on }: { l: LayerState; n: number; on: boolean }) {
  const s = layerStyles[l.type];
  if (l.done)
    return (
      <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-good text-sm font-extrabold text-white" aria-hidden>
        ✓
      </span>
    );
  return (
    <span
      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-extrabold ${s.border} ${on ? `${s.bg} text-white` : `bg-card ${s.text}`}`}
      aria-hidden
    >
      {n}
    </span>
  );
}

function UpNext() {
  return (
    <span className="relative ml-auto flex shrink-0 items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ff9f43] opacity-75 motion-reduce:hidden" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#ff9f43]" />
      </span>
      Up next
    </span>
  );
}

type NavProps = { layers: LayerState[]; active: LayerType; upNext?: LayerType; onPick: (l: LayerType) => void };

/** Numbered 1-2-3 path of this topic's parts, used in the sidebar. */
export function LayerSteps({ layers, active, upNext, onPick }: NavProps) {
  const done = layers.filter((l) => l.done).length;
  return (
    <div data-tour="parts">
      <p className="mb-2 flex items-center justify-between px-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">
        <span>This topic · {layers.length} parts</span>
        <span className="normal-case tracking-normal">
          {done}/{layers.length} done
        </span>
      </p>
      <div
        className="relative flex flex-col gap-1 before:absolute before:bottom-7 before:left-[25px] before:top-7 before:w-0.5 before:bg-line"
        role="tablist"
        aria-label="Parts of this topic"
        aria-orientation="vertical"
      >
        {layers.map((l, i) => {
          const on = l.type === active;
          const s = layerStyles[l.type];
          const next = l.type === upNext && !on;
          return (
            <button
              key={l.type}
              role="tab"
              aria-selected={on}
              onClick={() => onPick(l.type)}
              className={`group flex w-full items-center gap-2.5 rounded-xl border-2 px-2 py-2 text-left transition-colors ${
                on ? `${s.border} ${s.soft}` : next ? "border-dashed border-ink/30 bg-card hover:border-ink" : "border-transparent hover:bg-paper"
              }`}
            >
              <Mark l={l} n={i + 1} on={on} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  {LAYER_META[l.type].label}
                  {next && <UpNext />}
                </span>
                <span className="block text-xs text-ink-soft">
                  {l.done ? "Done" : PART_HINT[l.type]}
                  {l.best !== undefined && ` · check ${l.best}%`}
                </span>
              </span>
              {!on && (
                <span className="text-ink-soft transition-transform group-hover:translate-x-0.5" aria-hidden>
                  ›
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The same 1-2-3 path as a row, used under the title on phones and in embeds. */
export function LayerRow({ layers, active, upNext, onPick }: NavProps) {
  return (
    <div data-tour="parts" className="flex items-stretch gap-1" role="tablist" aria-label="Parts of this topic">
      {layers.map((l, i) => {
        const on = l.type === active;
        const s = layerStyles[l.type];
        const next = l.type === upNext && !on;
        return (
          <div key={l.type} className="flex min-w-0 flex-1 items-center gap-1">
            {i > 0 && (
              <span className="shrink-0 text-ink-soft" aria-hidden>
                ›
              </span>
            )}
            <button
              role="tab"
              aria-selected={on}
              onClick={() => onPick(l.type)}
              className={`relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center rounded-xl border-2 px-1 py-1 text-xs font-bold transition-colors ${
                on
                  ? `${s.border} ${s.bg} text-white`
                  : l.done
                    ? "border-good/30 bg-good/10 text-[#17784b]"
                    : next
                      ? "border-dashed border-ink/40 bg-card text-ink"
                      : "border-line bg-card text-ink-soft"
              }`}
            >
              <span className="text-[10px] font-extrabold opacity-80">{l.done ? "✓ done" : next ? "up next" : `part ${i + 1}`}</span>
              <span className="truncate text-[13px]">{LAYER_META[l.type].label}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** The current stage's topics, with done / here / open marks. */
export function StageList({ cat, current, progress }: { cat: Category; current: TopicMeta; progress: ProgressData }) {
  const stage = cat.stages.find((s) => s.number === current.stage);
  const topics = cat.topics.filter((t) => t.stage === current.stage);
  const status = (t: TopicMeta) => {
    const done = t.layers.filter((l) => progress.layers[layerKey(cat.slug, t.slug, l)]?.completedAt).length;
    return done === t.layers.length ? "done" : done > 0 ? "started" : "open";
  };
  return (
    <div>
      <p className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">
        Stage {current.stage} · {stage?.title}
      </p>
      <ol className="flex flex-col gap-0.5 text-[13.5px]">
        {topics.map((t) => {
          const here = t.slug === current.slug;
          const st = status(t);
          const built = isTopicBuilt(cat.slug, t.slug);
          const dot =
            st === "done" ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-good text-[10px] font-bold text-white">✓</span>
            ) : (
              <span className={`h-5 w-5 shrink-0 rounded-full border-2 ${here ? "border-concept" : st === "started" ? "border-ink-soft" : "border-[#d9d2c5]"}`} />
            );
          const cls = `flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${here ? "bg-concept-soft font-bold" : built ? "hover:bg-paper" : "text-ink-soft"}`;
          return (
            <li key={t.slug}>
              {built && !here ? (
                <Link href={`/learn/${cat.slug}/${t.slug}`} className={cls}>
                  {dot}
                  {t.title}
                </Link>
              ) : (
                <span className={cls} aria-current={here ? "page" : undefined}>
                  {dot}
                  {t.title}
                  {!built && <span className="ml-auto text-[10px] font-bold uppercase">soon</span>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
