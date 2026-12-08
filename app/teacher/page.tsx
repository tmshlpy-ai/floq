"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

type Grade={id:string;name:string};
type Subject={id:string;name:string};
type ClassItem={id:string;name:string;join_code:string;grade_id:string};
type QuestionDraft={body:string;options:string[];correct:number;difficulty:number};
type ExamItem={id:string;title:string;status:string;duration_minutes:number|null;attempts:Array<{id:string;score:number|null;max_score:number|null;status:string;submitted_at:string|null;student?:{display_name:string}|null}>};

export default function TeacherPage(){
 const [user,setUser]=useState<User|null>(null);
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [profile,setProfile]=useState<any>(null);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [grades,setGrades]=useState<Grade[]>([]);
 const [subjects,setSubjects]=useState<Subject[]>([]);
 const [classes,setClasses]=useState<ClassItem[]>([]);
 const [exams,setExams]=useState<ExamItem[]>([]);
 const [className,setClassName]=useState("");
 const [classGrade,setClassGrade]=useState("");
 const [classSubject,setClassSubject]=useState("");
 const [title,setTitle]=useState("");
 const [gradeId,setGradeId]=useState("");
 const [subjectId,setSubjectId]=useState("");
 const [classId,setClassId]=useState("");
 const [duration,setDuration]=useState("20");
 const [questions,setQuestions]=useState<QuestionDraft[]>([{body:"",options:["","","",""],correct:0,difficulty:2}]);

 useEffect(()=>{
  supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));
  return ()=>subscription.unsubscribe();
 },[]);

 async function loadTeacher(currentUser:User){
  setBusy(true);
  const [{data:p,error:pError},{data:g},{data:s},{data:c},{data:e,error:eError}]=await Promise.all([
   supabase.from("profiles").select("id,role,display_name").eq("id",currentUser.id).single(),
   supabase.from("grades").select("id,name").order("sort_order"),
   supabase.from("subjects").select("id,name").order("sort_order"),
   supabase.from("classes").select("id,name,join_code,grade_id").order("created_at",{ascending:false}),
   supabase.from("exams").select("id,title,status,duration_minutes,attempts(id,score,max_score,status,submitted_at,student:profiles!attempts_student_id_fkey(display_name))").order("created_at",{ascending:false})
  ]);
  setProfile(p??null);setGrades(g??[]);setSubjects(s??[]);setClasses((c??[]) as ClassItem[]);setExams((e??[]) as unknown as ExamItem[]);
  if(pError)setMessage("تعذر تحميل الحساب: "+pError.message);
  else if(p?.role!=="teacher"&&p?.role!=="admin")setMessage("هذا الحساب غير مفعّل كحساب معلم. اطلب من إدارة FLOQ تفعيل صلاحية المعلم.");
  if(eError)setMessage("تعذر تحميل الاختبارات: "+eError.message);
  setBusy(false);
 }
 useEffect(()=>{if(user)void loadTeacher(user);else setProfile(null);},[user]);

 async function login(){
  setBusy(true);setMessage("");
  const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
  setBusy(false);
  if(error){setMessage("تعذر تسجيل الدخول: "+error.message);return;}
  if(data.user)setUser(data.user);
 }
 async function logout(){await supabase.auth.signOut();setProfile(null);}

 async function createClass(){
  if(!user||!className.trim()||!classGrade){setMessage("اكتب اسم الفصل واختر الصف.");return;}
  setBusy(true);
  const {data,error}=await supabase.from("classes").insert({teacher_id:user.id,name:className.trim(),grade_id:classGrade,subject_id:classSubject||null}).select("id,name,join_code,grade_id").single();
  setBusy(false);
  if(error){setMessage("تعذر إنشاء الفصل: "+error.message);return;}
  setMessage("تم إنشاء الفصل. كود الانضمام: "+data.join_code);
  setClassName("");await loadTeacher(user);
 }

 function updateQuestion(index:number,patch:Partial<QuestionDraft>){
  setQuestions(old=>old.map((q,i)=>i===index?{...q,...patch}:q));
 }
 function updateOption(questionIndex:number,optionIndex:number,value:string){
  setQuestions(old=>old.map((q,i)=>i===questionIndex?{...q,options:q.options.map((v,j)=>j===optionIndex?value:v)}:q));
 }

 function exportResults(){
  const rows:(string|number)[][]=[["الاختبار","اسم الطالب","الدرجة","الدرجة الكلية","الحالة","تاريخ التسليم"]];
  for(const exam of exams){
   for(const attempt of exam.attempts){
    rows.push([
     exam.title,
     attempt.student?.display_name??"طالب",
     attempt.submitted_at?(attempt.score??0):"",
     attempt.max_score??"",
     attempt.submitted_at?"تم التسليم":"قيد التنفيذ",
     attempt.submitted_at??""
    ]);
   }
  }
  if(rows.length===1){setMessage("لا توجد محاولات طلاب لتصديرها حتى الآن.");return;}
  const csv="\\uFEFF"+rows.map(row=>row.map(value=>"\\""+String(value??"").replace(/\\"/g,'\\"\\"')+"\\"").join(",")).join("\\r\\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const linkElement=document.createElement("a");
  linkElement.href=url;
  linkElement.download="floq-results-"+new Date().toISOString().slice(0,10)+".csv";
  document.body.appendChild(linkElement);
  linkElement.click();
  linkElement.remove();
  URL.revokeObjectURL(url);
  setMessage("تم تجهيز ملف نتائج الطلاب بصيغة CSV.");
 }

 async function createExam(){
  if(!user||!title.trim()||!gradeId||!subjectId||questions.length===0||questions.some(q=>!q.body.trim()||q.options.some(x=>!x.trim()))){
   setMessage("أكمل عنوان الاختبار والصف والمادة وكل الأسئلة والاختيارات الأربعة.");return;
  }
  if(classId&&!classes.some(c=>c.id===classId&&c.grade_id===gradeId)){setMessage("الفصل المختار لا يتبع الصف المحدد.");return;}
  setBusy(true);setMessage("");
  try{
   const {data:bank,error:bankError}=await supabase.from("question_banks").insert({teacher_id:user.id,grade_id:gradeId,subject_id:subjectId,title:"بنك أسئلة "+title.trim()}).select("id").single();
   if(bankError||!bank)throw bankError??new Error("تعذر إنشاء بنك الأسئلة");
   const questionIds:string[]=[];
   for(const draft of questions){
    const {data:q,error:qError}=await supabase.from("questions").insert({bank_id:bank.id,body:draft.body.trim(),difficulty:draft.difficulty,points:1}).select("id").single();
    if(qError||!q)throw qError??new Error("تعذر إنشاء أحد الأسئلة");
    const {data:opts,error:optsError}=await supabase.from("question_options").insert(draft.options.map((body,index)=>({question_id:q.id,body:body.trim(),sort_order:index}))).select("id").order("sort_order");
    if(optsError||!opts||opts.length!==4)throw optsError??new Error("تعذر حفظ اختيارات السؤال");
    const {error:keyError}=await supabase.rpc("set_question_answer_key",{p_question_id:q.id,p_correct_option_id:opts[draft.correct].id});
    if(keyError)throw keyError;
    questionIds.push(q.id);
   }
   const {data:exam,error:examError}=await supabase.from("exams").insert({teacher_id:user.id,grade_id:gradeId,subject_id:subjectId,class_id:classId||null,title:title.trim(),duration_minutes:Number(duration)||20,max_attempts:1,status:"draft"}).select("id").single();
   if(examError||!exam)throw examError??new Error("تعذر إنشاء الاختبار");
   const {error:linkError}=await supabase.from("exam_questions").insert(questionIds.map((question_id,index)=>({exam_id:exam.id,question_id,points:1,sort_order:index})));
   if(linkError)throw linkError;
   const {error:publishError}=await supabase.from("exams").update({status:"published",published_at:new Date().toISOString()}).eq("id",exam.id);
   if(publishError)throw publishError;
   setTitle("");setQuestions([{body:"",options:["","","",""],correct:0,difficulty:2}]);
   setMessage("تم إنشاء الاختبار ونشره بنجاح بعدد "+questionIds.length+" سؤال.");
   await loadTeacher(user);
  }catch(error:any){setMessage("لم يكتمل إنشاء الاختبار: "+(error?.message??"خطأ غير معروف"));}
  finally{setBusy(false);}
 }

 if(!user)return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/">الرئيسية</Link></header><section className="auth-wrap"><div className="auth-card"><span className="feature-icon">👩‍🏫</span><span className="eyebrow">بوابة المعلم</span><h1>تسجيل دخول المعلم</h1><p className="muted">الدخول بحساب معلم تم تفعيله من إدارة FLOQ.</p><label>البريد الإلكتروني</label><input className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="teacher@example.com"/><label>كلمة المرور</label><input className="field" type="password" value={password} onChange={e=>setPassword(e.target.value)}/><button className="btn full" disabled={busy||!email||password.length<6} onClick={login}>{busy?"جارٍ الدخول...":"دخول المعلم"}</button>{message&&<p className="tiny">{message}</p>}</div></section></main>;

 if(profile?.role!=="teacher"&&profile?.role!=="admin")return <main className="shell"><header className="topbar"><Link className="brand" href="/">FLOQ</Link><button className="btn btn-light" onClick={logout}>خروج</button></header><section className="panel"><h1>صلاحية المعلم غير مفعّلة</h1><p>{message||"اطلب من إدارة المنصة تفعيل حسابك كمعلم."}</p></section></main>;

 return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><button className="btn btn-light" onClick={logout}>تسجيل الخروج</button></header><section className="page-head"><span className="eyebrow">بوابة المعلم</span><h1>مرحبًا، {profile?.display_name||user.email}</h1><p className="muted">أنشئ الفصول والاختبارات وتابع محاولات الطلاب.</p></section>{message&&<section className="notice">{message}</section>}
 <section className="stats"><div><strong>{exams.length}</strong><span>اختبارات</span></div><div><strong>{classes.length}</strong><span>فصول</span></div><div><strong>{exams.reduce((n,e)=>n+e.attempts.length,0)}</strong><span>محاولات الطلاب</span></div></section>
 <section className="panel"><h2>إنشاء فصل دراسي</h2><div className="form-grid"><div><label>اسم الفصل</label><input className="field" value={className} onChange={e=>setClassName(e.target.value)} placeholder="مثال: فصل 6/1"/></div><div><label>الصف</label><select className="field" value={classGrade} onChange={e=>setClassGrade(e.target.value)}><option value="">اختر الصف</option>{grades.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></div><div><label>المادة (اختياري)</label><select className="field" value={classSubject} onChange={e=>setClassSubject(e.target.value)}><option value="">كل المواد</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div><button className="btn" disabled={busy} onClick={createClass}>إنشاء الفصل وكود الانضمام</button>{classes.map(c=><div className="result-row" key={c.id}><span>{c.name}</span><strong>كود: {c.join_code}</strong></div>)}</section>
 <section className="panel"><h2>إنشاء اختبار اختيار من متعدد</h2><p className="muted">أضف أكثر من سؤال، ولكل سؤال أربعة اختيارات وإجابة صحيحة محددة.</p><label>عنوان الاختبار</label><input className="field" value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثال: مراجعة الوحدة الأولى"/><div className="form-grid"><div><label>الصف المستهدف</label><select className="field" value={gradeId} onChange={e=>{setGradeId(e.target.value);setClassId("");}}><option value="">اختر الصف</option>{grades.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></div><div><label>المادة</label><select className="field" value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">اختر المادة</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div><div><label>المدة بالدقائق</label><input className="field" type="number" min="1" max="600" value={duration} onChange={e=>setDuration(e.target.value)}/></div><div><label>تخصيص لفصل (اختياري)</label><select className="field" value={classId} onChange={e=>setClassId(e.target.value)}><option value="">كل طلاب الصف</option>{classes.filter(c=>c.grade_id===gradeId).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>
 {questions.map((q,index)=><article className="question" key={index}><div className="row-between"><h3>السؤال {index+1}</h3><button className="text-btn" disabled={questions.length===1} onClick={()=>setQuestions(old=>old.filter((_,i)=>i!==index))}>حذف السؤال</button></div><textarea className="field" rows={3} value={q.body} onChange={e=>updateQuestion(index,{body:e.target.value})} placeholder="اكتب السؤال هنا"/><div className="form-grid"><div><label>الصعوبة</label><select className="field" value={q.difficulty} onChange={e=>updateQuestion(index,{difficulty:Number(e.target.value)})}><option value={1}>سهل</option><option value={2}>متوسط</option><option value={3}>صعب</option></select></div></div><label>الاختيارات وحدد الإجابة الصحيحة</label>{q.options.map((option,optionIndex)=><div className="row-between" key={optionIndex}><input className="field" value={option} onChange={e=>updateOption(index,optionIndex,e.target.value)} placeholder={"الاختيار "+(optionIndex+1)}/><label className="tiny"><input type="radio" name={"correct-"+index} checked={q.correct===optionIndex} onChange={()=>updateQuestion(index,{correct:optionIndex})}/> صحيحة</label></div>)}</article>)}
 <button className="btn btn-light" onClick={()=>setQuestions(old=>[...old,{body:"",options:["","","",""],correct:0,difficulty:2}])}>＋ إضافة سؤال آخر</button><button className="btn" disabled={busy} onClick={createExam}>{busy?"جارٍ الحفظ والنشر...":"حفظ الاختبار ونشره"}</button></section>
 <section className="panel"><h2>اختباراتك ونتائج الطلاب</h2><button className="btn btn-light" disabled={busy||exams.every(e=>e.attempts.length===0)} onClick={exportResults}>تصدير نتائج الطلاب CSV</button>{exams.length?exams.map(e=><article className="result-row" key={e.id}><div><strong>{e.title}</strong><p className="tiny">{e.status==="published"?"منشور":"مسودة"} · {e.duration_minutes??"—"} دقيقة · {e.attempts.length} محاولة</p>{e.attempts.map(a=><p className="tiny" key={a.id}>{a.student?.display_name||"طالب"} — {a.submitted_at?((a.score??0)+" / "+(a.max_score??0)):"لم يسلّم بعد"}</p>)}</div><strong>{e.attempts.filter(a=>a.submitted_at).length} تسليم</strong></article>):<p className="muted">لم تنشئ اختبارات بعد.</p>}</section><footer className="footer">FLOQ — فلوك · بوابة المعلم</footer></main>;
}
