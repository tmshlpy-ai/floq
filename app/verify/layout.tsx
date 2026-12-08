import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "التحقق من الشهادات | FLOQ",
  description: "التحقق من صحة الشهادات الصادرة عن منصة فلوك التعليمية.",
  robots: { index: false, follow: false },
};
export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
