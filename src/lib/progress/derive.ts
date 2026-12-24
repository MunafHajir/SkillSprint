import { LAYER_META, LAYER_ORDER, type Category, type LayerType } from "@/content/types";
import { layerKey, type LayerRecord, type ProgressData } from "./store";

// All rules here mirror docs/SPEC.md §5. Pure functions: easy to test and to move server-side later.

export type LayerRef = {
  category: string;
  topic: string;
  stage: number;
  type: LayerType;
  key: string;
  isCapstone: boolean;
};

export function allLayers(categories: Category[]): LayerRef[] {
  return categories.flatMap((c) =>
    c.topics.flatMap((t) =>
      LAYER_ORDER.filter((l) => t.layers.includes(l)).map((type) => ({
        category: c.slug,
        topic: t.slug,
        stage: t.stage,
        type,
        key: layerKey(c.slug, t.slug, type),
        isCapstone: !!t.isCapstone,
      })),
    ),
  );
}

export const bestScore = (rec?: LayerRecord): number | undefined =>
  rec && rec.attempts.length ? Math.max(...rec.attempts.map((a) => a.score)) : undefined;

/** Local calendar day, YYYY-MM-DD. */
export function localDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

// ---------- XP & levels ----------

export function layerXp(type: LayerType, rec?: LayerRecord): number {
  if (!rec?.completedAt) return 0;
  const base = LAYER_META[type].baseXp;
  const bonus = base * 0.5 * ((bestScore(rec) ?? 0) / 100);
  return Math.round(base + bonus);
}

/** Total XP needed to reach `level` (level 1 = 0 XP). Gently steepening. */
export const xpForLevel = (level: number) => Math.round(40 * Math.pow(level - 1, 1.5));

export function levelInfo(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp, floor, next, pct: (xp - floor) / (next - floor) };
}

// ---------- Streak ----------

export function learningDays(p: ProgressData): Set<string> {
  const days = new Set<string>();
  for (const rec of Object.values(p.layers)) {
    if (rec.completedAt) days.add(localDay(new Date(rec.completedAt)));
  }
  return days;
}

export function streakInfo(p: ProgressData, now = new Date()) {
  const days = learningDays(p);
  const today = localDay(now);
  // A streak is alive if the last learning day is today or yesterday.
  let cursor = days.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  // longest
  let longest = 0;
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue; // not the start of a run
    let len = 0;
    let c = d;
    while (days.has(c)) {
      len++;
      c = addDays(c, 1);
    }
    longest = Math.max(longest, len);
  }
  return { current, longest, learnedToday: days.has(today), days };
}

// ---------- Progress & growth ----------

export type Growth = Record<LayerType, number>;

export function progressPct(layers: LayerRef[], p: ProgressData): number {
  if (!layers.length) return 0;
  const done = layers.filter((l) => p.layers[l.key]?.completedAt).length;
  return Math.round((done / layers.length) * 100);
}

/**
 * Growth per layer type = sum of best check scores ÷ number of layers of that type.
 * `asOf` replays attempts up to a date to draw growth over time.
 */
export function growth(layers: LayerRef[], p: ProgressData, asOf?: Date): Growth {
  const out = { knowledge: 0, concept: 0, skill: 0 } as Growth;
  for (const type of LAYER_ORDER) {
    const ofType = layers.filter((l) => l.type === type);
    if (!ofType.length) continue;
    let sum = 0;
    for (const l of ofType) {
      const attempts = (p.layers[l.key]?.attempts ?? []).filter(
        (a) => !asOf || new Date(a.at) <= asOf,
      );
      if (attempts.length) sum += Math.max(...attempts.map((a) => a.score));
    }
    out[type] = Math.round(sum / ofType.length);
  }
  return out;
}

/** One growth point per day with any check attempt, from the first to today. */
export function growthHistory(layers: LayerRef[], p: ProgressData, now = new Date()) {
  const attemptDays = new Set<string>();
  for (const rec of Object.values(p.layers)) {
    for (const a of rec.attempts) attemptDays.add(localDay(new Date(a.at)));
  }
  const sorted = [...attemptDays].sort();
  if (!sorted.length) return [];
  const today = localDay(now);
  if (sorted[sorted.length - 1] !== today) sorted.push(today);
  return sorted.map((day) => {
    const [y, m, d] = day.split("-").map(Number);
    return { day, ...growth(layers, p, new Date(y, m - 1, d, 23, 59, 59, 999)) };
  });
}

// ---------- Badges ----------

export type Badge = {
  id: string;
  title: string;
  description: string;
  icon: string;
  earned: boolean;
};

export function badges(categories: Category[], p: ProgressData, now = new Date()): Badge[] {
  const layers = allLayers(categories);
  const done = (l: LayerRef) => !!p.layers[l.key]?.completedAt;
  const doneLayers = layers.filter(done);
  const { longest } = streakInfo(p, now);
  const perfectChecks = Object.values(p.layers).filter((r) => bestScore(r) === 100).length;
  const capstones = layers.filter((l) => l.isCapstone);

  const sd = categories.find((c) => c.slug === "system-design");
  const stageBadges: Badge[] = (sd?.stages ?? []).map((s) => {
    const inStage = layers.filter((l) => l.category === sd!.slug && l.stage === s.number);
    return {
      id: `stage-${s.number}`,
      title: `Stage Clear: ${s.title}`,
      description: `Complete every part of Stage ${s.number}.`,
      icon: "🏁",
      earned: inStage.length > 0 && inStage.every(done),
    };
  });

  return [
    { id: "first-step", title: "First Step", description: "Complete your first part.", icon: "👣", earned: doneLayers.length >= 1 },
    ...stageBadges,
    { id: "hands-dirty", title: "Hands Dirty", description: "Complete your first Practice lab.", icon: "🛠️", earned: doneLayers.some((l) => l.type === "skill") },
    { id: "visual-thinker", title: "Visual Thinker", description: "Complete 10 Visualize steps.", icon: "👀", earned: doneLayers.filter((l) => l.type === "concept").length >= 10 },
    { id: "on-fire", title: "On Fire", description: "Reach a 7-day streak.", icon: "🔥", earned: longest >= 7 },
    { id: "unstoppable", title: "Unstoppable", description: "Reach a 30-day streak.", icon: "⚡", earned: longest >= 30 },
    { id: "perfectionist", title: "Perfectionist", description: "Score 100% on 5 checks.", icon: "💯", earned: perfectChecks >= 5 },
    { id: "architect", title: "Architect", description: "Complete all 5 design problems.", icon: "🏛️", earned: capstones.length > 0 && capstones.every(done) },
    { id: "story-collector", title: "Story Collector", description: "Complete 5 case studies.", icon: "📚", earned: doneLayers.filter((l) => l.category === "case-studies").length >= 5 },
  ];
}

// ---------- Recommended next ----------

export function recommendedTopic(category: Category, p: ProgressData, isBuilt: (topic: string) => boolean) {
  return category.topics.find(
    (t) => isBuilt(t.slug) && t.layers.some((l) => !p.layers[layerKey(category.slug, t.slug, l)]?.completedAt),
  );
}

/** The first unfinished layer of the recommended topic: what "Continue" should open. */
export function nextStep(category: Category, p: ProgressData, isBuilt: (topic: string) => boolean) {
  const topic = recommendedTopic(category, p, isBuilt);
  if (!topic) return undefined;
  const layer = LAYER_ORDER.find((l) => topic.layers.includes(l) && !p.layers[layerKey(category.slug, topic.slug, l)]?.completedAt)!;
  const started = topic.layers.some((l) => p.layers[layerKey(category.slug, topic.slug, l)]?.completedAt);
  return { topic, layer, started };
}

// ---------- Recent wins ----------

export type Win = { at: string; kind: "complete" | "check"; topicTitle: string; type: LayerType; xp?: number; score?: number };

/** Latest completions and passed checks (score >= minScore), newest first. */
export function recentWins(categories: Category[], p: ProgressData, limit = 5, minScore = 67): Win[] {
  const titles = new Map(categories.flatMap((c) => c.topics.map((t) => [`${c.slug}/${t.slug}`, t.title] as const)));
  const wins: Win[] = [];
  for (const [key, rec] of Object.entries(p.layers)) {
    const [cat, topic, type] = key.split("/") as [string, string, LayerType];
    const topicTitle = titles.get(`${cat}/${topic}`);
    if (!topicTitle) continue;
    if (rec.completedAt) wins.push({ at: rec.completedAt, kind: "complete", topicTitle, type, xp: layerXp(type, rec) });
    for (const a of rec.attempts) if (a.score >= minScore) wins.push({ at: a.at, kind: "check", topicTitle, type, score: a.score });
  }
  return wins.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
