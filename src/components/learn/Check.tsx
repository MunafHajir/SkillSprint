"use client";

import { useState } from "react";
import { LAYER_META, type LayerType, type Question } from "@/content/types";
import { bestScore } from "@/lib/progress/derive";
import { progressActions, useProgress } from "@/lib/progress/store";
import { layerStyles } from "./layerStyles";

const TITLES: Record<LayerType, { title: string; hint: string }> = {
  knowledge: { title: "Quick check", hint: "A few questions on what you just read." },
  concept: { title: "Predict what happens", hint: "Use what you saw in the scene to predict the outcome." },
  skill: { title: "What did you observe?", hint: "Answer from what actually happened on your machine." },
};

export function Check({ layerKey, type, questions }: { layerKey: string; type: LayerType; questions: Question[] }) {
  const progress = useProgress();
  const rec = progress.layers[layerKey];
  const best = bestScore(rec);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const st = layerStyles[type];

  const correct = answers.filter((a, i) => a === questions[i].answer).length;
  const score = Math.round((correct / questions.length) * 100);
  const allAnswered = answers.every((a) => a !== null);

  const submit = () => {
    setSubmitted(true);
    progressActions.recordAttempt(layerKey, score);
  };
  const retake = () => {
    setAnswers(questions.map(() => null));
    setSubmitted(false);
  };

  return (
    <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className={`text-lg font-bold ${st.text}`}>
            {TITLES[type].title} <span className="text-sm font-medium text-ink-soft">· {LAYER_META[type].label} check</span>
          </h3>
          <p className="text-sm text-ink-soft">{TITLES[type].hint} Counts toward your {LAYER_META[type].label} growth.</p>
        </div>
        {best !== undefined && (
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${st.soft} ${st.text}`}>Best: {best}%</span>
        )}
      </div>

      <ol className="mt-5 space-y-6">
        {questions.map((q, qi) => (
          <li key={q.id}>
            <p className="font-semibold">
              {qi + 1}. {q.prompt}
            </p>
            <div className="mt-2 grid gap-2">
              {q.options.map((opt, oi) => {
                const chosen = answers[qi] === oi;
                const isRight = oi === q.answer;
                let cls = "border-line hover:border-ink-soft/50";
                if (chosen && !submitted) cls = `${st.border} ${st.soft}`;
                if (submitted && isRight) cls = "border-good bg-good/10";
                if (submitted && chosen && !isRight) cls = "border-bad bg-bad/10";
                return (
                  <button
                    key={oi}
                    disabled={submitted}
                    onClick={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                    className={`rounded-2xl border-2 px-4 py-2.5 text-left text-sm transition-colors ${cls}`}
                  >
                    {opt}
                    {submitted && isRight && <span className="ml-2 font-bold text-good">✓</span>}
                    {submitted && chosen && !isRight && <span className="ml-2 font-bold text-bad">✕</span>}
                  </button>
                );
              })}
            </div>
            {submitted && <p className="mt-2 text-sm text-ink-soft">💡 {q.explain}</p>}
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!submitted ? (
          <button
            onClick={submit}
            disabled={!allAnswered}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40 ${st.bg}`}
          >
            Check my answers
          </button>
        ) : (
          <>
            <span className="text-lg font-bold">
              {score}% <span className="text-sm font-medium text-ink-soft">({correct}/{questions.length} right)</span>
            </span>
            <button onClick={retake} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">
              Retake
            </button>
          </>
        )}
      </div>
    </section>
  );
}
