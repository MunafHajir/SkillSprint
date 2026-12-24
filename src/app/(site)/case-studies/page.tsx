import type { Metadata } from "next";
import { CaseStudyList } from "@/components/case-study/CaseStudyList";

export const metadata: Metadata = { title: "Case Studies" };

export default function CaseStudiesPage() {
  return <CaseStudyList />;
}
