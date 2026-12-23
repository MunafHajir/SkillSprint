"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { categories } from "@/content/categories";
import { allLayers, layerXp, levelInfo, streakInfo } from "@/lib/progress/derive";
import { useHydrated, useProgress } from "@/lib/progress/store";

export function useStats() {
  const progress = useProgress();
  return useMemo(() => {
    const layers = allLayers(categories);
    const xp = layers.reduce((sum, l) => sum + layerXp(l.type, progress.layers[l.key]), 0);
    return { xp, level: levelInfo(xp), streak: streakInfo(progress) };
  }, [progress]);
}

export function Header() {
  const path = usePathname();
  const hydrated = useHydrated();
  const { level, streak } = useStats();
  const link = (href: string, label: string) => {
    const on = path === href || (href !== "/" && path.startsWith(href));
    return (
      <Link href={href} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${on ? "bg-ink text-white" : "text-ink-soft hover:text-ink"}`}>
        {label}
      </Link>
    );
  };
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3 sm:px-6">
        <Link href="/" className="mr-2 flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-sm text-white">⚡</span>
          SkillSprint
        </Link>
        {link("/learn/system-design", "Learn")}
        {link("/dashboard", "Dashboard")}
        {hydrated && (
          <div className="ml-auto flex items-center gap-2 text-sm font-bold">
            <span
              title={streak.learnedToday ? "You learned today" : "Complete a layer today to keep your streak"}
              className={`rounded-full px-3 py-1 ${streak.current ? "bg-skill-soft text-[#9a5b00]" : "bg-line/60 text-ink-soft"}`}
            >
              🔥 {streak.current}
            </span>
            <span className="rounded-full bg-concept-soft px-3 py-1 text-concept">Lv {level.level}</span>
          </div>
        )}
      </div>
    </header>
  );
}
