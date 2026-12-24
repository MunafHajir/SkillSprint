import type { Category } from "../types";
import type { CaseStudyMeta } from "./types";

// docs/SPEC.md §4b. Slugs are stored in progress: never rename a slug once shipped.
export const caseStudyList: CaseStudyMeta[] = [
  { slug: "stripe-idempotency", company: "Stripe", thing: "How a payment never charges twice", minutes: 6, uses: ["http-https", "retries-idempotency"] },
  { slug: "whatsapp-offline-delivery", company: "WhatsApp", thing: "How a message reaches a phone that's switched off", minutes: 6, uses: ["realtime", "message-queues", "replication"] },
  { slug: "youtube-upload-pipeline", company: "YouTube", thing: "How an upload becomes playable everywhere", minutes: 7, uses: ["object-storage", "message-queues", "cdns"] },
  { slug: "uber-nearby-drivers", company: "Uber", thing: "How a nearby driver is found in seconds", minutes: 7, uses: ["sharding", "realtime", "caching"] },
  { slug: "instagram-feed", company: "Instagram", thing: "How your feed loads instantly, even when a celebrity posts", minutes: 6, uses: ["caching", "message-queues", "sharding"] },
  { slug: "flash-sale-tickets", company: "Flash-sale ticketing", thing: "How a 5-minute on-sale doesn't melt the site", minutes: 6, uses: ["transactions", "message-queues", "rate-limiting"] },
];

/**
 * Case studies are stored as a hidden category (one Visualize/`concept` layer each), so XP,
 * Visualize growth, streaks and badges count them with no extra code. Not shown in the category list.
 */
export const caseStudies: Category = {
  slug: "case-studies",
  title: "Case Studies",
  tagline: "How real products solve one hard thing.",
  emoji: "📚",
  available: false,
  stages: [{ number: 1, title: "Case studies" }],
  topics: caseStudyList.map((c) => ({
    stage: 1,
    slug: c.slug,
    title: `${c.company}: ${c.thing}`,
    summary: c.thing,
    layers: ["concept"],
  })),
};
