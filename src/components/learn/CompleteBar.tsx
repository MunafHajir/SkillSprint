"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { categories } from "@/content/categories";
import { LAYER_META, type LayerType } from "@/content/types";
import { badges, layerXp } from "@/lib/progress/derive";
import { progressActions, useProgress } from "@/lib/progress/store";

const CONFETTI = ["#2f6fea", "#c2389a", "#c77700", "#1f9d63", "#ff9f43"];

/** Counts up from 0 to `to` (instantly when reduced motion is on). */
function useCountUp(to: number, run: boolean, reduced: boolean) {
  const [n, setN] = useState(run && !reduced ? 0 : to);
  useEffect(() => {
    if (!run || reduced) {
      setN(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, run, reduced]);
  return n;
}

function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.2;
        const r = 70 + (i % 4) * 22;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7 - 30, c: CONFETTI[i % CONFETTI.length], rot: (i * 47) % 360, round: i % 2 === 0 };
      }),
    [],
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className={`absolute block h-2 w-2 ${b.round ? "rounded-full" : "rounded-[2px]"}`}
          style={{ background: b.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: b.x, y: b.y + 40, opacity: 0, rotate: b.rot, scale: 1 }}
          transition={{ duration: 1.1, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

export function CompleteBar({
  layerKey,
  type,
  emphasis = true,
  doneCount,
  total,
  onNext,
  nextLabel,
  nextTopic,
  noun = "topic",
}: {
  layerKey: string;
  type: LayerType;
  /** false while the learner is still mid-way (Visualize before the last story step): show a quieter button */
  emphasis?: boolean;
  /** layers of this topic done, including this one once complete */
  doneCount: number;
  total: number;
  onNext?: () => void;
  nextLabel?: string;
  nextTopic?: { href: string; title: string };
  /** what the parts belong to, e.g. "topic" or "case study" */
  noun?: string;
}) {
  const progress = useProgress();
  const reduced = !!useReducedMotion();
  const rec = progress.layers[layerKey];
  const done = !!rec?.completedAt;
  const xp = layerXp(type, rec);
  // badges earned before the click, so we can show what this click unlocked
  const [before, setBefore] = useState<Set<string> | null>(null);
  const shown = useCountUp(xp, before !== null, reduced);

  const unlocked = useMemo(() => {
    if (!before || !done) return [];
    return badges(categories, progress).filter((b) => b.earned && !before.has(b.id));
  }, [before, done, progress]);

  const complete = () => {
    setBefore(new Set(badges(categories, progress).filter((b) => b.earned).map((b) => b.id)));
    progressActions.complete(layerKey);
  };

  if (!done) {
    return emphasis ? (
      <motion.button
        key="strong"
        initial={reduced ? false : { scale: 0.96 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 18 }}
        onClick={complete}
        className="flex h-12 items-center justify-center gap-2 rounded-full bg-good text-[15px] font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
      >
        <span aria-hidden>✓</span> Mark {LAYER_META[type].label} complete · +{LAYER_META[type].baseXp} XP
      </motion.button>
    ) : (
      <div className="flex flex-col gap-1.5">
        <button
          key="quiet"
          onClick={complete}
          className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-good/60 bg-card text-sm font-bold text-[#17784b] hover:border-good"
        >
          <span aria-hidden>✓</span> Mark complete · +{LAYER_META[type].baseXp} XP
        </button>
        <p className="text-center text-xs text-ink-soft">Finish the story first, or mark it complete any time.</p>
      </div>
    );
  }

  const celebrating = before !== null;
  const topicDone = doneCount >= total;

  return (
    <motion.div
      initial={celebrating && !reduced ? { scale: 0.94, opacity: 0.6 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 22 }}
      className="relative rounded-2xl border-2 border-good bg-good/10 p-4"
    >
      {celebrating && !reduced && <Confetti />}
      <p className="text-base font-extrabold text-[#17784b]" aria-live="polite">
        {topicDone ? `${noun.charAt(0).toUpperCase()}${noun.slice(1)} complete!` : `${LAYER_META[type].label} complete!`}{" "}
        <span className="tabular-nums">+{shown} XP</span>
      </p>
      <p className="mt-0.5 text-sm text-ink">
        {total > 1 ? `${doneCount} of ${total} parts of this ${noun} done` : "Saved to your progress"}
        {celebrating && " · streak kept"}
      </p>
      {!celebrating && <p className="mt-0.5 text-xs text-ink-soft">A better check score raises the XP (up to +50%).</p>}

      <AnimatePresence>
        {unlocked.map((b) => (
          <motion.p
            key={b.id}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mt-3 flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm font-bold shadow-sm"
          >
            <span className="text-xl" aria-hidden>
              {b.icon}
            </span>
            Badge unlocked: {b.title}
          </motion.p>
        ))}
      </AnimatePresence>

      <div className="mt-3 flex items-center gap-3">
        {onNext ? (
          <button onClick={onNext} className="h-11 flex-1 rounded-full bg-good px-4 text-sm font-bold text-white">
            {nextLabel ?? "Next"} →
          </button>
        ) : nextTopic ? (
          <Link href={nextTopic.href} className="flex h-11 flex-1 items-center justify-center rounded-full bg-good px-4 text-sm font-bold text-white">
            Next topic: {nextTopic.title} →
          </Link>
        ) : null}
        <button
          onClick={() => {
            setBefore(null);
            progressActions.uncomplete(layerKey);
          }}
          className="text-sm text-ink-soft underline"
        >
          Undo
        </button>
      </div>
    </motion.div>
  );
}
