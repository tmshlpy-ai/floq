"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

type Grade = { id: string; name: string };
type Exam = {
  id: string; title: string; instructions: string | null; duration_minutes: number | null;
  subjects?: { name: string } | null;
  exam_questions: Array<{
    question_id: string; points: number; sort_order: number;
    questions: { id: string; body: string; difficulty: number; question_options: Array<{id:string;body:string;sort_order:number}> };
  }>;
};
type Attempt = { id:string; exam_id:string; score:number|null; max_score:number|null; status:string; started_at:string; submitted_at:string|null; exams:{title:string}|null };

export default function StudentPage() {
  const [user,setUser]=useState<User|null>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [name,setName]=useState("");
  const [mode,setMode]=useState<"login"|"signup">("login");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [profile,setProfile]=useState<any>(null);
  const [grades,setGrades]=useState<Grade[]>([]);
  const [exams,setExams]=useState<Exam[]>([]);
  const [attempts,setAttempts]=useState<Attempt[]>([]);
  const [joinCode,setJoinCode]=useState("");
  const [activeExam,setActiveExam]=useState<Exam|null>(null);
  const [attemptId,setAttemptId]=useState("");
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [result,setResult]=useState<any>(null);
  const [deadline,setDeadline]=useState<number|null>(null);
  const [remainingSeconds,setRemainingSeconds]=useState<number|null>(null);
  const autoSubmitting=useRef(false);
  const autoSubmitFailed=useRef(false);
  const submitExamRef=useRef<((automatic?:boolean)=>Promise<void>)|null>(null);

  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));
    return ()=>subscription.unsubscribe();
  },[]);

  async function loadStudent(currentUser:User) {
    setBusy(true); setMessage("");
    const [{data:profileData,error:profileError},{data:gradeData},{data:examData,error:examError},{data:attemptData}] = await Promise.all([
      supabase.from("profiles").select("id,role,display_name,grade_id,school_name").eq("id",currentUser.id).single(),
      supabase.from("grades").select("id,name").order("sort_order"),
      supabase.from("exams").select("id,title,instructions,duration_minutes,subjects(name),exam_questions(question_id,points,sort_order,questions(id,body,difficulty,question_options(id,body,sort_order)))").eq("status","published").not("published_at","is",null).order("created_at",{ascending:false}),
      supabase.from("attempts").select("id,exam_id,score,max_score,status,started_at,submitted_at,exams(title)").eq("student_id",currentUser.id).order("started_at",{ascending:false}).limit(20)
    ]);
    if(profileError) setMessage("تعذر تحميل ملف الطالب: "+profileError.message);
    else if(profileData.role!=="student") setMessage("هذه البوابة مخصصة للطلاب فقط. استخدم بوابة المعلم إذا كان حسابك معلّمًا.");
    setProfile(profileData??null);
    setGrades(gradeData??[]);
    if(examError) setMessage("تعذر تحميل الاختبارات: "+examError.message);
    setExams((examData??[]) as unknown as Exam[]);
    const loadedAttempts=(attemptData??[]) as unknown as Attempt[];
    setAttempts(loadedAttempts);
    const resumableAttempt=loadedAttempts.find(a=>a.status==="in_progress"&&!a.submitted_at);
    const resumableExam=resumableAttempt
      ? ((examData??[]) as unknown as Exam[]).find(e=>e.id===resumableAttempt.exam_id)
      : null;
    if(resumableAttempt && resumableExam) {
      const {data:answerData,error:answerError}=await supabase
        .from("answers")
        .select("question_id,selected_option_id")
        .eq("attempt_id",resumableAttempt.id);
      if(!answerError) {
        setAnswers(Object.fromEntries((answerData??[])
          .filter(a=>a.selected_option_id)
          .map(a=>[a.question_id,a.selected_option_id as string])));
      }
      setActiveExam(resumableExam);
      setAttemptId(resumableAttempt.id);
      autoSubmitting.current=false;
      autoSubmitFailed.current=false;
      const examDeadline=resumableExam.duration_minutes
        ? new Date(resumableAttempt.started_at).getTime()+resumableExam.duration_minutes*60000
        : null;
      setDeadline(examDeadline);
      setRemainingSeconds(examDeadline===null?null:Math.max(0,Math.ceil((examDeadline-Date.now())/1000)));
      setMessage(answerError
        ? "استعدنا محاولتك السابقة، لكن تعذر تحميل بعض الإجابات المحفوظة."
        : "استعدنا محاولتك السابقة. يمكنك المتابعة من حيث توقفت.");
    } else {
      setActiveExam(null);
      setAttemptId("");
      setDeadline(null);
      setRemainingSeconds(null);
    }
    setBusy(false);
  }

  useEffect(()=>{ if(user) void loadStudent(user); else {setProfile(null);setExams([]);setAttempts([]);} },[user]);

  async function authenticate() {
    setBusy(true); setMessage("");
    const result = mode==="signup"
      ? await supabase.auth.signUp({email:email.trim(),password,options:{data:{display_name:name.trim()}}})
      : await supabase.auth.signInWithPassword({email:email.trim(),password});
    setBusy(false);
    if(result.error){setMessage(result.error.message);return;}
    if(mode==="signup" && !result.data.session){setMessage("تم إنشاء طلب الحساب. افتح بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.");return;}
    setMessage(mode==="signup"?"تم إنشاء الحساب بنجاح.":"تم تسجيل الدخول.");
    if(result.data.user) setUser(result.data.user);
  }

  async function saveProfile() {
    if(!user || !profile) return;
    setBusy(true);
    const {error}=await supabase.from("profiles").update({display_name:profile.display_name,grade_id:profile.grade_id,school_name:profile.school_name}).eq("id",user.id);
    setBusy(false);
    setMessage(error?"تعذر حفظ البيانات: "+error.message:"تم حفظ بياناتك.");
    if(!error) await loadStudent(user);
  }

  async function joinClass() {
    setBusy(true);
    const {error}=await supabase.rpc("join_class_by_code",{p_join_code:joinCode});
    setBusy(false);
    setMessage(error?"تعذر الانضمام للفصل: "+error.message:"تم الانضمام للفصل بنجاح.");
    if(!error){setJoinCode("");if(user) await loadStudent(user);}
  }

  async function startExam(exam:Exam) {
    if(!user) return;
    setBusy(true); setMessage("");
    const {data,error}=await supabase.from("attempts").insert({exam_id:exam.id,student_id:user.id}).select("id,started_at").single();
    setBusy(false);
    if(error){setMessage("تعذر بدء الاختبار: "+error.message);return;}
    setActiveExam(exam); setAttemptId(data.id); setAnswers({}); setResult(null);
    autoSubmitting.current=false;
    autoSubmitFailed.current=false;
    const examDeadline=exam.duration_minutes
      ? new Date(data.started_at).getTime()+exam.duration_minutes*60000
      : null;
    setDeadline(examDeadline);
    setRemainingSeconds(examDeadline===null?null:Math.max(0,Math.ceil((examDeadline-Date.now())/1000)));
  }

  async function chooseAnswer(questionId:string,optionId:string) {
    if(!attemptId) return;
    setAnswers(old=>({...old,[questionId]:optionId}));
    const {data:existing}=await supabase.from("answers").select("id").eq("attempt_id",attemptId).eq("question_id",questionId).maybeSingle();
    const response=existing
      ? await supabase.from("answers").update({selected_option_id:optionId}).eq("id",existing.id)
      : await supabase.from("answers").insert({attempt_id:attemptId,question_id:questionId,selected_option_id:optionId});
    if(response.error) setMessage("تعذر حفظ الإجابة: "+response.error.message);
  }

  async function submitExam(automatic=false) {
    if(!attemptId || autoSubmitting.current) return;
    autoSubmitting.current=true;
    const submittedAttemptId=attemptId;
    setBusy(true);
    const {data,error}=await supabase.rpc("submit_attempt",{p_attempt_id:submittedAttemptId});
    setBusy(false);
    if(error) {
      autoSubmitting.current=false;
      if(automatic) autoSubmitFailed.current=true;
      setMessage(automatic
        ? "انتهى الوقت، لكن تعذر التسليم التلقائي بسبب الاتصال. اضغط تسليم للمحاولة مرة أخرى."
        : "تعذر تسليم الاختبار: "+error.message);
      return;
    }
    setResult(data);
    setAttempts(old=>old.map(a=>a.id===submittedAttemptId
      ? {...a,status:data.status,score:data.score,max_score:data.max_score,submitted_at:data.submitted_at}
      : a));
    setActiveExam(null);
    setAttemptId("");
    setDeadline(null);
    setRemainingSeconds(null);
    setMessage(automatic?"انتهى الوقت وتم تسليم الاختبار تلقائيًا.":"تم تسليم الاختبار بنجاح.");
  }
  submitExamRef.current=submitExam;

  useEffect(()=>{
    if(!activeExam || deadline===null || !attemptId) {
      if(!activeExam) setRemainingSeconds(null);
      return;
    }
    const tick=()=>{
      const next=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      setRemainingSeconds(next);
      if(next===0 && !autoSubmitFailed.current) void submitExamRef.current?.(true);
    };
    tick();
    const timer=window.setInterval(tick,1000);
    return ()=>window.clearInterval(timer);
  },[activeExam,deadline,attemptId]);

  async function logout(){await supabase.auth.signOut();setActiveExam(null);setAttemptId("");setDeadline(null);setRemainingSeconds(null);setProfile(null);}

  if(!user) return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/">الرئيسية</Link></header><section className="auth-wrap"><div className="auth-card"><span className="feature-icon">🎓</span><span className="eyebrow">بوابة الطالب</span><h1>{mode==="login"?"تسجيل دخول الطالب":"إنشاء حساب طالب"}</h1><p className="muted">حسابك يعمل على قاعدة بيانات FLOQ ويمكنك الدخول من أي جهاز.</p>{mode==="signup"&&<><label>اسم الطالب</label><input className="field" value={name} onChange={e=>setName(e.target.value)} placeholder="الاسم بالكامل"/></>}<label>البريد الإلكتروني</label><input className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/><label>كلمة المرور</label><input className="field" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="كلمة المرور"/><button className="btn full" disabled={busy||!email||password.length<6||(mode==="signup"&&!name.trim())} onClick={authenticate}>{busy?"جارٍ التنفيذ...":mode==="login"?"دخول الطالب":"إنشاء الحساب"}</button><button className="text-btn" onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"ليس لديك حساب؟ أنشئ حسابًا":"لديك حساب؟ سجّل الدخول"}</button>{message&&<p className="tiny">{message}</p>}</div></section></main>;

  if(profile?.role!=="student") return <main className="shell"><header className="topbar"><Link className="brand" href="/">FLOQ</Link><button className="btn btn-light" onClick={logout}>تسجيل الخروج</button></header><section className="panel"><h1>لا يمكن فتح بوابة الطالب</h1><p>{message||"حسابك ليس حساب طالب."}</p><Link className="btn" href="/teacher">الانتقال إلى بوابة المعلم</Link></section></main>;

  if(activeExam) return <main className="shell"><header className="topbar"><Link className="brand" href="/">FLOQ</Link><span className="pill">{remainingSeconds===null?"اختبار بلا مؤقت":`الوقت المتبقي: ${Math.floor(remainingSeconds/60).toString().padStart(2,"0")}:${(remainingSeconds%60).toString().padStart(2,"0")}`}</span></header><section className="panel"><div className="row-between"><div><span className="eyebrow">{activeExam.subjects?.name??"اختبار"}</span><h1>{activeExam.title}</h1></div><span className="pill">{activeExam.duration_minutes??"—"} دقيقة</span></div>{activeExam.instructions&&<p className="muted">{activeExam.instructions}</p>}{[...activeExam.exam_questions].sort((a,b)=>a.sort_order-b.sort_order).map((item,index)=><div className="question" key={item.question_id}><h3>{index+1}. {item.questions.body}</h3><div className="answers">{[...item.questions.question_options].sort((a,b)=>a.sort_order-b.sort_order).map(option=><label className={answers[item.question_id]===option.id?"answer selected":"answer"} key={option.id}><input type="radio" name={item.question_id} checked={answers[item.question_id]===option.id} onChange={()=>void chooseAnswer(item.question_id,option.id)}/>{option.body}</label>)}</div></div>)}<button className="btn" disabled={busy||activeExam.exam_questions.length===0} onClick={()=>void submitExam(false)}>{busy?"جارٍ التسليم...":"تسليم الاختبار وحساب النتيجة"}</button>{message&&<p className="tiny">{message}</p>}</section></main>;

  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><button className="btn btn-light" onClick={logout}>تسجيل الخروج</button></header><section className="page-head"><span className="eyebrow">بوابة الطالب</span><h1>أهلًا، {profile?.display_name||user.email} 👋</h1><p className="muted">اختباراتك ونتائجك محفوظة على حسابك.</p></section>{message&&<section className="notice">{message}</section>}<section className="panel"><h2>بياناتك الدراسية</h2><label>اسم الطالب</label><input className="field" value={profile?.display_name??""} onChange={e=>setProfile({...profile,display_name:e.target.value})}/><label>الصف الدراسي</label><select className="field" value={profile?.grade_id??""} onChange={e=>setProfile({...profile,grade_id:e.target.value})}><option value="">اختر الصف</option>{grades.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select><label>المدرسة (اختياري)</label><input className="field" value={profile?.school_name??""} onChange={e=>setProfile({...profile,school_name:e.target.value})}/><button className="btn" disabled={busy||!profile?.grade_id} onClick={saveProfile}>حفظ البيانات</button></section><section className="panel"><h2>الانضمام إلى فصل</h2><p className="muted">أدخل كود الفصل الذي أرسله لك المعلم.</p><div className="row-between"><input className="field" value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} placeholder="كود الفصل"/><button className="btn" disabled={busy||!joinCode.trim()} onClick={joinClass}>انضمام</button></div></section><section className="section-heading"><h2>الاختبارات المتاحة</h2><p className="muted">الاختبارات المنشورة لصفك أو للفصول التي انضممت إليها.</p></section><div className="exam-grid">{exams.map(exam=><article className="exam-card" key={exam.id}><span className="subject-tag">{exam.subjects?.name??"مادة"}</span><h3>{exam.title}</h3><p className="muted">{exam.exam_questions.length} سؤال · {exam.duration_minutes??"بدون"} دقيقة</p><button className="btn full" disabled={busy||exam.exam_questions.length===0} onClick={()=>void startExam(exam)}>ابدأ الاختبار</button></article>)}</div>{exams.length===0&&<section className="empty"><h3>لا توجد اختبارات منشورة حاليًا</h3><p className="muted">ستظهر اختبارات صفك هنا عندما ينشرها المعلم.</p></section>}<section className="panel"><h2>نتائجك السابقة</h2>{attempts.filter(a=>a.submitted_at).length?attempts.filter(a=>a.submitted_at).map(a=><div className="result-row" key={a.id}><span>{a.exams?.title??"اختبار"}</span><strong>{a.score??0} / {a.max_score??0}</strong></div>):<p className="muted">لم تسلّم أي اختبار بعد.</p>}{result&&<p className="notice">آخر نتيجة: {result.score} من {result.max_score}</p>}</section><footer className="footer">FLOQ — فلوك · بوابة الطالب</footer></main>;
}
