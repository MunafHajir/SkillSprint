import type { Metadata } from "next";
import { GoHome } from "@/components/site/GoHome";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default function DashboardPage() {
  return <GoHome />;
}
