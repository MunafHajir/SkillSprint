"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

export type StoryStep = {
  title: string;
  caption: ReactNode;
};

/**
 * Generic guided story: numbered steps with Back/Next, a caption per step,
 * a stage (the scene) and an optional settings panel. Reused by every Concept layer.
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
  const s = steps[step];
  const last = step === steps.length - 1;
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-card shadow-sm">
      {/* step dots */}
      <div className="flex items-center gap-2 border-b border-line px-5 py-3">
        {steps.map((st, i) => (
          <button
            key={st.title}
            onClick={() => onStep(i)}
            aria-label={`Step ${i + 1}: ${st.title}`}
            aria-current={i === step ? "step" : undefined}
            className={`h-2.5 rounded-full transition-all ${
              i === step ? "w-8 bg-concept" : i < step ? "w-2.5 bg-concept/50" : "w-2.5 bg-line"
            }`}
          />
        ))}
        <span className="ml-auto text-xs font-medium text-ink-soft">
          Step {step + 1} of {steps.length}
        </span>
      </div>

      <div className="relative bg-[#fdfbf7]">{stage}</div>

      <div className="grid gap-4 border-t border-line p-5 md:grid-cols-[1fr_auto]">
        <div className="min-h-[96px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <h3 className="text-lg font-bold">{s.title}</h3>
              <div className="mt-1 leading-relaxed text-ink-soft">{s.caption}</div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex items-start gap-2 md:justify-end">
          <button
            onClick={() => onStep(step - 1)}
            disabled={step === 0}
            className="rounded-full border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            ← Back
          </button>
          <button
            onClick={() => onStep(step + 1)}
            disabled={last}
            className="rounded-full bg-concept px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      </div>

      {(settings || metrics) && (
        <div className="grid gap-5 border-t border-line bg-concept-soft/40 p-5 md:grid-cols-2">
          {settings && (
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-concept">Try it: settings</p>
              <div className="space-y-4">{settings}</div>
            </div>
          )}
          {metrics && (
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-concept">What&apos;s happening</p>
              {metrics}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
