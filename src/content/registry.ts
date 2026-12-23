import type { TopicContent } from "./types";
import { whatIsAServer } from "./system-design/what-is-a-server";
import { whatIsANetwork } from "./system-design/what-is-a-network";

/**
 * Built topic content, keyed `${category}/${topic}`.
 * Topics in a roadmap but not here are shown as "being built".
 */
export const topicContent: Record<string, TopicContent> = {
  "system-design/what-is-a-server": whatIsAServer,
  "system-design/what-is-a-network": whatIsANetwork,
};

export const isTopicBuilt = (category: string, topic: string) => `${category}/${topic}` in topicContent;
