"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentRate } from "@/lib/speed";

/**
 * Calls `onTick(dt)` every animation frame. dt is clamped to 100 ms so a hidden tab doesn't jump,
 * then scaled by the app-wide animation speed (Slow / Normal / Fast).
 */
export function useTicker(onTick: (dt: number) => void) {
  const cb = useRef(onTick);
  useEffect(() => {
    cb.current = onTick;
  });
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      cb.current(dt * currentRate());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}

/**
 * Plays a scripted run on a loop. `build(seed)` returns a run with its `total` length in ms;
 * after `total + pauseMs` a new run is built with the next seed. Keep `build` stable (useCallback)
 * and call `restart()` when the settings change.
 */
export function useLoopRun<R extends { total: number }>(build: (seed: number) => R, pauseMs = 2200) {
  const [clock, setClock] = useState({ t: 0, seed: 1 });
  const run = useMemo(() => build(clock.seed), [build, clock.seed]);
  const cycle = useRef(Infinity);
  useEffect(() => {
    cycle.current = run.total + pauseMs;
  });
  useTicker((dt) => setClock((c) => (c.t + dt > cycle.current ? { t: 0, seed: c.seed + 1 } : { t: c.t + dt, seed: c.seed })));
  const restart = useCallback(() => setClock((c) => ({ t: 0, seed: c.seed + 1 })), []);
  return { run, t: clock.t, restart };
}
