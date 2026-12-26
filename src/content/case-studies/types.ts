import type { ReactNode } from "react";
import type { Question } from "../types";

/** A node in a case-study architecture scene (SVG coordinates, centre of the card). */
export type SceneNode = {
  id: string;
  x: number;
  y: number;
  icon: string;
  label: string;
  sub?: string;
  /** this box is the company the story is about: show its logo instead of the emoji */
  brand?: boolean;
};

/** One message hopping between two nodes. Times are ms from the start of the beat. */
export type Hop = {
  from: string;
  to: string;
  label: string;
  kind?: "request" | "response" | "fail";
  at: number;
  dur?: number;
  /** the packet vanishes halfway (network blip) */
  lost?: boolean;
  /** vertical nudge so parallel hops don't overlap */
  lane?: number;
};

/** A little status bubble above a node, from `at` until `until`. */
export type NodeNote = { node: string; text: string; tone: "ok" | "fail" | "wait" | "info"; at?: number; until?: number };

/** A small table drawn in the scene (e.g. a bank ledger or a key store). */
export type Board = {
  id: string;
  x: number;
  y: number;
  w: number;
  title: string;
  rows: { text: string; tone?: "ok" | "fail" | "info" | "muted"; at?: number; until?: number }[];
};

export type SceneFrame = {
  hops?: Hop[];
  notes?: NodeNote[];
  boards?: Board[];
  /** nodes drawn faded (not part of this beat) */
  dim?: string[];
};

export type Beat = {
  title: string;
  /** 1–3 short narrator lines */
  lines: ReactNode[];
  scene: SceneFrame;
  /** a named concept, linked to the roadmap topic that teaches it */
  callout?: { name: string; body: ReactNode; topic?: string };
  /** "What would you do?" before a reveal. `best` = index of the best option, omit when every option is a trap. */
  choice?: { prompt: string; options: { text: string; outcome: string }[]; best?: number; reveal: ReactNode };
  /** the real numbers that force the design (publicly reported only) */
  scale?: { figure: string; label: string; source: Source };
  /** final trade-off card */
  tradeoff?: { gained: string[]; cost: string[]; small: string };
};

export type Source = { label: string; url: string };

export type CaseStudyContent = {
  /** the fictional user's everyday moment, shown on the cover */
  hook: string;
  nodes: SceneNode[];
  /** which nodes are wired together; defaults to each node and the next */
  links?: [string, string][];
  beats: Beat[];
  check: Question[];
  sources: Source[];
};

/** Catalogue entry: every case study is listed; `uses` are roadmap topic slugs it builds on. */
export type CaseStudyMeta = {
  slug: string;
  company: string;
  /** the one thing, phrased as the story's question */
  thing: string;
  minutes: number;
  uses: string[];
};
