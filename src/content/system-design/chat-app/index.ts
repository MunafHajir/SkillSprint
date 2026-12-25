import type { TopicContent } from "@/content/types";
import Scene from "./Scene";

const MODEL_ANSWER = `REQUIREMENTS
  1:1 and group chat (up to 200 members); instant delivery when online; stored when offline;
  ordered within a conversation; delivered/read receipts; history on a new device.
  Out of scope: voice/video calls, end-to-end encryption details, stickers.

NUMBERS
  50M daily users × 40 messages = 2B/day ≈ 23,000/s (peak ~3×)
  ~10M connections open at once; 1 KB per message -> ~2 TB/day of messages

CONNECTIONS
  Apps hold a WebSocket to a chat server (any server; a load balancer spreads them).
  Presence (Redis): user_id -> chat server, with a heartbeat-refreshed TTL.

SEND PATH
  app -> chat server -> message service:
    assign seq = next number for conversation_id; store (conversation_id, seq, msg_id, sender, body)
    for each recipient: online? forward to their chat server -> down their socket
                        offline? enqueue a push notification
  ack to sender: "sent" when stored, "delivered" when the recipient's app confirms.

SYNC
  On reconnect: GET /sync?conversation=X&after=<last seq> (also how a new device loads history).

DATA
  messages sharded by conversation_id (a conversation's messages live together, in order)
  conversations(id, members), user_conversations(user_id, conversation_id, last_read_seq)

TRADE-OFFS
  Per-conversation ordering only, which lets us shard and scale.
  At-least-once delivery + client-side dedupe by msg_id, instead of fragile exactly-once.
  Servers between users talk via the message service (or pub/sub), not directly.`;

export const chatApp: TopicContent = {
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "How does the message service know where to send Ana's message?",
        options: ["It asks every chat server", "It looks up Ana in the presence store, which records which server she's connected to", "Ana polls for it", "It guesses"],
        answer: 1,
        explain: "Presence maps each online user to the server holding their WebSocket.",
      },
      {
        id: "c2",
        prompt: "Ana was offline. When she reconnects, how does her app get what she missed?",
        options: ["Mo resends everything", "It asks for messages after the last sequence number it saw", "It downloads the whole history", "It can't"],
        answer: 1,
        explain: "Sequence numbers make sync simple: nothing missed, nothing duplicated.",
      },
      {
        id: "c3",
        prompt: "Why is ordering guaranteed per conversation rather than globally?",
        options: ["Global ordering is impossible", "It's what users need, and it lets messages be sharded by conversation", "To save storage", "Because WebSockets require it"],
        answer: 1,
        explain: "A global order would need one central sequencer for the whole system, a bottleneck nobody needs.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "A design exercise: design Snip Chat yourself, step by step, then compare with a model answer. Use paper or a doc. Takes about 30 minutes. Realtime, Message queues and Sharding are the topics to lean on.",
    steps: [
      { title: "Requirements", body: "List the core features (1:1, groups, offline, receipts, history) and what's out of scope. Set targets for delivery latency and for ordering." },
      { title: "Numbers", body: "Assume 50M daily users sending 40 messages a day, about 1 KB each. Estimate messages per second, storage per day, and open connections at peak." },
      { title: "Connections and presence", body: "How does a phone stay connected? How does the system know which server Ana is connected to, and notice when she disconnects?" },
      { title: "The send path", body: "Trace one message from Mo's phone to Ana's, including where it's stored, how it gets its order, and what Mo sees as ticks." },
      { title: "Offline and sync", body: "What happens when Ana is offline? How does her phone, or a brand-new device, catch up without missing or duplicating messages?" },
      { title: "Compare with a model answer", body: "Here's one good design. Where did yours differ, and why?", code: MODEL_ANSWER },
    ],
    check: [
      {
        id: "s1",
        prompt: "In the model answer, what does the sender's 'delivered' tick mean?",
        options: ["The message left Mo's phone", "The recipient's app confirmed it received the message", "The message was stored", "Ana read it"],
        answer: 1,
        explain: "'Sent' is acknowledged when stored; 'delivered' when the recipient's app confirms.",
      },
      {
        id: "s2",
        prompt: "How does the model answer handle a message possibly arriving twice?",
        options: ["It guarantees exactly-once delivery", "Every message has an ID and the app ignores duplicates", "It blocks retries", "It deletes duplicates in the database nightly"],
        answer: 1,
        explain: "At-least-once delivery plus dedupe by message ID is simpler and more robust than exactly-once.",
      },
      {
        id: "s3",
        prompt: "Why does the model answer shard messages by conversation_id?",
        options: ["Because users have IDs", "A conversation's messages stay together, in order, so reading and syncing one conversation hits one shard", "To spread a conversation across all shards", "It's random"],
        answer: 1,
        explain: "The shard key matches the most common query: messages of one conversation, after a sequence number.",
      },
    ],
  },
};
