"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArchScene, frameDuration } from "@/components/case-study/ArchScene";
import type { SceneFrame, SceneNode } from "@/content/case-studies/types";
import { rateOf, useSpeed } from "@/lib/speed";
import { Metric } from "./Controls";
import { StoryPlayer, type StoryStep } from "./StoryPlayer";

export type DesignStep = StoryStep & { frame: SceneFrame };
export type KeyNumber = { label: string; value: string; tone?: "good" | "bad" | "warn" };

/**
 * A guided walkthrough of a reference design (used by the Stage 7 design problems):
 * each step plays one architecture scene on a loop, with a caption and key numbers.
 */
export function DesignWalkthrough({
  nodes,
  links,
  steps,
  numbers,
}: {
  nodes: SceneNode[];
  links: [string, string][];
  steps: DesignStep[];
  numbers: KeyNumber[];
}) {
  const [step, setStep] = useState(0);
  const [loop, setLoop] = useState(0);
  const frame = steps[step].frame;
  const rate = rateOf(useSpeed());

  // replay the current step's scene, holding the end state for 4 s so it can be read
  useEffect(() => {
    const id = window.setInterval(() => setLoop((n) => n + 1), frameDuration(frame) / rate + 4000);
    return () => window.clearInterval(id);
  }, [frame, rate]);

  const goTo = (i: number) => {
    setStep(Math.max(0, Math.min(steps.length - 1, i)));
    setLoop(0);
  };

  const metrics: ReactNode = (
    <div className="grid grid-cols-2 gap-2">
      {numbers.map((n) => (
        <Metric key={n.label} label={n.label} value={n.value} tone={n.tone} />
      ))}
    </div>
  );

  return (
    <StoryPlayer
      steps={steps}
      step={step}
      onStep={goTo}
      stage={<ArchScene nodes={nodes} links={links} frame={frame} playKey={`${step}-${loop}`} />}
      metrics={metrics}
    />
  );
}
