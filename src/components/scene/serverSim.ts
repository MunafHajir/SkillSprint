/**
 * Tiny discrete simulation of clients talking to one server.
 * Pure: `tick(state, params, dt)` returns the next state. The scene renders it.
 *
 * Model: each client sends a request, waits for the answer, "thinks", then sends again.
 * The server works on at most `workers` requests at once; the rest wait in a FIFO queue.
 */

export type SimParams = {
  clients: number;
  workers: number;
  processMs: number;
  powerOn: boolean;
  travelMs: number;
  thinkMs: number;
};

export type SimPacket = {
  id: number;
  client: number;
  kind: "request" | "response" | "fail";
  start: number;
  dur: number;
  /** when the original request left the client (for latency) */
  sentAt: number;
};

type Job = { client: number; sentAt: number; doneAt: number };

export type ClientState = {
  waiting: boolean;
  nextSendAt: number;
  last?: { ok: boolean; latency: number; at: number };
};

export type SimState = {
  t: number;
  nextId: number;
  clients: ClientState[];
  packets: SimPacket[];
  queue: { client: number; sentAt: number }[];
  working: Job[];
  latencies: number[];
  served: number;
  failed: number;
};

export const MAX_CLIENTS = 6;

export function initialSim(): SimState {
  return {
    t: 0,
    nextId: 1,
    // stagger first sends so packets don't move in lockstep
    clients: Array.from({ length: MAX_CLIENTS }, (_, i) => ({ waiting: false, nextSendAt: 300 + i * 450 })),
    packets: [],
    queue: [],
    working: [],
    latencies: [],
    served: 0,
    failed: 0,
  };
}

export function tick(prev: SimState, p: SimParams, dt: number): SimState {
  const t = prev.t + Math.min(dt, 100); // clamp big jumps (tab switch)
  let nextId = prev.nextId;
  const clients = prev.clients.map((c) => ({ ...c }));
  let packets = [...prev.packets];
  let queue = [...prev.queue];
  let working = [...prev.working];
  const latencies = [...prev.latencies];
  let { served, failed } = prev;

  const send = (client: number, kind: SimPacket["kind"], sentAt: number) => {
    packets.push({ id: nextId++, client, kind, start: t, dur: p.travelMs, sentAt });
  };

  // 1. clients send
  for (let i = 0; i < p.clients; i++) {
    const c = clients[i];
    if (!c.waiting && t >= c.nextSendAt) {
      c.waiting = true;
      send(i, "request", t);
    }
  }

  // 2. power off: everything inside the server is lost
  if (!p.powerOn && (working.length || queue.length)) {
    for (const j of [...working, ...queue]) send(j.client, "fail", j.sentAt);
    working = [];
    queue = [];
  }

  // 3. packets arriving
  const stillMoving: SimPacket[] = [];
  for (const pk of packets) {
    if (t < pk.start + pk.dur) {
      stillMoving.push(pk);
      continue;
    }
    if (pk.kind === "request") {
      if (!p.powerOn) {
        // nobody is listening: the request bounces back as a failure
        stillMoving.push({ id: nextId++, client: pk.client, kind: "fail", start: t, dur: p.travelMs, sentAt: pk.sentAt });
      } else {
        queue.push({ client: pk.client, sentAt: pk.sentAt });
      }
    } else {
      const c = clients[pk.client];
      const ok = pk.kind === "response";
      const latency = t - pk.sentAt;
      c.waiting = false;
      c.last = { ok, latency, at: t };
      c.nextSendAt = t + p.thinkMs * (ok ? 1 : 1.5);
      if (ok) {
        served++;
        latencies.push(latency);
        if (latencies.length > 12) latencies.shift();
      } else {
        failed++;
      }
    }
  }
  packets = stillMoving;

  // 4. finish work
  const done = working.filter((j) => t >= j.doneAt);
  working = working.filter((j) => t < j.doneAt);
  for (const j of done) send(j.client, "response", j.sentAt);

  // 5. pull from queue into free workers
  while (p.powerOn && working.length < p.workers && queue.length) {
    const next = queue.shift()!;
    working.push({ ...next, doneAt: t + p.processMs });
  }

  // clients removed by the slider: forget them
  for (let i = p.clients; i < MAX_CLIENTS; i++) {
    clients[i] = { waiting: false, nextSendAt: t + 300 + (i - p.clients) * 300 };
  }
  packets = packets.filter((pk) => pk.client < p.clients);
  queue = queue.filter((q) => q.client < p.clients);
  working = working.filter((j) => j.client < p.clients);

  return { t, nextId, clients, packets, queue, working, latencies, served, failed };
}

export const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
