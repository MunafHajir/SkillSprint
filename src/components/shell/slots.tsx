"use client";

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Slots let a page put content into the app frame without prop drilling:
 * - the sidebar slot (topic steps + stage list), owned by AppShell
 * - the topic panel slot (step explanation, settings, stats), owned by TopicView
 * When a slot is missing (embed page, tests) the caller renders inline instead.
 */
export const SidebarSlot = createContext<HTMLElement | null>(null);
export const PanelSlot = createContext<HTMLElement | null>(null);

export const useSidebarSlot = () => useContext(SidebarSlot);
export const usePanelSlot = () => useContext(PanelSlot);

export function InSlot({ node, children }: { node: HTMLElement | null; children: ReactNode }) {
  return node ? createPortal(children, node) : null;
}

/** Concept stories report whether the learner has reached the last step (TopicView uses it to emphasise "Mark complete"). */
export const StoryEndSlot = createContext<((atEnd: boolean) => void) | null>(null);
export const useStoryEnd = () => useContext(StoryEndSlot);
