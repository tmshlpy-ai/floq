"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

type School = { id:string; governorate:string; educational_directorate:string; school_name:string; school_type:string; source_url:string|null };
const governorates = ["القاهرة","الجيزة","الإسكندرية","القليوبية","الشرقية","الدقهلية","الغربية","المنوفية","البحيرة","كفر الشيخ","دمياط","بورسعيد","الإسماعيلية","السويس","شمال سيناء","جنوب سيناء","بني سويف","الفيوم","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","البحر الأحمر","الوادي الجديد","مطروح"];
const schoolTypes:Record<string,string>={government:"حكومية",private:"خاصة",official_language:"رسمية لغات",distinguished_language:"رسمية متميزة لغات",international:"دولية",al_azhar:"أزهرية",technical:"فنية",other:"أخرى"};
// Ministry EMIS annual statistics, 2025/2026, all pre-university stages.
// These are aggregate counts only; they are never treated as verified school-name records.
const officialSchoolCounts:Record<string,number>={
 "القاهرة":6292,"الإسكندرية":2941,"البحيرة":4023,"الغربية":2740,"كفر الشيخ":2397,
 "المنوفية":2769,"القليوبية":2848,"الدقهلية":4070,"دمياط":1127,"الشرقية":4896,
 "بورسعيد":557,"الإسماعيلية":1072,"السويس":502,"الجيزة":4506,"الفيوم":2227,
 "بني سويف":2285,"المنيا":3330,"أسيوط":3084,"سوهاج":3244,"قنا":2207,
 "الأقصر":1078,"أسوان":1534,"مطروح":906,"الوادي الجديد":515,"البحر الأحمر":506,
 "شمال سيناء":652,"جنوب سيناء":382
};
const officialSchoolTotal=Object.values(officialSchoolCounts).reduce((sum,value)=>sum+value,0);

export default function SchoolsDirectoryClient(){
 const [schools,setSchools]=useState<School[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [search,setSearch]=useState("");
 const [governorate,setGovernorate]=useState("");
 const [schoolType,setSchoolType]=useState("");
 useEffect(()=>{let alive=true;(async()=>{
   const {data,error}=await supabase.from("school_directory").select("id,governorate,educational_directorate,school_name,school_type,source_url").eq("active",true).eq("verified",true).order("governorate").order("school_name").limit(2000);
   if(!alive)return;
   if(error)setError("تعذر تحميل دليل المدارس حاليًا. حاول مرة أخرى لاحقًا.");
   else setSchools((data??[]) as School[]);
   setLoading(false);
  })();return()=>{alive=false;};},[]);
 const counts=useMemo(()=>Object.fromEntries(governorates.map(name=>[name,schools.filter(s=>s.governorate===name).length])),[schools]);
 const filtered=useMemo(()=>schools.filter(s=>(!governorate||s.governorate===governorate)&&(!schoolType||s.school_type===schoolType)&&(!search||[s.school_name,s.educational_directorate,s.governorate].join(" ").toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar")))),[schools,governorate,schoolType,search]);
 return <>
  <section className="schools-summary" aria-label="ملخص تغطية الدليل">
   <div><strong>{schools.length}</strong><span>مدرسة موثقة داخل فلوك</span></div>
   <div><strong>{Object.values(counts).filter(n=>n>0).length}</strong><span>محافظة بها سجلات موثقة</span></div>
   <div><strong>{officialSchoolTotal.toLocaleString("ar-EG")}</strong><span>مدرسة بإحصاء الوزارة 2025/2026</span></div>
  </section>
  <section className="panel schools-search-panel">
   <h2>ابحث عن مدرسة</h2>
   <div className="schools-filters">
    <label>اسم المدرسة أو الإدارة<input className="field" value={search} onChange={e=>setSearch(e.target.value)} placeholder="اكتب اسم المدرسة أو الإدارة التعليمية" /></label>
    <label>المحافظة<select className="field" value={governorate} onChange={e=>setGovernorate(e.target.value)}><option value="">كل المحافظات</option>{governorates.map(g=><option key={g} value={g}>{g} — {counts[g]??0} موثقة من {officialSchoolCounts[g]?.toLocaleString("ar-EG")??"—"}</option>)}</select></label>
    <label>نوع المدرسة<select className="field" value={schoolType} onChange={e=>setSchoolType(e.target.value)}><option value="">كل الأنواع</option>{Object.entries(schoolTypes).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   </div>
   <div className="schools-results-head"><strong>{loading?"جارٍ تحميل الدليل…":`نتائج البحث: ${filtered.length}`}</strong><button className="text-btn" type="button" onClick={()=>{setSearch("");setGovernorate("");setSchoolType("");}}>مسح الفلاتر</button></div>
   {error&&<p className="notice" role="alert">{error}</p>}
   {loading?<p className="muted">يتم تحميل السجلات المعتمدة…</p>:filtered.length?<div className="schools-list">{filtered.map(s=><article className="schools-item" key={s.id}><div><h3>{s.school_name}</h3><p>{s.governorate}{s.educational_directorate?` · ${s.educational_directorate}`:""}</p><span className="subject-tag">{schoolTypes[s.school_type]??"مدرسة"}</span></div><div className="schools-item-source"><span className="schools-verified">✓ بيانات موثقة</span>{s.source_url&&<a href={s.source_url} target="_blank" rel="noreferrer">المصدر الرسمي ↗</a>}</div></article>)}</div>:<div className="schools-empty"><span aria-hidden="true">🏫</span><h3>لا توجد سجلات موثقة مطابقة حاليًا</h3><p>هذا لا يعني عدم وجود مدارس في المحافظة؛ بل يعني أن بيانات المدارس لم تُعتمد في الدليل بعد. نفضّل إظهار بيانات موثوقة على نشر أسماء غير مؤكدة.</p></div>}
  </section>
  <section className="panel schools-coverage">
   <h2>تغطية المحافظات</h2><p className="muted">حالة التغطية تعتمد على السجلات التي تم التحقق من مصدرها داخل فلوك، وتتغير عند اعتماد بيانات جديدة.</p>
   <div className="schools-governorates">{governorates.map(g=><div key={g} className={counts[g]?"covered":""}><span>{g}</span><strong>{counts[g]?counts[g]+" موثقة داخل فلوك":"لا توجد أسماء موثقة داخل فلوك"}</strong><small>إجمالي الإحصاء الرسمي: {(officialSchoolCounts[g]??0).toLocaleString("ar-EG")} مدرسة</small></div>)}</div>
   <p className="tiny">إجماليات المحافظات أرقام إحصائية من وزارة التربية والتعليم للعام 2025/2026، وليست أسماء مدارس. لا نعرض أي مدرسة كموثقة إلا بعد مطابقة سجلها الفردي مع مصدر رسمي.</p>
   <p className="tiny">يمكن للإدارة استيراد ملفات CSV من مصادر المديريات الرسمية بعد مراجعة المصدر والحقول، من لوحة إدارة المؤسسات.</p>
  </section>
  <section className="schools-source-note"><strong>مصادر التحقق</strong><p>يُراجع كل سجل على رابط رسمي تابع لوزارة التربية والتعليم أو المديرية التعليمية المختصة قبل إظهاره بوصفه موثقًا.</p><a href="https://search.emis.gov.eg/" target="_blank" rel="noreferrer">افتح دليل المدارس الرسمي الشامل من وزارة التربية والتعليم ↗</a><p>يمكنك البحث في الدليل الرسمي عن مدارس جميع المحافظات، بينما تعرض فلوك هنا السجلات التي تم التحقق منها وإضافتها إلى قاعدة بياناتها فقط.</p><a href="https://emis.gov.eg/" target="_blank" rel="noreferrer">بوابة مركز معلومات الوزارة ↗</a></section>
 </>;
}
