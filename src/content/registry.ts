import type { TopicContent } from "./types";
import { whatIsAServer } from "./system-design/what-is-a-server";
import { whatIsANetwork } from "./system-design/what-is-a-network";
import { requestJourney } from "./system-design/request-journey";
import { dns } from "./system-design/dns";
import { httpHttps } from "./system-design/http-https";
import { latencyThroughput } from "./system-design/latency-throughput";
import { scalingUpVsOut } from "./system-design/scaling-up-vs-out";
import { loadBalancing } from "./system-design/load-balancing";
import { caching } from "./system-design/caching";
import { cdns } from "./system-design/cdns";
import { statelessSessions } from "./system-design/stateless-sessions";
import { reverseProxyGateway } from "./system-design/reverse-proxy-gateway";
import { sqlVsNosql } from "./system-design/sql-vs-nosql";
import { indexes } from "./system-design/indexes";
import { transactions } from "./system-design/transactions";
import { replication } from "./system-design/replication";
import { sharding } from "./system-design/sharding";
import { consistentHashing } from "./system-design/consistent-hashing";
import { capTheorem } from "./system-design/cap-theorem";
import { uniqueIds } from "./system-design/unique-ids";
import { objectStorage } from "./system-design/object-storage";
import { apiStyles } from "./system-design/api-styles";
import { monolithVsMicroservices } from "./system-design/monolith-vs-microservices";
import { retriesIdempotency } from "./system-design/retries-idempotency";
import { messageQueues } from "./system-design/message-queues";
import { pubSub } from "./system-design/pub-sub";
import { realtime } from "./system-design/realtime";
import { availabilitySlos } from "./system-design/availability-slos";
import { redundancyFailover } from "./system-design/redundancy-failover";
import { rateLimiting } from "./system-design/rate-limiting";
import { circuitBreakers } from "./system-design/circuit-breakers";
import { backpressure } from "./system-design/backpressure";
import { observability } from "./system-design/observability";
import { requirementsTradeoffs } from "./system-design/requirements-tradeoffs";
import { estimation } from "./system-design/estimation";
import { urlShortener } from "./system-design/url-shortener";
import { newsFeed } from "./system-design/news-feed";
import { chatApp } from "./system-design/chat-app";
import { ticketBooking } from "./system-design/ticket-booking";
import { videoStreaming } from "./system-design/video-streaming";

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
  "system-design/latency-throughput": latencyThroughput,
  "system-design/scaling-up-vs-out": scalingUpVsOut,
  "system-design/load-balancing": loadBalancing,
  "system-design/caching": caching,
  "system-design/cdns": cdns,
  "system-design/stateless-sessions": statelessSessions,
  "system-design/reverse-proxy-gateway": reverseProxyGateway,
  "system-design/sql-vs-nosql": sqlVsNosql,
  "system-design/indexes": indexes,
  "system-design/transactions": transactions,
  "system-design/replication": replication,
  "system-design/sharding": sharding,
  "system-design/consistent-hashing": consistentHashing,
  "system-design/cap-theorem": capTheorem,
  "system-design/unique-ids": uniqueIds,
  "system-design/object-storage": objectStorage,
  "system-design/api-styles": apiStyles,
  "system-design/monolith-vs-microservices": monolithVsMicroservices,
  "system-design/retries-idempotency": retriesIdempotency,
  "system-design/message-queues": messageQueues,
  "system-design/pub-sub": pubSub,
  "system-design/realtime": realtime,
  "system-design/availability-slos": availabilitySlos,
  "system-design/redundancy-failover": redundancyFailover,
  "system-design/rate-limiting": rateLimiting,
  "system-design/circuit-breakers": circuitBreakers,
  "system-design/backpressure": backpressure,
  "system-design/observability": observability,
  "system-design/requirements-tradeoffs": requirementsTradeoffs,
  "system-design/estimation": estimation,
  "system-design/url-shortener": urlShortener,
  "system-design/news-feed": newsFeed,
  "system-design/chat-app": chatApp,
  "system-design/ticket-booking": ticketBooking,
  "system-design/video-streaming": videoStreaming,
};

export const isTopicBuilt = (category: string, topic: string) => `${category}/${topic}` in topicContent;
