"use client";

import Link from "next/link";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { caseStudyList } from "@/content/case-studies/catalog";
import { caseStudyContent } from "@/content/case-studies/registry";
import type { Beat } from "@/content/case-studies/types";
import { isTopicBuilt } from "@/content/registry";
import { systemDesign } from "@/content/system-design/roadmap";
import { layerKey, useHydrated, useProgress } from "@/lib/progress/store";
import { Check } from "@/components/learn/Check";
import { CompleteBar } from "@/components/learn/CompleteBar";
import { ArchScene } from "./ArchScene";
import { SpeedControl } from "@/components/scene/SpeedControl";
import { BrandMark, BrandTile, brandOf } from "@/content/case-studies/brands";

const CATEGORY = "case-studies";

function TopicLink({ slug }: { slug: string }) {
  const t = systemDesign.topics.find((x) => x.slug === slug);
  if (!t) return null;
  return isTopicBuilt(systemDesign.slug, slug) ? (
    <Link href={`/learn/${systemDesign.slug}/${slug}`} className="font-semibold text-ink underline decoration-concept/50 underline-offset-2 hover:decoration-concept">
      {t.title}
    </Link>
  ) : (
    <span className="font-semibold text-ink-soft" title="This roadmap topic is being built">
      {t.title}
    </span>
  );
}

function Choice({ choice, picked, onPick }: { choice: NonNullable<Beat["choice"]>; picked: number | null; onPick: (i: number) => void }) {
  return (
    <section className="rounded-2xl border-2 border-concept/50 bg-card p-4">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-concept">What would you do?</p>
      <p className="mt-1 font-bold">{choice.prompt}</p>
      <div className="mt-3 grid gap-2">
        {choice.options.map((o, i) => {
          const isPicked = picked === i;
          const good = choice.best === i;
          let cls = "border-line hover:border-concept/60";
          if (picked !== null && isPicked) cls = good ? "border-good bg-good/10" : "border-concept bg-concept-soft";
          else if (picked !== null && good) cls = "border-good/60";
          return (
            <button
              key={o.text}
              disabled={picked !== null}
              onClick={() => onPick(i)}
              className={`rounded-xl border-2 px-3.5 py-2.5 text-left text-sm transition-colors ${cls}`}
            >
              <span className="font-semibold">{o.text}</span>
              {picked !== null && (isPicked || good) && <span className="mt-1 block text-ink-soft">{o.outcome}</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-xl bg-concept-soft p-3 text-[15px] leading-relaxed">
          {choice.reveal}
        </motion.p>
      )}
    </section>
  );
}

export function CaseStudyView({ slug }: { slug: string }) {
  const meta = caseStudyList.find((c) => c.slug === slug)!;
  const content = caseStudyContent[slug];
  const brand = brandOf(slug);
  const accent = brand ? `#${brand.hex}` : undefined;
  const key = layerKey(CATEGORY, slug, "concept");
  const progress = useProgress();
  const hydrated = useHydrated();
  const done = hydrated && !!progress.layers[key]?.completedAt;

  // -1 = cover, 0..n-1 = beats, n = finish (check + complete)
  const n = content.beats.length;
  const [i, setI] = useState(-1);
  const [replay, setReplay] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});

  const beat = i >= 0 && i < n ? content.beats[i] : null;
  const needsPick = !!beat?.choice && picks[i] === undefined;

  const go = useCallback((to: number) => {
    setI(Math.max(-1, Math.min(n, to)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight" && i < n && !needsPick) go(i + 1);
      if (e.key === "ArrowLeft" && i > -1) go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, n, needsPick, go]);

  const frame = beat ? beat.scene : i === n ? content.beats[n - 1].scene : { notes: [] };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5">
        <div>
          <nav className="text-sm text-ink-soft" aria-label="Breadcrumb">
            <Link href="/case-studies" className="hover:underline">
              Case Studies
            </Link>{" "}
            / {meta.company}
          </nav>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {brand && <BrandMark brand={brand} size={26} className="mr-2 inline-block align-middle" />}
            {meta.company}: <span className="text-concept">{meta.thing.charAt(0).toLowerCase() + meta.thing.slice(1)}</span>
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
            <span>About {meta.minutes} min</span>·<span className="font-semibold text-concept">Visualize · +20 XP</span>·
            <span>
              Uses:{" "}
              {meta.uses.map((u, k) => (
                <span key={u}>
                  {k > 0 && ", "}
                  <TopicLink slug={u} />
                </span>
              ))}
            </span>
            {done && <span className="rounded-full bg-good px-2 py-0.5 text-xs font-bold text-white">✓ done</span>}
          </p>
        </div>

        {/* scene */}
        <div className="relative overflow-hidden rounded-3xl border border-line bg-[#fdfbf7] shadow-sm" style={accent ? { borderTop: `4px solid ${accent}` } : undefined}>
          <ArchScene nodes={content.nodes} links={content.links} brand={brand} frame={frame} playKey={`${i}-${replay}`} />
        </div>

        {/* progress dots */}
        {i >= 0 && (
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2" aria-label="Story progress">
            {content.beats.map((b, k) => (
              <button key={b.title} onClick={() => go(k)} aria-label={`Step ${k + 1}: ${b.title}`} aria-current={k === i ? "step" : undefined} className="flex h-6 items-center">
                <span className={`block h-2 rounded-full transition-all ${k === i ? "w-6 bg-concept" : k < i ? "w-2 bg-concept/45" : "w-2 bg-line"}`} />
              </button>
            ))}
            <span className="ml-auto text-xs font-semibold text-ink-soft">
              {i < n ? `Step ${i + 1} of ${n}` : "Finish"}
              <span className="hidden sm:inline"> · use ← → keys</span>
            </span>
            {beat && (
              <button
                onClick={() => setReplay((r) => r + 1)}
                className="h-8 rounded-full border border-line bg-card px-3 text-xs font-bold text-ink-soft hover:text-ink"
              >
                ↺ Replay
              </button>
            )}
            <SpeedControl className="w-full justify-center sm:w-auto" />
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }} className="space-y-4">
            {i === -1 && (
              <section
                className="rounded-3xl border-2 border-concept/50 bg-card p-6"
                style={accent ? { borderColor: `${accent}66`, background: `linear-gradient(135deg, ${accent}12, transparent 55%), var(--card)` } : undefined}
              >
                <div className="flex items-center gap-3">
                  {brand && <BrandTile brand={brand} size={52} />}
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-concept">Case study</p>
                    <p className="text-lg font-extrabold leading-tight">{meta.company}</p>
                  </div>
                </div>
                <p className="mt-2 text-lg leading-relaxed">{content.hook}</p>
                <p className="mt-3 text-sm text-ink-soft">
                  A story in {n} steps, with a few &quot;what would you do?&quot; moments, then a short check. Based on public
                  engineering talks, blogs and docs, simplified. Sources are at the end.
                </p>
                <button onClick={() => go(0)} className="mt-5 h-12 rounded-full bg-concept px-7 font-bold text-white shadow-sm hover:-translate-y-0.5">
                  {done ? "Read it again →" : "Start the story →"}
                </button>
              </section>
            )}

            {beat && (
              <>
                <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
                  <h2 className="text-xl font-extrabold">{beat.title}</h2>
                  <div className="mt-2 space-y-2 text-[16px] leading-relaxed text-ink">
                    {beat.lines.map((l, k) => (
                      <p key={k}>{l}</p>
                    ))}
                  </div>
                </section>

                {beat.callout && (
                  <section className="rounded-2xl border-l-4 border-concept bg-concept-soft/60 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-concept">Concept: {beat.callout.name}</p>
                    <p className="mt-1.5 leading-relaxed">{beat.callout.body}</p>
                    {beat.callout.topic && (
                      <p className="mt-2 text-sm text-ink-soft">
                        Learn it on the roadmap: <TopicLink slug={beat.callout.topic} />
                      </p>
                    )}
                  </section>
                )}

                {beat.choice && <Choice choice={beat.choice} picked={picks[i] ?? null} onPick={(p) => setPicks((s) => ({ ...s, [i]: p }))} />}

                {beat.scale && (
                  <section className="rounded-3xl bg-ink p-6 text-white">
                    <p className="text-4xl font-extrabold tracking-tight sm:text-5xl">{beat.scale.figure}</p>
                    <p className="mt-1 text-white/80">{beat.scale.label}</p>
                    <a href={beat.scale.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-white/70 underline">
                      Source: {beat.scale.source.label}
                    </a>
                  </section>
                )}

                {beat.tradeoff && (
                  <section className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border-2 border-good/50 bg-card p-4">
                      <p className="font-extrabold text-[#17784b]">What they gained</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                        {beat.tradeoff.gained.map((g) => (
                          <li key={g}>{g}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-2xl border-2 border-skill/50 bg-card p-4">
                      <p className="font-extrabold text-[#9a5b00]">What it costs</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                        {beat.tradeoff.cost.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-2xl bg-card p-4 text-sm leading-relaxed sm:col-span-2">
                      <b>In your own small app:</b> {beat.tradeoff.small}
                    </div>
                  </section>
                )}

                <div className="flex gap-2">
                  <button onClick={() => go(i - 1)} className="h-12 flex-1 rounded-full border border-line bg-card font-semibold">
                    ← Back
                  </button>
                  <button
                    onClick={() => go(i + 1)}
                    disabled={needsPick}
                    className="h-12 flex-[2] rounded-full bg-concept font-bold text-white disabled:opacity-40"
                  >
                    {needsPick ? "Pick an answer first" : i === n - 1 ? "Finish: quick check →" : "Next →"}
                  </button>
                </div>
              </>
            )}

            {i === n && (
              <>
                <section className="rounded-3xl border border-line bg-card p-5">
                  <h2 className="text-xl font-extrabold">You made it to the end</h2>
                  <p className="mt-1 text-ink-soft">Take the check to grow your Visualize score, then mark the case study complete.</p>
                </section>
                <Check layerKey={key} type="concept" questions={content.check} />
                <div className="flex max-w-md flex-col">
                  <CompleteBar layerKey={key} type="concept" doneCount={done ? 1 : 0} total={1} noun="case study" />
                </div>
                <div className="flex justify-between text-sm">
                  <button onClick={() => go(n - 1)} className="font-semibold text-ink-soft underline">
                    ← Back to the story
                  </button>
                  <Link href="/case-studies" className="font-semibold text-ink-soft underline">
                    All case studies
                  </Link>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        <section className="border-t border-line pt-4 text-sm text-ink-soft">
          <p className="font-bold text-ink">Sources</p>
          <p className="mt-0.5">Simplified for learning, from public material. Not official or internal documentation.</p>
          {brand && brand.title !== "Ticket" && (
            <p className="mt-0.5">
              Logos are trademarks of their owners, shown only to name the company. SkillSprint is not affiliated with these companies.
            </p>
          )}
          <ul className="mt-2 space-y-1">
            {content.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="underline hover:text-ink">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </MotionConfig>
  );
}
