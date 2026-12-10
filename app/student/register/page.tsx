"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { passwordIsWithinSupabaseLimit } from "../../../lib/password-security";

type University = { id: string; university: string; governorate: string };
type Faculty = { id: string; university_id: string; faculty_name: string; branch: string };
type Grade = { id: string; name: string; stage_id: string };
type SchoolOption = { governorate: string; educational_directorate: string; school_name: string; school_type: string };
type Track = "university" | "school";
type Gender = "male" | "female";
type SchoolType = "government" | "private" | "official_language" | "distinguished_language" | "international" | "al_azhar" | "technical" | "other";
const FALLBACK_GRADES: Grade[] = [
  { id: "83fc250e-f8bb-472f-b416-0d722cc6d972", name: "الصف الأول الابتدائي", stage_id: "" },
  { id: "05aa7f0a-fb21-431b-b538-8de644445e3c", name: "الصف الثاني الابتدائي", stage_id: "" },
  { id: "25aa363a-4e48-49ca-bedb-f9238efd6309", name: "الصف الثالث الابتدائي", stage_id: "" },
  { id: "c5153029-fa26-4a29-94bf-c64a063ebb4c", name: "الصف الرابع الابتدائي", stage_id: "" },
  { id: "c676e6b2-0ae8-44ab-abfe-624f8db71810", name: "الصف الخامس الابتدائي", stage_id: "" },
  { id: "f5202a10-437e-470f-b017-3787305f8dfd", name: "الصف السادس الابتدائي", stage_id: "" },
  { id: "106509f8-57ca-4097-bd25-43ee6371611b", name: "الصف الأول الإعدادي", stage_id: "" },
  { id: "4a40814c-8153-484f-8c1b-fe4ce4f1bc3d", name: "الصف الثاني الإعدادي", stage_id: "" },
  { id: "07414e12-0ee5-4494-b97e-6f36025833e7", name: "الصف الثالث الإعدادي", stage_id: "" },
  { id: "7c88de9f-1090-4690-9a3c-b2a76765f9fd", name: "الصف الأول الثانوي", stage_id: "" },
  { id: "131db9c6-d27f-4824-934f-341050e03598", name: "الصف الثاني الثانوي", stage_id: "" },
  { id: "447fffc5-135f-4e98-909a-22f40d8d4129", name: "الصف الثالث الثانوي", stage_id: "" },
];

const GOVERNORATES = ["القاهرة","الجيزة","الإسكندرية","القليوبية","الدقهلية","الشرقية","الغربية","المنوفية","كفر الشيخ","البحيرة","دمياط","بورسعيد","الإسماعيلية","السويس","شمال سيناء","جنوب سيناء","البحر الأحمر","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","الوادي الجديد","مطروح"];
const SCHOOL_TYPES: { value: SchoolType; label: string }[] = [
  { value: "government", label: "حكومي" },
  { value: "private", label: "خاص" },
  { value: "official_language", label: "رسمي لغات (تجريبي سابقًا)" },
  { value: "distinguished_language", label: "رسمي متميز لغات (تجريبي متميز سابقًا)" },
  { value: "international", label: "دولي" },
  { value: "al_azhar", label: "أزهري" },
  { value: "technical", label: "فني" },
  { value: "other", label: "نوع آخر" },
];

function passwordIsValid(value: string) {
  return value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);
}

// Privacy-preserving Pwned Passwords check: the raw password and full hash never leave this browser.
async function isLeakedPassword(value: string): Promise<boolean> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    method: "GET",
    headers: { "Add-Padding": "true" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("PASSWORD_CHECK_UNAVAILABLE");
  const matches = (await response.text()).split(/\r?\n/);
  return matches.some(line => {
    const [candidate, count] = line.trim().split(":");
    return candidate?.toUpperCase() === suffix && Number(count) > 0;
  });
}

export default function StudentRegistrationPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [universities, setUniversities] = useState<University[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [schoolOptions, setSchoolOptions] = useState<SchoolOption[]>([]);

  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [track, setTrack] = useState<Track | "">("");
  const [universityId, setUniversityId] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [division, setDivision] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [schoolType, setSchoolType] = useState<SchoolType | "">("");
  const [schoolName, setSchoolName] = useState("");
  const [directorate, setDirectorate] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      setLoadingCatalog(true);
      const [universityResult, facultyResult, gradeResult] = await Promise.all([
        supabase.from("universities_directory").select("id,university,governorate").eq("active", true).order("university"),
        supabase.from("institution_faculties").select("id,university_id,faculty_name,branch").eq("active", true).eq("verification_status", "official_source").order("faculty_name"),
        supabase.from("grades").select("id,name,stage_id").order("sort_order"),
      ]);
      if (!active) return;
      if (universityResult.error || facultyResult.error) {
        setMessage("تعذر تحميل دليل الجامعات والكليات. يمكنك إكمال التسجيل المدرسي، وحاول تحديث الصفحة لمسار الجامعة.");
      }
      setUniversities((universityResult.data ?? []) as University[]);
      setFaculties((facultyResult.data ?? []) as Faculty[]);
      // Keep school registration usable during a temporary catalog/API outage.
      // These IDs match the seeded public grade catalog and remain valid foreign keys.
      setGrades(gradeResult.data?.length ? (gradeResult.data as Grade[]) : FALLBACK_GRADES);
      setLoadingCatalog(false);
    }
    void loadCatalog();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!governorate || !schoolType) { setSchoolOptions([]); return; }
    async function loadVerifiedSchools() {
      const { data, error } = await supabase.from("school_directory")
        .select("governorate,educational_directorate,school_name,school_type")
        .eq("active", true).eq("verified", true)
        .eq("governorate", governorate).eq("school_type", schoolType)
        .order("school_name").limit(1000);
      if (!active) return;
      if (error) { setSchoolOptions([]); return; }
      setSchoolOptions((data ?? []) as SchoolOption[]);
    }
    void loadVerifiedSchools();
    return () => { active = false; };
  }, [governorate, schoolType]);

  const visibleFaculties = useMemo(() => faculties.filter((faculty) => {
    if (faculty.branch === "بنين") return gender === "male";
    if (faculty.branch === "بنات") return gender === "female";
    return true;
  }), [faculties, gender]);

  const visibleUniversities = useMemo(() => {
    const ids = new Set(visibleFaculties.map((faculty) => faculty.university_id));
    return universities.filter((university) => ids.has(university.id));
  }, [universities, visibleFaculties]);

  const selectedUniversity = universities.find((item) => item.id === universityId);
  const matchingSchools = schoolOptions.filter((item) => (!governorate || item.governorate === governorate) && (!schoolType || item.school_type === schoolType));
  const selectedFaculty = faculties.find((item) => item.id === facultyId);
  const selectedGrade = grades.find((item) => item.id === gradeId);
  const isBeniSuef = selectedUniversity?.university === "جامعة بني سويف";
  function buildRegistrationMetadata() {
    return {
      full_name: name.trim(),
      display_name: name.trim(),
      gender,
      education_track: track,
      university_id: track === "university" ? universityId : null,
      faculty_id: track === "university" && facultyId ? facultyId : null,
      academic_year: track === "university" ? "1" : null,
      division: track === "university" ? division.trim() : null,
      student_number: studentNumber.trim() || null,
      school_name: track === "school" ? schoolName.trim() : null,
      school_type: track === "school" ? schoolType : null,
      governorate: track === "school" ? governorate : (selectedUniversity?.governorate ?? null),
      educational_directorate: track === "school" ? (directorate.trim() || null) : null,
      grade_id: track === "school" ? gradeId : null,
      grade_number: track === "school" ? (Number.isInteger(Number(gradeId)) && Number(gradeId) > 0 ? Number(gradeId) : Math.max(1, grades.findIndex((item) => String(item.id) === String(gradeId)) + 1)) : null,
      university_name: track === "university" ? (selectedUniversity?.university ?? null) : null,
      faculty_name: track === "university" ? (selectedFaculty?.faculty_name ?? null) : null,
      study_department: track === "university" ? (division.trim() || null) : null,
    };
  }

  function validateStep() {
    if (step === 0 && name.trim().length < 3) return "اكتب اسمك الكامل.";
    if (step === 1 && !gender) return "اختر النوع للمتابعة.";
    if (step === 2 && !track) return "اختر نوع دراستك.";
    if (step === 3) {
      if (track === "university" && !universityId) return "اختر الجامعة للمتابعة.";
      if (track === "school" && (!governorate || !schoolType || schoolName.trim().length < 2)) return "أكمل المحافظة ونوع المدرسة واسم المدرسة.";
    }
    if (step === 4 && track === "school" && !gradeId) return "اختر الصف الدراسي.";
    if (step === 5) {
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "اكتب بريدًا إلكترونيًا صحيحًا.";
      if (!passwordIsValid(password)) return "كلمة المرور يجب أن تكون 8 أحرف على الأقل، وبها حرف صغير وكبير ورقم ورمز خاص.";
    }
    return "";
  }

  function next() {
    const error = validateStep();
    if (error) { setMessage(error); return; }
    setMessage("");
    setStep((current) => Math.min(current + 1, 5));
  }

  function back() {
    setMessage("");
    setStep((current) => Math.max(current - 1, 0));
  }

  function openInbox() {
    const domain = email.trim().toLowerCase().split("@")[1] ?? "";
    const inboxUrl = domain === "gmail.com" ? "https://mail.google.com/mail/u/0/#inbox"
      : ["outlook.com", "hotmail.com", "live.com"].includes(domain) ? "https://outlook.live.com/mail/0/"
      : domain === "yahoo.com" ? "https://mail.yahoo.com/"
      : "mailto:";
    window.open(inboxUrl, "_blank", "noopener,noreferrer");
  }

  async function createAccount() {
    const error = validateStep();
    if (error) { setMessage(error); return; }
    if (!passwordIsWithinSupabaseLimit(password)) { setMessage("كلمة المرور تتجاوز الحد المدعوم. استخدم كلمة أقصر لا تتجاوز 72 بايتًا."); return; }
    setBusy(true);
    setEmailSent(false);
    let passwordCheckUnavailable = false;
    setMessage("");
    try {
      if (await isLeakedPassword(password)) {
        setBusy(false);
        setMessage("كلمة المرور ظهرت في تسريبات سابقة. اختر كلمة مرور مختلفة لم تُستخدم من قبل.");
        return;
      }
    } catch {
      passwordCheckUnavailable = true;
    }
    if (passwordCheckUnavailable) setMessage("تعذر الوصول إلى فحص كلمات المرور المسربة؛ سنكمل مع اشتراط كلمة مرور قوية وفريدة.");
    const metadata = buildRegistrationMetadata();
    try {
      window.localStorage.setItem("smart_test_google_registration_pending", JSON.stringify({ ...metadata, grade_number: metadata.grade_number, savedAt: Date.now() }));
    } catch {
      setBusy(false);
      setMessage("تعذر حفظ بيانات التسجيل مؤقتًا على هذا الجهاز. اسمح بالتخزين المحلي ثم حاول مرة أخرى.");
      return;
    }
    const { data, error: signupError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: metadata,
        emailRedirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/auth/callback/?portal=student&next=%2Fstudent%2F`,
      },
    });
    setBusy(false);
    if (signupError) {
      try { window.localStorage.removeItem("smart_test_google_registration_pending"); } catch { /* storage may be unavailable */ }
      const text = signupError.message.toLowerCase();
      setMessage(signupError.code === "over_email_send_rate_limit" || text.includes("email rate limit") ? "تم بلوغ حد رسائل البريد في الخدمة الحالية (رسالتان في الساعة للمشروع). انتظر ساعة، ويلزم تفعيل SMTP مخصص." : signupError.code === "email_address_not_authorized" ? "خدمة البريد الافتراضية لا تسمح بإرسال التأكيد لهذا العنوان؛ يلزم تفعيل SMTP مخصص." : text.includes("already") ? "هذا البريد مسجل بالفعل. انتقل إلى تسجيل الدخول." : text.includes("password") ? "كلمة المرور لا تحقق الشروط المطلوبة." : "تعذر إنشاء الحساب: " + signupError.message);
      return;
    }
    if (data.session) {
      router.push("/student/");
      router.refresh();
    } else {
      setEmailSent(true);
      setMessage("تم إنشاء طلب حسابك. افتح بريدك واضغط رابط تأكيد الحساب مرة واحدة؛ سنعيدك تلقائيًا إلى صفحة الطالب.");
    }
  }

  async function continueWithGoogle() {
    if (step !== 5) {
      const error = validateStep();
      if (error) { setMessage(error); return; }
    }
    if (!name.trim() || !gender || !track) {
      setMessage("أكمل الاسم والنوع ونوع الدراسة قبل المتابعة بحساب Google.");
      return;
    }
    if (track === "school" && (!governorate || !schoolType || !schoolName.trim() || !gradeId)) {
      setMessage("أكمل بيانات المدرسة والصف أولًا.");
      return;
    }
    if (track === "university" && !universityId) {
      setMessage("اختر الجامعة أولًا. اختيار الكلية اختياري حاليًا.");
      return;
    }
    const metadata = buildRegistrationMetadata();
    try {
      window.localStorage.setItem("smart_test_google_registration_pending", JSON.stringify({ ...metadata, savedAt: Date.now() }));
    } catch {
      setBusy(false);
      setMessage("تعذر حفظ بيانات التسجيل مؤقتًا على هذا الجهاز. اسمح بالتخزين المحلي ثم حاول مرة أخرى.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/student/`,
        queryParams: { access_type: "offline", prompt: "select_account" },
      },
    });
    if (error) {
      try { window.localStorage.removeItem("smart_test_google_registration_pending"); } catch { /* storage may be unavailable */ }
      setBusy(false);
      setMessage("تعذر بدء التسجيل بحساب Google: " + error.message);
    }
  }

  const titles = ["اسمك","النوع","نوع الدراسة","المؤسسة التعليمية","بيانات الدراسة","بيانات الحساب"];
  const progress = ((step + 1) / titles.length) * 100;

  return (
    <main className="shell registration-page">
      <header className="topbar">
        <Link className="brand" href="/"><span className="mark">S</span>SMART TEST</Link>
        <Link className="pill" href="/student/">لديك حساب؟ تسجيل الدخول</Link>
      </header>
      <section className="registration-wrap">
        <div className="registration-card">
          <div className="registration-heading">
            <span className="eyebrow">إنشاء حساب طالب جديد</span>
            <h1>خلّينا نجهز مساحتك التعليمية</h1>
            <p className="muted">خطوة واحدة في كل مرة. ستظهر لك بيانات المؤسسة المناسبة لاختيارك فقط.</p>
          </div>
          <div className="registration-progress" role="progressbar" aria-label="تقدم التسجيل" aria-valuemin={1} aria-valuemax={titles.length} aria-valuenow={step + 1}>
            <div className="registration-progress-fill" style={{ width: progress + "%" }} />
          </div>
          <div className="registration-step-meta"><span>الخطوة {step + 1} من {titles.length}</span><strong>{titles[step]}</strong></div>

          {step === 0 && <div className="registration-step">
            <label htmlFor="reg-name">اسم الطالب بالكامل</label>
            <input id="reg-name" className="field" autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="اكتب اسمك كما تريد ظهوره في المنصة" autoComplete="name" />
          </div>}

          {step === 1 && <div className="registration-step">
            <p className="registration-question">أنت طالب أم طالبة؟</p>
            <div className="registration-choice-grid">
              <button type="button" className={"registration-choice " + (gender === "male" ? "selected" : "")} onClick={() => setGender("male")}><span>👨‍🎓</span><strong>طالب</strong></button>
              <button type="button" className={"registration-choice " + (gender === "female" ? "selected" : "")} onClick={() => setGender("female")}><span>👩‍🎓</span><strong>طالبة</strong></button>
            </div>
          </div>}

          {step === 2 && <div className="registration-step">
            <p className="registration-question">أين تدرس حاليًا؟</p>
            <div className="registration-choice-grid">
              <button type="button" className={"registration-choice " + (track === "university" ? "selected" : "")} onClick={() => { setTrack("university"); setUniversityId(""); setFacultyId(""); }}><span>🏛️</span><strong>جامعة / كلية</strong><small>طلاب كليات علوم الرياضة والتربية الرياضية</small></button>
              <button type="button" className={"registration-choice " + (track === "school" ? "selected" : "")} onClick={() => { setTrack("school"); setUniversityId(""); setFacultyId(""); }}><span>🏫</span><strong>مدرسة</strong><small>من الصف الأول الابتدائي إلى الثالث الثانوي</small></button>
            </div>
          </div>}

          {step === 3 && track === "university" && <div className="registration-step">
            <label htmlFor="reg-university">الجامعة</label>
            <select id="reg-university" className="field" value={universityId} onChange={(event) => { setUniversityId(event.target.value); setFacultyId(""); }}>
              <option value="">اختر الجامعة</option>
              {visibleUniversities.map((item) => <option key={item.id} value={item.id}>{item.university} — {item.governorate}</option>)}
            </select>
            <label htmlFor="reg-faculty">الكلية / الفرع (اختياري)</label>
            <select id="reg-faculty" className="field" value={facultyId} onChange={(event) => setFacultyId(event.target.value)} disabled={!universityId}>
              <option value="">يمكنك اختيارها لاحقًا</option>
              {visibleFaculties.filter((item) => item.university_id === universityId).map((item) => <option key={item.id} value={item.id}>{item.faculty_name}{item.branch ? " — " + item.branch : ""}</option>)}
            </select>
            {loadingCatalog && <p className="muted">جارٍ تحميل دليل الجامعات والكليات...</p>}
            {!loadingCatalog && visibleUniversities.length === 0 && <p className="registration-note">دليل الجامعات قيد التحديث. أعد تحميل الصفحة لاحقًا.</p>}
            {!loadingCatalog && universityId && !visibleFaculties.some((item) => item.university_id === universityId) && <p className="registration-note">يمكنك إكمال التسجيل الآن دون تحديد الكلية؛ ستتمكن من إضافتها لاحقًا بعد استكمال دليل الكليات.</p>}
          </div>}

          {step === 3 && track === "school" && <div className="registration-step">
            <label htmlFor="reg-governorate">المحافظة</label>
            <select id="reg-governorate" className="field" value={governorate} onChange={(event) => setGovernorate(event.target.value)}><option value="">اختر المحافظة</option>{GOVERNORATES.map((item) => <option key={item}>{item}</option>)}</select>
            <label htmlFor="reg-school-type">نوع المدرسة</label>
            <select id="reg-school-type" className="field" value={schoolType} onChange={(event) => setSchoolType(event.target.value as SchoolType)}><option value="">اختر النوع</option>{SCHOOL_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
            <label htmlFor="reg-school-name">اسم المدرسة</label>
            <input id="reg-school-name" className="field" list="verified-school-options" value={schoolName} onChange={(event) => { const value = event.target.value; setSchoolName(value); const match = matchingSchools.find((item) => item.school_name === value); if (match?.educational_directorate) setDirectorate(match.educational_directorate); }} placeholder="ابحث عن المدرسة أو اكتب اسمها" />
            <datalist id="verified-school-options">{matchingSchools.map((item) => <option key={`${item.governorate}-${item.school_name}`} value={item.school_name}>{item.governorate} — {item.educational_directorate}</option>)}</datalist>
            <small className="muted">{matchingSchools.length ? `تظهر ${matchingSchools.length} مدرسة معتمدة في المحافظة والنوع المحددين.` : "لا توجد مدارس معتمدة في الدليل لهذا الاختيار بعد؛ يمكنك كتابة اسم المدرسة يدويًا."}</small>
            <label htmlFor="reg-directorate">الإدارة التعليمية (اختياري)</label>
            <input id="reg-directorate" className="field" value={directorate} onChange={(event) => setDirectorate(event.target.value)} placeholder="الإدارة التعليمية" />
          </div>}

          {step === 4 && track === "university" && <div className="registration-step">
            <label>الفرقة الدراسية</label>
            <div className="registration-fixed-value"><strong>الفرقة الأولى</strong><span>متاحة حاليًا للتسجيل الجامعي</span></div>
            <label htmlFor="reg-student-number">الرقم الجامعي (اختياري)</label>
            <input id="reg-student-number" className="field" value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)} placeholder="اكتب رقمك الجامعي إن كان متاحًا" />
            {isBeniSuef && <>
              <label htmlFor="reg-division">رقم الشعبة / المجموعة (إن وجد)</label>
              <input id="reg-division" className="field" value={division} onChange={(event) => setDivision(event.target.value)} placeholder="اتركه فارغًا إذا لم يتم تحديده بعد" />
              <p className="registration-note">في جامعة بني سويف قد يرتبط التخصص أو التشعيب بلوائح الكلية ورغبات الطلاب ونتائجهم؛ لذلك لا نفرض شعبة قبل إعلانها رسميًا.</p>
            </>}
          </div>}

          {step === 4 && track === "school" && <div className="registration-step">
            <label htmlFor="reg-grade">الصف الدراسي</label>
            <select id="reg-grade" className="field" value={gradeId} onChange={(event) => setGradeId(event.target.value)}><option value="">اختر الصف</option>{grades.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <p className="registration-note">ستظهر لك الاختبارات والدروس المناسبة لصفك فقط متى نُشر المحتوى الخاص به.</p>
          </div>}

          {step === 5 && <div className="registration-step">
            <label htmlFor="reg-email">البريد الإلكتروني</label>
            <input id="reg-email" className="field" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" />
            <label htmlFor="reg-password">كلمة المرور</label>
            <input id="reg-password" className="field" type="password" maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 أحرف على الأقل" />
            <p className="password-hint">يجب أن تحتوي على حرف صغير وحرف كبير ورقم ورمز خاص.</p>
            <div className="registration-google-divider"><span>أو</span></div>
            <button type="button" className="btn btn-light full" disabled={busy} onClick={() => void continueWithGoogle()}>المتابعة باستخدام حساب Google</button>
            <p className="tiny">يمكنك إنشاء حسابك ببريد إلكتروني وكلمة مرور، أو المتابعة بحساب Google. لا تحتاج إلى كلمة مرور جديدة عند اختيار Google.</p>
            <p className="tiny">قبل إنشاء الحساب نفحص كلمة المرور عبر خدمة Have I Been Pwned بطريقة تحافظ على الخصوصية: يُرسل أول 5 أحرف من بصمة SHA-1 فقط، ولا تُرسل كلمة المرور أو بصمتها الكاملة. إذا تعذر الفحص فلن نكمل التسجيل حتى نعيد المحاولة.</p>
            <div className="registration-summary">
              <strong>مراجعة بياناتك</strong>
              <span>{name} · {gender === "male" ? "طالب" : "طالبة"}</span>
              {track === "university" ? <span>{selectedUniversity?.university} · {selectedFaculty?.faculty_name} {selectedFaculty?.branch}</span> : <span>{schoolName} · {selectedGrade?.name}</span>}
            </div>
          </div>}

          {message && <div className="auth-alert" role="status" aria-live="polite">{message}</div>}
          {emailSent && <button type="button" className="btn btn-light inbox-open-button" onClick={openInbox}>افتح البريد الآن ↗</button>}
          <div className="registration-actions">
            {step > 0 ? <button type="button" className="btn btn-light" disabled={busy} onClick={back}>السابق</button> : <Link className="btn btn-light" href="/student/">إلغاء</Link>}
            {step < 5 ? <button type="button" className="btn" disabled={busy || loadingCatalog && step === 3} onClick={next}>التالي <span aria-hidden="true">←</span></button> : <button type="button" className="btn" disabled={busy} onClick={() => void createAccount()}>{busy ? "جارٍ إنشاء الحساب..." : "إنشاء حساب الطالب"}</button>}
          </div>
          <p className="registration-footnote">بإكمال التسجيل، ستُحفظ بياناتك في ملفك الشخصي، ولن تظهر بيانات طلاب المؤسسات الأخرى في مساحتك.</p>
        </div>
      </section>
      <footer className="footer">SMART TEST — اختبر بذكاء · تعليم منظم لكل طالب</footer>
    </main>
  );
}
