"use client";

import Link from "next/link";
import { MotionConfig } from "motion/react";
import { useCallback, useState } from "react";
import { getCategory } from "@/content/categories";
import { isTopicBuilt, topicContent } from "@/content/registry";
import { LAYER_META, LAYER_ORDER, type LayerType } from "@/content/types";
import { bestScore } from "@/lib/progress/derive";
import { layerKey, useHydrated, useProgress } from "@/lib/progress/store";
import { InSlot, PanelSlot, StoryEndSlot, useSidebarSlot } from "@/components/shell/slots";
import { Check } from "./Check";
import { CompleteBar } from "./CompleteBar";
import { layerStyles } from "./layerStyles";
import { SkillLab } from "./SkillLab";
import { LayerRow, LayerSteps, PART_HINT, StageList, type LayerState } from "./TopicNav";
import { openTour, TopicTour } from "./TopicTour";

const PANEL_INTRO: Record<LayerType, { title: string; body: string }> = {
  knowledge: { title: "Read first", body: "Read the explanation, then take the quick check to test what stuck." },
  concept: { title: "Watch it happen", body: "" },
  skill: { title: "Your lab", body: "" },
};

/**
 * One topic, laid out as: stage (scene / article / lab) on the left and a
 * panel on the right with the explanation, controls, check and completion.
 * Below xl the panel stacks under the stage. The K/C/S steps live in the
 * app sidebar when there is one, otherwise in a row under the title.
 */
export function TopicView({ category, topic, embed = false }: { category: string; topic: string; embed?: boolean }) {
  const cat = getCategory(category)!;
  const meta = cat.topics.find((t) => t.slug === topic)!;
  const content = topicContent[`${category}/${topic}`];
  const layers = LAYER_ORDER.filter((l) => meta.layers.includes(l) && content?.[l]);
  const progress = useProgress();
  const hydrated = useHydrated();
  const sidebar = useSidebarSlot();
  const [picked, setPicked] = useState<LayerType | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  // Visualize: has the learner reached the last story step? (resets per part)
  const [storyEnd, setStoryEnd] = useState<{ key: string; atEnd: boolean }>({ key: "", atEnd: false });

  // default: first layer not completed yet
  const firstOpen = layers.find((l) => !progress.layers[layerKey(category, topic, l)]?.completedAt) ?? layers[0];
  const active = picked ?? (hydrated ? firstOpen : layers[0]);
  const layer = content[active]!;
  const key = layerKey(category, topic, active);
  const st = layerStyles[active];

  const states: LayerState[] = layers.map((l) => {
    const rec = progress.layers[layerKey(category, topic, l)];
    return { type: l, done: hydrated && !!rec?.completedAt, best: hydrated ? bestScore(rec) : undefined };
  });
  const doneCount = states.filter((s) => s.done).length;
  // after this layer: the next unfinished layer, else the next topic
  const notDone = (l: LayerType) => !states.find((s) => s.type === l)!.done;
  const after = layers.slice(layers.indexOf(active) + 1);
  const before = layers.slice(0, layers.indexOf(active));
  // the next unfinished layer (wrapping round to earlier ones); none left means: next topic
  const nextLayer = after.find(notDone) ?? before.find(notDone);
  const topicIndex = cat.topics.indexOf(meta);
  const nextTopic = cat.topics.slice(topicIndex + 1).find((t) => isTopicBuilt(category, t.slug));

  const setStoryEndFor = useCallback((atEnd: boolean) => setStoryEnd({ key, atEnd }), [key]);

  const go = (l: LayerType) => {
    setPicked(l);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const intro = PANEL_INTRO[active];
  const atStoryEnd = storyEnd.key === key && storyEnd.atEnd;

  return (
    <MotionConfig reducedMotion="user">
    <PanelSlot.Provider value={panel}>
    <StoryEndSlot.Provider value={setStoryEndFor}>
      <div className="xl:grid xl:min-h-screen xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        {/* stage */}
        <div className="min-w-0 px-4 pb-6 pt-5 sm:px-6 xl:px-8 xl:pt-7">
          <div className="mx-auto max-w-[1100px]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                {!embed && (
                  <nav className="text-sm text-ink-soft" aria-label="Breadcrumb">
                    <Link href={`/learn/${category}`} className="hover:underline">
                      {cat.title}
                    </Link>{" "}
                    / Stage {meta.stage} / Topic {topicIndex + 1}
                    <span aria-hidden> · </span>
                    <button onClick={openTour} className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
                      How this works
                    </button>
                  </nav>
                )}
                <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">{meta.title}</h1>
                <p className="mt-1 text-ink-soft">{meta.summary}</p>
              </div>
              <span className={`hidden shrink-0 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-bold sm:inline-block ${st.text}`}>
                {LAYER_META[active].label} · +{LAYER_META[active].baseXp} XP
              </span>
            </div>

            {layers.length > 1 && (
              <div className={`mt-4 ${embed ? "" : "lg:hidden"}`}>
                <LayerRow layers={states} active={active} upNext={nextLayer} onPick={go} />
              </div>
            )}

            <div className="mt-5" key={active} data-tour="stage">
              {layer.type === "knowledge" && (
                <article className="prose-ss max-w-[760px] rounded-3xl border border-line bg-card p-6 sm:p-8">
                  <layer.Content />
                </article>
              )}
              {layer.type === "concept" && <layer.Scene />}
              {layer.type === "skill" && <SkillLab layer={layer} />}
            </div>

            {nextLayer && (
              <button
                onClick={() => go(nextLayer)}
                className="group mt-5 flex w-full max-w-[760px] items-center gap-4 rounded-3xl border-2 border-dashed border-ink/25 bg-card p-4 text-left transition-colors hover:border-ink"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-extrabold text-white ${layerStyles[nextLayer].bg}`}
                  aria-hidden
                >
                  {layers.indexOf(nextLayer) + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-extrabold uppercase tracking-[0.08em] text-ink-soft">
                    {states.find((x) => x.type === active)?.done ? "Up next" : "When you're done here"}
                  </span>
                  <span className="block font-bold">
                    Part {layers.indexOf(nextLayer) + 1}: {LAYER_META[nextLayer].label}{" "}
                    <span className="font-normal text-ink-soft">· {PART_HINT[nextLayer]}</span>
                  </span>
                </span>
                <span className="text-xl transition-transform group-hover:translate-x-1" aria-hidden>
                  →
                </span>
              </button>
            )}
          </div>
        </div>

        {/* right panel */}
        <aside
          data-tour="panel"
          aria-label="Explanation and controls"
          className="border-t border-line bg-[#f5f1ea] xl:sticky xl:top-0 xl:h-screen xl:overflow-y-auto xl:border-l xl:border-t-0"
        >
          <div className="mx-auto flex max-w-2xl flex-col gap-4 p-5 xl:min-h-full xl:max-w-none">
            {intro.body && (
              <section className="rounded-2xl border-2 border-knowledge/50 bg-card p-4">
                <p className={`text-[11px] font-extrabold uppercase tracking-[0.08em] ${st.text}`}>{intro.title}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">{intro.body}</p>
              </section>
            )}
            {/* StoryPlayer / SkillLab put their explanation and controls here */}
            <div ref={setPanel} className="flex flex-col gap-4 empty:hidden" key={`slot-${active}`} />
            <div data-tour="check">
              <Check key={`check-${key}`} layerKey={key} type={active} questions={layer.check} />
            </div>
            <div data-tour="check" className="flex flex-col gap-3 bg-[#f5f1ea] xl:sticky xl:bottom-0 xl:-mx-5 xl:-mb-5 xl:mt-auto xl:px-5 xl:pb-5 xl:pt-3 xl:shadow-[0_-10px_16px_-12px_rgba(31,36,48,.25)]">
              <CompleteBar
                layerKey={key}
                type={active}
                emphasis={active !== "concept" || atStoryEnd}
                doneCount={doneCount}
                total={layers.length}
                onNext={nextLayer ? () => go(nextLayer) : undefined}
                nextLabel={nextLayer ? `Next: ${LAYER_META[nextLayer].label}` : undefined}
                nextTopic={!nextLayer && nextTopic && !embed ? { href: `/learn/${category}/${nextTopic.slug}`, title: nextTopic.title } : undefined}
              />
              {!nextLayer && !embed && (
                <Link href={`/learn/${category}`} className="text-center text-sm font-semibold text-ink-soft underline">
                  Back to the roadmap
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>

      {!embed && <TopicTour />}

      <InSlot node={embed ? null : sidebar}>
        <LayerSteps layers={states} active={active} upNext={nextLayer} onPick={go} />
        <StageList cat={cat} current={meta} progress={progress} />
      </InSlot>
    </StoryEndSlot.Provider>
    </PanelSlot.Provider>
    </MotionConfig>
  );
}
