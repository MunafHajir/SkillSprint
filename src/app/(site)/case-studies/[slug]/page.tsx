import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { caseStudyList } from "@/content/case-studies/catalog";
import { caseStudyContent } from "@/content/case-studies/registry";
import { CaseStudyView } from "@/components/case-study/CaseStudyView";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(caseStudyContent).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = caseStudyList.find((x) => x.slug === slug);
  return { title: c ? `${c.company}: ${c.thing}` : undefined };
}

export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!caseStudyContent[slug]) notFound();
  return <CaseStudyView slug={slug} />;
}
