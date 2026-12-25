import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const availabilitySlos: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Roughly how much downtime per year does 99.9% availability allow?",
        options: ["5 minutes", "About 9 hours", "3.6 days", "None"],
        answer: 1,
        explain: "0.1% of 8,760 hours is about 8.8 hours.",
      },
      {
        id: "k2",
        prompt: "Four parts, each 99.9%, must all work for a request. What's the availability of the whole?",
        options: ["99.9%", "About 99.6%", "99.99%", "96%"],
        answer: 1,
        explain: "Availabilities in a chain multiply: 0.999⁴ ≈ 0.996.",
      },
      {
        id: "k3",
        prompt: "What's an error budget?",
        options: ["Money set aside for outages", "The amount of failure your SLO allows, e.g. 43 minutes a month at 99.9%", "The number of bugs allowed in a release", "A refund to customers"],
        answer: 1,
        explain: "Budget left: ship freely. Budget spent: slow down and invest in reliability.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "The chain depends on a 99.5% payment API. What's the best the whole chain can reach?",
        options: ["99.99%", "At most 99.5%", "100% with enough servers", "99.9%"],
        answer: 1,
        explain: "Every part must work, so the weakest link sets the ceiling.",
      },
      {
        id: "c2",
        prompt: "Why does a pair of 99.9% app servers do so much better than one?",
        options: ["They're faster", "The pair is only down when both fail at the same time, which is very rare", "Pairs never fail", "Load balancers add nines"],
        answer: 1,
        explain: "1 − 0.001 × 0.001 = 99.9999%, assuming their failures are independent.",
      },
      {
        id: "c3",
        prompt: "This month's incidents used up the error budget by day 27. What does the team do?",
        options: ["Nothing", "Pause risky releases and spend effort on reliability until the budget recovers", "Lower the SLO quietly", "Deploy more features"],
        answer: 1,
        explain: "That's the deal an error budget makes between shipping speed and reliability.",
      },
    ],
  },
};
