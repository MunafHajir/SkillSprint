"use client";

import { DesignWalkthrough, type DesignStep } from "@/components/scene/DesignWalkthrough";
import type { Hop, SceneNode } from "@/content/case-studies/types";

const NODES: SceneNode[] = [
  { id: "mo", x: 80, y: 195, icon: "📱", label: "Mo", sub: "sends" },
  { id: "ws1", x: 270, y: 90, icon: "🔌", label: "Chat server 1", sub: "Mo's WebSocket" },
  { id: "msg", x: 460, y: 195, icon: "⚙️", label: "Message service", sub: "orders & stores" },
  { id: "ws2", x: 650, y: 90, icon: "🔌", label: "Chat server 7", sub: "Ana's WebSocket" },
  { id: "ana", x: 840, y: 195, icon: "📱", label: "Ana", sub: "receives" },
  { id: "presence", x: 270, y: 305, icon: "🟢", label: "Presence", sub: "who's on which server" },
  { id: "db", x: 460, y: 330, icon: "🗄️", label: "Messages DB", sub: "by conversation" },
  { id: "push", x: 650, y: 305, icon: "🔔", label: "Push service", sub: "phone notifications" },
];
const LINKS: [string, string][] = [
  ["mo", "ws1"],
  ["ws1", "msg"],
  ["msg", "ws2"],
  ["ws2", "ana"],
  ["msg", "presence"],
  ["msg", "db"],
  ["msg", "push"],
];

const T = 750;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const STEPS: DesignStep[] = [
  {
    title: "Requirements and numbers",
    caption: (
      <>
        One-to-one and group chats, messages delivered <b>instantly</b> when online, kept for later when offline,{" "}
        <b>in order</b> within a conversation, with delivered/read ticks. Assume <b>50M daily users</b> sending 40
        messages a day: about <b>23,000 messages a second</b>, and tens of millions of open connections.
      </>
    ),
    frame: {
      dim: ["presence", "db", "push"],
      boards: [{ id: "n", x: 16, y: 278, w: 200, title: "Numbers", rows: [{ text: "≈ 23,000 msgs/s" }, { text: "≈ 10M sockets", tone: "info" }] }],
    },
  },
  {
    title: "Staying connected",
    caption: (
      <>
        Each app keeps a <b>WebSocket</b> open to one of many chat servers. When Ana connects to server 7, the{" "}
        <b>presence</b> store records <code>Ana → server 7</code>, so others can find her. The connection carries
        messages both ways with no polling.
      </>
    ),
    frame: {
      dim: ["db", "push", "mo", "ws1"],
      hops: [hop("ana", "ws2", "connect (WebSocket)", 0, "request"), hop("ws2", "msg", "Ana is online", T), hop("msg", "presence", "Ana → server 7", 2 * T)],
      notes: [{ node: "presence", text: "Ana: online @7", tone: "ok", at: 3 * T }],
    },
  },
  {
    title: "Sending a message",
    caption: (
      <>
        Mo&apos;s message goes up his socket to the <b>message service</b>, which gives it the next{" "}
        <b>sequence number</b> for this conversation (#58), saves it, looks up where Ana is connected, and pushes it to
        server 7, which sends it down Ana&apos;s socket. Mo gets a <b>✓ delivered</b> back.
      </>
    ),
    frame: {
      dim: ["push"],
      hops: [
        hop("mo", "ws1", "\"on my way\"", 0),
        hop("ws1", "msg", "msg to Ana", T),
        hop("msg", "db", "save #58", 2 * T),
        hop("msg", "presence", "where's Ana?", 2 * T, "request", { lane: -10 }),
        hop("presence", "msg", "server 7", 3 * T, "response"),
        hop("msg", "ws2", "#58", 4 * T),
        hop("ws2", "ana", "\"on my way\"", 5 * T, "response"),
        hop("msg", "ws1", "✓ delivered", 6 * T, "response"),
        hop("ws1", "mo", "✓✓", 7 * T, "response"),
      ],
    },
  },
  {
    title: "When Ana is offline",
    caption: (
      <>
        Ana&apos;s phone is off: presence has no live connection for her. The message is still <b>saved</b>, and the{" "}
        <b>push service</b> sends a phone notification. When Ana reconnects, her app asks for everything{" "}
        <b>after the last sequence number it saw</b>, so nothing is missed or duplicated.
      </>
    ),
    frame: {
      dim: ["ws2", "ana"],
      hops: [hop("mo", "ws1", "\"5 min\"", 0), hop("ws1", "msg", "msg to Ana", T), hop("msg", "db", "save #59", 2 * T), hop("msg", "presence", "where's Ana?", 2 * T, "request", { lane: -10 }), hop("presence", "msg", "offline", 3 * T, "fail"), hop("msg", "push", "notify Ana", 4 * T)],
      notes: [{ node: "push", text: "🔔 to Ana's phone", tone: "info", at: 5 * T }],
    },
  },
  {
    title: "Group chats",
    caption: (
      <>
        A message to a group is stored <b>once</b>, then delivered to each online member&apos;s chat server (grouped by
        server, so a server with 20 members gets one message). Very large groups behave more like a broadcast channel and
        need their own limits.
      </>
    ),
    frame: {
      hops: [hop("mo", "ws1", "to 'Trip 🏔'", 0), hop("ws1", "msg", "group msg", T), hop("msg", "db", "save once", 2 * T), hop("msg", "ws2", "for 3 members", 3 * T), hop("msg", "ws1", "for 2 members", 3 * T, "response", { lane: 14 }), hop("msg", "push", "2 offline", 3 * T)],
    },
  },
  {
    title: "Trade-offs",
    caption: (
      <>
        Order is guaranteed <b>per conversation</b> (sequence numbers), not across all of Snip: that&apos;s all users
        need, and it lets the messages DB be <b>sharded by conversation</b>. Delivery is at least once, so every message
        has an ID and the app <b>ignores duplicates</b>. Chat servers are stateless apart from their open sockets.
      </>
    ),
    frame: {
      boards: [{ id: "d", x: 16, y: 278, w: 186, title: "Decisions", rows: [{ text: "order per chat", tone: "ok" }, { text: "dedupe by msg id", tone: "info" }, { text: "shard by chat" }] }],
    },
  },
];

export default function ChatAppScene() {
  return (
    <DesignWalkthrough
      nodes={NODES}
      links={LINKS}
      steps={STEPS}
      numbers={[
        { label: "Messages per second", value: "~23,000" },
        { label: "Open connections", value: "~10M", tone: "warn" },
        { label: "Ordering", value: "per chat" },
        { label: "Offline delivery", value: "store + push", tone: "good" },
      ]}
    />
  );
}
