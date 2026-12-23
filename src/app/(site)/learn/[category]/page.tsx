import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categories, getCategory } from "@/content/categories";
import { Roadmap } from "@/components/learn/Roadmap";

export const dynamicParams = false;

export function generateStaticParams() {
  return categories.filter((c) => c.available).map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  return { title: getCategory(category)?.title };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const cat = getCategory(category);
  if (!cat?.available) notFound();
  return <Roadmap category={cat.slug} />;
}
