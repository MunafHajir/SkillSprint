"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { LAYER_META, type LayerType } from "@/content/types";
import { layerXp } from "@/lib/progress/derive";
import { progressActions, useProgress } from "@/lib/progress/store";
import { layerStyles } from "./layerStyles";

export function CompleteBar({
  layerKey,
  type,
  onNext,
  nextLabel,
}: {
  layerKey: string;
  type: LayerType;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const progress = useProgress();
  const rec = progress.layers[layerKey];
  const done = !!rec?.completedAt;
  const st = layerStyles[type];
  const [burst, setBurst] = useState<number | null>(null);

  const complete = () => {
    progressActions.complete(layerKey);
    const xp = layerXp(type, { attempts: rec?.attempts ?? [], completedAt: "now" });
    setBurst(xp);
    setTimeout(() => setBurst(null), 1600);
  };

  return (
    <div className={`relative flex flex-wrap items-center gap-3 rounded-3xl border-2 p-5 ${done ? "border-good bg-good/5" : `${st.border} ${st.soft}`}`}>
      <div className="mr-auto">
        {done ? (
          <>
            <p className="font-bold text-good">✓ {LAYER_META[type].label} layer complete</p>
            <p className="text-sm text-ink-soft">
              Earned {layerXp(type, rec)} XP. A better check score raises it (up to +50%).
            </p>
          </>
        ) : (
          <>
            <p className="font-bold">Done with this layer?</p>
            <p className="text-sm text-ink-soft">
              Mark it complete for {LAYER_META[type].baseXp} XP, plus a bonus of up to 50% from your check score.
            </p>
          </>
        )}
      </div>
      {done ? (
        <>
          <button onClick={() => progressActions.uncomplete(layerKey)} className="text-sm text-ink-soft underline">
            Undo
          </button>
          {onNext && (
            <button onClick={onNext} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white">
              {nextLabel ?? "Next"} →
            </button>
          )}
        </>
      ) : (
        <button onClick={complete} className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white ${st.bg}`}>
          Mark complete
        </button>
      )}

      <AnimatePresence>
        {burst !== null && (
          <motion.div
            initial={{ opacity: 0, y: 0, scale: 0.8 }}
            animate={{ opacity: 1, y: -36, scale: 1 }}
            exit={{ opacity: 0, y: -56 }}
            className="pointer-events-none absolute right-6 top-0 rounded-full bg-good px-3 py-1 text-sm font-bold text-white shadow"
          >
            +{burst} XP
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
