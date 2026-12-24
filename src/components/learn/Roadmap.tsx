"use client";

import Link from "next/link";
import { getCategory } from "@/content/categories";
import { isTopicBuilt } from "@/content/registry";
import { LAYER_META, LAYER_ORDER } from "@/content/types";
import { allLayers, progressPct, recommendedTopic } from "@/lib/progress/derive";
import { layerKey, useHydrated, useProgress } from "@/lib/progress/store";
import { layerStyles } from "./layerStyles";
import { caseStudyList } from "@/content/case-studies/catalog";
import { isCaseStudyBuilt } from "@/content/case-studies/registry";
import { usesDone } from "@/components/case-study/CaseStudyList";

export function Roadmap({ category }: { category: string }) {
  const cat = getCategory(category)!;
  const progress = useProgress();
  const hydrated = useHydrated();
  const pct = hydrated ? progressPct(allLayers([cat]), progress) : 0;
  const recommended = recommendedTopic(cat, progress, (t) => isTopicBuilt(cat.slug, t));

  const stageDone = (n: number) => {
    const ls = allLayers([cat]).filter((l) => l.stage === n);
    return { done: ls.filter((l) => hydrated && progress.layers[l.key]?.completedAt).length, total: ls.length };
  };
  const rec = hydrated ? recommended : undefined;
  // a case study becomes "Recommended" once every roadmap topic it uses is complete
  const story = hydrated
    ? caseStudyList.find(
        (c) =>
          isCaseStudyBuilt(c.slug) &&
          !progress.layers[layerKey("case-studies", c.slug, "concept")]?.completedAt &&
          usesDone(c.uses, progress).length === c.uses.length,
      )
    : undefined;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{cat.title} roadmap</h1>
          <p className="mt-1 text-lg text-ink-soft">{cat.tagline}</p>
        </div>
        <div className="w-full sm:w-64">
          <div className="flex justify-between text-sm font-semibold">
            <span>Progress</span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-[#efeae1]">
            <div className="h-full rounded-full bg-good transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {rec && (
        <Link
          href={`/learn/${cat.slug}/${rec.slug}`}
          className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl bg-ink p-5 text-white transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <div className="min-w-[220px] flex-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#ffb27a]">Recommended next</p>
            <p className="mt-1 text-xl font-extrabold">
              {cat.topics.indexOf(rec) + 1}. {rec.title}
            </p>
            <p className="mt-0.5 text-sm text-[#cfd3dc]">{rec.summary}</p>
          </div>
          <span className="flex h-11 items-center rounded-full bg-[#ff9f43] px-5 font-extrabold text-ink">Go →</span>
        </Link>
      )}

      {story && (
        <Link
          href={`/case-studies/${story.slug}`}
          className="mt-3 flex flex-wrap items-center gap-3 rounded-3xl border-2 border-concept/50 bg-card p-4 transition-transform hover:-translate-y-0.5"
        >
          <span className="text-2xl" aria-hidden>
            📚
          </span>
          <div className="min-w-[200px] flex-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-concept">Recommended case study</p>
            <p className="font-bold">
              {story.company}: {story.thing}
            </p>
          </div>
          <span className="text-sm font-bold text-concept">Read the story →</span>
        </Link>
      )}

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
        {cat.stages.map((stage) => {
          const topics = cat.topics.filter((t) => t.stage === stage.number);
          const anyBuilt = topics.some((t) => isTopicBuilt(cat.slug, t.slug));
          const sd = stageDone(stage.number);
          const clear = sd.total > 0 && sd.done === sd.total;
          return (
            <section key={stage.number}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-ink-soft">
                  Stage {stage.number} · {stage.title}
                </h2>
                {anyBuilt && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${clear ? "bg-good text-white" : "bg-[#efeae1] text-ink-soft"}`}
                    title={`Stage Clear badge: ${sd.done} of ${sd.total} parts`}
                  >
                    {clear ? "🏁 Stage clear" : `🏁 ${sd.done}/${sd.total} parts`}
                  </span>
                )}
              </div>

              {!anyBuilt ? (
                <div className="mt-3 rounded-3xl border border-dashed border-line bg-card/60 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Being built</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {topics.map((t) => (
                      <li key={t.slug} className="rounded-full bg-[#efeae1] px-3 py-1 text-sm text-ink-soft">
                        {cat.topics.indexOf(t) + 1}. {t.title}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <ol className="relative mt-3 space-y-3 before:absolute before:bottom-6 before:left-[21px] before:top-6 before:w-[3px] before:rounded-full before:bg-line">
                  {topics.map((t) => {
                    const n = cat.topics.indexOf(t) + 1;
                    const built = isTopicBuilt(cat.slug, t.slug);
                    const isRec = rec?.slug === t.slug;
                    const doneCount = t.layers.filter((l) => hydrated && progress.layers[layerKey(cat.slug, t.slug, l)]?.completedAt).length;
                    const allDone = doneCount === t.layers.length;
                    const node = (
                      <span
                        className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] text-base font-extrabold ${
                          allDone
                            ? "border-good bg-good text-white"
                            : isRec
                              ? "border-concept bg-concept text-white ring-4 ring-concept/20"
                              : built
                                ? "border-ink bg-card text-ink"
                                : "border-line bg-paper text-ink-soft"
                        }`}
                        aria-hidden
                      >
                        {allDone ? "✓" : n}
                      </span>
                    );
                    const body = (
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                        <div className="min-w-[180px] flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold">{t.title}</h3>
                            {isRec && <span className="rounded-full bg-concept px-2.5 py-0.5 text-xs font-bold text-white">Recommended next</span>}
                            {!built && <span className="rounded-full bg-[#efeae1] px-2.5 py-0.5 text-xs font-semibold text-ink-soft">Being built</span>}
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
                                className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 text-xs font-bold ${s.border} ${done ? `${s.bg} text-white` : s.text}`}
                              >
                                {LAYER_META[l].short}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                    const cls = `flex min-w-0 flex-1 rounded-3xl border-2 p-4 ${isRec ? "border-concept bg-concept-soft/50" : "border-line bg-card"}`;
                    return (
                      <li key={t.slug} className="flex items-center gap-3">
                        {node}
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
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
