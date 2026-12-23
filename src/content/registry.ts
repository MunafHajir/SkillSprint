import type { TopicContent } from "./types";
import { whatIsAServer } from "./system-design/what-is-a-server";
import { whatIsANetwork } from "./system-design/what-is-a-network";
import { requestJourney } from "./system-design/request-journey";
import { dns } from "./system-design/dns";
import { httpHttps } from "./system-design/http-https";

/**
 * Built topic content, keyed `${category}/${topic}`.
 * Topics in a roadmap but not here are shown as "being built".
 */
export const topicContent: Record<string, TopicContent> = {
  "system-design/what-is-a-server": whatIsAServer,
  "system-design/what-is-a-network": whatIsANetwork,
  "system-design/request-journey": requestJourney,
  "system-design/dns": dns,
  "system-design/http-https": httpHttps,
};

export const isTopicBuilt = (category: string, topic: string) => `${category}/${topic}` in topicContent;
