"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Old /dashboard links: the dashboard now lives at /. */
export function GoHome() {
  const router = useRouter();
  useEffect(() => router.replace("/"), [router]);
  return (
    <p className="text-ink-soft">
      The dashboard has moved.{" "}
      <Link href="/" className="font-semibold text-ink underline">
        Open it
      </Link>
    </p>
  );
}
