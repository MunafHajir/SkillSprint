"use client";

import { useSyncExternalStore } from "react";

/**
 * One animation speed for the whole app, remembered on this device.
 * The rate multiplies elapsed time in every scene clock: 1 = the original pace.
 */
export type Speed = "slow" | "normal" | "fast";

export const SPEEDS: { id: Speed; label: string; rate: number }[] = [
  { id: "slow", label: "🐢 Slow", rate: 0.4 },
  { id: "normal", label: "Normal", rate: 0.67 },
  { id: "fast", label: "Fast", rate: 1 },
];

const KEY = "skillsprint:speed:v1";
const listeners = new Set<() => void>();
let current: Speed | null = null;

function read(): Speed {
  if (current) return current;
  try {
    const v = localStorage.getItem(KEY);
    current = v === "slow" || v === "fast" ? v : "normal";
  } catch {
    current = "normal";
  }
  return current;
}

export function setSpeed(s: Speed) {
  current = s;
  try {
    localStorage.setItem(KEY, s);
  } catch {
    /* storage blocked: the choice still applies until reload */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useSpeed(): Speed {
  return useSyncExternalStore(subscribe, read, () => "normal");
}

export const rateOf = (s: Speed) => SPEEDS.find((x) => x.id === s)!.rate;

/** Current rate for code outside React render (animation loops). */
export const currentRate = () => rateOf(read());
