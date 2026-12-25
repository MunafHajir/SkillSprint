import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const apiStyles: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "In REST, what does GET /users/7/photos represent?",
        options: ["A function call named photos", "The photos resource belonging to user 7, read with the GET verb", "A GraphQL query", "A binary message"],
        answer: 1,
        explain: "REST names resources with URLs and acts on them with HTTP verbs.",
      },
      {
        id: "k2",
        prompt: "What problem does GraphQL solve for a screen that needs data from several resources?",
        options: ["It makes the server faster", "The client asks for exactly the fields it needs in one round trip", "It encrypts the data", "It removes the need for a server"],
        answer: 1,
        explain: "No chain of requests and no unused fields: one query shaped like the screen.",
      },
      {
        id: "k3",
        prompt: "Where does gRPC shine most?",
        options: ["Public APIs used from browsers", "Calls between your own services inside the data centre", "Static websites", "Email"],
        answer: 1,
        explain: "Compact binary messages and typed contracts make it great service-to-service. Browsers need a proxy.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "The REST profile screen needs 3 waves of requests. On a 120 ms mobile network, roughly how long is spent travelling?",
        options: ["About 3 ms", "About 120 ms", "About 360 ms", "About 3 seconds"],
        answer: 2,
        explain: "Each wave waits for the previous one: 3 round trips × 120 ms.",
      },
      {
        id: "c2",
        prompt: "Switching to GraphQL on the same network mostly saves…",
        options: ["Server CPU", "Round trips and unused bytes", "Disk space", "Nothing"],
        answer: 1,
        explain: "One request instead of five, returning only the fields the screen shows.",
      },
      {
        id: "c3",
        prompt: "Inside the data centre (1 ms round trips), what matters more than the number of round trips?",
        options: ["Nothing matters", "Message size and parsing cost, where gRPC's binary format helps", "The colour of the UI", "DNS"],
        answer: 1,
        explain: "When the network is fast and calls are frequent, compact messages save real time and bandwidth.",
      },
    ],
  },
};
