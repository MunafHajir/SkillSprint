"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { InSlot, usePanelSlot, useStoryEnd } from "@/components/shell/slots";
import { CloseIcon, ExpandIcon } from "@/components/shell/icons";
import { SpeedControl } from "./SpeedControl";

export type StoryStep = {
  title: string;
  caption: ReactNode;
};

const label = "text-[11px] font-extrabold uppercase tracking-[0.08em] text-concept";

/**
 * Generic guided story used by every Concept layer: the scene (stage) plus
 * numbered steps with Back/Next, a caption per step, settings and metrics.
 * Inside a topic page the steps, settings and metrics go to the right-hand
 * panel so the scene can use the full stage; elsewhere they render below it.
 */
export function StoryPlayer({
  steps,
  step,
  onStep,
  stage,
  settings,
  metrics,
}: {
  steps: StoryStep[];
  step: number;
  onStep: (i: number) => void;
  stage: ReactNode;
  settings?: ReactNode;
  metrics?: ReactNode;
}) {
  const panel = usePanelSlot();
  const s = steps[step];
  const last = step === steps.length - 1;
  const stageRef = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const reportEnd = useStoryEnd();

  useEffect(() => {
    reportEnd?.(last);
  }, [last, reportEnd]);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current?.requestFullscreen?.();
  };

  const stageBox = (
    <div>
      <div ref={stageRef} className="stage-box relative overflow-hidden rounded-3xl border border-line bg-[#fdfbf7] shadow-sm">
        {stage}
        {full && (
          <button
            type="button"
            onClick={toggleFull}
            aria-label="Exit full screen"
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-ink shadow-sm"
          >
            <CloseIcon />
          </button>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <SpeedControl />
        <button
          type="button"
          onClick={toggleFull}
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-soft hover:bg-card hover:text-ink"
        >
          <ExpandIcon width={16} height={16} />
          Full screen
        </button>
      </div>
    </div>
  );

  const story = (
    <section aria-label="Story" className="flex flex-col gap-3 rounded-2xl border-2 border-concept/50 bg-card p-4 shadow-[0_4px_16px_-6px_rgba(194,56,154,.35)]">
      <div className="flex items-center gap-1.5">
        {steps.map((st, i) => (
          <button
            key={st.title}
            onClick={() => onStep(i)}
            aria-label={`Step ${i + 1}: ${st.title}`}
            aria-current={i === step ? "step" : undefined}
            className="flex h-6 items-center"
          >
            <span
              className={`block h-2 rounded-full transition-all ${
                i === step ? "w-6 bg-concept" : i < step ? "w-2 bg-concept/45" : "w-2 bg-line"
              }`}
            />
          </button>
        ))}
        <span className="ml-auto text-xs font-semibold text-ink-soft">
          Step {step + 1} of {steps.length}
        </span>
      </div>
      <div className="min-h-[120px]" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <h2 className="text-lg font-extrabold leading-snug">{s.title}</h2>
            <div className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">{s.caption}</div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onStep(step - 1)}
          disabled={step === 0}
          className="h-11 flex-1 rounded-full border border-line bg-card text-sm font-semibold disabled:opacity-40"
        >
          ← Back
        </button>
        {last ? (
          <span className="flex h-11 flex-[2] items-center justify-center rounded-full bg-concept-soft text-sm font-bold text-concept">
            {settings ? "Now try the settings ↓" : "Story complete ✓"}
          </span>
        ) : (
          <button onClick={() => onStep(step + 1)} className="h-11 flex-[2] rounded-full bg-concept text-sm font-bold text-white">
            Next →
          </button>
        )}
      </div>
    </section>
  );

  const controls = (
    <>
      {settings && (
        <section aria-label="Settings" className="rounded-2xl border border-line bg-card p-4">
          <p className={`${label} mb-3`}>Try it</p>
          <div className="space-y-4">{settings}</div>
        </section>
      )}
      {metrics && (
        <section aria-label="What's happening" className="rounded-2xl border border-line bg-card p-4">
          <p className={`${label} mb-3`}>What&apos;s happening</p>
          {metrics}
        </section>
      )}
    </>
  );

  if (panel) {
    return (
      <>
        {stageBox}
        <InSlot node={panel}>
          {story}
          {controls}
        </InSlot>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {stageBox}
      <div className="space-y-4">
        {story}
        {controls}
      </div>
    </div>
  );
}
