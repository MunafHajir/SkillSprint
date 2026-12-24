"use client";

import { useState } from "react";
import type { SkillLayer } from "@/content/types";
import { InSlot, usePanelSlot } from "@/components/shell/slots";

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
  const panel = usePanelSlot();
  const [done, setDone] = useState<boolean[]>(() => layer.steps.map(() => false));
  const count = done.filter(Boolean).length;
  const total = layer.steps.length;

  const summary = (
    <section aria-label="Lab overview" className="flex flex-col gap-2.5 rounded-2xl border-2 border-skill/50 bg-card p-4">
      <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-skill">Your lab</p>
      <p className="text-[15px] leading-relaxed text-ink-soft">{layer.intro}</p>
      <div className="mt-1 flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-[#efeae1]"
          role="progressbar"
          aria-label="Lab steps ticked off"
          aria-valuenow={count}
          aria-valuemin={0}
          aria-valuemax={total}
        >
          <div className="h-full rounded-full bg-skill transition-[width] duration-500" style={{ width: `${(count / total) * 100}%` }} />
        </div>
        <span className="text-sm font-bold text-skill">
          {count}/{total}
        </span>
      </div>
      <p className="text-xs text-ink-soft">Tick each step off as you run it. Then answer the check from what you saw.</p>
    </section>
  );

  return (
    <div className="rounded-3xl border border-line bg-card p-5 sm:p-6">
      {panel ? <InSlot node={panel}>{summary}</InSlot> : <div className="mb-5">{summary}</div>}
      <ol className="space-y-6">
        {layer.steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <button
              onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
              aria-label={`Mark step ${i + 1} done`}
              aria-pressed={done[i]}
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors ${
                done[i] ? "border-skill bg-skill text-white" : "border-skill/50 text-skill hover:bg-skill-soft"
              }`}
            >
              {done[i] ? "✓" : i + 1}
            </button>
            <div className={`min-w-0 flex-1 transition-opacity ${done[i] ? "opacity-60" : ""}`}>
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
