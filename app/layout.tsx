import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "FLOQ | فلوك", description: "منصة عربية للتعلم والاختبارات للطلاب والمعلمين." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body>{children}</body></html>; }
