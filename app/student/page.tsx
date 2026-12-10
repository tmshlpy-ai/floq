"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, restoreLegacyStudentSession } from "../../lib/supabase";
import { isLeakedPassword, passwordIsWithinSupabaseLimit } from "../../lib/password-security";
import { getExamWindowState, getExamDeadline } from "../../lib/exam-availability";

type Grade = { id: string; name: string };

type Exam = {
  id: string;
  title: string;
  grade_id: string | null;
  instructions: string | null;
  duration_minutes: number | null;
  starts_at: string | null;
  ends_at: string | null;
  subjects?: { name: string } | null;
  exam_questions: Array<{
    question_id: string;
    points: number;
    sort_order: number;
    questions: {
      id: string;
      body: string;
      difficulty: number;
      question_type: "multiple_choice"|"true_false"|"short_answer"|"essay"|"matching"|"fill_blank"|"ordering"|"multiple_select"|"image_based"|"audio_based";
      question_config: {left_items?:string[];right_items?:string[];blank_count?:number;order_items?:string[]};
      question_options: Array<{ id: string; body: string; sort_order: number }>;
      question_attachments: Array<{id:string;file_name:string;mime_type:string;object_path:string;file_size:number;signedUrl?:string|null}>;
    };
  }>;
};


function getStudentDeviceToken(userId: string): string | null {
  try {
    const key = "smart_test_device_token:" + userId;
    let token = window.localStorage.getItem(key);
    if (!token) {
      const bytes = new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      token = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
      window.localStorage.setItem(key, token);
    }
    return token;
  } catch {
    // Database-side per-student limits remain enforced if browser storage is unavailable.
    return "student:" + userId;
  }
}

type LocalExamAnswer = { value: string; kind: "option" | "text" | "json"; updatedAt: number };
type LocalExamAnswerCache = { version: 1; attemptId: string; answers: Record<string, LocalExamAnswer> };

type StudentNotification = { id: string; title: string; body: string; notification_type: string; target_url: string | null; read_at: string | null; created_at: string };

type Attempt = {
  id: string;
  exam_id: string;
  started_at: string;
  score: number | null;
  max_score: number | null;
  status: string;
  submitted_at: string | null;
  exams: { title: string; duration_minutes: number | null; ends_at: string | null } | null;
};

function authMessage(error: { message?: string; status?: number } | null | undefined) {
  const value = (error?.message ?? "").toLowerCase();
  if (value.includes("password") && (value.includes("character") || value.includes("least") || value.includes("uppercase") || value.includes("lowercase") || value.includes("digit") || value.includes("symbol"))) {
    return "كلمة المرور غير مستوفية للشروط. يجب أن تحتوي على 8 أحرف على الأقل، وحرف إنجليزي صغير (a-z)، وحرف كبير (A-Z)، ورقم، ورمز خاص مثل @ أو !.";
  }
  if (value.includes("already registered") || value.includes("user already") || value.includes("user_repeated_signup")) return "هذا البريد مسجل بالفعل. استخدم تسجيل الدخول أو بريدًا آخر لإنشاء حساب طالب.";
  if (value.includes("already confirmed")) return "هذا البريد مؤكد بالفعل. سجّل الدخول بدلًا من طلب رسالة تأكيد جديدة.";
  if (value.includes("invalid login credentials")) return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  if (value.includes("email not confirmed")) return "لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد ثم حاول تسجيل الدخول.";
  if (value.includes("over_email_send_rate_limit") || value.includes("email rate limit exceeded")) return "تم بلوغ حد رسائل البريد في الخدمة الحالية (رسالتان في الساعة للمشروع). انتظر ساعة قبل المحاولة، ويلزم تفعيل SMTP مخصص لإرسال رسائل الطلاب بصورة منتظمة.";
  if (value.includes("email_address_not_authorized") || value.includes("email address not authorized")) return "خدمة البريد الافتراضية لا تسمح بإرسال رسائل التأكيد لهذا العنوان. يلزم تفعيل SMTP مخصص قبل تسجيل حسابات عامة.";
  if (value.includes("rate limit") || value.includes("too many requests")) return "طلبات كثيرة في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.";
  if (value.includes("network") || value.includes("fetch")) return "تعذر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مرة أخرى.";
  return "تعذر إكمال العملية حاليًا. راجع البيانات والاتصال ثم حاول مرة أخرى.";
}

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return minutes + ":" + seconds;
}

const EXAM_SELECT =
  "id,title,grade_id,instructions,duration_minutes,starts_at,ends_at,subjects(name),exam_questions(question_id,points,sort_order,questions(id,body,difficulty,question_type,question_config,question_options(id,body,sort_order),question_attachments(id,file_name,mime_type,object_path,file_size)))";

type StudentStage = "primary" | "preparatory" | "secondary";

function getStudentStage(gradeName: string): StudentStage | null {
  const value = gradeName.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي");
  if (value.includes("ابتدائي")) return "primary";
  if (value.includes("اعدادي")) return "preparatory";
  if (value.includes("ثانوي")) return "secondary";
  return null;
}

export default function StudentPage() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [signupStage, setSignupStage] = useState<StudentStage | "">("");
  const [signupGradeId, setSignupGradeId] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [startingExamId, setStartingExamId] = useState<string | null>(null);
  const [emailCooldownRemaining, setEmailCooldownRemaining] = useState(0);
  const [profile, setProfile] = useState<any>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [attemptId, setAttemptId] = useState("");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [siteMessageDraft, setSiteMessageDraft] = useState("");
  const [siteMessageStatus, setSiteMessageStatus] = useState("");
  const [siteMessageSending, setSiteMessageSending] = useState(false);
  const [siteMessageCooldown, setSiteMessageCooldown] = useState(0);

  const submissionInFlight = useRef(false);
  const startInFlight = useRef(false);
  const autoSubmitStarted = useRef(false);

  function examAnswerCacheKey(id: string) {
    return user ? "floq_exam_answers_v1_" + user.id + "_" + id : null;
  }

  function readLocalExamAnswers(id: string): Record<string, LocalExamAnswer> {
    const key = examAnswerCacheKey(id);
    if (!key) return {};
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return {};
      const cache = JSON.parse(raw) as LocalExamAnswerCache;
      return cache?.version === 1 && cache.attemptId === id && cache.answers && typeof cache.answers === "object" ? cache.answers : {};
    } catch { return {}; }
  }

  function persistLocalExamAnswer(id: string, questionId: string, value: string, kind: LocalExamAnswer["kind"]) {
    const key = examAnswerCacheKey(id);
    if (!key) return false;
    try {
      const answers = readLocalExamAnswers(id);
      answers[questionId] = { value, kind, updatedAt: Date.now() };
      const cache: LocalExamAnswerCache = { version: 1, attemptId: id, answers };
      window.localStorage.setItem(key, JSON.stringify(cache));
      return true;
    } catch { return false; }
  }

  function clearLocalExamAnswers(id: string) {
    const key = examAnswerCacheKey(id);
    if (key) { try { window.localStorage.removeItem(key); } catch { /* storage may be unavailable */ } }
  }

  async function syncLocalExamAnswers(id: string): Promise<boolean> {
    if (typeof navigator !== "undefined" && !navigator.onLine) return false;
    const entries = Object.entries(readLocalExamAnswers(id));
    if (!entries.length) return true;
    const p_answers = entries.map(([questionId, answer]) => ({
      questionId,
      optionId: answer.kind === "option" ? answer.value : null,
      answerText: answer.kind === "option" ? null : answer.value,
      clear: answer.kind !== "option" && answer.value.trim() === "",
    }));
    const { error } = await supabase.rpc("save_exam_attempt_answers", { p_attempt_id: id, p_answers });
    return !error;
  }

  useEffect(() => {
    if (emailCooldownRemaining <= 0) return;
    const timer = window.setTimeout(() => setEmailCooldownRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [emailCooldownRemaining]);

  useEffect(() => {
    if (siteMessageCooldown <= 0) return;
    const timer = window.setTimeout(() => setSiteMessageCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [siteMessageCooldown]);

  function restoreStudentCache(currentUser: User): boolean {
    try {
      const raw = window.localStorage.getItem("smart_test_student_cache_" + currentUser.id);
      if (!raw) return false;
      const cached = JSON.parse(raw);
      if (!cached || cached.profile?.id !== currentUser.id) return false;
      setProfile(cached.profile);
      setGrades(Array.isArray(cached.grades) ? cached.grades : []);
      setExams(Array.isArray(cached.exams) ? cached.exams : []);
      setAttempts(Array.isArray(cached.attempts) ? cached.attempts : []);
      setProfileLoaded(true);
      return true;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      if (currentUser) {
        restoreStudentCache(currentUser);
      } else {
        setProfile(null);
        setGrades([]);
        setExams([]);
        setAttempts([]);
        setProfileLoaded(false);
      }
      setUser(currentUser);
    });

    async function initializeStudentSession() {
      const { data } = await supabase.auth.getSession();
      let session = data.session;
      if (!session) {
        const restored = await restoreLegacyStudentSession();
        if (restored) session = restored;
      }
      if (!active) return;
      const currentUser = session?.user ?? null;
      if (currentUser) restoreStudentCache(currentUser);
      setUser(currentUser);
      if (!currentUser) setProfileLoaded(false);
    }

    void initializeStudentSession();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function addSignedUrlsToExam(exam:Exam):Promise<Exam>{
    const paths=exam.exam_questions.flatMap(item=>item.questions.question_attachments??[]).map(file=>file.object_path);
    if(paths.length===0)return exam;
    const {data,error}=await supabase.storage.from("question-attachments").createSignedUrls([...new Set(paths)],12*60*60);
    if(error){
      setMessage("تعذر تجهيز روابط بعض مرفقات الأسئلة: "+error.message);
      return exam;
    }
    const signedByPath=new Map((data??[]).map(item=>[item.path,item.signedUrl]));
    return {
      ...exam,
      exam_questions:exam.exam_questions.map(item=>({
        ...item,
        questions:{
          ...item.questions,
          question_attachments:(item.questions.question_attachments??[]).map(file=>({
            ...file,
            signedUrl:signedByPath.get(file.object_path)??null
          }))
        }
      }))
    };
  }

  async function loadStudent(currentUser: User) {
    setBusy(true);
    setMessage("");

    // Apply the class selected during email/password registration, only to the matching email.
    try {
      const pendingStudentRaw = window.localStorage.getItem("smart_test_student_registration_pending");
      if (pendingStudentRaw) {
        const pendingStudent = JSON.parse(pendingStudentRaw) as Record<string, unknown>;
        const pendingEmail = String(pendingStudent.email ?? "").trim().toLowerCase();
        const currentEmail = String(currentUser.email ?? "").trim().toLowerCase();
        const savedAt = Number(pendingStudent.savedAt ?? 0);
        if (pendingEmail && pendingEmail === currentEmail && savedAt > 0 && Date.now() - savedAt < 7 * 24 * 60 * 60 * 1000) {
          const { data: currentProfile } = await supabase.from("profiles").select("role").eq("id", currentUser.id).maybeSingle();
          if (currentProfile?.role === "student") {
            const { error: pendingProfileError } = await supabase.from("profiles").update({
              display_name: String(pendingStudent.display_name ?? ""),
              full_name: String(pendingStudent.display_name ?? ""),
              grade_id: Number(pendingStudent.grade_id),
            }).eq("id", currentUser.id);
            if (!pendingProfileError) window.localStorage.removeItem("smart_test_student_registration_pending");
            else setMessage("تم تسجيل الدخول، لكن تعذر حفظ الصف المختار: " + pendingProfileError.message);
          }
        } else if (savedAt <= 0 || Date.now() - savedAt >= 7 * 24 * 60 * 60 * 1000) {
          window.localStorage.removeItem("smart_test_student_registration_pending");
        }
      }
    } catch {
      setMessage("تم تسجيل الدخول، لكن تعذر استعادة الصف المختار أثناء التسجيل.");
    }

    // Complete the educational profile captured before an OAuth/email confirmation redirect.
    try {
      const pendingRaw = window.localStorage.getItem("smart_test_google_registration_pending");
      if (pendingRaw) {
        const pending = JSON.parse(pendingRaw) as Record<string, unknown>;
        const savedAt = Number(pending.savedAt ?? 0);
        if (savedAt > 0 && Date.now() - savedAt < 7 * 24 * 60 * 60 * 1000) {
          const { data: currentProfile } = await supabase.from("profiles").select("role").eq("id", currentUser.id).maybeSingle();
          if (currentProfile?.role === "student") {
            const { error: profileUpdateError } = await supabase.from("profiles").update({
              full_name: String(pending.full_name ?? ""),
              display_name: String(pending.display_name ?? pending.full_name ?? ""),
              gender: pending.gender ?? null,
              education_track: pending.education_track ?? null,
              university_id: pending.university_id ?? null,
              faculty_id: pending.faculty_id ?? null,
              academic_year: pending.academic_year == null ? null : String(pending.academic_year),
              division: pending.division ?? null,
              student_number: pending.student_number ?? null,
              school_name: pending.school_name ?? null,
              school_type: pending.school_type ?? null,
              governorate: pending.governorate ?? null,
              educational_directorate: pending.educational_directorate ?? null,
              grade_id: pending.grade_number ?? null,
            }).eq("id", currentUser.id);
            if (!profileUpdateError) window.localStorage.removeItem("smart_test_google_registration_pending");
            else setMessage("تم تسجيل الدخول، لكن تعذر حفظ بعض بيانات الدراسة: " + profileUpdateError.message);
          }
        } else {
          window.localStorage.removeItem("smart_test_google_registration_pending");
        }
      }
    } catch {
      setMessage("تم تسجيل الدخول، لكن تعذر استعادة بيانات التسجيل المحفوظة مؤقتًا.");
    }

    const [
      { data: profileData, error: profileError },
      { data: gradeData },
      { data: examData, error: examError },
      { data: attemptData, error: attemptError },
      { data: notificationData },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id,role,display_name,grade_id,school_name,gender,education_track,university_id,faculty_id,academic_year,division,student_number,school_type,governorate,educational_directorate,universities_directory(university),institution_faculties(faculty_name,branch)")
        .eq("id", currentUser.id)
        .single(),
      supabase.from("grades").select("id,name").order("sort_order"),
      supabase
        .from("exams")
        .select(EXAM_SELECT)
        .eq("status", "published")
        .not("published_at", "is", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("exam_attempts")
        .select("id,exam_id,started_at,score,max_score,status,submitted_at,exams(title,duration_minutes,ends_at)")
        .eq("student_id", currentUser.id)
        .order("started_at", { ascending: false })
        .limit(30),
      supabase.from("notifications").select("id,title,body,notification_type,target_url,read_at,created_at").eq("recipient_id", currentUser.id).order("created_at", { ascending: false }).limit(8),
    ]);

    if (profileError) {
      setMessage("تعذر تحميل ملف الطالب: " + profileError.message);
    } else if (profileData?.role !== "student") {
      setMessage("هذه البوابة مخصصة للطلاب فقط. استخدم بوابة المعلم إذا كان حسابك معلّمًا.");
    }
    if (examError) setMessage("تعذر تحميل الاختبارات: " + examError.message);
    if (attemptError) setMessage("تعذر تحميل محاولاتك السابقة: " + attemptError.message);

    setProfile(profileData ?? null);
    setGrades(gradeData ?? []);
    const loadedExams=(examData ?? []) as unknown as Exam[];
    const examsWithAttachments=await Promise.all(loadedExams.map(addSignedUrlsToExam));
    const loadedAttempts=(attemptData ?? []) as unknown as Attempt[];
    setExams(examsWithAttachments);
    setAttempts(loadedAttempts);
    setNotifications((notificationData ?? []) as StudentNotification[]);
    setProfileLoaded(true);
    try {
      window.localStorage.setItem("smart_test_student_cache_" + currentUser.id, JSON.stringify({
        profile: profileData ?? null,
        grades: gradeData ?? [],
        exams: examsWithAttachments,
        attempts: loadedAttempts,
        savedAt: Date.now(),
      }));
    } catch {
      // Cache is an optimization only; the live database remains the source of truth.
    }
    setBusy(false);
  }

  useEffect(() => {
    if (!user) {
      void supabase.from("grades").select("id,name").order("sort_order")
        .then(({ data }) => setGrades(data ?? []));
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadStudent(user);
    } else {
      setProfile(null);
      setProfileLoaded(false);
      setExams([]);
      setAttempts([]);
      setActiveExam(null);
      setAttemptId("");
      setDeadline(null);
      setRemainingSeconds(null);
    }
  }, [user]);

  async function authenticate() {
    if (!passwordIsWithinSupabaseLimit(password)) { setMessage("كلمة المرور تتجاوز الحد المدعوم. استخدم كلمة أقصر لا تتجاوز 72 بايتًا."); return; }
    if (mode === "signup" && !/[a-z]/.test(password)) {
      setMessage("كلمة المرور لازم تحتوي على حرف إنجليزي صغير واحد على الأقل (a-z).");
      return;
    }
    if (mode === "signup" && !/[A-Z]/.test(password)) {
      setMessage("كلمة المرور لازم تحتوي على حرف إنجليزي كبير واحد على الأقل (A-Z).");
      return;
    }
    if (mode === "signup" && !/[0-9]/.test(password)) {
      setMessage("كلمة المرور لازم تحتوي على رقم واحد على الأقل (0-9).");
      return;
    }
    if (mode === "signup" && !/[^A-Za-z0-9]/.test(password)) {
      setMessage("كلمة المرور لازم تحتوي على رمز خاص واحد على الأقل، مثل @ أو !.");
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setMessage("كلمة المرور لازم تكون 8 أحرف على الأقل.");
      return;
    }
    let passwordCheckUnavailable = false;
    setBusy(true);
    setMessage(mode === "signup" ? "جارٍ فحص كلمة المرور بأمان..." : "");
    if (mode === "signup") {
      try {
        if (await isLeakedPassword(password)) {
          setBusy(false);
          setMessage("كلمة المرور ظهرت في تسريبات سابقة. اختر كلمة مرور مختلفة.");
          return;
        }
      } catch {
        passwordCheckUnavailable = true;
      }
    }
    setMessage(passwordCheckUnavailable ? "تعذر الوصول إلى فحص كلمات المرور المسربة؛ سنكمل مع اشتراط كلمة مرور قوية وفريدة." : "");
    if (mode === "signup") {
      const selectedGrade = grades.find((grade) => String(grade.id) === signupGradeId);
      if (!name.trim() || !signupStage || !selectedGrade || getStudentStage(selectedGrade.name) !== signupStage) {
        setBusy(false);
        setMessage("اكتب اسمك واختر المرحلة الدراسية والصف الصحيح قبل إنشاء الحساب.");
        return;
      }
    }
    const request = mode === "signup"
      ? supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: name.trim(), grade_id: signupGradeId },
            emailRedirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/student/`,
          },
        })
      : supabase.auth.signInWithPassword({ email: email.trim(), password });
    const timeout = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error("SMART TEST_REQUEST_TIMEOUT")), 18000);
    });
    let response;
    try {
      response = await Promise.race([request, timeout]);
    } catch (error) {
      setBusy(false);
      setMessage(error instanceof Error && error.message === "SMART TEST_REQUEST_TIMEOUT"
        ? "استغرق الاتصال وقتًا أطول من المعتاد. قد يكون طلب التسجيل وصل بالفعل؛ انتظر وافحص بريدك قبل إعادة المحاولة."
        : "حدث خطأ غير متوقع أثناء الاتصال. حاول مرة أخرى.");
      return;
    }
    setBusy(false);
    if (response.error) {
      setMessage(authMessage(response.error));
      return;
    }
    if (mode === "signup") {
      try {
        window.localStorage.setItem("smart_test_student_registration_pending", JSON.stringify({
          email: email.trim().toLowerCase(),
          display_name: name.trim(),
          grade_id: signupGradeId,
          savedAt: Date.now(),
        }));
      } catch { /* Registration can still continue if local storage is unavailable. */ }
    }
    if (mode === "signup" && !response.data.session) {
      setMessage("تم إنشاء الحساب. يمكنك تسجيل الدخول بالبريد الإلكتروني وكلمة المرور.");
      return;
    }
    setMessage(mode === "signup" ? "تم إنشاء الحساب بنجاح." : "تم تسجيل الدخول بنجاح.");
    if (response.data.user) {
      void supabase.rpc("record_floq_auth_event", { p_action: mode === "signup" ? "signup_completed" : "login_succeeded" });
      setProfileLoaded(false);
      setUser(response.data.user);
    }
  }

  async function signInWithGoogle() {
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
      setBusy(false);
      setMessage("تعذر بدء الدخول بحساب Google: " + authMessage(error));
    }
  }

  async function sendEmailLoginLink() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setMessage("اكتب البريد الإلكتروني المرتبط بحسابك أولًا.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizedEmail,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/student/`,
      },
    });
    setBusy(false);
    if (error) {
      setMessage("تعذر إرسال رابط الدخول الآمن: " + authMessage(error));
      return;
    }
    setMessage("إذا كان البريد مرتبطًا بحساب طالب، فقد أرسلنا إليه رابط دخول آمن. افتح الرسالة واضغط الرابط مرة واحدة؛ ستدخل إلى حسابك ودرجاتك ومحاولاتك دون الحاجة إلى كلمة مرور.");
  }

  async function sendPasswordReset() {
    const normalizedEmail = email.trim().toLowerCase();
    if (emailCooldownRemaining > 0) {
      setMessage(`انتظر ${emailCooldownRemaining} ثانية قبل طلب رابط استعادة جديد.`);
      return;
    }
    if (!normalizedEmail || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail)) {
      setMessage("اكتب بريدًا إلكترونيًا صحيحًا مرتبطًا بحسابك أولًا.");
      return;
    }
    setEmailCooldownRemaining(60);
    setBusy(true);
    setMessage("جارٍ طلب رابط استعادة كلمة المرور...");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ""}/reset-password/`,
      });
      if (error) {
        const rateLimited = /rate limit|too many requests|over_email_send_rate_limit/i.test(error.message);
        if (rateLimited) {
          setEmailCooldownRemaining(900);
          setMessage("وصلنا إلى حد رسائل البريد في الخدمة المجانية. انتظر 15 دقيقة قبل المحاولة التالية، ولا تكرر الضغط.");
        } else {
          setMessage("تعذر طلب رابط الاستعادة حاليًا. " + authMessage(error));
        }
        return;
      }
      setMessage("تم قبول طلب الاستعادة. افحص البريد الوارد والرسائل غير المرغوب فيها. إذا لم تصل الرسالة، فقد يكون السبب حد الإرسال في خدمة البريد المجانية.");
    } catch {
      setMessage("تعذر الاتصال بخدمة البريد الآن. تحقق من الإنترنت ثم حاول مرة أخرى بعد قليل.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    if (!user || !profile) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: profile.display_name,
        grade_id: profile.grade_id,
        school_name: profile.school_name,
      })
      .eq("id", user.id);
    setBusy(false);
    setMessage(error ? "تعذر حفظ البيانات: " + error.message : "تم حفظ بياناتك.");
    if (!error) await loadStudent(user);
  }


  async function finishAttempt(id: string, automatic = false) {
    if (!id || submissionInFlight.current) return;
    if (automatic) autoSubmitStarted.current = true;

    submissionInFlight.current = true;
    setBusy(true);
    let synced = false;
    try { synced = await syncLocalExamAnswers(id); } catch { synced = false; }
    if (!synced) {
      setBusy(false);
      submissionInFlight.current = false;
      setMessage(automatic
        ? "انتهى الوقت، لكن تعذر مزامنة الإجابات بسبب انقطاع الاتصال. إجاباتك محفوظة على هذا الجهاز؛ أعد الاتصال واضغط إعادة محاولة التسليم. تتاح مهلة 15 دقيقة بعد انتهاء الوقت لمزامنة الإجابات المحفوظة محليًا."
        : "لم يتم التسليم بعد. إجاباتك محفوظة محليًا؛ أعد الاتصال وحاول التسليم مرة أخرى. أتمم المزامنة خلال مهلة 15 دقيقة بعد انتهاء الوقت.");
      return;
    }
    const { data: remoteAnswers, error: remoteError } = await supabase.rpc("get_my_attempt_answers", { p_attempt_id: id });
    if (remoteError) {
      setBusy(false);
      submissionInFlight.current = false;
      setMessage("تعذر استعادة الإجابات المحفوظة قبل التسليم: " + remoteError.message);
      return;
    }
    const payloadByQuestion = new Map<string, { questionId: string; optionId: string | null; answerText: string | null }>();
    for (const item of remoteAnswers ?? []) {
      payloadByQuestion.set(item.question_id, {
        questionId: item.question_id,
        optionId: item.selected_option_id ?? null,
        answerText: item.answer_text ?? null,
      });
    }
    for (const [questionId, answer] of Object.entries(readLocalExamAnswers(id))) {
      payloadByQuestion.set(questionId, {
        questionId,
        optionId: answer.kind === "option" ? answer.value : null,
        answerText: answer.kind === "option" ? null : answer.value,
      });
    }
    const { data, error } = await supabase.rpc("submit_exam_attempt", {
      p_attempt_id: id,
      p_answers: Array.from(payloadByQuestion.values()),
    });
    setBusy(false);
    submissionInFlight.current = false;

    if (error) {
      setMessage(
        automatic
          ? "انتهى الوقت، لكن تعذر التسليم التلقائي بسبب الاتصال. اضغط إعادة محاولة التسليم."
          : "تعذر تسليم الاختبار: " + error.message,
      );
      return;
    }

    clearLocalExamAnswers(id);
    const normalizedResult = { ...data, pending_manual: Number(data.manual_questions ?? 0) > 0, status: "submitted", submitted_at: new Date().toISOString() };
    setResult(normalizedResult);
    const completionMessage = normalizedResult.pending_manual
      ? "تم تسليم الاختبار. توجد إجابات مقالية تنتظر مراجعة المعلم، وستظهر الدرجة النهائية بعد التصحيح."
      : automatic ? "انتهى الوقت وتم تسليم الاختبار تلقائيًا." : "تم تسليم الاختبار وحساب النتيجة.";
    setMessage(completionMessage);
    setAttempts((old) =>
      old.map((attempt) =>
        attempt.id === id
          ? {
              ...attempt,
              status: "submitted",
              score: data.score,
              max_score: data.max_score,
              submitted_at: normalizedResult.submitted_at,
            }
          : attempt,
      ),
    );

    setActiveExam(null);
    setAttemptId("");
    setDeadline(null);
    setRemainingSeconds(null);
    setAnswers({});
    setMessage(completionMessage);
  }

  async function sendMessageToSiteOwner() {
    const text = siteMessageDraft.trim();
    if (!user) {
      setSiteMessageStatus("سجّل الدخول أولًا لإرسال رسالة إلى الإدارة.");
      return;
    }
    if (text.length < 10 || text.length > 2000) {
      setSiteMessageStatus("اكتب رسالة من 10 إلى 2000 حرف.");
      return;
    }
    if (siteMessageCooldown > 0) {
      setSiteMessageStatus(`انتظر ${siteMessageCooldown} ثانية قبل إرسال رسالة أخرى.`);
      return;
    }
    setSiteMessageSending(true);
    setSiteMessageStatus("");
    const { data, error } = await supabase.rpc("submit_site_message", { p_message: text });
    setSiteMessageSending(false);
    if (error) {
      setSiteMessageStatus("تعذر إرسال الرسالة: " + error.message);
      return;
    }
    setSiteMessageDraft("");
    setSiteMessageCooldown(30);
    const reference = typeof data === "string" ? data.slice(0, 8) : "تم الاستلام";
    setSiteMessageStatus("تم إرسال رسالتك إلى إدارة SMART TEST بنجاح. رقم المتابعة: " + reference + ".");
  }

  async function startExam(exam: Exam) {
    if (!user || startInFlight.current) return;
    startInFlight.current = true;
    setStartingExamId(exam.id);
    setMessage("جارٍ إنشاء محاولة الاختبار...");

    try {
      if (profile?.role !== "student") {
        setMessage("هذا الحساب ليس حساب طالب. سجّل الدخول بحساب طالب لبدء الاختبار.");
        return;
      }
      if (exam.grade_id && profile?.grade_id !== exam.grade_id) {
        setMessage("الاختبار مخصص لصف دراسي مختلف. راجع الصف الدراسي واحفظه أولًا.");
        return;
      }
      const hasActiveAttempt = attempts.some(item => item.exam_id === exam.id && item.status === "in_progress" && !item.submitted_at);
      const windowState = getExamWindowState(exam);
      if (windowState === "upcoming" && !hasActiveAttempt) {
        setMessage("يفتح هذا الاختبار في " + new Date(exam.starts_at ?? Date.now()).toLocaleString("ar-EG") + ".");
        return;
      }
      if (windowState === "closed" && !hasActiveAttempt) {
        setMessage("انتهت نافذة هذا الاختبار. لم يعد بدء محاولة جديدة متاحًا.");
        return;
      }
      if (!exam.exam_questions?.length) {
        setMessage("هذا الاختبار لا يحتوي على أسئلة متاحة حاليًا.");
        return;
      }

      // Resume a locally known unfinished attempt without an extra round trip.
      const localAttempt = attempts.find(
        (item) => item.exam_id === exam.id && item.status === "in_progress" && !item.submitted_at,
      );
      if (localAttempt) {
        await resumeExam(localAttempt);
        return;
      }

      // Keep a stable, account-scoped device token so different students sharing one device do not block each other.
      const deviceToken = getStudentDeviceToken(user.id);
      if (!deviceToken) {
        setMessage("تعذر حفظ معرّف الجهاز بأمان. اسمح بالتخزين المحلي في المتصفح ثم أعد المحاولة.");
        return;
      }

      // Create the attempt directly. The database enforces the attempt limit using both account and device identity.
      const insertRequest = supabase
        .from("exam_attempts")
        .insert({ exam_id: exam.id, student_id: user.id, device_info: { device_token: deviceToken } })
        .select("id,started_at")
        .single();
      const timeout = new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error("انتهت مهلة الاتصال بالخادم بعد 15 ثانية")), 15000),
      );
      const { data, error } = await Promise.race([insertRequest, timeout]) as any;

      if (error) {
        const reason = error.message || "سبب غير معروف";
        if (reason.includes("Maximum number of attempts") || reason.includes("تم استنفاد عدد المحاولات")) {
          // A previous attempt may exist but not be present in the browser cache.
          const { data: latest } = await supabase
            .from("exam_attempts")
            .select("id,exam_id,started_at,score,max_score,status,submitted_at")
            .eq("student_id", user.id)
            .eq("exam_id", exam.id)
            .eq("status", "in_progress")
            .is("submitted_at", null)
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (latest) {
            await resumeExam({ ...latest, exams: { title: exam.title, duration_minutes: exam.duration_minutes } } as Attempt);
            return;
          }
          setMessage("وصلت للحد الأقصى من محاولات هذا الاختبار.");
        } else if (reason.includes("not assigned to your grade")) {
          setMessage("الاختبار غير مخصص للصف المسجل في حسابك. راجع بياناتك الدراسية.");
        } else if (reason.includes("not a member of this class")) {
          setMessage("يجب الانضمام إلى فصل المعلم أولًا قبل بدء هذا الاختبار.");
        } else if (reason.includes("Only student accounts")) {
          setMessage("هذا الحساب ليس بدور طالب. استخدم حساب الطالب.");
        } else if (reason.includes("Exam is not available") || reason.includes("Exam has ended") || reason.includes("Exam has not started")) {
          setMessage("الاختبار غير متاح حاليًا؛ راجع المعلم بشأن موعده أو حالة نشره.");
        } else {
          setMessage("لم يبدأ الاختبار: " + reason);
        }
        return;
      }
      if (!data?.id || !data.started_at) {
        setMessage("الخادم لم يُرجع بيانات بدء الاختبار. حاول مرة أخرى.");
        return;
      }

      const dueAt = getExamDeadline(data.started_at, exam.duration_minutes, exam.ends_at);
      autoSubmitStarted.current = false;
      setActiveExam(exam);
      setAttemptId(data.id);
      setAnswers({});
      setResult(null);
      setDeadline(dueAt);
      setRemainingSeconds(dueAt === null ? null : Math.max(0, Math.ceil((dueAt - Date.now()) / 1000)));
      setMessage("");

      // Attachments are prepared after the exam is already visible.
      void addSignedUrlsToExam(exam).then((readyExam) => setActiveExam((current) =>
        current?.id === exam.id ? readyExam : current
      )).catch(() => undefined);
    } catch (error) {
      setMessage("تعذر فتح الاختبار: " + (error instanceof Error ? error.message : "خطأ غير معروف") + ". حاول مرة أخرى.");
    } finally {
      startInFlight.current = false;
      setStartingExamId(null);
    }
  }

  async function resumeExam(attempt: Attempt) {
    if (!user) return;
    setMessage("جارٍ استعادة الاختبار وإجاباتك...");
    try {
      let exam = exams.find((item) => item.id === attempt.exam_id) ?? null;
      if (!exam) {
        const request = supabase.from("exams").select(EXAM_SELECT).eq("id", attempt.exam_id).maybeSingle();
        const timeout = new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error("انتهت مهلة تحميل الاختبار")), 15000),
        );
        const { data, error } = await Promise.race([request, timeout]) as any;
        if (error || !data) throw new Error(error?.message || "بيانات الاختبار غير متاحة");
        exam = data as Exam;
      }

      const dueAt = getExamDeadline(
        attempt.started_at,
        attempt.exams?.duration_minutes ?? exam.duration_minutes,
        attempt.exams?.ends_at ?? exam.ends_at,
      );
      if (dueAt !== null && Date.now() >= dueAt) {
        await finishAttempt(attempt.id, true);
        return;
      }

      // Open the exam immediately; restoring answers and attachment URLs happens in the background.
      autoSubmitStarted.current = false;
      setActiveExam(exam);
      setAttemptId(attempt.id);
      const localAnswers = readLocalExamAnswers(attempt.id);
      setAnswers(Object.fromEntries(Object.entries(localAnswers).map(([questionId, answer]) => [questionId, answer.value])));
      setResult(null);
      setDeadline(dueAt);
      setRemainingSeconds(dueAt === null ? null : Math.max(0, Math.ceil((dueAt - Date.now()) / 1000)));
      setMessage("");

      void Promise.resolve(supabase.rpc("get_my_attempt_answers", { p_attempt_id: attempt.id }))
        .then(({ data, error }) => {
          if (error) {
            setMessage("تم فتح الاختبار، لكن تعذر تحميل الإجابات السابقة: " + error.message);
            return;
          }
          const restored: Record<string, string> = {};
          for (const answer of data ?? []) {
            if (answer.selected_option_id) restored[answer.question_id] = answer.selected_option_id;
            else if (answer.answer_text !== null) restored[answer.question_id] = answer.answer_text;

          }
          const local = readLocalExamAnswers(attempt.id);
          for (const [questionId, answer] of Object.entries(local)) restored[questionId] = answer.value;
          setAnswers(restored);
          if (Object.keys(local).length && navigator.onLine) {
            void syncLocalExamAnswers(attempt.id).then((ok) => { if (!ok) setMessage("تم استعادة إجاباتك المحلية، لكن تعذرت مزامنتها بعد."); });
          }
        })
        .catch(() => setMessage("تم فتح الاختبار، لكن تعذر استعادة بعض الإجابات السابقة."));

      void addSignedUrlsToExam(exam).then((readyExam) => setActiveExam((current) =>
        current?.id === exam!.id ? readyExam : current
      )).catch(() => undefined);
    } catch (error) {
      setMessage("تعذر استكمال الاختبار: " + (error instanceof Error ? error.message : "خطأ غير معروف"));
    }
  }

  async function chooseAnswer(questionId: string, optionId: string) {
    if (!attemptId) return;
    setAnswers((old) => ({ ...old, [questionId]: optionId }));
    const localSaved = persistLocalExamAnswer(attemptId, questionId, optionId, "option");
    if (!navigator.onLine) {
      setMessage(localSaved ? "انقطع الإنترنت؛ تم حفظ الإجابة على هذا الجهاز وستتم مزامنتها عند عودة الاتصال." : "تعذر حفظ نسخة محلية من الإجابة. لا تغلق الاختبار.");
      return;
    }
    const { error } = await supabase.rpc("save_exam_attempt_answers", {
      p_attempt_id: attemptId,
      p_answers: [{ questionId, optionId, answerText: null }],
    });
    if (error) setMessage(localSaved ? "تعذر تأكيد الحفظ على الخادم؛ النسخة المحلية محفوظة وستتم إعادة المزامنة." : "تعذر حفظ الإجابة على الخادم. حاول مرة أخرى.");
    else setMessage("تم تأكيد حفظ الإجابة على الخادم.");
  }

  async function saveTypedAnswer(questionId: string, value: string, structured = false) {
    if (!attemptId) return;
    let normalized = value;
    if (structured) {
      try { normalized = JSON.stringify(JSON.parse(value || "{}")); }
      catch { setMessage("صيغة الإجابة المنظمة غير صحيحة."); return; }
    }
    setAnswers((old) => ({ ...old, [questionId]: normalized }));
    const localSaved = persistLocalExamAnswer(attemptId, questionId, normalized, structured ? "json" : "text");
    if (!navigator.onLine) {
      setMessage(localSaved ? "انقطع الإنترنت؛ تم حفظ الإجابة على هذا الجهاز وستتم مزامنتها عند عودة الاتصال." : "تعذر حفظ نسخة محلية من الإجابة. لا تغلق الاختبار.");
      return;
    }
    const { error } = await supabase.rpc("save_exam_attempt_answers", {
      p_attempt_id: attemptId,
      p_answers: [{ questionId, optionId: null, answerText: normalized }],
    });
    if (error) setMessage(localSaved ? "تعذر تأكيد الحفظ على الخادم؛ النسخة المحلية محفوظة وستتم إعادة المزامنة." : "تعذر حفظ الإجابة على الخادم. حاول مرة أخرى.");
    else setMessage("تم تأكيد حفظ الإجابة على الخادم.");
  }

  async function logout() {
    // A logging/analytics failure must never prevent the student from signing out.
    try {
      await supabase.rpc("record_floq_auth_event", { p_action: "logout_requested" });
    } catch {
      // Sign-out is the priority; analytics are best-effort only.
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage("تعذر إنهاء الجلسة بالكامل. تحقق من الاتصال وحاول تسجيل الخروج مرة أخرى.");
      return;
    }
    setActiveExam(null);
    setAttemptId("");
    setDeadline(null);
    setRemainingSeconds(null);
    setAnswers({});
    setProfile(null);
    setProfileLoaded(false);
    setMessage("تم تسجيل الخروج. يمكنك العودة لاحقًا باستخدام البريد وكلمة المرور نفسيهما.");
  }

  useEffect(() => {
    if (!activeExam || !attemptId) return;
    const onOffline = () => setMessage("انقطع الإنترنت. ستُحفظ الإجابات الجديدة على هذا الجهاز مؤقتًا.");
    const onOnline = () => {
      void syncLocalExamAnswers(attemptId).then((ok) => {
        if (!ok) {
          setMessage("عاد الاتصال لكن تعذرت مزامنة بعض الإجابات؛ أعد المحاولة قبل التسليم.");
          return;
        }
        if (deadline !== null && Date.now() >= deadline) {
          void finishAttempt(attemptId, true);
          return;
        }
        setMessage("عاد الاتصال وتمت مزامنة الإجابات المحفوظة. يمكنك متابعة الاختبار أو تسليمه.");
      }).catch(() => setMessage("تعذر مزامنة الإجابات بعد عودة الاتصال. حاول مرة أخرى."));
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => { window.removeEventListener("offline", onOffline); window.removeEventListener("online", onOnline); };
  }, [activeExam, attemptId, deadline]);

  useEffect(() => {
    if (!activeExam || deadline === null || !attemptId) {
      if (!activeExam) setRemainingSeconds(null);
      return;
    }

    const tick = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next === 0 && !autoSubmitStarted.current) {
        autoSubmitStarted.current = true;
        void finishAttempt(attemptId, true);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam, deadline, attemptId]);

  const resumableAttempts = attempts.filter(
    (attempt) => attempt.status === "in_progress" && !attempt.submitted_at,
  );

  if (!user) {
    return (
      <main className="shell">
        <header className="topbar">
          <Link className="brand" href="/">
            <span className="mark">S</span>SMART TEST
          </Link>
          <Link className="pill" href="/">الرئيسية</Link>
        </header>
        <section className="auth-wrap">
          <div className="auth-card">
            <span className="feature-icon">🎓</span>
            <span className="eyebrow">بوابة الطالب</span>
            <h1>{mode === "login" ? "تسجيل دخول الطالب" : "إنشاء حساب طالب"}</h1>
            <p className="muted">حسابك يعمل على قاعدة بيانات SMART TEST ويمكنك الدخول من أي جهاز.</p>
            {mode === "signup" && (
              <>
                <label htmlFor="signup-student-name">اسم الطالب</label>
                <input
                  id="signup-student-name"
                  className="field"
                  aria-label="اسم الطالب"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="الاسم بالكامل"
                  autoComplete="name"
                />
                <label htmlFor="signup-student-stage">المرحلة الدراسية</label>
                <select
                  id="signup-student-stage"
                  className="field"
                  value={signupStage}
                  onChange={(event) => {
                    setSignupStage(event.target.value as StudentStage | "");
                    setSignupGradeId("");
                  }}
                >
                  <option value="">اختر المرحلة الدراسية</option>
                  <option value="primary">المرحلة الابتدائية</option>
                  <option value="preparatory">المرحلة الإعدادية</option>
                  <option value="secondary">المرحلة الثانوية</option>
                </select>
                <label htmlFor="signup-student-grade">الصف الدراسي</label>
                <select
                  id="signup-student-grade"
                  className="field"
                  value={signupGradeId}
                  onChange={(event) => setSignupGradeId(event.target.value)}
                  disabled={!signupStage}
                >
                  <option value="">{signupStage ? "اختر الصف الدراسي" : "اختر المرحلة أولًا"}</option>
                  {grades.filter((grade) => getStudentStage(grade.name) === signupStage).map((grade) => (
                    <option key={grade.id} value={String(grade.id)}>{grade.name}</option>
                  ))}
                </select>
              </>
            )}
            <label>البريد الإلكتروني</label>
            <input
              className="field"
              aria-label="البريد الإلكتروني"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
            />
            <label>كلمة المرور</label>
            <input
              className="field"
              aria-label="كلمة المرور"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="كلمة المرور"
            />
            {mode === "signup" && (
              <p className="password-hint">
                شروط كلمة المرور: 8 أحرف على الأقل، حرف إنجليزي صغير وحرف كبير، رقم، ورمز خاص مثل @ أو !.
              </p>
            )}
            <button
              className="btn full"
              disabled={busy || !email || password.length < 8 || (mode === "signup" && (!name.trim() || !signupStage || !signupGradeId))}
              onClick={authenticate}
            >
              {busy ? (mode === "signup" ? "جارٍ إنشاء الحساب..." : "جارٍ تسجيل الدخول...") : mode === "login" ? "دخول الطالب" : "إنشاء الحساب"}
            </button>
            {mode === "login" && (
              <>
                <button className="btn full btn-light" type="button" disabled={busy} onClick={signInWithGoogle}>
                  {busy ? "جارٍ التحويل إلى Google..." : "الدخول باستخدام حساب Google"}
                </button>
                <p className="tiny">يمكنك استخدام بريدك الإلكتروني وكلمة المرور أو حساب Google المرتبط بحسابك.</p>
                <button className="text-btn" disabled={busy || !email.trim()} onClick={sendEmailLoginLink}>
                  دخول برابط آمن إلى البريد (بدون كلمة مرور)
                </button>
                <button className="text-btn" disabled={busy || !email.trim() || emailCooldownRemaining > 0} onClick={sendPasswordReset}>
                  نسيت كلمة المرور؟
                </button>
              </>
            )}
            <Link className="text-btn" href="/student/register/">
              ليس لديك حساب؟ أنشئ حسابًا جديدًا خطوة بخطوة
            </Link>
            {message && <div className="auth-alert" role="status" aria-live="polite">{message}</div>}
          </div>
        </section>
      </main>
    );
  }

  if (!profileLoaded) {
    return (
      <main className="shell">
        <a className="skip-link" href="#exam-content">تخطي إلى أسئلة الاختبار</a>
        <header className="topbar">
          <Link className="brand" href="/">SMART TEST</Link>
          <span className="pill">بوابة الطالب</span>
        </header>
        <section className="empty"><p className="muted">جارٍ تحميل بياناتك...</p></section>
      </main>
    );
  }

  if (profile?.role !== "student") {
    return (
      <main className="shell">
        <header className="topbar">
          <Link className="brand" href="/">SMART TEST</Link>
          <button className="btn btn-light" onClick={logout}>تسجيل الخروج</button>
        </header>
        <section className="panel">
          <h1>حسابك الحالي ليس حساب طالب</h1>
          <p>{message || "هذا الحساب مسجل بدور معلم، لذلك لا يمكنه استخدام اختبارات الطلاب."}</p>
          <p className="muted">لن يتم تحويلك تلقائيًا إلى بوابة المعلم. إذا كنت تريد حل اختبارات الصف الرابع، سجّل الخروج ثم ادخل بحساب طالب، أو أنشئ حساب طالب جديدًا.</p>
          <div className="row-between">
            <Link className="btn btn-light" href="/">العودة للرئيسية</Link>
            <button className="btn" onClick={logout}>تسجيل الخروج</button>
          </div>
        </section>
      </main>
    );
  }

  if (activeExam) {
    return (
      <main className="shell">
        <header className="topbar">
          <Link className="brand" href="/">SMART TEST</Link>
          <span className={remainingSeconds !== null && remainingSeconds <= 60 ? "pill timer-warning" : "pill"}>
            {remainingSeconds === null ? "اختبار بلا مؤقت" : "الوقت المتبقي: " + formatTime(remainingSeconds)}
          </span>
        </header>
        <section className="panel" id="exam-content" tabIndex={-1} aria-labelledby="active-exam-title">
          <div className="row-between">
            <div>
              <span className="eyebrow">{activeExam.subjects?.name ?? "اختبار"}</span>
              <h1 id="active-exam-title">{activeExam.title}</h1>
            </div>
            <span className="pill">{activeExam.duration_minutes ?? "—"} دقيقة</span>
          </div>
          {activeExam.instructions && <p className="muted">{activeExam.instructions}</p>}
          {[...activeExam.exam_questions]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((item, index) => (
              <div className="question" key={item.question_id} role="group" aria-labelledby={"question-title-" + item.question_id}>
                <h3 id={"question-title-" + item.question_id}>{index + 1}. {item.questions.body}</h3>
                {(item.questions.question_attachments??[]).map(file=>(
                  <div className="question-attachment" key={file.id}>
                    {file.mime_type.startsWith("image/")&&file.signedUrl
                      ? <img src={file.signedUrl} alt={file.file_name} style={{maxWidth:"100%",maxHeight:"320px",objectFit:"contain",borderRadius:"12px"}}/>
                      : file.mime_type.startsWith("audio/")&&file.signedUrl
                        ? <audio controls preload="metadata" src={file.signedUrl} aria-label={"ملف صوتي للسؤال: "+file.file_name}/>
                        : file.signedUrl
                          ? <a href={file.signedUrl} target="_blank" rel="noreferrer">فتح المرفق: {file.file_name}</a>
                          : <span className="tiny">المرفق غير متاح مؤقتًا: {file.file_name}</span>}
                  </div>
                ))}
                {item.questions.question_type==="multiple_choice"&&<div className="answers">
                  {[...item.questions.question_options]
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((option) => (
                      <label
                        className={answers[item.question_id] === option.id ? "answer selected" : "answer"}
                        key={option.id}
                      >
                        <input
                          type="radio"
                          name={item.question_id}
                          checked={answers[item.question_id] === option.id}
                          onChange={() => void chooseAnswer(item.question_id, option.id)}
                        />
                        {option.body}
                      </label>
                    ))}
                </div>}
                {item.questions.question_type==="true_false"&&<div className="answers">{["true","false"].map(value=><label className={answers[item.question_id]===value?"answer selected":"answer"} key={value}><input type="radio" name={item.question_id} checked={answers[item.question_id]===value} onChange={()=>void saveTypedAnswer(item.question_id,value)}/>{value==="true"?"صح":"خطأ"}</label>)}</div>}
                {item.questions.question_type==="short_answer"&&<label className="field-label">إجابتك<textarea className="field" rows={2} aria-label={"إجابة السؤال "+(index+1)} value={answers[item.question_id]??""} onChange={e=>void saveTypedAnswer(item.question_id,e.target.value)}/></label>}
                {item.questions.question_type==="essay"&&<label className="field-label">اكتب إجابتك المقالية<textarea className="field" rows={6} aria-label={"الإجابة المقالية للسؤال "+(index+1)} value={answers[item.question_id]??""} onChange={e=>void saveTypedAnswer(item.question_id,e.target.value)}/></label>}
                {(item.questions.question_type==="image_based"||item.questions.question_type==="audio_based")&&<label className="field-label">إجابتك<textarea className="field" rows={3} aria-label={"إجابة السؤال "+(index+1)} value={answers[item.question_id]??""} onChange={e=>void saveTypedAnswer(item.question_id,e.target.value)}/></label>}
                {item.questions.question_type==="fill_blank"&&<div className="answers">{Array.from({length:Math.max(1,Number(item.questions.question_config.blank_count)||1)},(_,blankIndex)=>{let values:string[]=[];try{const parsed=JSON.parse(answers[item.question_id]||"[]");if(Array.isArray(parsed))values=parsed;}catch{}return <label className="field-label" key={blankIndex}>الفراغ {blankIndex+1}<input className="field" aria-label={"إجابة الفراغ "+(blankIndex+1)} value={values[blankIndex]??""} onChange={e=>{const next=[...values];while(next.length<Number(item.questions.question_config.blank_count||1))next.push("");next[blankIndex]=e.target.value;void saveTypedAnswer(item.question_id,JSON.stringify(next),true);}}/></label>;})}</div>}
                {item.questions.question_type==="multiple_select"&&<div className="answers">{[...item.questions.question_options].sort((a,b)=>a.sort_order-b.sort_order).map(option=>{let selected:string[]=[];try{const parsed=JSON.parse(answers[item.question_id]||"[]");if(Array.isArray(parsed))selected=parsed;}catch{}return <label className={selected.includes(option.id)?"answer selected":"answer"} key={option.id}><input type="checkbox" checked={selected.includes(option.id)} onChange={e=>{const next=e.target.checked?[...selected,option.id]:selected.filter(id=>id!==option.id);void saveTypedAnswer(item.question_id,JSON.stringify(next),true);}}/>{option.body}</label>;})}</div>}
                {item.questions.question_type==="ordering"&&<div className="ordering-list">{(()=>{let order:string[]=[];try{const parsed=JSON.parse(answers[item.question_id]||"[]");if(Array.isArray(parsed))order=parsed;}catch{}if(!order.length)order=[...(item.questions.question_config.order_items??[])];return order.map((value,position)=><div className="answer ordering-item" key={value}><strong>{position+1}.</strong><span>{value}</span><button type="button" className="text-btn" aria-label={"تحريك "+value+" لأعلى"} disabled={position===0} onClick={()=>{const next=[...order];[next[position-1],next[position]]=[next[position],next[position-1]];void saveTypedAnswer(item.question_id,JSON.stringify(next),true);}}>↑</button><button type="button" className="text-btn" aria-label={"تحريك "+value+" لأسفل"} disabled={position===order.length-1} onClick={()=>{const next=[...order];[next[position+1],next[position]]=[next[position],next[position+1]];void saveTypedAnswer(item.question_id,JSON.stringify(next),true);}}>↓</button></div>);})()}</div>}
                {item.questions.question_type==="matching"&&<div className="answers">{(item.questions.question_config.left_items??[]).map(left=><label className="field-label" key={left}>{left}<select className="field" aria-label={"مطابقة "+left} value={(JSON.parse(answers[item.question_id]||"{}") as Record<string,string>)[left]??""} onChange={e=>{const next={...(JSON.parse(answers[item.question_id]||"{}") as Record<string,string>),[left]:e.target.value};void saveTypedAnswer(item.question_id,JSON.stringify(next),true);}}><option value="">اختر المطابقة</option>{(item.questions.question_config.right_items??[]).map(right=><option key={right} value={right}>{right}</option>)}</select></label>)}</div>}
              </div>
            ))}
          <button
            className="btn"
            disabled={busy || activeExam.exam_questions.length === 0}
            onClick={() => void finishAttempt(attemptId, false)}
          >
            {busy
              ? "جارٍ التسليم..."
              : remainingSeconds === 0
                ? "إعادة محاولة التسليم"
                : "تسليم الاختبار وحساب النتيجة"}
          </button>
          {message && <p className="tiny" role="status" aria-live="polite">{message}</p>}
        </section>
      </main>
    );
  }

  const submittedAttempts = attempts.filter((attempt) => Boolean(attempt.submitted_at));
  const scoredAttempts = submittedAttempts.filter((attempt) => attempt.score !== null && (attempt.max_score ?? 0) > 0);
  const averagePercent = scoredAttempts.length
    ? Math.round(scoredAttempts.reduce((sum, attempt) => sum + ((attempt.score ?? 0) / (attempt.max_score ?? 1)) * 100, 0) / scoredAttempts.length)
    : null;
  const inProgressCount = resumableAttempts.length;
  const studentGradeName = grades.find((grade) => grade.id === profile?.grade_id)?.name ?? "لم يُحدد الصف";

  return (
    <main className={"shell student-dashboard portal-shell portal-student " + (profile?.gender === "female" ? "portal-student-female" : "portal-student-male")}>
      <a className="skip-link" href="#student-content">تخطي إلى محتوى الطالب</a>
      <header className="topbar student-topbar">
        <Link className="brand" href="/" aria-label="اختبر بذكاء، الصفحة الرئيسية">
          <span className="mark" aria-hidden="true">S</span>SMART TEST
        </Link>
        <nav className="student-nav portal-nav" aria-label="التنقل داخل مساحة الطالب">
          <Link href="#student-notifications">الإشعارات</Link>
          <Link href="#student-exams">الاختبارات</Link>
          <Link href="/student/past-exams/">أرشيف الامتحانات</Link>
          <Link href="/student/learning/">مركز التعلم</Link>
          <Link href="/student/study-plan/">خطة المذاكرة</Link>
          <Link href="/student/insights/">تحليل التقدم</Link>
          <Link href="/ai/">المساعد الذكي</Link>
          <details className="portal-more"><summary>كل خدماتي</summary><div className="portal-more-menu">
            <Link href="/student/classes/">فصولي</Link><Link href="/student/activity/">سجل النشاط</Link><Link href="/student/mistakes/">مراجعة الأخطاء</Link><Link href="/student/parent-link/">ربط ولي الأمر</Link><Link href="/student/leaderboard/">لوحة الشرف</Link><Link href="/student/challenges/">التحديات</Link><Link href="/student/certificates/">الشهادات</Link><Link href="/student/portfolio/">ملف الإنجاز</Link><Link href="/resources/">الموارد والجامعات</Link><Link href="/support/">الدعم والتقييم</Link><Link href="/verify/">التحقق من الشهادات</Link><Link href="/parent/">بوابة ولي الأمر</Link>
          </div></details>
          <button className="btn btn-light" onClick={logout}>تسجيل الخروج</button>
        </nav>
      </header>

      <div id="student-content" tabIndex={-1}>
        <section className="student-welcome" aria-labelledby="student-welcome-title">
          <div>
            <span className="eyebrow">مساحتك التعليمية</span>
            <h1 id="student-welcome-title">أهلًا، {profile?.display_name || user.email} 👋</h1>
            <p>كل ما تحتاجه لمتابعة تعلمك وبدء اختبارك القادم في مكان واحد.</p>
            <div className="student-welcome-meta">
              {profile?.education_track === "university" ? (
                <span>الجامعة والكلية: <strong>{profile?.universities_directory?.university ?? "جامعة مسجلة"} · {profile?.institution_faculties?.faculty_name ?? "الكلية المسجلة"}</strong></span>
              ) : (
                <span>الصف الدراسي: <strong>{studentGradeName}</strong></span>
              )}
              {profile?.education_track === "university" ? <span>الفرقة: <strong>{profile?.academic_year ? "الأولى" : "قيد التحديث"}</strong></span> : null}
              <span>الاختبارات المتاحة: <strong>{exams.length}</strong></span>
            </div>
          </div>
          <div className="student-welcome-art" aria-hidden="true">✦</div>
        </section>

        {message && <section className="notice" role="status" aria-live="polite">{message}</section>}

        <section id="student-notifications" className="student-section" aria-labelledby="student-notifications-title">
          <div className="student-section-heading"><div><span className="eyebrow">تنبيهات حسابك</span><h2 id="student-notifications-title">الإشعارات</h2></div><span className="student-count">{notifications.filter(item => !item.read_at).length} غير مقروء</span></div>
          {notifications.length ? <div className="student-results-list">
            {notifications.map(item => <article className="student-result-card" key={item.id}>
              <span className="student-result-icon" aria-hidden="true">{item.read_at ? "✓" : "●"}</span>
              <div className="student-result-name"><strong>{item.title}</strong><small>{item.body} · {new Date(item.created_at).toLocaleString("ar-EG")}</small></div>
              {item.target_url && <Link className="student-inline-link" href={item.target_url}>فتح</Link>}
            </article>)}
          </div> : <div className="student-empty student-empty-compact"><p>لا توجد إشعارات جديدة حتى الآن. ستظهر هنا تنبيهات النتائج والتحديثات المهمة.</p></div>}
        </section>

        <section className="student-overview" aria-label="ملخص أدائك">
          <article className="student-stat-card"><span className="student-stat-icon" aria-hidden="true">📝</span><div><span>اختبارات متاحة</span><strong>{exams.length}</strong></div></article>
          <article className="student-stat-card"><span className="student-stat-icon" aria-hidden="true">✓</span><div><span>اختبارات تم تسليمها</span><strong>{submittedAttempts.length}</strong></div></article>
          <article className="student-stat-card"><span className="student-stat-icon" aria-hidden="true">⏱</span><div><span>محاولات قيد الاستكمال</span><strong>{inProgressCount}</strong></div></article>
          <article className="student-stat-card"><span className="student-stat-icon" aria-hidden="true">↗</span><div><span>متوسط نتائجك</span><strong>{averagePercent === null ? "—" : averagePercent + "%"}</strong></div></article>
        </section>

        <section className="student-section" aria-labelledby="student-tools-title">
          <div className="student-section-heading"><div><span className="eyebrow">ابدأ من هنا</span><h2 id="student-tools-title">اختصاراتك</h2></div></div>
          <div className="student-shortcuts">
            <Link className="student-shortcut" href="/student/learning/"><span aria-hidden="true">📚</span><span><strong>مركز التعلم</strong><small>دروس وواجبات وتنبيهات</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/study-plan/"><span aria-hidden="true">🗓️</span><span><strong>خطة مذاكرتي</strong><small>مهام اليوم والمراجعة الذكية</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/challenges/"><span aria-hidden="true">🎯</span><span><strong>التحديات</strong><small>أهداف ومتابعة التقدم</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/leaderboard/"><span aria-hidden="true">🏆</span><span><strong>لوحة الشرف</strong><small>نقاطي وإنجازاتي والترتيب الاختياري</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/insights/"><span aria-hidden="true">📊</span><span><strong>تحليل مستواي</strong><small>نقاط القوة والنتائج</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/classes/"><span aria-hidden="true">🏫</span><span><strong>فصولي</strong><small>فصولي والمواد المرتبطة بها</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/activity/"><span aria-hidden="true">🕘</span><span><strong>سجل نشاطي</strong><small>تابع ما أنجزته مؤخرًا</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/mistakes/"><span aria-hidden="true">🧠</span><span><strong>مراجعة أخطائي</strong><small>افهم أخطاءك وأعد التدريب عليها</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/parent-link/"><span aria-hidden="true">👨‍👩‍👧</span><span><strong>ربط ولي الأمر</strong><small>شارك تقدمك مع ولي أمرك بأمان</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/student/certificates/"><span aria-hidden="true">🏅</span><span><strong>شهاداتي</strong><small>إنجازاتك وشهاداتك</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/verify/"><span aria-hidden="true">🔎</span><span><strong>التحقق من الشهادات</strong><small>تحقق من صحة شهادة SMART TEST</small></span><span aria-hidden="true">←</span></Link>
            <Link className="student-shortcut" href="/ai/"><span aria-hidden="true">💡</span><span><strong>المساعد التعليمي</strong><small>مساعدة في الفهم والمراجعة</small></span><span aria-hidden="true">←</span></Link>
          </div>
        </section>

        {resumableAttempts.length > 0 && (
          <section className="student-section" aria-labelledby="student-resume-title">
            <div className="student-section-heading"><div><span className="eyebrow">تابع من حيث توقفت</span><h2 id="student-resume-title">اختبارات لم تكتمل</h2></div><span className="student-count">{resumableAttempts.length} محاولة</span></div>
            <div className="student-resume-list">
              {resumableAttempts.map((attempt) => {
                const duration = attempt.exams?.duration_minutes ?? null;
                const dueAt = duration ? new Date(attempt.started_at).getTime() + duration * 60_000 : null;
                const expired = dueAt !== null && Date.now() >= dueAt;
                return <article className="student-resume-card" key={attempt.id}><div><strong>{attempt.exams?.title ?? "اختبار جارٍ"}</strong><p>{expired ? "انتهى وقت هذه المحاولة، يمكنك إعادة محاولة التسليم." : "إجاباتك محفوظة ويمكنك استكمال المحاولة."}</p></div><button className="btn btn-light" disabled={busy} onClick={() => void resumeExam(attempt)}>{expired ? "تسليم المحاولة" : "استكمال الاختبار"}</button></article>;
              })}
            </div>
          </section>
        )}

        <section id="student-exams" className="student-section" aria-labelledby="student-exams-title">
          <div className="student-section-heading"><div><span className="eyebrow">تدرب وقيّم مستواك</span><h2 id="student-exams-title">الاختبارات المتاحة</h2><p>الاختبارات المنشورة المناسبة لصفك أو للفصول التي انضممت إليها.</p></div><span className="student-count">{exams.length} اختبار</span></div>
          {exams.length > 0 ? (
            <div className="student-exam-grid">
              {exams.map((exam) => {
                const existingAttempt = resumableAttempts.find((attempt) => attempt.exam_id === exam.id);
                const windowState = getExamWindowState(exam);
                const notStarted = windowState === "upcoming";
                const ended = windowState === "closed";
                const unavailable = (notStarted || ended) && !existingAttempt;
                return <article className="student-exam-card" key={exam.id}>
                  <div className="student-exam-card-top"><span className="subject-tag">{exam.subjects?.name ?? "مادة"}</span><span className="student-exam-symbol" aria-hidden="true">✎</span></div>
                  <h3>{exam.title}</h3>
                  <div className="student-exam-meta"><span>{exam.exam_questions.length} سؤال</span><span>{exam.duration_minutes ?? "بدون"} دقيقة</span></div>
                  {exam.starts_at&&<p className="tiny">يفتح: {new Date(exam.starts_at).toLocaleString("ar-EG")}</p>}
                  {exam.ends_at&&<p className="tiny">يغلق: {new Date(exam.ends_at).toLocaleString("ar-EG")}</p>}
                  {notStarted&&!existingAttempt&&<span className="tiny">لم يحن موعد الاختبار بعد</span>}
                  {ended&&!existingAttempt&&<span className="tiny">انتهى موعد الاختبار</span>}
                  <button type="button" className="btn full" disabled={exam.exam_questions.length === 0 || startingExamId === exam.id || unavailable} aria-label={(existingAttempt ? "استكمال " : "بدء ") + exam.title} aria-busy={startingExamId === exam.id} onClick={() => void startExam(exam)}>{startingExamId === exam.id ? "جارٍ فتح الاختبار..." : existingAttempt ? "استكمال الاختبار" : notStarted ? "يفتح لاحقًا" : ended ? "انتهى الموعد" : "ابدأ الاختبار"}</button>
                </article>;
              })}
            </div>
          ) : <div className="student-empty"><span aria-hidden="true">📚</span><h3>لا توجد اختبارات منشورة حاليًا</h3><p>عندما ينشر المعلم اختبارًا مناسبًا لصفك سيظهر هنا تلقائيًا.</p></div>}
        </section>

        <section className="student-section" aria-labelledby="student-results-title">
          <div className="student-section-heading"><div><span className="eyebrow">إنجازاتك</span><h2 id="student-results-title">أحدث النتائج</h2></div><Link className="student-inline-link" href="/student/insights/">عرض التحليل الكامل ←</Link></div>
          {submittedAttempts.length ? (
            <div className="student-results-list">
              {submittedAttempts.slice(0, 6).map((attempt) => <article className="student-result-card" key={attempt.id}>
                <span className="student-result-icon" aria-hidden="true">✓</span>
                <div className="student-result-name"><strong>{attempt.exams?.title ?? "اختبار"}</strong><small>{attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleDateString("ar-EG") : "تم التسليم"}</small></div>
                <strong className="student-result-score">{attempt.score === null ? "بانتظار التصحيح" : (attempt.score + " / " + (attempt.max_score ?? 0))}</strong>
              </article>)}
            </div>
          ) : <div className="student-empty student-empty-compact"><h3>نتيجتك الأولى في انتظارك</h3><p>ابدأ أحد الاختبارات المتاحة، وستظهر نتائجك هنا بعد التسليم.</p></div>}
        </section>

        <section className="panel student-message-panel" aria-labelledby="student-owner-message-title">
          <div className="row-between">
            <div>
              <span className="eyebrow">تواصل مباشر</span>
              <h2 id="student-owner-message-title">رسالة إلى إدارة SMART TEST</h2>
              <p className="muted">اكتب استفسارك أو ملاحظتك. ستصل الرسالة إلى مركز خدمة الإدارة ويمكن متابعة حالتها.</p>
            </div>
            <span className="student-count">خاص بحسابك</span>
          </div>
          <label htmlFor="student-owner-message">نص الرسالة</label>
          <textarea id="student-owner-message" className="field" rows={4} minLength={10} maxLength={2000} value={siteMessageDraft} onChange={(event) => setSiteMessageDraft(event.target.value)} placeholder="اكتب رسالتك إلى إدارة المنصة..." />
          <div className="row-between">
            <span className="tiny">{siteMessageDraft.trim().length}/2000 حرفًا</span>
            <button className="btn" type="button" disabled={siteMessageSending || siteMessageDraft.trim().length < 10 || siteMessageCooldown > 0} onClick={() => void sendMessageToSiteOwner()}>
              {siteMessageSending ? "جارٍ إرسال الرسالة..." : siteMessageCooldown > 0 ? `إعادة الإرسال بعد ${siteMessageCooldown} ثانية` : "إرسال إلى الإدارة"}
            </button>
          </div>
          {siteMessageStatus && <p className="notice" role="status" aria-live="polite">{siteMessageStatus}</p>}
          <p className="tiny">لا ترسل كلمة مرورك أو أي بيانات دفع أو معلومات شخصية حساسة. توجد مهلة قصيرة بين الرسائل لتقليل الإرسال المتكرر بالخطأ.</p>
        </section>

        <details className="student-profile-details">
          <summary>إدارة بياناتي الدراسية</summary>
          <div className="student-profile-form">
            <p className="muted">تأكد من صحة الصف الدراسي حتى تظهر لك الاختبارات المناسبة.</p>
            <label htmlFor="student-display-name">اسم الطالب</label>
            <input id="student-display-name" className="field" value={profile?.display_name ?? ""} onChange={(event) => setProfile({ ...profile, display_name: event.target.value })} />
            {profile?.education_track === "university" ? (
              <div className="registration-summary">
                <strong>بياناتك الجامعية</strong>
                <span>الجامعة: {profile?.universities_directory?.university ?? "غير محددة"}</span>
                <span>الكلية: {profile?.institution_faculties?.faculty_name ?? "غير محددة"} {profile?.institution_faculties?.branch ?? ""}</span>
                <span>الفرقة: {profile?.academic_year ? "الأولى" : "غير محددة"}</span>
                <span>الشعبة / المجموعة: {profile?.division || "لم تحدد بعد"}</span>
                <span>الرقم الجامعي: {profile?.student_number || "لم يضاف بعد"}</span>
                <p className="tiny">لتعديل الجامعة أو الكلية أو الرقم الجامعي، أرسل طلب تحديث إلى الإدارة.</p>
              </div>
            ) : (
              <>
                <label htmlFor="student-grade">الصف الدراسي</label>
                <select id="student-grade" className="field" value={profile?.grade_id ?? ""} onChange={(event) => setProfile({ ...profile, grade_id: event.target.value })}>
                  <option value="">اختر الصف</option>
                  {grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.name}</option>)}
                </select>
                <label htmlFor="student-school">المدرسة (اختياري)</label>
                <input id="student-school" className="field" value={profile?.school_name ?? ""} onChange={(event) => setProfile({ ...profile, school_name: event.target.value })} />
              </>
            )}
            <button className="btn" disabled={busy || !profile?.display_name?.trim() || (profile?.education_track !== "university" && !profile?.grade_id)} onClick={() => void saveProfile()}>حفظ البيانات</button>
          </div>
        </details>
      </div>
      <div className="portal-home-action"><Link className="btn btn-light" href="/home/">الصفحة الرئيسية</Link></div>
      <footer className="footer">SMART TEST — اختبر بذكاء · مساحة الطالب التعليمية</footer>
    </main>
  );
}
