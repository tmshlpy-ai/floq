import type { Metadata } from "next";
import "./globals.css";
import AppearanceToggle from "./components/appearance-toggle";
import ServiceWorkerRegistration from "./components/service-worker-registration";
import PlatformAnnouncement from "./components/platform-announcement";
import PWAInstallButton from "./components/pwa-install-button";
export const metadata: Metadata = {
  metadataBase: new URL("https://tmshlpy-ai.github.io/floq/"),
  title: { default: "FLOQ | فلوك — منصة تعليمية عربية", template: "%s | FLOQ" },
  description: "فلوك منصة تعليمية عربية مجانية للمدارس والجامعات، تضم بوابات منفصلة للطلاب والمعلمين والإدارة واختبارات تفاعلية ومتابعة للتقدم الدراسي.",
  applicationName: "FLOQ",
  manifest: "/floq/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "FLOQ" },
  keywords: ["فلوك","FLOQ","منصة تعليمية مجانية","اختبارات إلكترونية","تعليم عربي","اختبارات الطلاب","المرحلة الابتدائية","المرحلة الإعدادية","المرحلة الثانوية","كليات علوم الرياضة","اختبارات جامعية"],
  alternates: { canonical: "https://tmshlpy-ai.github.io/floq/" },
  openGraph: { title: "FLOQ | فلوك", description: "منصة تعليمية عربية مجانية للطلاب والمعلمين في المدارس وكليات علوم الرياضة.", url: "https://tmshlpy-ai.github.io/floq/", siteName: "FLOQ | فلوك", locale: "ar_EG", type: "website" },
  twitter: { card: "summary", title: "FLOQ | فلوك", description: "منصة تعليمية عربية مجانية للمدارس والجامعات والطلاب والمعلمين." },
  icons: { icon: [{ url: "/floq/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/floq/icon-512.png", sizes: "512x512", type: "image/png" }, { url: "/floq/icon.svg", sizes: "any", type: "image/svg+xml" }], apple: "/floq/icon-192.png" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body><PlatformAnnouncement />{children}<AppearanceToggle /><PWAInstallButton /><ServiceWorkerRegistration /></body></html>; }
