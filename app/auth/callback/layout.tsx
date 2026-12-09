import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "تأكيد الحساب | SMART TEST",
  robots: { index: false, follow: false, noarchive: true },
};

export default function AuthCallbackLayout({ children }: { children: React.ReactNode }) {
  return children;
}
