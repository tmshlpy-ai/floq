import type { Metadata } from "next";
import "./globals.css";
import AppearanceToggle from "./components/appearance-toggle";
import ServiceWorkerRegistration from "./components/service-worker-registration";
import PlatformAnnouncement from "./components/platform-announcement";
import PWAInstallButton from "./components/pwa-install-button";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://smart-test-unified.vercel.app/"),
  title: { default: "SMART TEST | اختبر بذكاء", template: "%s | SMART TEST" },
  description: "اختبر بذكاء منصة تعليمية عربية مجانية للمدارس والجامعات، تضم بوابات منفصلة للطلاب والمعلمين والإدارة واختبارات تفاعلية ومتابعة للتقدم الدراسي.",
  applicationName: "SMART TEST",
  manifest: process.env.GITHUB_PAGES === "true" ? "/floq/manifest.webmanifest" : "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "SMART TEST" },
  keywords: ["اختبر بذكاء","SMART TEST","منصة تعليمية مجانية","اختبارات إلكترونية","تعليم عربي","اختبارات الطلاب","المرحلة الابتدائية","المرحلة الإعدادية","المرحلة الثانوية","كليات علوم الرياضة","اختبارات جامعية"],
  alternates: { canonical: process.env.NEXT_PUBLIC_SITE_URL || "https://smart-test-unified.vercel.app/" },
  openGraph: { title: "SMART TEST | اختبر بذكاء", description: "منصة تعليمية عربية مجانية للطلاب والمعلمين في المدارس وكليات علوم الرياضة.", url: process.env.NEXT_PUBLIC_SITE_URL || "https://smart-test-unified.vercel.app/", siteName: "SMART TEST | اختبر بذكاء", locale: "ar_EG", type: "website" },
  twitter: { card: "summary", title: "SMART TEST | اختبر بذكاء", description: "منصة تعليمية عربية مجانية للمدارس والجامعات والطلاب والمعلمين." },
  icons: { icon: [{ url: process.env.GITHUB_PAGES === "true" ? "/floq/icon-192.png" : "/icon-192.png", sizes: "192x192", type: "image/png" }, { url: process.env.GITHUB_PAGES === "true" ? "/floq/icon-512.png" : "/icon-512.png", sizes: "512x512", type: "image/png" }, { url: process.env.GITHUB_PAGES === "true" ? "/floq/icon.svg" : "/icon.svg", sizes: "any", type: "image/svg+xml" }], apple: (process.env.GITHUB_PAGES === "true" ? "/floq/icon-192.png" : "/icon-192.png") },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body><PlatformAnnouncement />{children}<AppearanceToggle /><PWAInstallButton /><ServiceWorkerRegistration /></body></html>; }
