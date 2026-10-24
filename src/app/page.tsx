"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getSession } from "@/lib/auth/session";

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getSession() ? "/overview" : "/login");
  }, [router]);
  return <main className="min-h-screen bg-background" />;
}
