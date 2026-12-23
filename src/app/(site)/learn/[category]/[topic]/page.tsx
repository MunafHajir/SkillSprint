import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategory } from "@/content/categories";
import { topicContent } from "@/content/registry";
import { TopicView } from "@/components/learn/TopicView";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(topicContent).map((k) => {
    const [category, topic] = k.split("/");
    return { category, topic };
  });
}

export async function generateMetadata({ params }: { params: Promise<{ category: string; topic: string }> }): Promise<Metadata> {
  const { category, topic } = await params;
  return { title: getCategory(category)?.topics.find((t) => t.slug === topic)?.title };
}

export default async function TopicPage({ params }: { params: Promise<{ category: string; topic: string }> }) {
  const { category, topic } = await params;
  if (!topicContent[`${category}/${topic}`]) notFound();
  return <TopicView category={category} topic={topic} />;
}
