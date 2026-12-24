import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const cdns: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Your server is very fast, but users in Australia still wait a long time. Why?",
        options: [
          "Australian internet is slower",
          "Every round trip has to cross the world, and a page needs many of them",
          "The server treats far-away users differently",
          "DNS doesn't work well in Australia",
        ],
        answer: 1,
        explain: "Distance adds about 230 ms per round trip from Sydney to Virginia, and pages need many.",
      },
      {
        id: "k2",
        prompt: "Which of these benefits least from a CDN?",
        options: ["Your logo image", "Your site's JavaScript bundle", "A user's own shopping cart page", "A product video"],
        answer: 2,
        explain: "A cart is different for every user, so edges can't reuse it. The others are the same for everyone.",
      },
      {
        id: "k3",
        prompt: "You release a new app.js, but users keep getting the old one from the CDN. What's the cleanest long-term fix?",
        options: [
          "Turn the CDN off",
          "Use versioned file names like app.3f9a1c.js, so each release has a new name",
          "Set max-age to 0 on every file",
          "Ask users to clear their browser cache",
        ],
        answer: 1,
        explain: "A new name means there's no old copy to serve, and you can still cache each version for a long time.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "With the CDN on, why is the very first request from Sydney still slow?",
        options: [
          "The edge has to start up",
          "It's a miss: the edge has no copy yet and fetches it from the origin",
          "The CDN only speeds up the second user",
          "DNS has to be looked up again",
        ],
        answer: 1,
        explain: "The first request pays the full trip once; everyone after it gets the edge's copy.",
      },
      {
        id: "c2",
        prompt: "You shorten the edge TTL from 60 s to 2 s. What happens?",
        options: [
          "Nothing changes",
          "More misses: the origin gets more requests and the average load time goes up",
          "Fewer requests reach the origin",
          "Users see older files",
        ],
        answer: 1,
        explain: "Copies expire quickly, so edges keep going back to the origin. Fresher, but slower and more load.",
      },
      {
        id: "c3",
        prompt: "The origin is down and the CDN is on. Which requests still work?",
        options: [
          "None",
          "Files the edges already hold a fresh copy of",
          "Only personal pages",
          "Everything, the CDN replaces the origin",
        ],
        answer: 1,
        explain: "Edges serve what they have; misses and personal pages need the origin and fail.",
      },
    ],
  },
};
