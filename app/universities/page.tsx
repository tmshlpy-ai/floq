"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

type UniversityRow = {
  id: string;
  governorate: string;
  university: string;
  faculty: string | null;
  department: string | null;
  degree: string | null;
  subject: string | null;
  website_url: string | null;
  institution_type: string | null;
};

export default function UniversitiesDirectoryPage() {
  const [rows, setRows] = useState<UniversityRow[]>([]);
  const [governorate, setGovernorate] = useState("الكل");
  const [query, setQuery] = useState("");
  const [selectedUniversity, setSelectedUniversity] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("جارٍ تحميل دليل الجامعات...");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data, error } = await supabase
        .from("universities_directory")
        .select("id,governorate,university,faculty,department,degree,subject,website_url,institution_type")
        .eq("active", true)
        .order("governorate")
        .order("university")
        .limit(1000);
      if (!active) return;
      setLoading(false);
      if (error) {
        setRows([]);
        setMessage("تعذر تحميل دليل الجامعات حاليًا. حاول تحديث الصفحة.");
        return;
      }
      setRows((data ?? []) as UniversityRow[]);
      setMessage(data?.length ? "" : "لا توجد جامعات منشورة في الدليل حاليًا.");
    }
    void load();
    return () => { active = false; };
  }, []);

  const governorates = useMemo(
    () => ["الكل", ...Array.from(new Set(rows.map((row) => row.governorate).filter(Boolean))).sort((a, b) => a.localeCompare(b, "ar"))],
    [rows]
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("ar");
    return rows.filter((row) => {
      const matchesGovernorate = governorate === "الكل" || row.governorate === governorate;
      const haystack = [row.university, row.faculty, row.department, row.degree, row.subject, row.governorate].filter(Boolean).join(" ").toLocaleLowerCase("ar");
      return matchesGovernorate && (!term || haystack.includes(term));
    });
  }, [rows, governorate, query]);

  const groups = useMemo(() => {
    const map = new Map<string, UniversityRow[]>();
    for (const row of filtered) {
      const key = row.university;
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], "ar"));
  }, [filtered]);

  const selectedGroup = groups.find(([name]) => name === selectedUniversity) ?? groups[0];
  const selectedMapQuery = selectedGroup ? encodeURIComponent([selectedGroup[0], selectedGroup[1][0]?.governorate, "مصر"].filter(Boolean).join(" ")) : "";

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/">FLOQ · فلوك</Link>
        <nav className="student-nav" aria-label="التنقل">
          <Link href="/schools/">دليل المدارس</Link>
          <Link href="/resources/">المكتبة</Link>
          <Link href="/">الرئيسية</Link>
        </nav>
      </header>

      <section className="page-head">
        <span className="eyebrow">دليل المؤسسات التعليمية</span>
        <h1>دليل الجامعات والكليات</h1>
        <p className="muted">ابحث حسب المحافظة أو اسم الجامعة أو الكلية أو التخصص، وافتح موقع المؤسسة على الخريطة أو موقعها الرسمي.</p>
      </section>

      <section className="stats student-stats" aria-label="إحصاءات الدليل">
        <div><strong>{rows.length}</strong><span>سجلًا منشورًا</span></div>
        <div><strong>{new Set(rows.map((row) => row.university)).size}</strong><span>جامعة / مؤسسة</span></div>
        <div><strong>{governorates.length - 1}</strong><span>محافظة ممثلة</span></div>
      </section>

      <section className="panel">
        <div className="form-grid">
          <label>ابحث عن جامعة أو كلية أو تخصص
            <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="مثال: جامعة القاهرة، علوم الرياضة..." />
          </label>
          <label>المحافظة
            <select className="field" value={governorate} onChange={(event) => setGovernorate(event.target.value)}>
              {governorates.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <p className="tiny">النتائج المعروضة هي السجلات المنشورة في دليل فلوك. تحقق من شروط القبول والتخصصات والمواعيد عبر الموقع الرسمي للجامعة قبل اتخاذ أي قرار.</p>
      </section>

      {selectedGroup && (
        <section className="panel university-map-panel">
          <div className="row-between">
            <div><h2>خريطة {selectedGroup[0]}</h2><p className="tiny">{selectedGroup[1][0]?.governorate} · موقع تقريبي من نتائج الخرائط</p></div>
            <a className="btn btn-light" href={`https://www.google.com/maps/search/?api=1&query=${selectedMapQuery}`} target="_blank" rel="noopener noreferrer">فتح في خرائط Google</a>
          </div>
          <iframe className="university-map-frame" title={`خريطة ${selectedGroup[0]}`} src={`https://maps.google.com/maps?q=${selectedMapQuery}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </section>
      )}

      {loading && <section className="panel" role="status">جارٍ تحميل الدليل...</section>}
      {!loading && message && <section className="notice" role="status">{message}</section>}
      {!loading && !message && (
        <section className="panel">
          <div className="row-between"><h2>نتائج البحث</h2><span className="tiny">{filtered.length} سجل · {groups.length} مؤسسة</span></div>
          {groups.length ? groups.map(([name, items]) => {
            const first = items[0];
            const mapQuery = encodeURIComponent([name, first.governorate, "مصر"].join(" "));
            const website = first.website_url && /^https:\/\//i.test(first.website_url) ? first.website_url : null;
            return (
              <article className="result-row university-result" key={name}>
                <div className="university-result-main">
                  <strong>{name}</strong>
                  <p className="tiny">{first.governorate} · {first.institution_type || "جامعة / مؤسسة تعليمية"}</p>
                  <div className="university-programs">
                    {items.map((item) => <span className="pill" key={item.id}>{[item.faculty, item.department, item.degree, item.subject].filter(Boolean).join(" · ") || "بيانات عامة"}</span>)}
                  </div>
                </div>
                <div className="university-result-actions">
                  <button className="btn btn-light" type="button" onClick={() => setSelectedUniversity(name)}>عرض على الخريطة</button>
                  <a className="btn btn-light" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noopener noreferrer">افتح الخريطة</a>
                  {website && <a className="btn" href={website} target="_blank" rel="noopener noreferrer">الموقع الرسمي</a>}
                </div>
              </article>
            );
          }) : <p className="muted">لا توجد نتائج تطابق بحثك. جرّب اسم محافظة أو تخصصًا آخر.</p>}
        </section>
      )}

      <footer className="footer">FLOQ · دليل الجامعات والكليات · تحقق دائمًا من الموقع الرسمي للمؤسسة</footer>
    </main>
  );
}
