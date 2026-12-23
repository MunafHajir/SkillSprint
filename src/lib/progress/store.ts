"use client";

import { useSyncExternalStore } from "react";
import type { LayerType } from "@/content/types";

/**
 * Raw progress facts. Everything else (XP, streak, growth, badges) is derived
 * in ./derive.ts so the stored format stays small and portable (export/import, LMS).
 */
export type Attempt = { at: string; score: number };

export type LayerRecord = {
  /** ISO timestamp of the manual "Mark complete" click */
  completedAt?: string;
  /** every check attempt; best score is derived */
  attempts: Attempt[];
};

export type ProgressData = {
  version: 1;
  /** key: `${category}/${topic}/${layer}` */
  layers: Record<string, LayerRecord>;
};

export const layerKey = (category: string, topic: string, layer: LayerType) =>
  `${category}/${topic}/${layer}`;

export const emptyProgress = (): ProgressData => ({ version: 1, layers: {} });

/** The one seam to swap later for a server or the LMS. */
export interface ProgressStore {
  get(): ProgressData;
  set(next: ProgressData): void;
  subscribe(listener: () => void): () => void;
}

const STORAGE_KEY = "skillsprint:progress:v1";

function isProgressData(value: unknown): value is ProgressData {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<ProgressData>;
  return v.version === 1 && !!v.layers && typeof v.layers === "object";
}

function createLocalStore(): ProgressStore {
  const listeners = new Set<() => void>();
  let cache: ProgressData | null = null;

  const read = (): ProgressData => {
    if (cache) return cache;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      cache = isProgressData(parsed) ? parsed : emptyProgress();
    } catch {
      cache = emptyProgress();
    }
    return cache;
  };

  const emit = () => listeners.forEach((l) => l());

  if (typeof window !== "undefined") {
    // keep tabs in sync
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        cache = null;
        emit();
      }
    });
  }

  return {
    get: read,
    set(next) {
      cache = next;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage full or blocked: keep in memory */
      }
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

let store: ProgressStore | null = null;
function getStore(): ProgressStore {
  if (!store) store = createLocalStore();
  return store;
}

const SERVER_SNAPSHOT = emptyProgress();

export function useProgress(): ProgressData {
  return useSyncExternalStore(
    (l) => getStore().subscribe(l),
    () => getStore().get(),
    () => SERVER_SNAPSHOT,
  );
}

/** True once the browser store is readable (avoids flashing "0 progress" during hydration). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

function update(key: string, fn: (rec: LayerRecord) => LayerRecord) {
  const s = getStore();
  const current = s.get();
  const rec = current.layers[key] ?? { attempts: [] };
  s.set({ ...current, layers: { ...current.layers, [key]: fn(rec) } });
}

export const progressActions = {
  complete(key: string) {
    update(key, (r) => (r.completedAt ? r : { ...r, completedAt: new Date().toISOString() }));
  },
  uncomplete(key: string) {
    update(key, (r) => ({ attempts: r.attempts }));
  },
  recordAttempt(key: string, score: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    update(key, (r) => ({ ...r, attempts: [...r.attempts, { at: new Date().toISOString(), score: clamped }] }));
  },
  exportJson(): string {
    return JSON.stringify(getStore().get(), null, 2);
  },
  /** Throws if the file is not a SkillSprint progress export. */
  importJson(text: string) {
    const parsed: unknown = JSON.parse(text);
    if (!isProgressData(parsed)) throw new Error("This file is not a SkillSprint progress export.");
    getStore().set(parsed);
  },
  reset() {
    getStore().set(emptyProgress());
  },
};
