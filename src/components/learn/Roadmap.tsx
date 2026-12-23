"use client";

import Link from "next/link";
import { getCategory } from "@/content/categories";
import { isTopicBuilt } from "@/content/registry";
import { LAYER_META, LAYER_ORDER } from "@/content/types";
import { allLayers, progressPct, recommendedTopic } from "@/lib/progress/derive";
import { layerKey, useHydrated, useProgress } from "@/lib/progress/store";
import { layerStyles } from "./layerStyles";

export function Roadmap({ category }: { category: string }) {
  const cat = getCategory(category)!;
  const progress = useProgress();
  const hydrated = useHydrated();
  const pct = hydrated ? progressPct(allLayers([cat]), progress) : 0;
  const recommended = recommendedTopic(cat, progress, (t) => isTopicBuilt(cat.slug, t));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-4xl">{cat.emoji}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{cat.title} roadmap</h1>
          <p className="mt-1 text-lg text-ink-soft">{cat.tagline}</p>
        </div>
        <div className="w-full sm:w-64">
          <div className="flex justify-between text-sm font-semibold">
            <span>Progress</span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-good transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 text-sm text-ink-soft">
        {LAYER_ORDER.map((l) => (
          <span key={l} className="flex items-center gap-1.5">
            <span className={`flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold text-white ${layerStyles[l].bg}`}>
              {LAYER_META[l].short}
            </span>
            {LAYER_META[l].label}
          </span>
        ))}
        <span>· filled = complete</span>
      </div>

      <div className="mt-8 space-y-10">
        {cat.stages.map((stage) => (
          <section key={stage.number}>
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink-soft">
              Stage {stage.number} · {stage.title}
            </h2>
            <ol className="mt-3 space-y-3">
              {cat.topics
                .filter((t) => t.stage === stage.number)
                .map((t) => {
                  const n = cat.topics.indexOf(t) + 1;
                  const built = isTopicBuilt(cat.slug, t.slug);
                  const isRec = hydrated && recommended?.slug === t.slug;
                  const doneCount = t.layers.filter((l) => hydrated && progress.layers[layerKey(cat.slug, t.slug, l)]?.completedAt).length;
                  const allDone = doneCount === t.layers.length;
                  const body = (
                    <div className="flex items-center gap-4">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold ${
                          allDone ? "bg-good text-white" : built ? "bg-ink text-white" : "bg-line text-ink-soft"
                        }`}
                      >
                        {allDone ? "✓" : n}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold">{t.title}</h3>
                          {isRec && (
                            <span className="rounded-full bg-concept px-2.5 py-0.5 text-xs font-bold text-white">Recommended next</span>
                          )}
                          {!built && (
                            <span className="rounded-full bg-line px-2.5 py-0.5 text-xs font-semibold text-ink-soft">Being built</span>
                          )}
                        </div>
                        <p className="text-sm text-ink-soft">{t.summary}</p>
                      </div>
                      <div className="flex gap-1">
                        {LAYER_ORDER.filter((l) => t.layers.includes(l)).map((l) => {
                          const done = hydrated && !!progress.layers[layerKey(cat.slug, t.slug, l)]?.completedAt;
                          const s = layerStyles[l];
                          return (
                            <span
                              key={l}
                              title={`${LAYER_META[l].label}${done ? " (complete)" : ""}`}
                              className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 text-xs font-bold ${s.border} ${
                                done ? `${s.bg} text-white` : s.text
                              }`}
                            >
                              {LAYER_META[l].short}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                  const cls = `block rounded-3xl border-2 p-4 ${isRec ? "border-concept bg-concept-soft/50" : "border-line bg-card"}`;
                  return (
                    <li key={t.slug}>
                      {built ? (
                        <Link href={`/learn/${cat.slug}/${t.slug}`} className={`${cls} transition-transform hover:-translate-y-0.5 hover:border-ink`}>
                          {body}
                        </Link>
                      ) : (
                        <div className={`${cls} opacity-60`}>{body}</div>
                      )}
                    </li>
                  );
                })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
