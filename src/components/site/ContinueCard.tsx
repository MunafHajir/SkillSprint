"use client";

import Link from "next/link";
import { getCategory } from "@/content/categories";
import { isTopicBuilt } from "@/content/registry";
import { recommendedTopic } from "@/lib/progress/derive";
import { useHydrated, useProgress } from "@/lib/progress/store";

export function ContinueCard() {
  const progress = useProgress();
  const hydrated = useHydrated();
  const cat = getCategory("system-design")!;
  const next = recommendedTopic(cat, progress, (t) => isTopicBuilt(cat.slug, t));
  const started = hydrated && Object.keys(progress.layers).length > 0;
  const href = next ? `/learn/${cat.slug}/${next.slug}` : `/learn/${cat.slug}`;
  return (
    <Link href={href} className="rounded-full bg-ink px-7 py-3.5 text-base font-semibold text-white shadow-lg hover:bg-ink/90">
      {started && next ? `Continue: ${next.title} →` : "Start with System Design →"}
    </Link>
  );
}
