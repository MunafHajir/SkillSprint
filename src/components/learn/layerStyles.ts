import type { LayerType } from "@/content/types";

/** Tailwind classes per layer accent (written out in full so Tailwind can see them). */
export const layerStyles: Record<
  LayerType,
  { text: string; bg: string; soft: string; border: string; ring: string; icon: string }
> = {
  knowledge: { text: "text-knowledge", bg: "bg-knowledge", soft: "bg-knowledge-soft", border: "border-knowledge", ring: "ring-knowledge", icon: "📖" },
  concept: { text: "text-concept", bg: "bg-concept", soft: "bg-concept-soft", border: "border-concept", ring: "ring-concept", icon: "🎬" },
  skill: { text: "text-skill", bg: "bg-skill", soft: "bg-skill-soft", border: "border-skill", ring: "ring-skill", icon: "🛠️" },
};
