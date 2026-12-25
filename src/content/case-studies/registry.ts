import type { CaseStudyContent } from "./types";
import { stripeIdempotency } from "./stripe-idempotency";
import { whatsappOfflineDelivery } from "./whatsapp-offline-delivery";
import { youtubeUploadPipeline } from "./youtube-upload-pipeline";
import { uberNearbyDrivers } from "./uber-nearby-drivers";
import { instagramFeed } from "./instagram-feed";
import { flashSaleTickets } from "./flash-sale-tickets";

/** Built case studies. Listed ones that aren't here show as "Coming soon". */
export const caseStudyContent: Record<string, CaseStudyContent> = {
  "stripe-idempotency": stripeIdempotency,
  "whatsapp-offline-delivery": whatsappOfflineDelivery,
  "youtube-upload-pipeline": youtubeUploadPipeline,
  "uber-nearby-drivers": uberNearbyDrivers,
  "instagram-feed": instagramFeed,
  "flash-sale-tickets": flashSaleTickets,
};

export const isCaseStudyBuilt = (slug: string) => slug in caseStudyContent;
