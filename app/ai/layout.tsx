import type { Metadata } from "next";
export const metadata: Metadata = { title: "مركز مساعد فلوك الذكي", robots: { index: false, follow: false } };
export default function AILayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
