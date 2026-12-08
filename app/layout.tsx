import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://tmshlpy-ai.github.io/floq/"),
  title: { default: "FLOQ | فلوك — منصة تعليمية عربية", template: "%s | FLOQ" },
  description: "فلوك منصة تعليمية عربية مجانية للطلاب والمعلمين، تضم بوابات منفصلة واختبارات تفاعلية ومتابعة للتقدم الدراسي.",
  applicationName: "FLOQ",
  keywords: ["فلوك","FLOQ","منصة تعليمية","اختبارات إلكترونية","تعليم عربي","اختبارات الطلاب"],
  openGraph: { title: "FLOQ | فلوك", description: "منصة تعليمية عربية مجانية للطلاب والمعلمين.", locale: "ar_EG", type: "website" },
  icons: { icon: "/floq/icon.svg" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl"><body>{children}</body></html>; }
