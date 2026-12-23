# SkillSprint — v1 Spec

A visual, playful way for **working developers** to learn tech. Each topic is learned through
up to three layers — **Knowledge**, **Concept**, **Skill** — and the app tracks how much each one grows.

Status: personal project; may later be embedded in our LMS.

---

## 1. Audience & platform

- **Audience:** working developers filling gaps (e.g. a frontend dev learning system design).
- **Platform:** responsive web app. Knowledge and Concept layers must work on a phone; Skill labs assume a laptop.

## 2. Categories

System Design · DevOps · AI · Frontend · Backend · Git · Database.

- **v1 ships System Design only.** All other categories are shown as "Coming soon".

## 3. Learning model

### Layers

| Layer | What it is | Check |
|---|---|---|
| **Knowledge** (K) | A written explanation. | Short multiple-choice quiz. |
| **Concept** (C) | A guided **animated story** (step / play through a scenario) with **adjustable settings** at the end (e.g. number of clients, processing time, server on/off). | "Predict what happens" questions about the scene. |
| **Skill** (S) | Something the learner does themselves: a **local hands-on lab** (Docker, curl, nginx, Redis…) where something can actually run, otherwise a **design exercise** compared with a model answer. | Questions about **what they observed** in the lab — hard to answer without doing it. |

Rules:

- A topic has **1–3 layers**. Each category roadmap must contain all three layer types several times.
- Every layer has a **manual "Mark complete"** button and a **check**. They are independent:
  the button drives *progress*, the check drives *growth*.
- Checks can be **retaken without limit**; the **best score** counts.
- **All topics are open**; the roadmap highlights a **"Recommended next"** topic (first unfinished topic in roadmap order).

## 4. System Design roadmap (18 topics)

`K` Knowledge · `C` Concept · `S` Skill

**Stage 1 — Foundations** *(built first)*
1. What is a server? — K C S (run a tiny server locally)
2. What is a network? IPs, ports, packets — K C
3. How a request travels client → server — K C S (trace it with `curl -v`)
4. DNS: from a name to an IP — K C S (`dig` / `nslookup`)
5. HTTP & HTTPS (what TLS adds) — K C S

**Stage 2 — Scaling**
6. Latency & throughput — K C
7. Scaling up vs out — K C
8. Load balancing — K C S (nginx + 3 app servers)
9. Caching — K C S (Redis)
10. CDNs — K C

**Stage 3 — Data**
11. Databases: SQL vs NoSQL — K C
12. Indexes — K C S
13. Replication — K C
14. Sharding — K C
15. CAP theorem — K C

**Stage 4 — Reliability & async**
16. Message queues — K C S (queue lab)
17. Rate limiting — K C S
18. Capstone: design a URL shortener — S (design exercise)

## 5. Motivation & dashboard

### Progress vs Growth (shown separately)

- **Progress** = completed layers ÷ total layers (per category and overall).
- **Growth** = one score per layer type, K / C / S, 0–100:
  `sum of best check scores for layers of that type ÷ number of layers of that type in the roadmap`.
  Clicking "complete" without passing checks gives progress but little growth.
- Dashboard shows growth as a **3-axis (K/C/S) chart** plus **growth over time**.

### Streak

- A **learning day** = a calendar day (learner's local timezone) on which at least one layer was **completed**.
- **Streak** = consecutive learning days, ending today or yesterday. No streak freezes in v1.

### XP & levels

- Completing a layer: **K = 10, C = 20, S = 40** XP.
- Check bonus: up to **+50%** of the layer's base XP, scaled by the best check score.
- XP per layer is capped (max 1.5 × base); repeating things never earns extra XP.
- Levels come from total XP on a gently steepening curve.

### Badges (v1)

| Badge | Earned when |
|---|---|
| First Step | first layer completed |
| Stage Clear ×4 | every layer in a stage completed (one badge per stage) |
| Hands Dirty | first Skill layer completed |
| Visual Thinker | 10 Concept layers completed |
| On Fire | 7-day streak |
| Unstoppable | 30-day streak |
| Perfectionist | 100% on 5 checks |
| Architect | capstone completed |

## 6. Technical decisions

- **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS, **Motion** (Framer Motion) for animated SVG scenes,
  **MDX** for written content. Static export, deployed on Vercel.
  - Next.js 15.5 for now because the dev machine runs Node 18.18 (Next.js 16 needs Node ≥ 20.9). Upgrade with Node.
- **Visualizations are code:** each Concept layer is a React/SVG scene built from reusable pieces
  (client, server, packet, …) so new topics get cheaper over time.
- **No backend in v1.** All progress lives in the browser (`localStorage`) behind a single storage interface,
  so it can later be swapped for a server or the LMS.
  - Only raw facts are stored (layer completions, check attempts); XP, levels, streaks, growth and badges are **derived**.
  - **Export / Import progress** as a JSON file from the dashboard (backup + future migration format).
- **LMS readiness:** every topic has its own URL and an embed version without site chrome
  (`/embed/<category>/<topic>`). Content stays in portable files (MDX + typed data). No SCORM/LTI yet.
- **Look:** **light mode**, playful but clean — friendly illustrated pieces (servers as little characters,
  requests as moving packets) and one accent colour per layer: Knowledge = blue `#2f6fea`, Concept = magenta `#c2389a`, Skill = amber `#c77700` (validated as a colour-blind-safe categorical palette).

## 7. Out of scope for v1

Accounts / sign-in, backend & cross-device sync, payments, admin/CMS, SCORM/LTI, streak freezes,
categories other than System Design.
