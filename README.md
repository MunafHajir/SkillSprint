# SkillSprint

Learn tech by seeing it happen. Every topic grows three things — **Knowledge** (explanation),
**Concept** (animated visualization you can play with) and **Skill** (hands-on lab) — and the dashboard
tracks progress, K/C/S growth, streaks, XP and badges.

Product decisions live in [`docs/SPEC.md`](docs/SPEC.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to ./out
```

## Where things are

| Path | What |
|---|---|
| `src/content/categories.ts` | Categories (only System Design is available in v1) |
| `src/content/system-design/roadmap.ts` | The 18-topic roadmap and which layers each topic has |
| `src/content/system-design/<topic>/` | A built topic: `knowledge.mdx`, `Scene.tsx`, `index.ts` (checks + lab) |
| `src/content/registry.ts` | Which topics are built (others show as "Being built") |
| `src/components/scene/` | Reusable scene pieces: `StoryPlayer`, `ServerBot`, `Laptop`, `Packet`, sliders, simulation |
| `src/lib/progress/store.ts` | Progress storage (localStorage, behind one `ProgressStore` interface) |
| `src/lib/progress/derive.ts` | XP, levels, streaks, growth, badges: all derived from stored facts |
| `/embed/<category>/<topic>` | Chrome-less topic pages for embedding in an LMS |

## Adding a topic

1. Create `src/content/system-design/<slug>/` with `knowledge.mdx`, `Scene.tsx` and `index.ts` exporting a `TopicContent`.
2. Register it in `src/content/registry.ts`. The slug must match the roadmap entry.

## Version pins (Node 18)

This machine runs Node 18.18, so the project is pinned to versions that still support it:
**Next.js 15.5** (16 needs Node ≥ 20.9) and **Tailwind CSS 4.1.18** (4.2+ native binaries and 4.3's
dependencies need Node 20). After upgrading Node, these can be bumped.
