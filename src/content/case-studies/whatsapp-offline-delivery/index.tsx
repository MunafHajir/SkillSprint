import type { Board, CaseStudyContent, Hop } from "../types";

// Facts checked against WhatsApp's own pages (see `sources`).

const T = 850;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const ticks = (rows: Board["rows"]): Board => ({ id: "ticks", x: 20, y: 262, w: 210, title: "Ravi sees", rows });
const queue = (rows: Board["rows"]): Board => ({ id: "queue", x: 690, y: 262, w: 215, title: "Waiting for Mum", rows });

const SENT = { text: "✓  sent", tone: "muted" as const };
const DELIVERED = { text: "✓✓ delivered", tone: "info" as const };
const READ = { text: "✓✓ read (blue)", tone: "ok" as const };

export const whatsappOfflineDelivery: CaseStudyContent = {
  hook: "Ravi lands in Toronto at 3 a.m. and texts his mum in Pune: \"Landed safe.\" Her phone is switched off for the night.",
  nodes: [
    { id: "ravi", x: 90, y: 150, icon: "📱", label: "Ravi's phone", sub: "Toronto" },
    { id: "server", x: 340, y: 150, icon: "💬", label: "Chat server", sub: "holds open connections", brand: true },
    { id: "push", x: 590, y: 55, icon: "🔔", label: "Push service", sub: "Apple / Google" },
    { id: "store", x: 590, y: 290, icon: "📦", label: "Offline store", sub: "encrypted, waiting" },
    { id: "mum", x: 830, y: 150, icon: "📱", label: "Mum's phone", sub: "Pune · switched off" },
  ],
  links: [
    ["ravi", "server"],
    ["server", "mum"],
    ["server", "push"],
    ["server", "store"],
    ["push", "mum"],
  ],
  beats: [
    {
      title: "Ravi taps send",
      lines: [
        "Ravi's phone keeps one connection open to a WhatsApp chat server, all the time. The message goes straight up it.",
        "The server replies \"got it\", and Ravi sees one grey tick: sent.",
      ],
      scene: {
        dim: ["push", "store"],
        hops: [hop("ravi", "server", "\"Landed safe\" · #81", 0), hop("server", "ravi", "got it", T, "response")],
        notes: [{ node: "ravi", text: "✓ sent", tone: "ok", at: 2 * T }],
        boards: [ticks([{ ...SENT, at: 2 * T }])],
      },
      callout: {
        name: "A connection that stays open",
        body: "Instead of asking \"anything new?\" every few seconds, each phone keeps a connection open, so messages can travel both ways the moment they're sent.",
        topic: "realtime",
      },
    },
    {
      title: "Nobody's home",
      lines: ["The server looks for Mum's connection to pass the message on. There isn't one: her phone is off."],
      scene: {
        dim: ["push", "store"],
        hops: [hop("server", "mum", "#81 for Mum", 0, "fail", { lost: true })],
        notes: [{ node: "mum", text: "offline", tone: "fail", at: 0.5 * T }],
        boards: [ticks([SENT])],
      },
      choice: {
        prompt: "What should the chat server do with Ravi's message?",
        options: [
          { text: "Bounce it back: \"Mum is offline, try later\"", outcome: "Now Ravi has to remember to resend at 6 a.m. Nobody wants that from a messaging app." },
          { text: "Keep trying to push it to Mum every few seconds", outcome: "Her phone is off. Millions of servers retrying millions of offline phones would waste enormous work." },
          { text: "Keep it safe and deliver it when Mum comes back", outcome: "Ravi is done. The system does the waiting for him." },
        ],
        best: 2,
        reveal: (
          <>
            This is <b>store and forward</b>: accept the message now, hold it somewhere safe, and hand it over when the
            recipient reconnects. Post offices have worked this way for centuries.
          </>
        ),
      },
    },
    {
      title: "Into the offline store",
      lines: [
        "The server writes message #81 into a store, filed under Mum. It's still encrypted: the server only holds a sealed envelope.",
        "WhatsApp keeps undelivered messages like this for up to 30 days while it keeps trying.",
      ],
      scene: {
        hops: [hop("server", "store", "keep #81 for Mum", 0)],
        boards: [ticks([SENT]), queue([{ text: "#81 from Ravi (sealed)", tone: "info", at: T }])],
      },
      callout: {
        name: "A queue per recipient",
        body: "Each person effectively has a mailbox of messages waiting for them. Senders drop messages in; the recipient's phone drains it when it connects. The sender and recipient never need to be online at the same time.",
        topic: "message-queues",
      },
    },
    {
      title: "A nudge for later",
      lines: [
        "The server also asks Apple's or Google's push service to wake Mum's phone with a notification.",
        "Her phone is off, so the push service holds the nudge too. The message itself stays with WhatsApp.",
      ],
      scene: {
        hops: [hop("server", "push", "nudge Mum's phone", 0), hop("push", "mum", "new message", T, "fail", { lost: true })],
        notes: [{ node: "push", text: "will retry", tone: "wait", at: 2 * T }],
        boards: [ticks([SENT]), queue([{ text: "#81 from Ravi (sealed)", tone: "info" }])],
      },
    },
    {
      title: "6 a.m.: Mum's phone wakes up",
      lines: [
        "Mum switches her phone on. It reconnects to a chat server and asks: anything for me?",
        "The server pulls #81 from the offline store and sends it down the fresh connection.",
      ],
      scene: {
        dim: ["push"],
        hops: [
          hop("mum", "server", "I'm back", 0),
          hop("server", "store", "anything for Mum?", T),
          hop("store", "server", "#81", 2 * T, "response"),
          hop("server", "mum", "\"Landed safe\" · #81", 3 * T, "response"),
        ],
        notes: [{ node: "mum", text: "online", tone: "ok", at: 0.5 * T }],
        boards: [ticks([SENT]), queue([{ text: "#81 from Ravi (sealed)", tone: "info" }])],
      },
    },
    {
      title: "When can the server forget it?",
      lines: ["The message is on its way down to Mum's phone. The offline store still has a copy."],
      scene: {
        dim: ["push"],
        hops: [hop("server", "mum", "#81", 0, "response")],
        boards: [ticks([SENT]), queue([{ text: "#81 from Ravi (sealed)", tone: "info" }])],
      },
      choice: {
        prompt: "When should the server delete its copy of #81?",
        options: [
          { text: "As soon as it sends it", outcome: "If the connection drops halfway (lifts, tunnels, flat batteries), the message is gone forever." },
          { text: "When Mum's phone confirms it arrived", outcome: "Nothing is deleted until the phone says \"got it\". If that confirmation never comes, the server simply sends again." },
          { text: "After 30 days, whatever happens", outcome: "Safe, but storage fills up with messages that were delivered weeks ago." },
        ],
        best: 1,
        reveal: (
          <>
            <b>Delete only after an acknowledgement.</b> Mum&apos;s phone replies &quot;delivered #81&quot;, the server
            removes it from the store, and tells Ravi&apos;s phone. That&apos;s the second grey tick.
          </>
        ),
      },
    },
    {
      title: "Two grey ticks",
      lines: ["Mum's phone confirms #81. The server deletes its copy and passes the good news back to Ravi."],
      scene: {
        dim: ["push"],
        hops: [hop("mum", "server", "delivered #81", 0), hop("server", "store", "delete #81", T), hop("server", "ravi", "#81 delivered", T, "response")],
        notes: [{ node: "ravi", text: "✓✓", tone: "ok", at: 2 * T }],
        boards: [ticks([SENT, { ...DELIVERED, at: 2 * T }]), queue([{ text: "#81 from Ravi (sealed)", tone: "info", until: 2 * T }, { text: "empty", tone: "muted", at: 2 * T }])],
      },
    },
    {
      title: "What if the \"got it\" is lost?",
      lines: [
        "Sometimes the phone receives the message, but its confirmation never reaches the server. So the server sends #81 again.",
        "Mum's phone already has #81. It recognises the ID and quietly ignores the copy. She sees the message once.",
      ],
      scene: {
        dim: ["push"],
        hops: [hop("mum", "server", "delivered #81", 0, "fail", { lost: true }), hop("server", "mum", "#81 (again)", 2 * T, "response"), hop("mum", "server", "delivered #81", 3.5 * T)],
        notes: [{ node: "mum", text: "already have #81", tone: "info", at: 3 * T }],
        boards: [ticks([SENT])],
      },
      callout: {
        name: "At least once, plus dedupe",
        body: "Retrying until acknowledged means a message can arrive more than once, but never zero times. Giving every message a unique ID lets the phone drop the extra copies. Together they look like exactly once to the user.",
        topic: "retries-idempotency",
      },
    },
    {
      title: "Blue ticks",
      lines: ["Mum opens the chat. Her phone sends a small \"read #81\" receipt the same way, and Ravi's ticks turn blue."],
      scene: {
        dim: ["push", "store"],
        hops: [hop("mum", "server", "read #81", 0), hop("server", "ravi", "#81 read", T, "response")],
        notes: [{ node: "ravi", text: "✓✓ blue", tone: "ok", at: 2 * T }],
        boards: [ticks([SENT, DELIVERED, { ...READ, at: 2 * T }])],
      },
    },
    {
      title: "Millions of open doors",
      lines: [
        "All of this relies on every online phone holding an open connection. That's a lot of connections.",
        "Back in 2012, WhatsApp's engineers wrote that they'd got a single server to hold over 2 million at once.",
      ],
      scene: { dim: ["push", "store"], notes: [{ node: "server", text: "2,000,000+ connections", tone: "info" }] },
      callout: {
        name: "Cheap idle connections",
        body: "Most connections sit idle most of the time, so a server built to hold many quiet connections cheaply (WhatsApp used Erlang on FreeBSD) can carry millions of phones.",
        topic: "realtime",
      },
    },
    {
      title: "Why it matters at WhatsApp's size",
      lines: ["Phones go offline constantly: flights, tunnels, flat batteries, nights. At this scale, store and forward isn't an edge case. It's the job."],
      scene: { boards: [ticks([SENT, DELIVERED, READ])] },
      scale: {
        figure: "100 billion",
        label: "messages exchanged on WhatsApp every day, roughly, as Facebook reported in October 2020",
        source: { label: "Facebook Q3 2020 prepared remarks", url: "https://s21.q4cdn.com/399680738/files/doc_financials/2020/q3/FB-Q3-2020-Prepared-Remarks.pdf" },
      },
    },
    {
      title: "The trade-off",
      lines: ["Mum read \"Landed safe\" with her morning chai. Here's what that reliability costs."],
      scene: { boards: [ticks([SENT, DELIVERED, READ]), queue([{ text: "empty", tone: "muted" }])] },
      tradeoff: {
        gained: [
          "Sender and recipient never need to be online at the same time",
          "No message is lost when a connection drops: it's resent until acknowledged",
          "Ticks tell the sender exactly how far a message got",
        ],
        cost: [
          "Storage for every undelivered message, plus clean-up",
          "Acks and receipts double the number of small messages",
          "Duplicates are possible, so every message needs an ID and the app must dedupe",
          "Millions of always-open connections to keep alive",
        ],
        small:
          "In your own app, anything that must reach a user who may be offline (notifications, emails, webhooks) wants the same pattern: store it, deliver it, delete it only after an acknowledgement, and make duplicates harmless.",
      },
    },
  ],
  check: [
    {
      id: "cs1",
      prompt: "Mum's phone is off when Ravi sends. What does the chat server do?",
      options: ["Rejects the message", "Keeps retrying her phone every second", "Stores it and delivers it when she reconnects", "Emails it to her"],
      answer: 2,
      explain: "Store and forward: the message waits in an offline store until her phone comes back.",
    },
    {
      id: "cs2",
      prompt: "When is the stored copy deleted?",
      options: ["Right after it's sent to Mum's phone", "When Mum's phone acknowledges it", "When Ravi reads it", "Never"],
      answer: 1,
      explain: "Deleting only after an acknowledgement means a dropped connection can't lose the message.",
    },
    {
      id: "cs3",
      prompt: "The acknowledgement is lost, so the server resends #81. Why doesn't Mum see it twice?",
      options: ["The server checks first", "Her phone recognises message ID #81 and ignores the copy", "WhatsApp waits 30 days", "The push service filters it"],
      answer: 1,
      explain: "At-least-once delivery plus de-duplication by message ID.",
    },
    {
      id: "cs4",
      prompt: "What does the second grey tick mean?",
      options: ["The message left Ravi's phone", "The message reached Mum's phone", "Mum read the message", "The message was stored"],
      answer: 1,
      explain: "One tick: the server has it. Two grey ticks: delivered to the phone. Blue: read.",
    },
  ],
  sources: [
    { label: "WhatsApp Privacy Policy: undelivered messages kept up to 30 days", url: "https://www.whatsapp.com/legal/privacy-policy" },
    { label: "WhatsApp Help Center: check marks", url: "https://faq.whatsapp.com/665923838265756" },
    { label: "WhatsApp blog: 1 million is so 2011 (2012)", url: "https://blog.whatsapp.com/1-million-is-so-2011" },
    { label: "Facebook Q3 2020 prepared remarks", url: "https://s21.q4cdn.com/399680738/files/doc_financials/2020/q3/FB-Q3-2020-Prepared-Remarks.pdf" },
  ],
};
