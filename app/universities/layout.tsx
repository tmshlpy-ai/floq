import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "دليل الجامعات والكليات في مصر | FLOQ",
  description: "ابحث في دليل الجامعات والكليات حسب المحافظة والتخصص، وافتح موقع المؤسسة على الخريطة وموقعها الرسمي.",
  alternates: { canonical: "https://tmshlpy-ai.github.io/floq/universities/" },
};

export default function UniversitiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
