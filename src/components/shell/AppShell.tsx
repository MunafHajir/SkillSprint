"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useHydrated } from "@/lib/progress/store";
import { BoltIcon, BookIcon, ChartIcon, FlameIcon, StoryIcon } from "./icons";
import { SidebarSlot } from "./slots";
import { useStats } from "./useStats";

const NAV = [
  { href: "/", label: "Dashboard", Icon: ChartIcon },
  { href: "/learn/system-design", label: "Learn", Icon: BookIcon },
  { href: "/case-studies", label: "Case Studies", Icon: StoryIcon },
];

const isOn = (path: string, href: string) => (href === "/" ? path === "/" || path === "/dashboard" : path.startsWith(href));

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-[#ff9f43]">
        <BoltIcon width={16} height={16} strokeWidth={2.5} />
      </span>
      SkillSprint
    </Link>
  );
}

function StatsCard() {
  const hydrated = useHydrated();
  const { xp, level, streak } = useStats();
  if (!hydrated) return <div className="h-[104px] rounded-2xl border border-line bg-paper" aria-hidden />;
  return (
    <div className="space-y-2.5 rounded-2xl border border-line p-3.5">
      <div className="flex items-center justify-between text-sm font-bold">
        <span
          className={`flex items-center gap-1.5 ${streak.current ? "text-[#c25a14]" : "text-ink-soft"}`}
          title={streak.learnedToday ? "You learned today" : "Complete a part today to keep your streak"}
        >
          <FlameIcon width={16} height={16} className={streak.current ? "text-[#ff7a2f]" : "text-line"} />
          {streak.current}-day streak
        </span>
        <span className="text-concept">Lv {level.level}</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-[#efeae1]"
        role="progressbar"
        aria-label="Progress to next level"
        aria-valuenow={Math.round(level.pct * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${level.pct * 100}%` }} />
      </div>
      <p className="text-xs text-ink-soft">
        {xp} XP · {level.next - xp} to level {level.level + 1}
      </p>
    </div>
  );
}

function Sidebar({ slotRef }: { slotRef: (el: HTMLElement | null) => void }) {
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-card px-4 py-5 lg:flex">
      <Logo />
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map(({ href, label, Icon }) => {
          const on = isOn(path, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${on ? "bg-ink text-white" : "text-ink hover:bg-paper"}`}
            >
              <Icon />
              {label}
            </Link>
          );
        })}
      </nav>
      <div ref={slotRef} className="flex flex-col gap-6 empty:hidden" />
      <div className="mt-auto">
        <StatsCard />
      </div>
    </aside>
  );
}

function MobileTopBar() {
  const hydrated = useHydrated();
  const { level, streak } = useStats();
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-paper/90 px-4 py-2.5 backdrop-blur lg:hidden">
      <Logo />
      {hydrated && (
        <div className="ml-auto flex items-center gap-1.5 text-sm font-bold">
          <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${streak.current ? "bg-skill-soft text-[#9a5b00]" : "bg-line/60 text-ink-soft"}`}>
            <FlameIcon width={14} height={14} /> {streak.current}
          </span>
          <span className="rounded-full bg-concept-soft px-2.5 py-1 text-concept">Lv {level.level}</span>
        </div>
      )}
    </header>
  );
}

function MobileTabBar() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {NAV.map(({ href, label, Icon }) => {
        const on = isOn(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${on ? "text-ink" : "text-ink-soft"}`}
          >
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${on ? "bg-ink text-white" : ""}`}>
              <Icon />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Topic pages use the full width (stage + right panel); other pages get a reading column. */
const isTopicPage = (path: string) => /^\/learn\/[^/]+\/[^/]+/.test(path);

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <SidebarSlot.Provider value={slot}>
      <div className="lg:flex">
        <Sidebar slotRef={setSlot} />
        <div className="min-w-0 flex-1 pb-20 lg:pb-0">
          <MobileTopBar />
          {isTopicPage(path) ? (
            <main>{children}</main>
          ) : (
            <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-10">{children}</main>
          )}
        </div>
      </div>
      <MobileTabBar />
    </SidebarSlot.Provider>
  );
}
