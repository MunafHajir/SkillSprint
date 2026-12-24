import Link from "next/link";
import { categories } from "@/content/categories";
import { ContinueCard } from "@/components/site/ContinueCard";

const LAYERS = [
  { icon: "📖", name: "Understand", color: "text-knowledge", bg: "bg-knowledge-soft", text: "A clear explanation of what it is and why it matters." },
  { icon: "🎬", name: "Visualize", color: "text-concept", bg: "bg-concept-soft", text: "An animated story you can step through and play with." },
  { icon: "🛠️", name: "Practice", color: "text-skill", bg: "bg-skill-soft", text: "A hands-on lab you run on your own machine." },
];

export default function Home() {
  return (
    <div className="space-y-14">
      <section className="pt-6 text-center">
        <p className="mx-auto mb-4 w-fit rounded-full bg-concept-soft px-4 py-1 text-sm font-semibold text-concept">
          Learn tech by seeing it happen
        </p>
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
          Don&apos;t just read about systems. <span className="text-concept">Watch them work.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-ink-soft">
          Every topic grows three things: what you <b className="text-knowledge">know</b>, what you{" "}
          <b className="text-concept">understand</b>, and what you can <b className="text-skill">do</b>.
        </p>
        <div className="mt-8 flex justify-center">
          <ContinueCard />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {LAYERS.map((l) => (
          <div key={l.name} className={`rounded-3xl p-6 ${l.bg}`}>
            <div className="text-3xl">{l.icon}</div>
            <h2 className={`mt-3 text-xl font-bold ${l.color}`}>{l.name}</h2>
            <p className="mt-1 text-ink-soft">{l.text}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-2xl font-extrabold">Categories</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) =>
            c.available ? (
              <Link
                key={c.slug}
                href={`/learn/${c.slug}`}
                className="group rounded-3xl border-2 border-ink bg-card p-6 shadow-[4px_4px_0_0_var(--ink)] transition-transform hover:-translate-y-0.5"
              >
                <div className="text-3xl">{c.emoji}</div>
                <h3 className="mt-3 text-xl font-bold">{c.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{c.tagline}</p>
                <p className="mt-4 text-sm font-semibold">{c.topics.length} topics · Start →</p>
              </Link>
            ) : (
              <div key={c.slug} className="rounded-3xl border border-dashed border-line bg-card/60 p-6 opacity-70">
                <div className="text-3xl grayscale">{c.emoji}</div>
                <h3 className="mt-3 text-xl font-bold">{c.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{c.tagline}</p>
                <p className="mt-4 text-xs font-bold uppercase tracking-wider text-ink-soft">Coming soon</p>
              </div>
            ),
          )}
        </div>
      </section>
    </div>
  );
}
