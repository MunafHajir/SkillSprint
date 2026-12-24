"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LAYER_META, LAYER_ORDER } from "@/content/types";
import { layerStyles } from "./layerStyles";
import { PART_HINT } from "./TopicNav";

const SEEN_KEY = "skillsprint:tour:v1";
const OPEN_EVENT = "skillsprint:tour";

/** Ask an open topic page to replay the walkthrough. */
export const openTour = () => window.dispatchEvent(new Event(OPEN_EVENT));

type Step = { target?: string; title: string; body: ReactNode };

const STEPS: Step[] = [
  {
    title: "How every topic works",
    body: (
      <>
        <p>Each topic has up to 3 parts. Do them in order and the idea really sticks.</p>
        <ol className="mt-3 space-y-2">
          {LAYER_ORDER.map((l, i) => (
            <li key={l} className="flex items-center gap-2.5">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${layerStyles[l].bg}`}>
                {i + 1}
              </span>
              <span>
                <b className="text-ink">{LAYER_META[l].label}</b> · {PART_HINT[l]}
              </span>
            </li>
          ))}
        </ol>
      </>
    ),
  },
  {
    target: "parts",
    title: "This topic's parts",
    body: "Click any part to switch to it. The one marked Up next is where to go when you finish the current one.",
  },
  {
    target: "stage",
    title: "This is where you learn",
    body: "Understand shows a short article. Visualize plays an animated scene. Practice gives you a lab to run on your own computer.",
  },
  {
    target: "panel",
    title: "Explanation and controls",
    body: "In Visualize, press Next to step through the story, then move the settings and watch what changes in the scene.",
  },
  {
    target: "check",
    title: "Test yourself, then mark it complete",
    body: "A quick check shows what stuck. Marking a part complete earns XP, keeps your streak going and grows your scores on the Dashboard.",
  },
];

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 8;
const CARD_W = 340;

/** The on-screen elements for a tour target (the sidebar copy is hidden on phones). */
function findTargets(name: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

/** Bounding box of all targets, padded and clipped to the viewport. */
function measure(els: HTMLElement[]): Rect {
  const rs = els.map((el) => el.getBoundingClientRect());
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const top = Math.max(Math.min(...rs.map((r) => r.top)) - PAD, 8);
  const left = Math.max(Math.min(...rs.map((r) => r.left)) - PAD, 8);
  const bottom = Math.min(Math.max(...rs.map((r) => r.bottom)) + PAD, vh - 8);
  const right = Math.min(Math.max(...rs.map((r) => r.right)) + PAD, vw - 8);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

function placeCard(rect: Rect | null, cardH: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_W, vw - 32);
  const clampTop = (t: number) => Math.min(Math.max(t, 16), vh - cardH - 16);
  const clampLeft = (l: number) => Math.min(Math.max(l, 16), vw - w - 16);
  if (!rect) return { top: (vh - cardH) / 2, left: (vw - w) / 2, w };
  const gap = 16;
  if (rect.left + rect.width + gap + w <= vw - 16) return { top: clampTop(rect.top), left: rect.left + rect.width + gap, w };
  if (rect.left - gap - w >= 16) return { top: clampTop(rect.top), left: rect.left - gap - w, w };
  if (rect.top + rect.height + gap + cardH <= vh - 16) return { top: rect.top + rect.height + gap, left: clampLeft(rect.left), w };
  if (rect.top - gap - cardH >= 16) return { top: rect.top - gap - cardH, left: clampLeft(rect.left), w };
  return { top: vh - cardH - 16, left: (vw - w) / 2, w };
}

/** First-visit walkthrough of the topic page. Replay with openTour(). */
export function TopicTour() {
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(240);
  const cardRef = useRef<HTMLDivElement>(null);

  // open on first visit, and whenever asked
  useEffect(() => {
    const open = () => setStep(0);
    window.addEventListener(OPEN_EVENT, open);
    let t: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!localStorage.getItem(SEEN_KEY)) t = setTimeout(open, 700);
    } catch {
      /* storage blocked: skip the auto tour */
    }
    return () => {
      window.removeEventListener(OPEN_EVENT, open);
      if (t) clearTimeout(t);
    };
  }, []);

  const close = useCallback(() => {
    setStep(null);
    try {
      localStorage.setItem(SEEN_KEY, new Date().toISOString());
    } catch {
      /* ignore */
    }
  }, []);

  // spotlight the current target and follow it on scroll / resize
  useEffect(() => {
    if (step === null) return;
    const name = STEPS[step].target;
    const els = name ? findTargets(name) : [];
    if (!els.length) {
      setRect(null);
      return;
    }
    const first = els[0];
    first.scrollIntoView({ block: first.getBoundingClientRect().height > window.innerHeight * 0.6 ? "start" : "center" });
    const update = () => setRect(measure(els));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [step]);

  useLayoutEffect(() => {
    if (step === null || !cardRef.current) return;
    setCardH(cardRef.current.offsetHeight);
    cardRef.current.focus();
  }, [step]);

  if (step === null) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const pos = placeCard(rect, cardH);

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* blocks clicks on the page underneath */}
      <div className="absolute inset-0" onClick={close} aria-hidden />
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-2xl ring-4 ring-[#ff9f43] transition-all duration-300 motion-reduce:transition-none"
          style={{ ...rect, boxShadow: "0 0 0 9999px rgba(31,36,48,.62)" }}
          aria-hidden
        />
      ) : (
        <div className="pointer-events-none fixed inset-0 bg-[rgba(31,36,48,.62)]" aria-hidden />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key === "ArrowRight" && !last) setStep(step + 1);
          if (e.key === "ArrowLeft" && step > 0) setStep(step - 1);
        }}
        className="fixed rounded-3xl bg-card p-5 shadow-2xl outline-none transition-[top,left] duration-300 motion-reduce:transition-none"
        style={{ top: pos.top, left: pos.left, width: pos.w }}
      >
        <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-concept">
          Quick tour · {step + 1} of {STEPS.length}
        </p>
        <h2 id="tour-title" className="mt-1 text-lg font-extrabold">
          {s.title}
        </h2>
        <div className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">{s.body}</div>
        <div className="mt-4 flex items-center gap-2">
          <button onClick={close} className="mr-auto text-sm font-semibold text-ink-soft underline">
            Skip tour
          </button>
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} className="h-10 rounded-full border border-line px-4 text-sm font-semibold">
              Back
            </button>
          )}
          <button
            onClick={() => (last ? close() : setStep(step + 1))}
            className="h-10 rounded-full bg-ink px-5 text-sm font-bold text-white"
          >
            {last ? "Start learning" : "Next →"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
