import type { ComponentType } from "react";

export type LayerType = "knowledge" | "concept" | "skill";

export const LAYER_ORDER: LayerType[] = ["knowledge", "concept", "skill"];

export const LAYER_META: Record<
  LayerType,
  { label: string; short: string; verb: string; baseXp: number }
> = {
  knowledge: { label: "Understand", short: "U", verb: "Read", baseXp: 10 },
  concept: { label: "Visualize", short: "V", verb: "See it", baseXp: 20 },
  skill: { label: "Practice", short: "P", verb: "Do it", baseXp: 40 },
};

/** A single multiple-choice question used by every layer's check. */
export type Question = {
  id: string;
  prompt: string;
  options: string[];
  /** index into options */
  answer: number;
  /** shown after answering */
  explain: string;
};

/** Steps for a hands-on Skill lab. `code` is shown in a copyable block. */
export type LabStep = {
  title: string;
  body: string;
  code?: string;
};

export type KnowledgeLayer = {
  type: "knowledge";
  Content: ComponentType;
  check: Question[];
};

export type ConceptLayer = {
  type: "concept";
  Scene: ComponentType;
  check: Question[];
};

export type SkillLayer = {
  type: "skill";
  intro: string;
  steps: LabStep[];
  check: Question[];
};

export type Layer = KnowledgeLayer | ConceptLayer | SkillLayer;

/** Roadmap entry. Every topic is listed; `layers` decides which K/C/S it has. */
export type TopicMeta = {
  slug: string;
  title: string;
  summary: string;
  stage: number;
  layers: LayerType[];
  isCapstone?: boolean;
};

export type TopicContent = Partial<Record<LayerType, Layer>>;

export type Stage = { number: number; title: string };

export type Category = {
  slug: string;
  title: string;
  tagline: string;
  emoji: string;
  available: boolean;
  stages: Stage[];
  topics: TopicMeta[];
};
