"use client";

import { useState } from "react";
import type { SkillLayer } from "@/content/types";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        });
      }}
      className="absolute right-2 top-2 rounded-lg bg-white/15 px-2 py-1 text-xs font-semibold text-white hover:bg-white/25"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function SkillLab({ layer }: { layer: SkillLayer }) {
  const [done, setDone] = useState<boolean[]>(() => layer.steps.map(() => false));
  const count = done.filter(Boolean).length;
  return (
    <div className="rounded-3xl border border-line bg-card p-5 sm:p-6">
      <p className="leading-relaxed">{layer.intro}</p>
      <p className="mt-2 text-sm font-semibold text-skill">
        {count}/{layer.steps.length} steps ticked off
      </p>
      <ol className="mt-5 space-y-5">
        {layer.steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <button
              onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
              aria-label={`Mark step ${i + 1} done`}
              aria-pressed={done[i]}
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                done[i] ? "border-skill bg-skill text-white" : "border-skill/50 text-skill"
              }`}
            >
              {done[i] ? "✓" : i + 1}
            </button>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{s.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{s.body}</p>
              {s.code && (
                <div className="relative mt-2">
                  <pre className="overflow-x-auto rounded-2xl bg-ink p-4 pr-16 font-mono text-[13px] leading-relaxed text-[#f4f1ea]">
                    <code>{s.code}</code>
                  </pre>
                  <CopyButton text={s.code} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
