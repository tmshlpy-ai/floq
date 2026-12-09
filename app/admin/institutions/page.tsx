"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { adminSupabase as supabase } from "../../../lib/supabase";
import { verifyOwnerAdminDevice } from "../../../lib/admin-device";

type University = { id: string; university: string; governorate: string; institution_type: string };
type Faculty = { id: string; university_id: string; faculty_name: string; branch: string; verification_status: string; source_url: string | null };
type Teacher = { id: string; display_name: string; university_id: string | null };
type School = { id: string; governorate: string; educational_directorate: string; school_name: string; school_type: string; active: boolean; verified: boolean; source_url: string | null };
type Course = { id:string; university_id:string; academic_year:number; semester:number|null; course_name:string; course_type:string; source_url:string|null; source_title:string|null; source_status:string; active:boolean };

export default function AdminInstitutionsPage() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [universities, setUniversities] = useState<University[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [schoolTotalCount, setSchoolTotalCount] = useState(0);
  const [schoolPage, setSchoolPage] = useState(0);
  const [teacherUniversity, setTeacherUniversity] = useState<Record<string,string>>({});
  const [facultyUniversity, setFacultyUniversity] = useState("");
  const [facultyName, setFacultyName] = useState("");
  const [facultyBranch, setFacultyBranch] = useState("");
  const [facultySourceUrl, setFacultySourceUrl] = useState("");
  const [schoolGovernorate, setSchoolGovernorate] = useState("القاهرة");
  const [schoolDirectorate, setSchoolDirectorate] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [schoolType, setSchoolType] = useState("government");
  const [schoolSourceUrl, setSchoolSourceUrl] = useState("");
  const [schoolCsvFile, setSchoolCsvFile] = useState<File | null>(null);
  const [schoolImportBusy, setSchoolImportBusy] = useState(false);

  async function load() {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setAllowed(false); setMessage("سجّل الدخول من بوابة المدير أولًا."); setLoading(false); return; }
    const deviceCheck = await verifyOwnerAdminDevice(supabase); if (!deviceCheck.ok) { setAllowed(false); setMessage("تم رفض الوصول إلى لوحة الإدارة: " + (deviceCheck.error ?? "تعذر التحقق من الجهاز.")); setLoading(false); return; }
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", auth.user.id).single();
    if (profile?.role !== "admin") { setAllowed(false); setMessage("هذه الصفحة متاحة لمدير المنصة فقط."); setLoading(false); return; }
    const [u,f,t,s,c] = await Promise.all([
      supabase.from("universities_directory").select("id,university,governorate,institution_type").eq("active",true).order("university"),
      supabase.from("institution_faculties").select("id,university_id,faculty_name,branch,verification_status,source_url").order("faculty_name"),
      supabase.from("profiles").select("id,display_name,university_id").eq("role","teacher").order("display_name"),
      supabase.from("school_directory").select("id,governorate,educational_directorate,school_name,school_type,active,verified,source_url", { count: "exact" }).order("governorate").order("school_name").range(schoolPage * 100, schoolPage * 100 + 99),
      supabase.from("institution_courses").select("id,university_id,academic_year,semester,course_name,course_type,source_url,source_title,source_status,active").order("university_id").order("academic_year").limit(1000),
    ]);
    const error = u.error || f.error || t.error || s.error || c.error;
    if (error) setMessage("تعذر تحميل بعض بيانات المؤسسات: " + error.message);
    setUniversities((u.data ?? []) as University[]);
    setFaculties((f.data ?? []) as Faculty[]);
    setTeachers((t.data ?? []) as Teacher[]);
    setSchools((s.data ?? []) as School[]);
    setCourses((c.data ?? []) as Course[]);
    setSchoolTotalCount(s.count ?? 0);
    setTeacherUniversity(Object.fromEntries((t.data ?? []).map((x:any)=>[x.id,x.university_id ?? ""])));
    setAllowed(true);
    setLoading(false);
  }

  useEffect(() => { void load(); }, [schoolPage]);

  const universityNames = useMemo(() => new Map(universities.map((item)=>[item.id,item.university])),[universities]);

  async function assignTeacher(id: string) {
    const universityId = teacherUniversity[id] || null;
    const { error } = await supabase.rpc("admin_assign_teacher_university", { p_user_id: id, p_university_id: universityId });
    if (error) setMessage("تعذر ربط المعلم بالجامعة: " + error.message);
    else setMessage("تم حفظ نطاق المعلم التعليمي. ستُطبق صلاحيات الجامعة على المحتوى الجديد.");
  }

  async function addFaculty() {
    if (!facultyUniversity || facultyName.trim().length < 3) { setMessage("اختر الجامعة واكتب اسم الكلية."); return; }
    const { error } = await supabase.from("institution_faculties").insert({
      university_id: facultyUniversity,
      faculty_name: facultyName.trim(),
      branch: facultyBranch.trim(),
      verification_status: "pending_review",
      source_url: facultySourceUrl.trim() || null,
      active: false,
    });
    if (error) setMessage("تعذر إضافة الكلية: " + error.message);
    else { setFacultyName(""); setFacultyBranch(""); setFacultySourceUrl(""); setMessage("أُضيفت الكلية للمراجعة. لن تظهر للطلاب قبل اعتمادها."); await load(); }
  }

  async function approveFaculty(id: string) {
    const faculty = faculties.find((item) => item.id === id);
    if (!faculty?.source_url || !faculty.source_url.startsWith("https://")) { setMessage("أضف رابط المصدر الرسمي للكلية قبل اعتمادها."); return; }
    const { error } = await supabase.from("institution_faculties").update({ active: true, verification_status: "official_source" }).eq("id", id);
    if (error) setMessage("تعذر اعتماد الكلية: " + error.message);
    else { setMessage("تم اعتماد الكلية وإتاحتها في التسجيل."); await load(); }
  }

  async function addSchool() {
    if (!schoolGovernorate || schoolName.trim().length < 3 || !/^https:\/\//i.test(schoolSourceUrl.trim())) { setMessage("اختر المحافظة واكتب اسم المدرسة وأضف رابط مصدر رسمي يبدأ بـ https://."); return; }
    const { error } = await supabase.from("school_directory").insert({
      governorate: schoolGovernorate,
      educational_directorate: schoolDirectorate.trim(),
      school_name: schoolName.trim(),
      school_type: schoolType,
      education_track: schoolType === "al_azhar" ? "al_azhar" : schoolType === "technical" ? "technical" : "general",
      active: true,
      verified: false,
      source_url: schoolSourceUrl.trim(),
    });
    if (error) setMessage("تعذر إضافة المدرسة: " + error.message);
    else { setSchoolName(""); setSchoolDirectorate(""); setSchoolSourceUrl(""); setMessage("أُضيفت المدرسة بانتظار التحقق من المصدر الرسمي قبل إظهارها للطلاب."); await load(); }
  }

  function parseSchoolCsv(source: string): string[][] {
    const rows: string[][] = []; let row: string[] = []; let cell = ""; let quoted = false;
    const text = source.replace(/^\uFEFF/, "");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
      else if (ch === "," && !quoted) { row.push(cell.trim()); cell = ""; }
      else if ((ch === "\n" || ch === "\r") && !quoted) { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell.trim()); cell = ""; if (row.some(v => v)) rows.push(row); row = []; }
      else cell += ch;
    }
    if (quoted) throw new Error("يوجد اقتباس غير مغلق في ملف CSV.");
    row.push(cell.trim()); if (row.some(v => v)) rows.push(row);
    return rows;
  }

  function downloadSchoolCsvTemplate() {
    const csv = "\uFEFFgovernorate,educational_directorate,school_name,school_type,source_url\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "floq-school-directory-template.csv";
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  }

  async function importSchoolCsv() {
    if (!schoolCsvFile) { setMessage("اختر ملف CSV أولًا."); return; }
    if (schoolCsvFile.size > 15 * 1024 * 1024) { setMessage("الحد الأقصى لحجم الملف 15 ميجابايت."); return; }
    setSchoolImportBusy(true); setMessage("");
    try {
      const rows = parseSchoolCsv(await schoolCsvFile.text());
      if (rows.length < 2) throw new Error("الملف لا يحتوي على مدارس بعد صف العناوين.");
      const headers = rows[0].map(value => value.toLowerCase());
      const required = ["governorate", "educational_directorate", "school_name", "school_type", "source_url"];
      if (required.some(key => !headers.includes(key))) throw new Error("الأعمدة المطلوبة: governorate, educational_directorate, school_name, school_type, source_url.");
      const types = ["government", "private", "official_language", "distinguished_language", "international", "al_azhar", "technical", "other"];
      const items = rows.slice(1).map((row, index) => {
        const value = (key: string) => String(row[headers.indexOf(key)] ?? "").trim();
        const schoolTypeValue = value("school_type");
        if (!value("governorate") || !value("educational_directorate") || value("school_name").length < 3 || !types.includes(schoolTypeValue) || !value("source_url").toLowerCase().startsWith("https://")) {
          throw new Error("بيانات المدرسة في الصف " + (index + 2) + " غير مكتملة. تحقق من المحافظة والإدارة والاسم والنوع ورابط HTTPS.");
        }
        return { governorate: value("governorate"), educational_directorate: value("educational_directorate"), school_name: value("school_name"), school_type: schoolTypeValue, education_track: schoolTypeValue === "al_azhar" ? "al_azhar" : schoolTypeValue === "technical" ? "technical" : "general", source_url: value("source_url"), active: true, verified: false };
      });
      if (items.length > 20000) throw new Error("الحد الأقصى 20000 سجل في الملف الواحد.");
      for (let i = 0; i < items.length; i += 500) {
        const { error } = await supabase.from("school_directory").upsert(items.slice(i, i + 500), { onConflict: "governorate,educational_directorate,school_name,school_type", ignoreDuplicates: true });
        if (error) throw error;
      }
      setMessage("تمت معالجة " + items.length + " سجل مدرسة. أُضيفت كقيد التحقق، ولن تظهر للطلاب قبل مراجعة المصدر واعتمادها.");
      setSchoolCsvFile(null); await load();
    } catch (error: any) { setMessage("تعذر استيراد دليل المدارس: " + (error?.message ?? "خطأ غير معروف")); }
    finally { setSchoolImportBusy(false); }
  }

  async function verifySchool(id: string, verified: boolean) {
    const school = schools.find((item) => item.id === id);
    if (verified && !school?.source_url?.startsWith("https://")) { setMessage("لا يمكن اعتماد المدرسة دون رابط مصدر رسمي موثق."); return; }
    const { error } = await supabase.from("school_directory").update({ verified }).eq("id",id);
    if (error) setMessage("تعذر تحديث حالة المدرسة: " + error.message);
    else setSchools(old=>old.map(item=>item.id===id?{...item,verified}:item));
  }

  return <main className="shell">
    <header className="topbar"><Link className="brand" href="/admin/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/admin/">العودة إلى لوحة الإدارة</Link></header>
    <section className="page-head"><span className="eyebrow">إدارة المؤسسات التعليمية</span><h1>الجامعات والكليات والمدارس</h1><p className="muted">إدارة دليل المؤسسات وربط المعلمين بنطاقهم الجامعي، ومراجعة المدارس قبل نشرها.</p></section>
    {message && <section className="notice" role="status">{message}</section>}
    {loading && <section className="panel"><p className="muted">جارٍ تحميل الدليل...</p></section>}
    {allowed && <>
      <section className="panel">
        <div className="row-between"><h2>الجامعات والكليات ({faculties.length})</h2><span className="pill">{universities.length} مؤسسة في الدليل</span></div>
        <div className="table-wrap"><table><thead><tr><th>الجامعة</th><th>الكلية / الفرع</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>
          {faculties.map(item=><tr key={item.id}><td>{universityNames.get(item.university_id) ?? "جامعة غير معروفة"}</td><td>{item.faculty_name} {item.branch && "— "+item.branch}</td><td>{item.verification_status === "official_source" ? "مصدر رسمي" : "مراجعة مطلوبة"}</td><td>{item.verification_status === "official_source" ? "—" : <button className="btn btn-light" onClick={()=>void approveFaculty(item.id)}>اعتماد بعد التحقق</button>}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="panel">
        <div className="row-between"><h2>مراجعة مقررات علوم الرياضة ({courses.filter(x=>!x.active).length} قيد المراجعة)</h2><span className="pill">{courses.filter(x=>x.active).length} مقرر منشور</span></div>
        <p className="tiny">لا تُفعّل المقررات التاريخية قبل مطابقتها مع اللائحة والخطة الرسمية للعام الدراسي الحالي والفرقة والفصل. رابط المصدر وحده لا يكفي لاعتماد مقرر قديم.</p>
        <div className="table-wrap"><table><thead><tr><th>المستوى</th><th>الفصل</th><th>المقرر</th><th>حالة المصدر</th><th>المصدر</th></tr></thead><tbody>
          {courses.filter(x=>!x.active).map(item=><tr key={item.id}><td>{item.academic_year}</td><td>{item.semester===3?"صيفي":item.semester===2?"الثاني":"الأول"}</td><td>{item.course_name}</td><td>{item.source_status==="needs_review"?"مطابقة مطلوبة":"مراجعة"}</td><td>{item.source_url?<a href={item.source_url} target="_blank" rel="noreferrer">فتح المصدر ↗</a>:"غير متاح"}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="panel">
        <h2>إضافة كلية أو فرع جديد</h2>
        <label>الجامعة</label><select className="field" value={facultyUniversity} onChange={e=>setFacultyUniversity(e.target.value)}><option value="">اختر الجامعة</option>{universities.map(u=><option key={u.id} value={u.id}>{u.university}</option>)}</select>
        <label>اسم الكلية</label><input className="field" value={facultyName} onChange={e=>setFacultyName(e.target.value)} placeholder="اسم الكلية كما يظهر في الموقع الرسمي"/>
        <label>الفرع (اختياري)</label><input className="field" value={facultyBranch} onChange={e=>setFacultyBranch(e.target.value)} placeholder="بنين / بنات / فرع"/>
        <label>رابط المصدر الرسمي (مطلوب قبل الاعتماد)</label><input className="field" type="url" value={facultySourceUrl} onChange={e=>setFacultySourceUrl(e.target.value)} placeholder="https://university.edu.eg/..."/>
        <button className="btn" onClick={()=>void addFaculty()}>إضافة للمراجعة</button>
      </section>
      <section className="panel">
        <h2>ربط المعلمين بجامعاتهم ({teachers.length})</h2>
        <p className="muted">المعلم المرتبط بجامعة ينشئ محتوى ضمن نطاق جامعته. اترك النطاق فارغًا فقط إذا كان المعلم مسؤولًا عن محتوى عام.</p>
        {teachers.map(item=><div className="result-row" key={item.id}><div><strong>{item.display_name || "معلم"}</strong><p className="tiny">{universityNames.get(item.university_id ?? "") ?? "لم يتم ربطه بجامعة"}</p></div><select className="field compact" aria-label={"جامعة المعلم "+item.display_name} value={teacherUniversity[item.id] ?? ""} onChange={e=>setTeacherUniversity(old=>({...old,[item.id]:e.target.value}))}><option value="">محتوى عام / غير محدد</option>{universities.map(u=><option key={u.id} value={u.id}>{u.university}</option>)}</select><button className="btn btn-light" onClick={()=>void assignTeacher(item.id)}>حفظ</button></div>)}
        {!teachers.length && <p className="muted">لا توجد حسابات معلمين بعد.</p>}
      </section>
      <section className="panel">
        <div className="row-between"><h2>دليل المدارس ({schoolTotalCount})</h2><span className="pill">{schools.filter(item=>item.verified&&item.active).length} معتمدة · {schools.filter(item=>!item.verified).length} قيد التحقق</span></div>
        <p className="muted">أضف المدرسة مع رابط مصدر رسمي، ثم اعتمدها بعد التحقق لتظهر كاقتراح أثناء تسجيل الطالب. الدليل حاليًا لا يحتوي على قائمة وطنية مستوردة؛ لا تعتمد اسمًا دون إثبات.</p>
        <label>المحافظة</label><input className="field" value={schoolGovernorate} onChange={e=>setSchoolGovernorate(e.target.value)} />
        <label>الإدارة التعليمية</label><input className="field" value={schoolDirectorate} onChange={e=>setSchoolDirectorate(e.target.value)} />
        <label>اسم المدرسة</label><input className="field" value={schoolName} onChange={e=>setSchoolName(e.target.value)} />
        <label>رابط مصدر رسمي للمدرسة (مطلوب)</label><input className="field" type="url" value={schoolSourceUrl} onChange={e=>setSchoolSourceUrl(e.target.value)} placeholder="https://moe.gov.eg/... أو صفحة الإدارة التعليمية"/><label>نوع المدرسة</label><select className="field" value={schoolType} onChange={e=>setSchoolType(e.target.value)}><option value="government">حكومي</option><option value="private">خاص</option><option value="official_language">رسمي لغات</option><option value="distinguished_language">رسمي متميز لغات</option><option value="international">دولي</option><option value="al_azhar">أزهري</option><option value="technical">فني</option><option value="other">أخرى</option></select>
        <button className="btn" onClick={()=>void addSchool()}>إضافة المدرسة</button>
        <div className="result-row"><div><strong>استيراد قائمة مدارس من ملف CSV</strong><p className="tiny">استخدم ملفًا صادرًا من مصدر رسمي. كل المدارس المستوردة تبدأ «قيد التحقق» ولا تظهر للطلاب حتى يعتمد المدير كل سجل.</p><button className="btn btn-light" type="button" onClick={downloadSchoolCsvTemplate}>تنزيل نموذج CSV للمدارس</button><input className="field" type="file" accept=".csv,text/csv" onChange={e=>setSchoolCsvFile(e.target.files?.[0]??null)} /><button className="btn" type="button" disabled={schoolImportBusy||!schoolCsvFile} onClick={()=>void importSchoolCsv()}>{schoolImportBusy?"جارٍ الاستيراد...":"استيراد ملف المدارس"}</button></div></div>
        <div className="table-wrap"><table><thead><tr><th>المدرسة</th><th>المحافظة</th><th>النوع</th><th>المصدر</th><th>التحقق</th><th>الإجراء</th></tr></thead><tbody>{schools.map(item=><tr key={item.id}><td>{item.school_name}</td><td>{item.governorate}</td><td>{item.school_type}</td><td>{item.source_url?<a href={item.source_url} target="_blank" rel="noreferrer">فتح المصدر</a>:"غير موثق"}</td><td>{item.verified?"معتمدة":"قيد التحقق"}</td><td><button className="btn btn-light" onClick={()=>void verifySchool(item.id,!item.verified)}>{item.verified?"إلغاء الاعتماد":"اعتماد"}</button></td></tr>)}</tbody></table></div>
        <div className="row-between"><span className="tiny">الصفحة {schoolPage + 1} من {Math.max(1, Math.ceil(schoolTotalCount / 100))} · عرض {schools.length} مدرسة</span><div className="button-row"><button className="btn btn-light" type="button" disabled={schoolPage===0} onClick={()=>setSchoolPage(value=>Math.max(0,value-1))}>السابق</button><button className="btn btn-light" type="button" disabled={(schoolPage+1)*100>=schoolTotalCount} onClick={()=>setSchoolPage(value=>value+1)}>التالي</button></div></div>
      </section>
    </>}
    <footer className="footer">FLOQ · إدارة المؤسسات التعليمية</footer>
  </main>;
}
