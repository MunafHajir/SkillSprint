import type { Category } from "./types";
import { systemDesign } from "./system-design/roadmap";
import { caseStudies } from "./case-studies/catalog";

const soon = (slug: string, title: string, tagline: string, emoji: string): Category => ({
  slug,
  title,
  tagline,
  emoji,
  available: false,
  stages: [],
  topics: [],
});

/** Only `available` categories are shown anywhere in the app (v1: System Design). The rest stay switched off. */
export const categories: Category[] = [
  systemDesign,
  // hidden category: progress for the Case Studies track (its own page, not a roadmap)
  caseStudies,
  soon("devops", "DevOps", "Ship, run and watch software in production.", "🚀"),
  soon("ai", "AI", "How models, embeddings and agents actually work.", "🧠"),
  soon("frontend", "Frontend", "Browsers, rendering and the UI stack.", "🎨"),
  soon("backend", "Backend", "APIs, auth and the code behind the screen.", "⚙️"),
  soon("git", "Git", "Branches, merges and working as a team.", "🌿"),
  soon("database", "Database", "Storing, querying and keeping data safe.", "🗄️"),
];

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}
