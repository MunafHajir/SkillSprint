import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const scalingUpVsOut: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What does \"scaling out\" mean?",
        options: [
          "Moving the server to a bigger machine",
          "Adding more machines and spreading the traffic across them",
          "Moving servers to another country",
          "Removing features to reduce load",
        ],
        answer: 1,
        explain: "Scale out = more machines (horizontal). Scale up = a bigger machine (vertical).",
      },
      {
        id: "k2",
        prompt: "Users get logged out at random after you add a second server. What's the most likely cause?",
        options: [
          "The load balancer is too slow",
          "Login sessions live in each server's memory, so the other server doesn't know them",
          "The second server is a different size",
          "HTTPS doesn't work with two servers",
        ],
        answer: 1,
        explain: "Servers that scale out must be stateless: keep sessions in a shared store, not in one server's memory.",
      },
      {
        id: "k3",
        prompt: "Which is a real downside of scaling up?",
        options: [
          "You must rewrite your code",
          "It needs a load balancer",
          "Big machines cost more per unit of power, there's a size limit, and it's still one point of failure",
          "It makes each request slower",
        ],
        answer: 2,
        explain: "Scaling up is simple, but price, ceiling and single point of failure are its limits.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "One 8× machine serves 20 req/s. It crashes. What do users see?",
        options: ["Slightly slower pages", "Every request fails until it's back", "Half of the requests fail", "Nothing, it restarts instantly"],
        answer: 1,
        explain: "With one machine there's nothing to fall back on.",
      },
      {
        id: "c2",
        prompt: "Six small servers (4 req/s each) behind a load balancer serve 20 req/s. One dies. What happens?",
        options: [
          "Everything fails",
          "The other five carry the load (capacity 20), so most users barely notice",
          "Exactly one sixth of users can never connect again",
          "Latency drops",
        ],
        answer: 1,
        explain: "The balancer stops sending traffic to the dead server; five servers still give 20 req/s of capacity.",
      },
      {
        id: "c3",
        prompt: "You need 14 req/s. In the scene, which setup was cheaper?",
        options: [
          "Scale up to 4× (cost 5, capacity 16)",
          "Scale out to 4 small servers (cost 4.5, capacity 16)",
          "Scale up to 8× (cost 12)",
          "They cost exactly the same",
        ],
        answer: 1,
        explain: "Same capacity, slightly cheaper, and it survives a failure better. The gap grows as you get bigger.",
      },
    ],
  },
};
