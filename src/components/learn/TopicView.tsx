"use client";

import Link from "next/link";
import { useState } from "react";
import { getCategory } from "@/content/categories";
import { topicContent } from "@/content/registry";
import { LAYER_META, LAYER_ORDER, type LayerType } from "@/content/types";
import { bestScore } from "@/lib/progress/derive";
import { layerKey, useHydrated, useProgress } from "@/lib/progress/store";
import { Check } from "./Check";
import { CompleteBar } from "./CompleteBar";
import { layerStyles } from "./layerStyles";
import { SkillLab } from "./SkillLab";

const LAYER_BLURB: Record<LayerType, string> = {
  knowledge: "Read the explanation.",
  concept: "Watch it happen and play with it.",
  skill: "Do it yourself on your machine.",
};

export function TopicView({ category, topic, embed = false }: { category: string; topic: string; embed?: boolean }) {
  const cat = getCategory(category)!;
  const meta = cat.topics.find((t) => t.slug === topic)!;
  const content = topicContent[`${category}/${topic}`];
  const layers = LAYER_ORDER.filter((l) => meta.layers.includes(l) && content?.[l]);
  const progress = useProgress();
  const hydrated = useHydrated();
  const [picked, setPicked] = useState<LayerType | null>(null);

  // default tab: first layer not completed yet
  const firstOpen = layers.find((l) => !progress.layers[layerKey(category, topic, l)]?.completedAt) ?? layers[0];
  const active = picked ?? (hydrated ? firstOpen : layers[0]);
  const layer = content[active]!;
  const key = layerKey(category, topic, active);
  const idx = layers.indexOf(active);
  const next = layers[idx + 1];

  const topicIndex = cat.topics.indexOf(meta);
  const go = (l: LayerType) => {
    setPicked(l);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={embed ? "p-4" : ""}>
      {!embed && (
        <nav className="mb-4 text-sm text-ink-soft">
          <Link href={`/learn/${category}`} className="hover:underline">
            {cat.emoji} {cat.title}
          </Link>{" "}
          / Stage {meta.stage}
        </nav>
      )}
      <p className="text-sm font-semibold text-ink-soft">Topic {topicIndex + 1}</p>
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{meta.title}</h1>
      <p className="mt-2 text-lg text-ink-soft">{meta.summary}</p>

      {/* layer tabs */}
      <div className="mt-6 grid gap-2 sm:grid-cols-3" role="tablist">
        {layers.map((l) => {
          const rec = progress.layers[layerKey(category, topic, l)];
          const done = hydrated && !!rec?.completedAt;
          const best = hydrated ? bestScore(rec) : undefined;
          const s = layerStyles[l];
          const on = l === active;
          return (
            <button
              key={l}
              role="tab"
              aria-selected={on}
              onClick={() => go(l)}
              className={`rounded-2xl border-2 p-3 text-left transition-colors ${on ? `${s.border} ${s.soft}` : "border-line bg-card hover:border-ink-soft/40"}`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-bold ${s.text}`}>
                  {s.icon} {LAYER_META[l].label}
                </span>
                {done ? (
                  <span className="rounded-full bg-good px-2 py-0.5 text-xs font-bold text-white">✓ done</span>
                ) : (
                  <span className="text-xs text-ink-soft">{LAYER_META[l].baseXp} XP</span>
                )}
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                {LAYER_BLURB[l]}
                {best !== undefined && ` · check ${best}%`}
              </p>
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-6" key={active}>
        {layer.type === "knowledge" && (
          <article className="prose-ss rounded-3xl border border-line bg-card p-6 sm:p-8">
            <layer.Content />
          </article>
        )}
        {layer.type === "concept" && <layer.Scene />}
        {layer.type === "skill" && <SkillLab layer={layer} />}

        <Check layerKey={key} type={active} questions={layer.check} />
        <CompleteBar
          layerKey={key}
          type={active}
          onNext={next ? () => go(next) : undefined}
          nextLabel={next ? `Next: ${LAYER_META[next].label}` : undefined}
        />
        {!next && !embed && (
          <div className="text-center">
            <Link href={`/learn/${category}`} className="font-semibold text-ink underline">
              Back to the roadmap
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
