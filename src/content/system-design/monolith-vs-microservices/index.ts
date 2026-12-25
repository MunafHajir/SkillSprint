import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const monolithVsMicroservices: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What is a monolith?",
        options: ["A very large server", "One codebase built and deployed as one program", "An app with no database", "A service with one endpoint"],
        answer: 1,
        explain: "Modules call each other with function calls and ship together.",
      },
      {
        id: "k2",
        prompt: "Which is a real cost of microservices?",
        options: ["You can't use databases", "Calls between parts become network calls that can be slow, fail or repeat", "Only one team can work at a time", "Deploys are always slower"],
        answer: 1,
        explain: "Plus split data, more operations and harder debugging.",
      },
      {
        id: "k3",
        prompt: "What's a sensible default for a new product?",
        options: ["Start with 20 microservices", "A well-structured monolith, splitting out services when there's a concrete reason", "No backend at all", "One service per developer"],
        answer: 1,
        explain: "Clean modules first; split when scaling, team or isolation needs demand it.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "In the monolith, the photos module leaks memory until the process crashes. Predict what users see.",
        options: ["Only photos are missing", "The whole site is down: users, feed and payments too", "Nothing", "Only payments fail"],
        answer: 1,
        explain: "All modules share one process, so they crash together.",
      },
      {
        id: "c2",
        prompt: "Same leak with microservices. What happens to the feed?",
        options: ["It crashes too", "It still loads, but without photos", "It becomes faster", "It shows payments instead"],
        answer: 1,
        explain: "The photo service is isolated; the feed degrades gracefully instead of failing.",
      },
      {
        id: "c3",
        prompt: "Why is loading the feed a little slower with microservices?",
        options: ["The code is worse", "Calls to users and photos now cross the network instead of being function calls", "There are more users", "The gateway caches nothing"],
        answer: 1,
        explain: "Each network hop adds latency and a new way to fail.",
      },
    ],
  },
};
