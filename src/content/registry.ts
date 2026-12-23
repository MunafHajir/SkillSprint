import type { TopicContent } from "./types";
import { whatIsAServer } from "./system-design/what-is-a-server";

/**
 * Built topic content, keyed `${category}/${topic}`.
 * Topics in a roadmap but not here are shown as "being built".
 */
export const topicContent: Record<string, TopicContent> = {
  "system-design/what-is-a-server": whatIsAServer,
};

export const isTopicBuilt = (category: string, topic: string) => `${category}/${topic}` in topicContent;
