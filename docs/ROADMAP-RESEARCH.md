# System Design roadmap: research & proposal

Status: **proposal, not decided.** Researched 2026-12-24. Once decisions are made, `docs/SPEC.md` §4 and
`src/content/system-design/roadmap.ts` get updated.

---

## 1. What the two inspiration sites do

### roadmap.sh/system-design: a reference map

- Data: roadmap.sh's public roadmap JSON (the page itself is rendered by JavaScript).
- **~27 topics, ~100+ subtopics**, drawn as one big chart. The first half follows the classic "System Design Primer"
  list. The second half is mostly the **Azure cloud design patterns** catalogue.
- Order, roughly: What is system design → performance vs scalability → latency vs throughput →
  availability vs consistency (CAP, consistency patterns, fail-over, replication, availability in numbers) →
  background jobs → DNS → CDNs (push/pull) → load balancers (L4/L7, algorithms, LB vs reverse proxy, horizontal scaling) →
  application layer (microservices, service discovery) → databases (SQL vs NoSQL, replication, sharding, federation,
  denormalization, SQL tuning, KV/document/wide-column/graph) → caching (where: client/CDN/web/DB/app; how: cache-aside,
  write-through, write-behind, refresh-ahead) → asynchronism (queues, task queues, back pressure) → idempotency →
  communication (HTTP, TCP, UDP, RPC, REST, gRPC, GraphQL) → performance antipatterns (busy DB, chatty I/O, retry storm,
  noisy neighbour…) → monitoring (health, availability, performance, security, usage; instrumentation; alerts) →
  cloud patterns (CQRS, event sourcing, sharding, materialized view, sidecar, ambassador, strangler fig, gateway
  routing/offloading/aggregation, BFF, pub/sub, competing consumers, claim check, choreography…) → reliability
  (circuit breaker, bulkhead, retry, throttling, leader election, compensating transaction, health endpoint) → security
  (federated identity, gatekeeper, valet key).
- Each node is a **short description plus external links**. There's no hands-on work, no checks and **no design
  problems**, and it doesn't explain its order. Breadth is great; it's a checklist rather than a course.

### fanout.sh: a deep, text-first course

- The `/roadmaps/system-design` page loads empty without JavaScript. The real curriculum is the "System Design
  Course": **18 modules, 178 lessons**.
- Modules: Foundations (requirements, NFRs, trade-offs, capacity estimation, scaling, monolith vs microservices,
  "when not to add infrastructure") → APIs & protocols (REST/gRPC, TCP/UDP, gateway vs LB, retries/timeouts/idempotency,
  backpressure, tail latency, load shedding) → data modeling & SQL (indexes, B-trees, query plans, locking, MVCC, WAL) →
  NoSQL, partitioning & IDs (sharding, hot partitions, consistent hashing, Snowflake IDs, pagination, Bloom filters) →
  caching → distributed coordination (consistency models, replication, CAP/PACELC, clocks, consensus, leader election,
  locks, circuit breakers, gossip) → storage engines (LSM, Bitcask, object storage) → async work & streams → search →
  analytics & sketches → realtime & feeds → geo → media/files/CDN → reliability & ops (SLOs, incidents, migrations,
  backups, DR, rate limiting, multi-tenancy) → **design walkthroughs** (URL shortener ×2, product listing, collaborative
  editor, S3, Kafka-style log, notifications, ticket booking, payments, search, recommendations, chat, feed, nearby,
  ride matching, video, file sync…) → **company case studies** (Instagram, Stripe idempotency keys, Discord messages,
  Dynamo paper, GitLab DB incident).
- Lessons are **opinionated prose built around one running example** (a URL shortener whose numbers carry through
  later lessons). Some are marked "with code", and most depth is behind a Pro paywall. There's no visible progress
  tracking, quizzes or visuals.
- Strength: real depth and trade-off thinking. Weakness: very long, depth-first, niche in places (Bitcask, FlockDB,
  t-digest) and text-heavy.

### What we take from each

| Idea | From | Use in SkillSprint |
|---|---|---|
| Wide coverage of core building blocks | roadmap.sh | Fill our gaps: API styles, idempotency, consistency models, availability "nines", failover, back pressure, monitoring, resilience patterns |
| Thinking method: requirements → estimates → trade-offs | fanout | A short "design method" stage before the design problems |
| One running example carried through lessons | fanout | Use **one product** across topics so the scenes tell a continuing story (see §3) |
| Design walkthroughs + real case studies | fanout | A "Design problems" stage; case studies as short extra reading |
| "When *not* to add infrastructure" | fanout | Every scaling topic's Visualize ends with "what this costs you" |
| Antipatterns (retry storm, chatty I/O, noisy neighbour) | roadmap.sh | Great **Visualize** material: show the failure happening |

**Our difference:** neither site *shows* systems working or makes you run anything. Each SkillSprint topic gives you a
scene you can break and a lab you run, and we measure U/V/P growth.

---

## 2. Gaps in our current 18-topic roadmap

Covered well: request path, DNS, HTTP/TLS, latency, scaling, LB, caching, CDN, SQL/NoSQL, indexes, replication,
sharding, CAP, queues, rate limiting, URL shortener.

Missing, and present in both sites: **API styles & protocols** (REST/gRPC/GraphQL, TCP vs UDP),
**timeouts/retries/idempotency**, **transactions & isolation**, **consistent hashing**, **consistency models**,
**unique IDs at scale**, **availability, SLOs & failover**, **microservices vs monolith**, **reverse proxy / API gateway**,
**pub/sub & event-driven**, **realtime (WebSockets/SSE/polling)**, **back pressure & load shedding**,
**circuit breakers & bulkheads**, **observability**, **object storage**, **requirements & estimation**, and more than
one design problem.

---

## 3. Proposed roadmap: 7 stages, 40 topics

Topics 1–10 are already built and keep their slugs, so nobody loses progress. **New** = not in today's roadmap.
Parts: U = Understand · V = Visualize · P = Practice (Node-only lab).

**Running example (proposal):** a fictional app, **"Snip"**, that grows from one laptop server to millions of users.
Scenes reuse its characters, and the design problems at the end are other apps.

### Stage 1: Foundations *(built)*
| # | Topic | Parts | Visualize idea | Practice idea |
|---|---|---|---|---|
| 1 | What is a server? | U V P | ✅ built | ✅ built |
| 2 | What is a network? | U V | ✅ built | |
| 3 | How a request travels | U V P | ✅ built | ✅ built |
| 4 | DNS | U V P | ✅ built | ✅ built |
| 5 | HTTP & HTTPS | U V P | ✅ built | ✅ built |

### Stage 2: Scaling the web tier *(5 built + 2 new)*
| # | Topic | Parts | Visualize idea | Practice idea |
|---|---|---|---|---|
| 6 | Latency & throughput | U V | ✅ built | |
| 7 | Scaling up vs out | U V | ✅ built | |
| 8 | Load balancing | U V P | ✅ built | ✅ built |
| 9 | Caching | U V P | ✅ built | ✅ built |
| 10 | CDNs | U V | ✅ built | |
| 11 | **New:** Stateless servers & sessions | U V P | A login breaks when the LB sends the user to another server; fix it with sticky sessions, then with a shared session store | Two Node servers + round-robin; watch the session get lost, then move it to a shared store |
| 12 | **New:** Reverse proxies & API gateways | U V | One front door: TLS, auth, routing `/api` vs `/images`, rate limits, all moved out of the app servers | |

### Stage 3: Data *(5 from today's plan + 4 new)*
| # | Topic | Parts | Visualize idea | Practice idea |
|---|---|---|---|---|
| 13 | SQL vs NoSQL | U V | The same data as tables vs documents; query patterns light up which fits | |
| 14 | Indexes | U V P | Full scan vs B-tree walk, counting rows touched | Node SQLite: 1M rows, `EXPLAIN QUERY PLAN` before and after an index |
| 15 | **New:** Transactions & isolation | U V P | Two people buy the last ticket at the same time; lost update vs locking | Node SQLite: race two writers, then fix with a transaction |
| 16 | Replication | U V | Leader + followers, replication lag shows a stale read; the leader dies and failover happens | |
| 17 | Sharding | U V | Users split across shards; a celebrity creates a hot shard | |
| 18 | **New:** Consistent hashing | U V P | A hash ring; add/remove a server and see how few keys move (vs `hash % N`) | Node script: compare keys moved with modulo vs a ring |
| 19 | CAP & consistency models | U V | Network partition between two replicas: choose to refuse writes (C) or accept divergent ones (A); strong vs eventual | |
| 20 | **New:** Unique IDs at scale | U V P | Auto-increment collides across shards; UUID vs Snowflake bits animated | Node: generate Snowflake-style IDs, check ordering and collisions |
| 21 | **New:** Object storage & big files | U V | Uploads go straight to a bucket via a signed URL, not through the app server; CDN in front | |

### Stage 4: Services talking to services *(1 from today + 5 new)*
| # | Topic | Parts | Visualize idea | Practice idea |
|---|---|---|---|---|
| 22 | **New:** API styles: REST, gRPC, GraphQL | U V | Same "get profile + posts" done three ways; count round trips and bytes | |
| 23 | **New:** Monolith vs microservices | U V | One deployable vs many; a change ripples, a failure spreads, network calls add latency | |
| 24 | **New:** Timeouts, retries & idempotency | U V P | A payment request times out; a blind retry double-charges; an idempotency key fixes it | Node: flaky server + client with retries, then add an idempotency key |
| 25 | Message queues | U V P | Producer bursts, queue absorbs, workers drain; add workers and watch lag drop | Node: in-process queue + workers, measure lag |
| 26 | **New:** Pub/sub & event-driven design | U V | One "order placed" event fans out to email, inventory and analytics; add a subscriber without touching the producer | |
| 27 | **New:** Realtime: polling, SSE, WebSockets | U V P | A chat with polling (wasted requests) vs SSE vs WebSocket (push) | Node: build all three, count requests per minute |

### Stage 5: Reliability *(1 from today + 5 new)*
| # | Topic | Parts | Visualize idea | Practice idea |
|---|---|---|---|---|
| 28 | **New:** Availability, SLOs & the nines | U V | 99% vs 99.99% as downtime per year; components in series multiply, redundancy adds nines | |
| 29 | **New:** Redundancy & failover | U V | Active-passive vs active-active; heartbeat stops and the standby takes over | |
| 30 | Rate limiting | U V P | Token bucket filling and draining; a bot gets 429s, normal users don't | Node: token-bucket middleware, hammer it with a script |
| 31 | **New:** Circuit breakers & bulkheads | U V P | A slow dependency drags everything down (retry storm); the breaker opens, fails fast, then half-opens | Node: slow service + breaker, watch states change |
| 32 | **New:** Back pressure & load shedding | U V | Overload: queues grow without limit vs shedding low-priority work to keep the core alive | |
| 33 | **New:** Observability: logs, metrics, traces | U V P | One slow request traced across 4 services; the trace waterfall shows the culprit | Node: add request IDs + timing logs, find the slow step |

### Stage 6: The design method *(new)*
| # | Topic | Parts | Visualize idea | Practice idea |
|---|---|---|---|---|
| 34 | **New:** Requirements & trade-offs | U P | | Turn a vague brief into functional/non-functional requirements; compare with a model answer |
| 35 | **New:** Back-of-the-envelope estimation | U V P | Users → requests/sec → storage/year → servers, with sliders | Estimate a given app; check against a worked answer |

### Stage 7: Design problems *(today's capstone + 4 new)*
Each is mainly **Practice** (design exercise or build lab), with a short **Visualize** walkthrough of a reference design.
| # | Problem | Parts | Main ideas exercised |
|---|---|---|---|
| 36 | URL shortener | V P | IDs, caching, DB index, rate limit (✅ build lab already planned) |
| 37 | **New:** News feed | V P | Fan-out on write vs read, caching, celebrities |
| 38 | **New:** Chat app | V P | WebSockets, presence, message storage, ordering |
| 39 | **New:** Ticket booking | V P | Transactions, locking, holds that expire, flash-sale load |
| 40 | **New:** Video upload & streaming | V P | Object storage, transcoding queue, CDN, adaptive bitrate |

### Counts
- 40 topics: **10 built**, 8 from the current plan still to build, **22 new**.
- Parts: U 35 · V 39 · P 24. All three part types stay well represented.

---

## 3b. Case studies: a second track next to the roadmap

**Design problems** (Stage 7): *you* design the system. **Case studies**: the *story* of how a real product solves
**one particular thing**. Format inspired by growth.design's case studies (researched 2026-12-24), but built in our own way.

### What growth.design does (format only)
- A click-through deck of about 22 slides with a stated length (5–6 min). The cover gives a title, a one-line promise and the duration.
- A **first-person narrator** goes through one real flow screen by screen, reacting out loud.
- Boxed **principle callouts** name a concept and explain it in 2–4 sentences, with sources in footnotes.
- **"Can you guess…?"** questions before a reveal. These are rhetorical, not graded.
- The ending is a recap, a grade, a bonus cheat sheet and a "you completed case study #N" card.
- **One flow, one lens** per case study. Titles follow "Company: the lesson".

### Our format: "Case Study"
- **Title = company + the one thing**, e.g. *"WhatsApp: how a message reaches a phone that's switched off."*
- **Cover**: the question, about 6 min, and the roadmap topics it uses (links, e.g. Queues · Realtime · Replication).
- **Hook**: a fictional user does one everyday thing (Asha sends "on my way"; her friend's phone is in a tunnel).
- **8–14 click-through beats.** Each beat is an **animated architecture scene** built from our scene pieces (the
  packet moves one hop per click), with 1–3 short narrator lines. It's like a Visualize scene told as a story.
- **Concept callouts** in the story: "Store-and-forward", "Fan-out", "Idempotency key". Each links to its roadmap topic.
- **"What would you do?"** before key reveals. Pick an option, then see what they did and why.
- **Scale moment**: the real numbers that force the design. Only publicly reported figures, with a source link.
- **Trade-off card** at the end: what they gained, what it cost, and what they'd do differently at small scale.
- **Check + Mark complete** like any part, so case studies earn XP and feed **Visualize** growth.
- **Honesty rule:** "based on public engineering talks and blogs, simplified". Sources are listed, there are no logos, and
  nothing is presented as internal or official.

### Proposed case studies (one thing each)
| Case study | The one thing | Roadmap topics it uses |
|---|---|---|
| **WhatsApp** | How a message reaches a phone that's offline (and the ✓✓ ticks) | Realtime, queues, store-and-forward, replication |
| **YouTube** | How an upload becomes playable everywhere, at any speed | Object storage, queues, transcoding, CDN, adaptive bitrate |
| **Uber** | How a nearby driver is found in seconds | Geo-indexing, location update streams, sharding, matching |
| **Instagram** | How your feed loads instantly, even when a celebrity posts | Fan-out on write vs read, caching, the hot-key problem |
| **Stripe** | How a payment never charges twice | Timeouts, retries, idempotency keys |
| **Ticketmaster-style flash sale** | How a 5-minute on-sale doesn't melt the site | Virtual waiting room, queues, locking, rate limiting |
| **Netflix** | How playback survives servers dying | Redundancy, CDN at the ISP, chaos testing |
| **Google Docs** | How two people type in the same sentence | Realtime, conflict resolution (OT/CRDT idea) |
| **Discord** | How trillions of messages stay fast to load | Sharding, picking a database, hot partitions |
| **Amazon cart** | How the cart is always available | Availability vs consistency, eventual consistency |

---

## 4. Deliberately left out (for a later "Advanced" track)

From fanout/roadmap.sh, but too deep or niche for working devs filling gaps: storage engines (LSM, B-tree
internals, WAL), consensus & leader election (Raft), distributed locks, gossip, CQRS & event sourcing, search &
inverted indexes, geo/proximity search, probabilistic sketches (Bloom, HyperLogLog), multi-region & DR, the full
cloud-patterns catalogue (sidecar, ambassador, strangler fig…), security patterns.

---

## 5. Decisions

Made 2026-12-24:
1. **Scope:** all 40 topics. ✅
2. **Order:** design method stays late (Stage 6). ✅
3. **Running example:** one fictional app ("Snip") across the scenes. ✅
4. **Two applied tracks:** design problems (Stage 7) **and** separate story-style case studies (§3b). ✅
5. **Case studies:** yes, as the full story format in §3b (replaces the "short extra reading" idea). ✅
6. **Advanced track:** parked for later. ✅

Still open: see the next round (case-study placement, rewards, first set, build order).
