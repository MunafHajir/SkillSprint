"use client";

import { useMemo } from "react";
import { categories } from "@/content/categories";
import { allLayers, layerXp, levelInfo, streakInfo } from "@/lib/progress/derive";
import { useProgress } from "@/lib/progress/store";

export function useStats() {
  const progress = useProgress();
  return useMemo(() => {
    const layers = allLayers(categories);
    const xp = layers.reduce((sum, l) => sum + layerXp(l.type, progress.layers[l.key]), 0);
    return { xp, level: levelInfo(xp), streak: streakInfo(progress) };
  }, [progress]);
}
