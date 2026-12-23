import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const whatIsANetwork: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "In 93.184.215.14:5432, what does each part tell the network?",
        options: [
          "The IP picks the program, the port picks the machine",
          "The IP picks the machine, the port picks the program on it",
          "Both identify the machine; the port is a backup address",
          "The IP is the sender, the port is the receiver",
        ],
        answer: 1,
        explain: "The IP address gets packets to the right machine; the port gets them to the right program on that machine.",
      },
      {
        id: "k2",
        prompt: "What does a router do with a packet?",
        options: [
          "Reads the message and answers it",
          "Stores it until the whole message has arrived",
          "Looks at the destination IP and passes it one hop closer",
          "Sends it to every machine on the internet",
        ],
        answer: 2,
        explain: "Routers forward packets hop by hop toward the destination IP. They don't answer them.",
      },
      {
        id: "k3",
        prompt: "A packet of a web page is dropped by a busy router. With TCP, what happens?",
        options: [
          "The page loads with a piece missing",
          "The sender notices it wasn't confirmed and sends it again",
          "The whole connection is closed",
          "The router sends a copy it kept",
        ],
        answer: 1,
        explain: "TCP receivers confirm what arrived, so the sender resends what wasn't confirmed. The page arrives complete, just later.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "You send 6 packets with 25% packet loss. Predict what the server ends up with.",
        options: [
          "About 4–5 of the 6 packets",
          "All 6, but it takes longer because lost ones are sent again",
          "Nothing, because the message is broken",
          "All 6, in exactly the order they were sent",
        ],
        answer: 1,
        explain: "Lost packets are resent, so the message arrives complete. Each resend adds time.",
      },
      {
        id: "c2",
        prompt: "The link between Router A and Router C is cut. Predict what happens to new packets.",
        options: [
          "They all fail until the link is repaired",
          "They wait at Router A",
          "They go through Router B instead and still arrive",
          "They go straight to the server without routers",
        ],
        answer: 2,
        explain: "Routers find another path. Packets still arrive, maybe a little slower if the other route is busier.",
      },
      {
        id: "c3",
        prompt: "You keep the same IP address but change the port from 80 to 5432. Where do the packets end up?",
        options: [
          "On a different machine",
          "On the same machine, delivered to the database instead of the web server",
          "Nowhere, because port 5432 is not for the internet",
          "At the web server, since ports are just labels",
        ],
        answer: 1,
        explain: "Same IP, same machine. The port decides which program receives the packets.",
      },
    ],
  },
};
