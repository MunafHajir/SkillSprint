"use client";

import Link from "next/link";
import { caseStudyList } from "@/content/case-studies/catalog";
import { isCaseStudyBuilt } from "@/content/case-studies/registry";
import { BrandTile, brandOf } from "@/content/case-studies/brands";
import { systemDesign } from "@/content/system-design/roadmap";
import { layerKey, useHydrated, useProgress, type ProgressData } from "@/lib/progress/store";

/** Roadmap topics a case study uses that the learner has fully completed. */
export function usesDone(uses: string[], p: ProgressData) {
  return uses.filter((slug) => {
    const t = systemDesign.topics.find((x) => x.slug === slug);
    return !!t && t.layers.every((l) => p.layers[layerKey(systemDesign.slug, slug, l)]?.completedAt);
  });
}

export function CaseStudyList() {
  const progress = useProgress();
  const hydrated = useHydrated();
  return (
    <div>
      <p className="text-4xl">📚</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Case studies</h1>
      <p className="mt-1 max-w-2xl text-lg text-ink-soft">
        How real products solve <b>one hard thing</b>, told as a short story you click through. Each one counts as a
        Visualize part.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {caseStudyList.map((c) => {
          const built = isCaseStudyBuilt(c.slug);
          const done = hydrated && !!progress.layers[layerKey("case-studies", c.slug, "concept")]?.completedAt;
          const ready = hydrated ? usesDone(c.uses, progress) : [];
          const brand = brandOf(c.slug);
          const body = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2.5">
                  {brand && <BrandTile brand={brand} size={40} />}
                  <span className="text-sm font-extrabold uppercase tracking-[0.08em] text-concept">{c.company}</span>
                </span>
                {done ? (
                  <span className="rounded-full bg-good px-2.5 py-0.5 text-xs font-bold text-white">✓ done</span>
                ) : built ? (
                  <span className="text-xs font-semibold text-ink-soft">{c.minutes} min · +20 XP</span>
                ) : (
                  <span className="rounded-full bg-line px-2.5 py-0.5 text-xs font-semibold text-ink-soft">Coming soon</span>
                )}
              </div>
              <h2 className="mt-2 text-lg font-bold leading-snug">{c.thing}</h2>
              <p className="mt-3 text-xs text-ink-soft">
                Best after:{" "}
                {c.uses
                  .map((u) => systemDesign.topics.find((t) => t.slug === u)?.title)
                  .filter(Boolean)
                  .join(" · ")}
                {hydrated && ready.length > 0 && (
                  <span className="font-semibold text-good">
                    {" "}
                    ({ready.length}/{c.uses.length} done)
                  </span>
                )}
              </p>
            </>
          );
          return built ? (
            <Link key={c.slug} href={`/case-studies/${c.slug}`} className="rounded-3xl border-2 border-ink bg-card p-5 shadow-[4px_4px_0_0_var(--ink)] transition-transform hover:-translate-y-0.5">
              {body}
            </Link>
          ) : (
            <div key={c.slug} className="rounded-3xl border border-dashed border-line bg-card/60 p-5 opacity-70">
              {body}
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-ink-soft">Logos are trademarks of their owners, shown only to name the company. SkillSprint is not affiliated with these companies.</p>
    </div>
  );
}
