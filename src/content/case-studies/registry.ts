import type { CaseStudyContent } from "./types";
import { stripeIdempotency } from "./stripe-idempotency";

/** Built case studies. Listed ones that aren't here show as "Coming soon". */
export const caseStudyContent: Record<string, CaseStudyContent> = {
  "stripe-idempotency": stripeIdempotency,
};

export const isCaseStudyBuilt = (slug: string) => slug in caseStudyContent;
