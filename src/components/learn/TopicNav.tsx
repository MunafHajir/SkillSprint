"use client";

import Link from "next/link";
import type { Category, LayerType, TopicMeta } from "@/content/types";
import { LAYER_META } from "@/content/types";
import { isTopicBuilt } from "@/content/registry";
import { layerKey, type ProgressData } from "@/lib/progress/store";
import { layerStyles } from "./layerStyles";

export type LayerState = { type: LayerType; done: boolean; best?: number };

const SUB: Record<LayerType, string> = {
  knowledge: "Read",
  concept: "Watch & play",
  skill: "Hands-on lab",
};

function Mark({ l, on }: { l: LayerState; on: boolean }) {
  const s = layerStyles[l.type];
  if (l.done)
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-good text-xs font-extrabold text-white" aria-hidden>
        ✓
      </span>
    );
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold ${s.border} ${on ? `${s.bg} text-white` : `bg-card ${s.text}`}`}
      aria-hidden
    >
      {LAYER_META[l.type].short}
    </span>
  );
}

/** Vertical K/C/S steps, used in the sidebar. */
export function LayerSteps({ layers, active, onPick }: { layers: LayerState[]; active: LayerType; onPick: (l: LayerType) => void }) {
  return (
    <div>
      <p className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-soft">This topic</p>
      <div className="flex flex-col gap-1" role="tablist" aria-label="Layers" aria-orientation="vertical">
        {layers.map((l) => {
          const on = l.type === active;
          const s = layerStyles[l.type];
          return (
            <button
              key={l.type}
              role="tab"
              aria-selected={on}
              onClick={() => onPick(l.type)}
              className={`flex w-full items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition-colors ${on ? `${s.border} ${s.soft}` : "border-transparent hover:bg-paper"}`}
            >
              <Mark l={l} on={on} />
              <span className="min-w-0">
                <span className="block text-sm font-bold">{LAYER_META[l.type].label}</span>
                <span className="block text-xs text-ink-soft">
                  {l.done ? "Done" : SUB[l.type]}
                  {l.best !== undefined && ` · check ${l.best}%`}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Horizontal K/C/S row, used under the title on phones and in embeds. */
export function LayerRow({ layers, active, onPick }: { layers: LayerState[]; active: LayerType; onPick: (l: LayerType) => void }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${layers.length}, minmax(0, 1fr))` }} role="tablist" aria-label="Layers">
      {layers.map((l) => {
        const on = l.type === active;
        const s = layerStyles[l.type];
        return (
          <button
            key={l.type}
            role="tab"
            aria-selected={on}
            onClick={() => onPick(l.type)}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 px-2 text-sm font-bold transition-colors ${
              on ? `${s.border} ${s.bg} text-white` : l.done ? "border-good/30 bg-good/10 text-[#17784b]" : "border-line bg-card text-ink-soft"
            }`}
          >
            {l.done && <span aria-hidden>✓</span>}
            {LAYER_META[l.type].label}
          </button>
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
