import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const reverseProxyGateway: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What's the difference between a load balancer and an API gateway?",
        options: [
          "There's no difference at all",
          "A load balancer spreads traffic across copies of one service; a gateway is a front door for many services that also handles API chores like login checks and rate limits",
          "A gateway only works with HTTPS, a load balancer only with HTTP",
          "A load balancer runs in the browser",
        ],
        answer: 1,
        explain: "They overlap and one product often does both, but the main idea differs: copies of one thing vs one door for many things.",
      },
      {
        id: "k2",
        prompt: "What does \"TLS termination\" at a reverse proxy mean?",
        options: [
          "HTTPS is turned off for everyone",
          "HTTPS ends at the proxy; requests travel on to the services over the private network",
          "The proxy blocks all encrypted traffic",
          "Each service gets its own certificate",
        ],
        answer: 1,
        explain: "The proxy decrypts once, so the services behind it don't each need certificates.",
      },
      {
        id: "k3",
        prompt: "Which of these should NOT live in the API gateway?",
        options: ["Routing /img to the image service", "Rejecting requests without a valid login", "Deciding how much an order costs", "Limiting each client to N requests per second"],
        answer: 2,
        explain: "Business rules belong in the services. The gateway handles shared plumbing.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "The gateway's login check is on. A request with no valid login arrives for /api/feed. Where does it stop?",
        options: ["At the API servers, which answer 401", "At the gateway, which answers 401, so the API servers never see it", "It's routed to the admin tool", "It's served normally"],
        answer: 1,
        explain: "Checking at the door means the services only ever see requests from logged-in users.",
      },
      {
        id: "c2",
        prompt: "A bot sends about 10 requests per second and the gateway allows 2 per second per client. What happens to the rest?",
        options: ["They queue until the next day", "They get 429 Too Many Requests at the gateway", "They're sent to another service", "The bot's login is deleted"],
        answer: 1,
        explain: "The extra requests are turned away at the door, so the API servers only do about 2 per second of bot work.",
      },
      {
        id: "c3",
        prompt: "Snip moves the image service to new machines. What must change in the mobile app?",
        options: ["Its image URLs", "Its HTTPS certificate", "Nothing: only the gateway's route changes", "It needs an app-store update"],
        answer: 2,
        explain: "Clients only know the gateway's address. What's behind it can move freely.",
      },
    ],
  },
};
