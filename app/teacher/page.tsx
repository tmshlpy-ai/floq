"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { teacherSupabase as supabase, recoverySupabase } from "../../lib/supabase";
import { isLeakedPassword, passwordIsWithinSupabaseLimit } from "../../lib/password-security";

type Grade={id:string;name:string};
type Subject={id:string;name:string};
type TeacherClass={id:string;name:string;grade_id:string};
type QuestionDraft={body:string;type:"multiple_choice"|"true_false"|"short_answer"|"essay"|"matching"|"fill_blank"|"ordering"|"multiple_select";options:string[];correct:number;correctBoolean:boolean;acceptedAnswers:string;rubric:string;matchingPairs:string;fillBlankAnswers:string;orderItems:string;selectedCorrectOptions:number[];difficulty:number;attachment:File|null};
type QuestionBank={id:string;title:string;grade_id:string|null;subject_id:string|null};
type ExamTemplate={id:string;title:string;grade_id:string|null;subject_id:string|null;duration_minutes:number;question_bank_id:string;question_ids:string[]};
type BankQuestion={id:string;body:string;difficulty:number;explanation:string|null;question_config:any;question_options:Array<{id:string;body:string;sort_order:number}>;question_attachments:Array<{id:string;file_name:string;mime_type:string;object_path:string;file_size:number}>};
type ExamItem={id:string;title:string;status:string;grade_id:string|null;subject_id:string|null;class_id:string|null;classes?:{name:string}|null;duration_minutes:number|null;starts_at:string|null;ends_at:string|null;attempts:Array<{id:string;student_id:string;score:number|null;max_score:number|null;status:string;submitted_at:string|null;student?:{display_name:string}|null}>};
function authErrorArabic(message:string){
 const value=message.toLowerCase();
 if(value.includes("invalid login credentials"))return "البريد الإلكتروني أو كلمة المرور غير صحيحة. راجع البيانات أو استخدم خيار نسيت كلمة المرور.";
 if(value.includes("email not confirmed"))return "لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد ثم حاول تسجيل الدخول.";
 if(value.includes("over_email_send_rate_limit")||value.includes("email rate limit exceeded"))return "تم بلوغ حد رسائل البريد في الخدمة الحالية (رسالتان في الساعة للمشروع). انتظر ساعة قبل المحاولة، ويلزم تفعيل SMTP مخصص لإرسال رسائل المعلمين بصورة منتظمة.";
 if(value.includes("email_address_not_authorized")||value.includes("email address not authorized"))return "خدمة البريد الافتراضية لا تسمح بإرسال رسائل التأكيد لهذا العنوان. يلزم تفعيل SMTP مخصص قبل تسجيل حسابات عامة.";
 if(value.includes("too many requests")||value.includes("rate limit"))return "محاولات كثيرة في وقت قصير. انتظر قليلًا ثم حاول مرة أخرى.";
 if(value.includes("network")||value.includes("fetch"))return "تعذر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مرة أخرى.";
 return "تعذر تسجيل الدخول حاليًا. راجع البيانات وحاول مرة أخرى.";
}
type QuestionAnalytics={question_id:string;question_text:string;difficulty:number;points:number;response_count:number;correct_count:number;accuracy_percent:number};
type PendingEssay={attempt_id:string;question_id:string;student_name:string;exam_title:string;question_body:string;answer_text:string|null;points:number};

function parseQuestionCsv(source:string,delimiter=","):string[][]{
 const text=source.replace(/^\uFEFF/,"");
 const rows:string[][]=[];let row:string[]=[];let cell="";let quoted=false;
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(char==='"'){
   if(quoted&&text[i+1]==='"'){cell+='"';i++;}
   else quoted=!quoted;
  }else if(char===delimiter&&!quoted){row.push(cell);cell="";}
  else if((char==="\n"||char==="\r")&&!quoted){
   if(char==="\r"&&text[i+1]==="\n")i++;
   row.push(cell);cell="";
   if(row.some(value=>value.trim()!==""))rows.push(row);
   row=[];
  }else cell+=char;
 }
 if(quoted)throw new Error("يوجد اقتباس غير مغلق في ملف CSV.");
 row.push(cell);if(row.some(value=>value.trim()!==""))rows.push(row);
 return rows;
}

export default function TeacherPage(){
 const [user,setUser]=useState<User|null>(null);
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [displayName,setDisplayName]=useState("");
 const [authMode,setAuthMode]=useState<"login"|"signup">("login");
 const [profile,setProfile]=useState<any>(null);
 const [applicationStatus,setApplicationStatus]=useState<"none"|"pending"|"approved"|"rejected">("none");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [needsEmailConfirmation,setNeedsEmailConfirmation]=useState(false);
 const [emailCooldownRemaining,setEmailCooldownRemaining]=useState(0);
 const [grades,setGrades]=useState<Grade[]>([]);
 const [subjects,setSubjects]=useState<Subject[]>([]);
 const [teacherClasses,setTeacherClasses]=useState<TeacherClass[]>([]);
 const [exams,setExams]=useState<ExamItem[]>([]);
 const [title,setTitle]=useState("");
 const [gradeId,setGradeId]=useState("");
 const [subjectId,setSubjectId]=useState("");
 const [classId,setClassId]=useState("");
 const [duration,setDuration]=useState("20");
 const [examStartsAt,setExamStartsAt]=useState("");
 const [examEndsAt,setExamEndsAt]=useState("");
 const [questions,setQuestions]=useState<QuestionDraft[]>([{body:"",type:"multiple_choice",options:["","","",""],correct:0,correctBoolean:true,acceptedAnswers:"",rubric:"",matchingPairs:"",fillBlankAnswers:"",orderItems:"",selectedCorrectOptions:[],difficulty:2,attachment:null}]);
 const [questionBanks,setQuestionBanks]=useState<QuestionBank[]>([]);
 const [examTemplates,setExamTemplates]=useState<ExamTemplate[]>([]);
 const [selectedExamTemplateId,setSelectedExamTemplateId]=useState("");
 const [selectedBankId,setSelectedBankId]=useState("");
 const [bankQuestions,setBankQuestions]=useState<BankQuestion[]>([]);
 const [selectedExistingQuestionIds,setSelectedExistingQuestionIds]=useState<string[]>([]);
 const [selectedAnalyticsExamId,setSelectedAnalyticsExamId]=useState("");
 const [questionAnalytics,setQuestionAnalytics]=useState<QuestionAnalytics[]>([]);
 const [analyticsBusy,setAnalyticsBusy]=useState(false);
 const [pendingEssays,setPendingEssays]=useState<PendingEssay[]>([]);
 const [essayGrades,setEssayGrades]=useState<Record<string,string>>({});
 const [essayFeedback,setEssayFeedback]=useState<Record<string,string>>({});
 const [csvImportTitle,setCsvImportTitle]=useState("بنك أسئلة مستورد");
 const [csvImportGradeId,setCsvImportGradeId]=useState("");
 const [csvImportSubjectId,setCsvImportSubjectId]=useState("");
 const [csvImportFile,setCsvImportFile]=useState<File|null>(null);
 const [csvImportBusy,setCsvImportBusy]=useState(false);

 useEffect(()=>{if(emailCooldownRemaining<=0)return;const timer=window.setTimeout(()=>setEmailCooldownRemaining(value=>Math.max(0,value-1)),1000);return()=>window.clearTimeout(timer);},[emailCooldownRemaining]);

 useEffect(()=>{
  supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));
  return ()=>subscription.unsubscribe();
 },[]);

 async function loadQuestionAnalytics(examId:string){
  setSelectedAnalyticsExamId(examId);
  if(!examId){setQuestionAnalytics([]);return;}
  setAnalyticsBusy(true);
  const {data,error}=await supabase.rpc("teacher_exam_question_analytics",{p_exam_id:examId});
  setAnalyticsBusy(false);
  if(error){setQuestionAnalytics([]);setMessage("تعذر تحميل تحليل الأسئلة: "+error.message);return;}
  setQuestionAnalytics((data??[]) as QuestionAnalytics[]);
 }

 async function loadPendingEssays(){
  const {data,error}=await supabase.rpc("teacher_pending_essay_answers");
  if(error){setMessage("تعذر تحميل إجابات المقال للتصحيح: "+error.message);return;}
  setPendingEssays((data??[]) as PendingEssay[]);
 }
 async function gradeEssay(item:PendingEssay){
  const points=Number(essayGrades[item.attempt_id+":"+item.question_id]);
  if(!Number.isFinite(points)||points<0||points>item.points){setMessage("أدخل درجة من صفر إلى "+item.points);return;}
  setBusy(true);
  const {error}=await supabase.rpc("grade_essay_answer",{p_attempt_id:item.attempt_id,p_question_id:item.question_id,p_points:points,p_feedback:essayFeedback[item.attempt_id+":"+item.question_id]??""});
  setBusy(false);
  if(error){setMessage("تعذر حفظ تصحيح المقال: "+error.message);return;}
  setMessage("تم حفظ درجة السؤال المقالي.");
  await loadPendingEssays();
  if(user)await loadTeacher(user);
 }
 async function loadTeacher(currentUser:User){
  setBusy(true);
  const [{data:p,error:pError},{data:g},{data:s},{data:e,error:eError},{data:b,error:bError},{data:templateRows,error:templateError},{data:classRows,error:classError}]=await Promise.all([
   supabase.from("profiles").select("id,role,display_name,university_id,universities_directory(university)").eq("id",currentUser.id).single(),
   supabase.from("grades").select("id,name").order("sort_order"),
   supabase.from("subjects").select("id,name").order("sort_order"),
   supabase.from("exams").select("id,title,status,grade_id,subject_id,class_id,classes!exams_class_id_fkey(name),duration_minutes,starts_at,ends_at,attempts(id,student_id,score,max_score,status,submitted_at,student:profiles!attempts_student_id_fkey(display_name))").order("created_at",{ascending:false}),
   supabase.from("question_banks").select("id,title,grade_id,subject_id").order("created_at",{ascending:false}),
   supabase.from("exam_templates").select("id,title,grade_id,subject_id,duration_minutes,question_bank_id,question_ids").eq("teacher_id",currentUser.id).order("created_at",{ascending:false}),
   supabase.from("classes").select("id,name,grade_id").eq("teacher_id",currentUser.id).order("created_at",{ascending:false})
  ]);
  setProfile(p??null);setGrades(g??[]);
  const {data:applicationState}=await supabase.rpc("my_teacher_application_status");
  setApplicationStatus((applicationState??"none") as "none"|"pending"|"approved"|"rejected");setSubjects(s??[]);setTeacherClasses((classRows??[]) as TeacherClass[]);setExams((e??[]) as unknown as ExamItem[]);setQuestionBanks((b??[]) as QuestionBank[]);setExamTemplates((templateRows??[]) as ExamTemplate[]);
  if(pError)setMessage("تعذر تحميل الحساب: "+pError.message);
  else if(p?.role!=="teacher"&&p?.role!=="admin")setMessage("هذا الحساب غير مفعّل كحساب معلم. اطلب من إدارة FLOQ تفعيل صلاحية المعلم.");
  if(eError)setMessage("تعذر تحميل الاختبارات: "+eError.message);
  if(bError)setMessage("تعذر تحميل بنك الأسئلة: "+bError.message);
  if(templateError)setMessage("تعذر تحميل قوالب الاختبارات: "+templateError.message);
  if(classError)setMessage("تعذر تحميل فصولك: "+classError.message);
  setBusy(false);
  await loadPendingEssays();
 }
 useEffect(()=>{if(user)void loadTeacher(user);else setProfile(null);},[user]);

 async function login(){
  if(!passwordIsWithinSupabaseLimit(password)){setMessage("كلمة المرور تتجاوز الحد المدعوم. استخدم كلمة أقصر لا تتجاوز 72 بايتًا.");return;}
  setBusy(true);setMessage("");
  const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
  setBusy(false);
  if(error){setNeedsEmailConfirmation(error.code==="email_not_confirmed"||error.message.toLowerCase().includes("email not confirmed"));setMessage(authErrorArabic(error.message));return;}
  setNeedsEmailConfirmation(false);
  if(data.user){void supabase.rpc("record_floq_auth_event",{p_action:"login_succeeded"});setUser(data.user);}
 }
 async function signupTeacher(){
  if(!passwordIsWithinSupabaseLimit(password)){setMessage("كلمة المرور تتجاوز الحد المدعوم. استخدم كلمة أقصر لا تتجاوز 72 بايتًا.");return;}
  if(!displayName.trim()){setMessage("اكتب الاسم بالكامل.");return;}
  if(password.length<8||!/[a-z]/.test(password)||!/[A-Z]/.test(password)||!/[0-9]/.test(password)||!/[^A-Za-z0-9]/.test(password)){
   setMessage("كلمة المرور يجب أن تكون 8 أحرف على الأقل وتحتوي على حرف كبير وصغير ورقم ورمز.");
   return;
  }
  let passwordCheckUnavailable=false;
  setBusy(true);setMessage("جارٍ فحص كلمة المرور بأمان...");
  try {
   if(await isLeakedPassword(password)){setBusy(false);setMessage("كلمة المرور ظهرت في تسريبات سابقة. اختر كلمة مرور مختلفة.");return;}
  } catch {passwordCheckUnavailable=true;}
  setMessage(passwordCheckUnavailable?"تعذر الوصول إلى فحص كلمات المرور المسربة؛ سنكمل مع اشتراط كلمة مرور قوية وفريدة.":"");
  window.localStorage.setItem("floq-auth-flow", JSON.stringify({portal:"teacher",mode:"confirm"}));
  const {data,error}=await recoverySupabase.auth.signUp({
   email:email.trim(),
   password,
   options:{data:{display_name:displayName.trim(),portal_hint:"teacher",auth_flow_hint:"confirm"},emailRedirectTo:`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || "/floq"}/auth/callback/?portal=teacher&next=%2Fteacher%2F`}
  });
  setBusy(false);
  if(error){window.localStorage.removeItem("floq-auth-flow");setMessage(authErrorArabic(error.message));return;}
  if(data.user&&data.session){
   const {error:transferError}=await supabase.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
   if(!transferError)await supabase.auth.updateUser({data:{auth_flow_hint:null}});
   await recoverySupabase.auth.signOut({scope:"local"});
   window.localStorage.removeItem("floq-auth-flow");
   if(transferError){setMessage("تم إنشاء الحساب لكن تعذر تجهيز جلسة المعلم. سجّل الدخول من بوابة المعلم.");return;}
   void supabase.rpc("record_floq_auth_event",{p_action:"signup_completed"});
   const { data: applicationResult, error: applicationError } = await supabase.rpc("submit_teacher_application", { p_note: "" });
   if (!applicationError) {
    setApplicationStatus((applicationResult ?? "pending") as "none" | "pending" | "approved" | "rejected");
   }
   setUser(data.user);
   setMessage(applicationError
    ? "تم إنشاء الحساب، لكن تعذر إرسال طلب اعتماد المعلم تلقائيًا. استخدم زر إرسال طلب الانضمام الظاهر أسفل الصفحة."
    : "تم إنشاء الحساب وإرسال طلب اعتماد المعلم. ستتمكن من استخدام أدوات المعلم بعد موافقة الإدارة.");
  }else{
   setNeedsEmailConfirmation(true);
   setEmailCooldownRemaining(60);
   setMessage("تم إرسال رسالة تأكيد البريد. افتحها أولًا، ثم سيظهر الحساب في لوحة الإدارة ليتم تفعيل صلاحية المعلم.");
  }
 }
 async function requestTeacherRole(){
  setBusy(true);setMessage("");
  const {data,error}=await supabase.rpc("submit_teacher_application",{p_note:""});
  setBusy(false);
  if(error){setMessage("تعذر إرسال طلب المعلم: "+error.message);return;}
  setApplicationStatus((data??"pending") as "none"|"pending"|"approved"|"rejected");
  setMessage(data==="pending"?"تم إرسال طلبك بنجاح. سيظهر للمدير في لوحة الإدارة، ولن تُفعّل صلاحية المعلم إلا بعد موافقته.":data==="approved"?"حسابك مفعّل بالفعل كمعلم.":"يوجد طلب سابق قيد المراجعة.");
 }
 async function resendTeacherConfirmation(){
  if(!email.trim()){setMessage("اكتب البريد الإلكتروني أولًا.");return;}
  if(emailCooldownRemaining>0){setMessage(`انتظر ${emailCooldownRemaining} ثانية قبل إعادة الإرسال.`);return;}
  setBusy(true);setMessage("");
  window.localStorage.setItem("floq-auth-flow",JSON.stringify({portal:"teacher",mode:"confirm"}));
  const {error}=await recoverySupabase.auth.resend({type:"signup",email:email.trim().toLowerCase(),options:{emailRedirectTo:`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || "/floq"}/auth/callback/?portal=teacher&next=%2Fteacher%2F`}});
  setBusy(false);setEmailCooldownRemaining(error?.code==="over_email_send_rate_limit"?900:60);
  if(error){window.localStorage.removeItem("floq-auth-flow");setMessage(error.message.toLowerCase().includes("rate")?"وصلت إلى حد إرسال الرسائل مؤقتًا. انتظر 15 دقيقة قبل المحاولة التالية.":"تعذر إعادة إرسال رسالة التأكيد: "+error.message);}
  else setMessage("تم إرسال رسالة تأكيد جديدة. افتح بريدك لتفعيل الحساب ثم اطلب اعتماد صلاحية المعلم.");
 }
 async function sendPasswordReset(){
  if(!email.trim()){setMessage("اكتب البريد الإلكتروني أولًا لاستلام رابط الاستعادة.");return;}
  if(emailCooldownRemaining>0){setMessage(`انتظر ${emailCooldownRemaining} ثانية قبل طلب رسالة جديدة.`);return;}
  setBusy(true);setMessage("");
  window.localStorage.setItem("floq-auth-flow", JSON.stringify({portal:"teacher",mode:"reset"}));
  const {error}=await recoverySupabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || "/floq"}/reset-password/?portal=teacher`});
  setBusy(false);
  setEmailCooldownRemaining(error?.code==="over_email_send_rate_limit"?900:60);
  if(error)window.localStorage.removeItem("floq-auth-flow");
  setMessage(error?"تعذر إرسال رابط الاستعادة: "+error.message:"إذا كان البريد مسجلًا، فسيصلك رابط إعادة تعيين كلمة المرور. افحص البريد والرسائل غير المرغوب فيها.");
 }
 async function logout(){await supabase.rpc("record_floq_auth_event",{p_action:"logout_requested"});await supabase.auth.signOut({ scope: "local" });setProfile(null);}


 function updateQuestion(index:number,patch:Partial<QuestionDraft>){
  setQuestions(old=>old.map((q,i)=>i===index?{...q,...patch}:q));
 }
 function updateOption(questionIndex:number,optionIndex:number,value:string){
  setQuestions(old=>old.map((q,i)=>i===questionIndex?{...q,options:q.options.map((v,j)=>j===optionIndex?value:v)}:q));
 }

 async function loadBankQuestions(bankId:string){
  setSelectedBankId(bankId);
  setBankQuestions([]);
  setSelectedExistingQuestionIds([]);
  if(!bankId)return;
  setBusy(true);
  const {data,error}=await supabase
   .from("questions")
   .select("id,body,difficulty,explanation,question_config,question_options(id,body,sort_order),question_attachments(id,file_name,mime_type,object_path,file_size)")
   .eq("bank_id",bankId)
   .order("sort_order");
  setBusy(false);
  if(error){setMessage("تعذر تحميل أسئلة البنك: "+error.message);return;}
  setBankQuestions((data??[]) as unknown as BankQuestion[]);
  setMessage("تم تحميل "+(data??[]).length+" سؤال من البنك. اختر الأسئلة التي تريد استخدامها.");
 }

 function toggleExistingQuestion(questionId:string,checked:boolean){
  setSelectedExistingQuestionIds(old=>checked
   ? [...old,questionId]
   : old.filter(id=>id!==questionId));
 }

 async function saveExamTemplate(){
  if(!user||!selectedBankId||selectedExistingQuestionIds.length===0){
   setMessage("اختر بنك أسئلة وحدد سؤالًا واحدًا على الأقل قبل حفظ القالب.");
   return;
  }
  const bank=questionBanks.find(item=>item.id===selectedBankId);
  if(!bank){setMessage("تعذر تحديد بنك الأسئلة المختار.");return;}
  if(!gradeId||!subjectId){setMessage("حدد الصف والمادة قبل حفظ قالب الامتحان.");return;}
  const templateTitle=(title.trim()||bank.title+" - قالب").slice(0,120);
  setBusy(true);setMessage("");
  const {error}=await supabase.from("exam_templates").insert({
   teacher_id:user.id,title:templateTitle,question_bank_id:selectedBankId,
   question_ids:selectedExistingQuestionIds,grade_id:gradeId,subject_id:subjectId,
   duration_minutes:Number(duration)||20
  });
  setBusy(false);
  if(error){setMessage("تعذر حفظ قالب الامتحان: "+error.message);return;}
  setMessage("تم حفظ قالب الامتحان بنجاح. يمكنك استخدامه لاحقًا دون إعادة اختيار الأسئلة.");
  await loadTeacher(user);
 }
 async function applyExamTemplate(){
  const template=examTemplates.find(item=>item.id===selectedExamTemplateId);
  if(!template){setMessage("اختر قالبًا محفوظًا أولًا.");return;}
  setTitle(template.title);setGradeId(template.grade_id??"");setSubjectId(template.subject_id??"");setClassId("");
  setDuration(String(template.duration_minutes));setExamStartsAt("");setExamEndsAt("");
  setQuestions([{body:"",type:"multiple_choice",options:["","","",""],correct:0,correctBoolean:true,acceptedAnswers:"",rubric:"",matchingPairs:"",fillBlankAnswers:"",orderItems:"",selectedCorrectOptions:[],difficulty:2,attachment:null}]);
  await loadBankQuestions(template.question_bank_id);
  setSelectedExistingQuestionIds(template.question_ids);
  setMessage("تم تحميل القالب. راجع الأسئلة وموعد الاختبار ثم أنشئ نسخة جديدة.");
 }

 function downloadQuestionCsvTemplate(){
  const csv="\uFEFFquestion,option_a,option_b,option_c,option_d,correct_option,difficulty,explanation,source_title,source_page,unit,lesson\r\n";
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement("a");anchor.href=url;anchor.download="floq-question-bank-template.csv";
  document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
 }
 async function importQuestionCsv(){
  if(!user||!csvImportFile||!csvImportTitle.trim()||!csvImportGradeId||!csvImportSubjectId){
   setMessage("اختر ملف CSV أو XLSX أو DOCX واكتب اسم البنك وحدد الصف والمادة.");return;
  }
  setCsvImportBusy(true);setMessage("");
  let createdBankId:string|null=null;
  try{
   if(csvImportFile.size>5*1024*1024)throw new Error("الحد الأقصى لحجم الملف 5 ميجابايت.");
   const extension=csvImportFile.name.toLowerCase().split(".").pop();
   let rows:string[][];
   if(extension==="csv"){rows=parseQuestionCsv(await csvImportFile.text());}
   else if(extension==="xlsx"){
    const excelModule:any=await import("read-excel-file/universal-single-thread");const readSheet=excelModule.readSheet??excelModule.default;const parsed=await readSheet(csvImportFile);if(!Array.isArray(parsed))throw new Error("تعذر قراءة ورقة Excel الأولى.");if(parsed.length>101)throw new Error("الحد الأقصى 100 سؤال بالإضافة إلى صف العناوين.");rows=parsed.map((row:any[])=>row.map(value=>value==null?"":String(value)));
   }else if(extension==="docx"){
    const mammothModule:any=await import("mammoth");const mammoth=mammothModule.default??mammothModule;const result=await mammoth.extractRawText({arrayBuffer:await csvImportFile.arrayBuffer()});rows=parseQuestionCsv(result.value,"\t");
   }else throw new Error("الصيغ المدعومة: CSV أو Excel بصيغة XLSX أو Word بصيغة DOCX.");
   if(rows.length<2)throw new Error("الملف لا يحتوي على أسئلة. أضف صفًا واحدًا على الأقل بعد عناوين الأعمدة.");
   const headers=rows[0].map(value=>value.trim().toLowerCase());
   const required=["question","option_a","option_b","option_c","option_d","correct_option"];
   const indexes=required.map(name=>headers.indexOf(name));
   if(indexes.some(index=>index<0))throw new Error("عناوين الأعمدة المطلوبة: question, option_a, option_b, option_c, option_d, correct_option. وعمود difficulty اختياري.");
   const parsed=rows.slice(1).map((row,index)=>{
    const value=(name:string)=>String(row[headers.indexOf(name)]??"").trim();
    const body=value("question"),options=["option_a","option_b","option_c","option_d"].map(value);
    const correctRaw=value("correct_option").toUpperCase();
    const correct=["A","B","C","D"].indexOf(correctRaw)>=0?["A","B","C","D"].indexOf(correctRaw):Number(correctRaw)-1;
    const difficultyRaw=value("difficulty").toLowerCase();
    const difficulty=difficultyRaw==="easy"||difficultyRaw==="سهل"?1:difficultyRaw==="hard"||difficultyRaw==="صعب"?3:difficultyRaw==="medium"||difficultyRaw==="متوسط"||!difficultyRaw?2:Number(difficultyRaw);
    if(!body||options.some(option=>!option)||!Number.isInteger(correct)||correct<0||correct>3||![1,2,3].includes(difficulty)){
     throw new Error("بيانات السؤال في الصف "+(index+2)+" غير مكتملة أو غير صحيحة. راجع نص السؤال والاختيارات والإجابة الصحيحة والصعوبة.");
    }
    return {body,options,correct,difficulty,explanation:value("explanation"),sourceTitle:value("source_title"),sourcePage:value("source_page"),unit:value("unit"),lesson:value("lesson")};
   });
   if(parsed.length>100)throw new Error("الحد الأقصى للاستيراد في المرة الواحدة 100 سؤال حفاظًا على استقرار قاعدة البيانات.");
   const {data:bank,error:bankError}=await supabase.from("question_banks").insert({teacher_id:user.id,grade_id:csvImportGradeId,subject_id:csvImportSubjectId,title:csvImportTitle.trim(),university_id:profile?.university_id ?? null}).select("id").single();
   if(bankError||!bank)throw bankError??new Error("تعذر إنشاء بنك الأسئلة.");
   createdBankId=bank.id;
   for(const item of parsed){
    const provenance={source_title:item.sourceTitle||null,source_page:item.sourcePage||null,unit:item.unit||null,lesson:item.lesson||null};
    const {data:question,error:questionError}=await supabase.from("questions").insert({bank_id:bank.id,body:item.body,explanation:item.explanation||null,difficulty:item.difficulty,points:1,question_type:"multiple_choice",question_config:{provenance}}).select("id").single();
    if(questionError||!question)throw questionError??new Error("تعذر حفظ أحد الأسئلة.");
    const {data:options,error:optionsError}=await supabase.from("question_options").insert(item.options.map((body,index)=>({question_id:question.id,body,sort_order:index}))).select("id").order("sort_order");
    if(optionsError||!options||options.length!==4)throw optionsError??new Error("تعذر حفظ اختيارات أحد الأسئلة.");
    const {error:keyError}=await supabase.rpc("set_question_answer_key",{p_question_id:question.id,p_correct_option_id:options[item.correct].id});
    if(keyError)throw keyError;
   }
   setCsvImportFile(null);setCsvImportTitle("بنك أسئلة مستورد");
   setMessage("تم استيراد "+parsed.length+" سؤالًا إلى بنك الأسئلة بنجاح. يمكنك استخدامه عند إنشاء الاختبارات.");
   await loadTeacher(user);
  }catch(error:any){
   let cleanupMessage="";
   if(createdBankId){const {error:cleanupError}=await supabase.from("question_banks").delete().eq("id",createdBankId);cleanupMessage=cleanupError?" تعذر التراجع الآلي عن البنك الجزئي؛ راجع قائمة البنوك قبل إعادة المحاولة.":" تم التراجع عن البنك الجزئي."}
   setMessage("لم يكتمل الاستيراد: "+(error?.message??"خطأ غير معروف")+"."+cleanupMessage);
  }finally{setCsvImportBusy(false);}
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
  const csv="\uFEFF"+rows.map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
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

 async function appendQuestionsToExam(exam:ExamItem){
  if(!user||!selectedBankId||selectedExistingQuestionIds.length===0){
   setMessage("اختر بنك أسئلة وحدد الأسئلة التي تريد إضافتها أولًا.");return;
  }
  const sourceBank=questionBanks.find(bank=>bank.id===selectedBankId);
  if(!sourceBank){setMessage("بنك الأسئلة المختار غير متاح.");return;}
  if(sourceBank.grade_id&&sourceBank.grade_id!==exam.grade_id){setMessage("لا يمكن إضافة أسئلة من صف مختلف إلى هذا الاختبار.");return;}
  if(sourceBank.subject_id&&sourceBank.subject_id!==exam.subject_id){setMessage("لا يمكن إضافة أسئلة من مادة مختلفة إلى هذا الاختبار.");return;}
  setBusy(true);setMessage("");
  try{
   const {data:startedAttempt,error:attemptError}=await supabase
    .from("attempts").select("id").eq("exam_id",exam.id).limit(1).maybeSingle();
   if(attemptError)throw attemptError;
   if(startedAttempt)throw new Error("لا يمكن تعديل الاختبار بعد أن يبدأ أي طالب المحاولة.");
   const {data:existingLinks,error:linksError}=await supabase
    .from("exam_questions").select("question_id,sort_order").eq("exam_id",exam.id);
   if(linksError)throw linksError;
   const existingIds=new Set((existingLinks??[]).map(item=>item.question_id));
   const newIds=selectedExistingQuestionIds.filter(id=>!existingIds.has(id));
   if(newIds.length===0)throw new Error("كل الأسئلة المحددة موجودة بالفعل في هذا الاختبار.");
   const nextOrder=(existingLinks??[]).reduce((max,item)=>Math.max(max,item.sort_order),-1)+1;
   const {error:insertError}=await supabase.from("exam_questions").insert(
    newIds.map((question_id,index)=>({exam_id:exam.id,question_id,points:1,sort_order:nextOrder+index}))
   );
   if(insertError)throw insertError;
   setMessage("تمت إضافة "+newIds.length+" سؤال إلى الاختبار: "+exam.title);
   await loadTeacher(user);
  }catch(error:any){
   setMessage("تعذرت إضافة الأسئلة: "+(error?.message??"خطأ غير معروف"));
  }finally{setBusy(false);}
 }

 async function createExam(){
  const hasNewQuestions=questions.some(q=>q.body.trim()||q.options.some(x=>x.trim())||q.attachment!==null);
  if(!user||!title.trim()||!gradeId||!subjectId||(!hasNewQuestions&&selectedExistingQuestionIds.length===0)||(hasNewQuestions&&questions.some(q=>!q.body.trim()||(q.type==="multiple_choice"&&q.options.some(x=>!x.trim()))||(q.type==="short_answer"&&!q.acceptedAnswers.trim())||(q.type==="matching"&&!q.matchingPairs.split("\n").some(x=>x.includes("=")))||(q.type==="fill_blank"&&!q.fillBlankAnswers.split("\n").some(x=>x.trim()))||(q.type==="ordering"&&q.orderItems.split("\n").filter(x=>x.trim()).length<2)||(q.type==="multiple_select"&&(q.options.some(x=>!x.trim())||q.selectedCorrectOptions.length===0))))){
   setMessage("أكمل عنوان الاختبار والصف والمادة، وأضف سؤالًا جديدًا أو اختر أسئلة من بنك سابق.");return;
  }
  if(classId&&!teacherClasses.some(item=>item.id===classId&&item.grade_id===gradeId)){
   setMessage("الفصل المحدد لا يتبع الصف المختار. اختر فصلًا مطابقًا أو اجعل الاختبار متاحًا لكل طلاب الصف.");return;
  }
  if(Boolean(examStartsAt)!==Boolean(examEndsAt)){
   setMessage("حدد موعد الفتح وموعد الإغلاق معًا، أو اترك الموعدين فارغين للاختبار المفتوح.");
   return;
  }
  if(examStartsAt&&examEndsAt&&new Date(examEndsAt).getTime()<=new Date(examStartsAt).getTime()){
   setMessage("موعد الإغلاق يجب أن يكون بعد موعد فتح الاختبار.");
   return;
  }
  if(questions.some(q=>q.attachment&&(q.attachment.size>5*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(q.attachment.type)))){
   setMessage("المرفق يجب أن يكون صورة JPG أو PNG أو WebP أو ملف PDF، وبحجم لا يتجاوز 5 ميجابايت.");return;
  }
  if(selectedExistingQuestionIds.length>0){
   const sourceBank=questionBanks.find(bank=>bank.id===selectedBankId);
   if(!sourceBank){setMessage("اختر بنك الأسئلة الذي يحتوي على الأسئلة المحددة.");return;}
   if(sourceBank.grade_id&&sourceBank.grade_id!==gradeId){setMessage("الصف المستهدف لا يطابق صف بنك الأسئلة المختار.");return;}
   if(sourceBank.subject_id&&sourceBank.subject_id!==subjectId){setMessage("المادة المستهدفة لا تطابق مادة بنك الأسئلة المختار.");return;}
  }
  setBusy(true);setMessage("");
  try{
   const questionIds:string[]=[...selectedExistingQuestionIds];
   if(hasNewQuestions){
    const {data:bank,error:bankError}=await supabase.from("question_banks").insert({teacher_id:user.id,grade_id:gradeId,subject_id:subjectId,title:"بنك أسئلة "+title.trim()}).select("id").single();
    if(bankError||!bank)throw bankError??new Error("تعذر إنشاء بنك الأسئلة");
    for(const draft of questions){
    const blankLines=draft.fillBlankAnswers.split("\n").map(line=>line.split("|").map(value=>value.trim()).filter(Boolean)).filter(values=>values.length);
    const orderLines=draft.orderItems.split("\n").map(value=>value.trim()).filter(Boolean);
    const config=draft.type==="matching"?{left_items:draft.matchingPairs.split("\n").map(x=>x.split("=")[0]?.trim()).filter(Boolean),right_items:draft.matchingPairs.split("\n").map(x=>x.split("=")[1]?.trim()).filter(Boolean)}:draft.type==="fill_blank"?{blank_count:blankLines.length}:draft.type==="ordering"?{order_items:[...orderLines.slice(1),orderLines[0]]}:{};
    const {data:q,error:qError}=await supabase.from("questions").insert({bank_id:bank.id,body:draft.body.trim(),difficulty:draft.difficulty,points:1,question_type:draft.type,question_config:config}).select("id").single();
    if(qError||!q)throw qError??new Error("تعذر إنشاء أحد الأسئلة");
    let createdOptionIds:string[]=[];
    if(draft.type==="multiple_choice"||draft.type==="multiple_select"){
     const {data:opts,error:optsError}=await supabase.from("question_options").insert(draft.options.map((body,index)=>({question_id:q.id,body:body.trim(),sort_order:index}))).select("id").order("sort_order");
     if(optsError||!opts||opts.length!==4)throw optsError??new Error("تعذر حفظ اختيارات السؤال");
     createdOptionIds=opts.map(option=>option.id);
     if(draft.type==="multiple_choice"){
      const {error:keyError}=await supabase.rpc("set_question_answer_key",{p_question_id:q.id,p_correct_option_id:opts[draft.correct].id});
      if(keyError)throw keyError;
     }
    }
    let spec:any={};
    if(draft.type==="true_false")spec={correct:String(draft.correctBoolean)};
    if(draft.type==="short_answer")spec={accepted:draft.acceptedAnswers.split("\n").map(x=>x.trim()).filter(Boolean)};
    if(draft.type==="essay")spec={rubric:draft.rubric};
    if(draft.type==="matching")spec={pairs:Object.fromEntries(draft.matchingPairs.split("\n").map(x=>x.split("=")).filter(x=>x.length===2).map(x=>[x[0].trim(),x[1].trim()]))};
    if(draft.type==="fill_blank")spec={accepted_blanks:blankLines};
    if(draft.type==="ordering")spec={correct_order:orderLines};
    if(draft.type==="multiple_select")spec={correct_option_ids:draft.selectedCorrectOptions.map(index=>createdOptionIds[index])};
    if(draft.type!=="multiple_choice"){
     const {error:specError}=await supabase.rpc("set_question_answer_spec",{p_question_id:q.id,p_answer_spec:spec});
     if(specError)throw specError;
    }
    if(draft.attachment){
     const safeName=draft.attachment.name.replace(/[^a-zA-Z0-9._-]/g,"_");
     const objectPath=q.id+"/"+crypto.randomUUID()+"-"+safeName;
     const {error:uploadError}=await supabase.storage.from("question-attachments").upload(objectPath,draft.attachment,{contentType:draft.attachment.type,upsert:false,cacheControl:"3600"});
     if(uploadError)throw uploadError;
     const {error:attachmentError}=await supabase.from("question_attachments").insert({question_id:q.id,object_path:objectPath,file_name:draft.attachment.name,mime_type:draft.attachment.type,file_size:draft.attachment.size});
     if(attachmentError){
      await supabase.storage.from("question-attachments").remove([objectPath]);
      throw attachmentError;
     }
    }
    questionIds.push(q.id);
    }
   }
   const uniqueQuestionIds=[...new Set(questionIds)];
   if(uniqueQuestionIds.length===0)throw new Error("اختر سؤالًا واحدًا على الأقل");
   const {data:exam,error:examError}=await supabase.from("exams").insert({teacher_id:user.id,grade_id:gradeId,subject_id:subjectId,class_id:classId||null,title:title.trim(),duration_minutes:Number(duration)||20,max_attempts:1,status:"draft",starts_at:examStartsAt?new Date(examStartsAt).toISOString():null,ends_at:examEndsAt?new Date(examEndsAt).toISOString():null,university_id:profile?.university_id ?? null}).select("id").single();
   if(examError||!exam)throw examError??new Error("تعذر إنشاء الاختبار");
   const {error:linkError}=await supabase.from("exam_questions").insert(uniqueQuestionIds.map((question_id,index)=>({exam_id:exam.id,question_id,points:1,sort_order:index})));
   if(linkError)throw linkError;
   const {error:publishError}=await supabase.from("exams").update({status:"published",published_at:new Date().toISOString()}).eq("id",exam.id);
   if(publishError)throw publishError;
   setTitle("");setClassId("");setExamStartsAt("");setExamEndsAt("");setQuestions([{body:"",type:"multiple_choice",options:["","","",""],correct:0,correctBoolean:true,acceptedAnswers:"",rubric:"",matchingPairs:"",fillBlankAnswers:"",orderItems:"",selectedCorrectOptions:[],difficulty:2,attachment:null}]);setSelectedExistingQuestionIds([]);setSelectedBankId("");setBankQuestions([]);
   setMessage(examStartsAt?"تم إنشاء الاختبار وجدولته بعدد "+uniqueQuestionIds.length+" سؤال. لن يبدأ قبل موعد الفتح.":"تم إنشاء الاختبار ونشره بنجاح بعدد "+uniqueQuestionIds.length+" سؤال.");
   await loadTeacher(user);
  }catch(error:any){setMessage("لم يكتمل إنشاء الاختبار: "+(error?.message??"خطأ غير معروف"));}
  finally{setBusy(false);}
 }

 const allAttempts=exams.flatMap(exam=>exam.attempts);
 const submittedAttempts=allAttempts.filter(attempt=>attempt.submitted_at&&attempt.max_score!==null&&attempt.max_score>0);
 const averagePerformance=submittedAttempts.length
  ? submittedAttempts.reduce((sum,attempt)=>sum+((attempt.score??0)/(attempt.max_score??1))*100,0)/submittedAttempts.length
  : 0;
 const distinctStudents=new Set(allAttempts.map(attempt=>attempt.student_id)).size;
 const examReports=exams.map(exam=>{
  const completed=exam.attempts.filter(attempt=>attempt.submitted_at&&attempt.max_score!==null&&attempt.max_score>0);
  const average=completed.length
   ? completed.reduce((sum,attempt)=>sum+((attempt.score??0)/(attempt.max_score??1))*100,0)/completed.length
   : 0;
  return {id:exam.id,title:exam.title,completed:completed.length,average};
 }).filter(report=>report.completed>0);

 if(!user)return <main className="shell portal-shell portal-teacher"><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/">الرئيسية</Link></header><section className="auth-wrap"><div className="auth-card"><span className="feature-icon">👩‍🏫</span><span className="eyebrow">بوابة المعلم</span><h1>{authMode==="login"?"تسجيل دخول المعلم":"إنشاء حساب معلم"}</h1><p className="muted">{authMode==="login"?"الدخول بحساب معلم تم تفعيله من إدارة FLOQ.":"أنشئ حسابك، ثم يراجع المدير الحساب ويفعّل صلاحية المعلم."}</p>{authMode==="signup"&&<><label>الاسم بالكامل</label><input className="field" aria-label="الاسم بالكامل" autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="اسم المعلم"/></>}<label>البريد الإلكتروني</label><input className="field" aria-label="البريد الإلكتروني" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="teacher@example.com"/><label>كلمة المرور</label><input className="field" aria-label="كلمة المرور" type="password" maxLength={128} autoComplete={authMode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)}/><button className="btn full" disabled={busy||!email||password.length<(authMode==="login"?6:8)||(authMode==="signup"&&!displayName.trim())} onClick={authMode==="login"?login:signupTeacher}>{busy?"جارٍ المعالجة...":authMode==="login"?"دخول المعلم":"إنشاء الحساب"}</button>{authMode==="login"&&<button className="text-btn" disabled={busy||!email.trim()} onClick={sendPasswordReset}>نسيت كلمة المرور؟</button>}{needsEmailConfirmation&&<button className="text-btn" disabled={busy||!email.trim()||emailCooldownRemaining>0} onClick={()=>void resendTeacherConfirmation()}>إعادة إرسال رسالة تأكيد البريد {emailCooldownRemaining>0?`(${emailCooldownRemaining}ث)`:""}</button>}<button className="text-btn" disabled={busy} onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setMessage("");}}>{authMode==="login"?"ليس لديك حساب معلم؟ إنشاء حساب جديد":"لديك حساب بالفعل؟ تسجيل الدخول"}</button>{message&&<p className="tiny" role="status">{message}</p>}</div></section></main>;

 if(profile?.role!=="teacher"&&profile?.role!=="admin")return <main className="shell"><header className="topbar"><Link className="brand" href="/">FLOQ</Link><button className="btn btn-light" onClick={logout}>تسجيل الخروج</button></header><section className="panel"><h1>هذه البوابة مخصصة للمعلمين فقط</h1><p>حسابك الحالي مسجل كطالب. يمكنك استخدام بوابة الطالب، أو إرسال طلب للانضمام كمعلم وانتظار موافقة الإدارة.</p>{applicationStatus==="pending"?<p className="notice">طلبك قيد المراجعة لدى مدير المنصة.</p>:<button className="btn" disabled={busy} onClick={()=>void requestTeacherRole()}>{busy?"جارٍ إرسال الطلب...":applicationStatus==="rejected"?"إعادة إرسال طلب الانضمام كمعلم":"إرسال طلب الانضمام كمعلم"}</button>}<p><Link href="/student/">الانتقال إلى بوابة الطالب</Link></p>{message&&<p className="tiny" role="status">{message}</p>}</section></main>;

 return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/teacher/tools/">أدوات المعلم</Link><button className="btn btn-light" onClick={logout}>تسجيل الخروج</button></header><nav className="portal-nav teacher-nav" aria-label="أقسام لوحة المعلم"><a href="#teacher-overview">نظرة عامة</a><a href="#teacher-reports">التقارير</a><a href="#teacher-import">استيراد الأسئلة</a><a href="#teacher-bank">بنك الأسئلة</a><a href="#teacher-create">إنشاء اختبار</a><a href="#teacher-results">نتائج الطلاب</a><Link href="/teacher/classes/">الفصول والطلاب</Link><Link href="/teacher/courses/">مقررات الجامعة</Link><Link href="/ai/">تحليل الكتب والذكاء الاصطناعي</Link><Link href="/teacher/learning/">الدروس والواجبات</Link><Link href="/teacher/insights/">التحليلات</Link><Link href="/teacher/reports/">التقارير المتقدمة</Link></nav><section className="page-head portal-hero"><span className="eyebrow">بوابة المعلم</span><h1>مرحبًا، {profile?.display_name||user.email}</h1><p className="muted">أنشئ الاختبارات، وأدر الفصول والطلاب، وتابع الأداء من مكان واحد.</p><p className="tiny">نطاق المحتوى: <strong>{profile?.universities_directory?.university ?? "محتوى عام — لم يتم ربط حسابك بجامعة بعد"}</strong></p></section>{message&&<section className="notice">{message}</section>}
 <section id="teacher-overview" className="stats portal-stat-grid"><div><strong>{exams.length}</strong><span>اختبارات</span></div><div><strong>{distinctStudents}</strong><span>طلاب</span></div><div><strong>{exams.reduce((n,e)=>n+e.attempts.length,0)}</strong><span>محاولات الطلاب</span></div></section>
 <section id="teacher-reports" className="panel portal-panel"><h2>تقارير الأداء</h2>
 <div className="stats report-summary"><div><strong>{allAttempts.length}</strong><span>كل المحاولات</span></div><div><strong>{submittedAttempts.length}</strong><span>تسليمات</span></div><div><strong>{distinctStudents}</strong><span>طلاب</span></div><div><strong>{averagePerformance.toFixed(1)}%</strong><span>متوسط الأداء</span></div></div>
 <h3>متوسط النتائج حسب الاختبار</h3>
 {examReports.length? <div className="report-list">{examReports.map(report=><div className="report-item" key={report.id}><div className="report-meta"><strong>{report.title}</strong><strong>{report.average.toFixed(1)}%</strong></div><div className="report-track"><div className="report-fill" style={{width:Math.min(100,Math.max(0,report.average))+"%"}}/></div><p className="tiny">{report.completed} تسليم مكتمل</p></div>)}</div>:<p className="muted">ستظهر الرسوم هنا بعد أن يبدأ الطلاب تسليم الاختبارات.</p>}
 <h3>تحليل أداء كل سؤال</h3>
 <label>اختر اختبارًا لتحليل أسئلته</label>
 <select className="field" value={selectedAnalyticsExamId} onChange={e=>void loadQuestionAnalytics(e.target.value)}>
  <option value="">اختر اختبارًا</option>
  {exams.map(exam=><option key={exam.id} value={exam.id}>{exam.title}</option>)}
 </select>
 {analyticsBusy?<p className="muted">جارٍ تحميل تحليل الأسئلة...</p>:selectedAnalyticsExamId&&questionAnalytics.length?(
  <div className="report-list">{questionAnalytics.map((item,index)=><div className="report-item" key={item.question_id}>
   <div className="report-meta"><strong>السؤال {index+1}: {item.question_text}</strong><strong>{Number(item.accuracy_percent).toFixed(1)}%</strong></div>
   <div className="report-track"><div className="report-fill" style={{width:Math.min(100,Math.max(0,Number(item.accuracy_percent)))+"%"}}/></div>
   <p className="tiny">{item.correct_count} إجابة صحيحة من {item.response_count} إجابة · {item.difficulty===1?"سهل":item.difficulty===2?"متوسط":"صعب"} · {item.points} درجة</p>
  </div>)}</div>
 ):selectedAnalyticsExamId?<p className="muted">لا توجد إجابات مسلّمة لهذا الاختبار حتى الآن.</p>:<p className="muted">اختر اختبارًا لعرض نسبة الإجابات الصحيحة لكل سؤال.</p>}
 </section>

 <section className="panel"><h2>تصحيح الأسئلة المقالية</h2><p className="muted">الإجابات المقالية لا تُضاف إلى الدرجة النهائية إلا بعد مراجعتها يدويًا.</p>{pendingEssays.length?pendingEssays.map(item=>{const key=item.attempt_id+":"+item.question_id;return <article className="question" key={key}><strong>{item.exam_title} · {item.student_name}</strong><h3>{item.question_body}</h3><p className="muted">{item.answer_text||"لم يكتب الطالب إجابة."}</p><label>الدرجة (من {item.points})</label><input className="field" type="number" min="0" max={item.points} step="0.25" value={essayGrades[key]??""} onChange={e=>setEssayGrades(old=>({...old,[key]:e.target.value}))}/><label>ملاحظات للطالب (اختياري)</label><textarea className="field" rows={2} value={essayFeedback[key]??""} onChange={e=>setEssayFeedback(old=>({...old,[key]:e.target.value}))}/><button className="btn" disabled={busy} onClick={()=>void gradeEssay(item)}>حفظ التصحيح</button></article>}):<p className="muted">لا توجد إجابات مقالية تنتظر التصحيح.</p>}</section>
 <section id="teacher-import" className="panel portal-panel"><h2>استيراد بنك أسئلة من Word أو Excel أو CSV</h2><p className="muted">يمكنك استيراد ملف CSV أو Excel بصيغة XLSX أو Word بصيغة DOCX. يجب أن يحتوي الملف على جدول بعناوين الأعمدة المحددة أدناه، ويدعم أسئلة الاختيار من متعدد بأربعة اختيارات.</p><button className="btn btn-light" type="button" onClick={downloadQuestionCsvTemplate}>تنزيل نموذج CSV</button><div className="form-grid"><div><label>اسم بنك الأسئلة</label><input className="field" value={csvImportTitle} onChange={e=>setCsvImportTitle(e.target.value)} /></div><div><label>الصف</label><select className="field" value={csvImportGradeId} onChange={e=>setCsvImportGradeId(e.target.value)}><option value="">اختر الصف</option>{grades.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></div><div><label>المادة</label><select className="field" value={csvImportSubjectId} onChange={e=>setCsvImportSubjectId(e.target.value)}><option value="">اختر المادة</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div><label>ملف الأسئلة (CSV / XLSX / DOCX)</label><input className="field" type="file" accept=".csv,.xlsx,.docx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>setCsvImportFile(e.target.files?.[0]??null)} /><p className="tiny">يجب أن يحتوي الصف الأول على: question, option_a, option_b, option_c, option_d, correct_option. الإجابة الصحيحة A أو B أو C أو D. الأعمدة الاختيارية: difficulty (1/2/3)، explanation، source_title، source_page، unit، lesson. تُحفظ بيانات المصدر والشرح مع السؤال. الحد الأقصى 100 سؤال وحجم الملف 5 ميجابايت.</p>{csvImportFile&&<p className="tiny">الملف المحدد: {csvImportFile.name}</p>}<button className="btn" type="button" disabled={csvImportBusy||busy||!csvImportFile||!csvImportGradeId||!csvImportSubjectId||!csvImportTitle.trim()} onClick={()=>void importQuestionCsv()}>{csvImportBusy?"جارٍ استيراد الأسئلة...":"استيراد الأسئلة إلى بنك جديد"}</button></section>
 <section id="teacher-bank" className="panel portal-panel"><h2>بنك الأسئلة المحفوظ</h2><p className="muted">اختَر بنكًا سابقًا واستخدم أسئلته في اختبار جديد بدل إعادة كتابتها.</p><label>اختر بنك الأسئلة</label><select className="field" value={selectedBankId} onChange={e=>void loadBankQuestions(e.target.value)}><option value="">اختر بنكًا محفوظًا</option>{questionBanks.map(bank=><option key={bank.id} value={bank.id}>{bank.title}</option>)}</select>{selectedBankId&&<><p className="tiny">تم تحديد {selectedExistingQuestionIds.length} من {bankQuestions.length} سؤال.</p>{bankQuestions.map(question=><label className="answer" key={question.id}><input type="checkbox" checked={selectedExistingQuestionIds.includes(question.id)} onChange={e=>toggleExistingQuestion(question.id,e.target.checked)}/><span><strong>{question.body}</strong><span className="tiny"> · {question.question_options.length} اختيارات · {question.difficulty===1?"سهل":question.difficulty===2?"متوسط":"صعب"}</span>{question.explanation&&<span className="tiny">الشرح: {question.explanation}</span>}{question.question_config?.provenance&&<span className="tiny">المصدر: {question.question_config.provenance.source_title||"غير محدد"} · الصفحة: {question.question_config.provenance.source_page||"غير محددة"} · {question.question_config.provenance.unit||""} · {question.question_config.provenance.lesson||""}</span>}{question.question_attachments?.map(file=><span className="tiny" key={file.id}>📎 {file.file_name}</span>)}</span></label>)}{bankQuestions.length===0&&!busy&&<p className="muted">هذا البنك لا يحتوي على أسئلة بعد.</p>}</>}</section>
 <section className="panel portal-panel"><h2>قوالب الامتحانات ({examTemplates.length})</h2><p className="muted">احفظ مجموعة أسئلة من بنك واحد مع الصف والمادة والمدة، ثم أعد استخدامها لإنشاء نسخ جديدة بسرعة.</p><div className="form-grid"><div><label>القالب المحفوظ</label><select className="field" value={selectedExamTemplateId} onChange={e=>setSelectedExamTemplateId(e.target.value)}><option value="">اختر قالبًا</option>{examTemplates.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></div><div className="form-actions"><button className="btn" type="button" disabled={!selectedExamTemplateId||busy} onClick={()=>void applyExamTemplate()}>استخدام القالب</button><button className="btn btn-light" type="button" disabled={!selectedBankId||selectedExistingQuestionIds.length===0||busy} onClick={()=>void saveExamTemplate()}>حفظ الاختيار كقالب</button></div></div>{examTemplates.length===0&&<p className="tiny">لا توجد قوالب محفوظة بعد. اختر أسئلة من بنك واحد ثم احفظها كقالب.</p>}</section>
 <section id="teacher-create" className="panel portal-panel"><h2>إنشاء اختبار</h2><p className="muted">يدعم أنواع الأسئلة المتعددة، ويمكنك نشر الاختبار فورًا أو تحديد نافذة زمنية لفتحه وإغلاقه تلقائيًا.</p><label>عنوان الاختبار</label><input className="field" value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثال: مراجعة الوحدة الأولى"/><div className="form-grid"><div><label>الصف المستهدف</label><select className="field" value={gradeId} onChange={e=>{setGradeId(e.target.value);setClassId("");}}><option value="">اختر الصف</option>{grades.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></div><div><label>المادة</label><select className="field" value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">اختر المادة</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div><div><label>الفصل المستهدف (اختياري)</label><select className="field" aria-label="الفصل المستهدف للاختبار" value={classId} onChange={e=>setClassId(e.target.value)}><option value="">كل طلاب الصف</option>{teacherClasses.filter(item=>item.grade_id===gradeId).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><p className="tiny">عند اختيار فصل، لن يظهر الاختبار إلا للطلاب المنضمين إليه. اتركه فارغًا ليكون متاحًا لكل طلاب الصف.</p></div><div><label>المدة بالدقائق</label><input className="field" type="number" min="1" max="600" value={duration} onChange={e=>setDuration(e.target.value)}/></div><div><label>موعد فتح الاختبار (اختياري)</label><input className="field" type="datetime-local" value={examStartsAt} onChange={e=>setExamStartsAt(e.target.value)}/></div><div><label>موعد إغلاق الاختبار (اختياري)</label><input className="field" type="datetime-local" value={examEndsAt} onChange={e=>setExamEndsAt(e.target.value)}/></div></div>
 {questions.map((q,index)=><article className="question" key={index}><div className="row-between"><h3>السؤال {index+1}</h3><button className="text-btn" disabled={questions.length===1} onClick={()=>setQuestions(old=>old.filter((_,i)=>i!==index))}>حذف السؤال</button></div><label>نوع السؤال</label><select className="field" value={q.type} onChange={e=>updateQuestion(index,{type:e.target.value as QuestionDraft["type"]})}><option value="multiple_choice">اختيار من متعدد</option><option value="true_false">صح أو خطأ</option><option value="short_answer">إجابة قصيرة</option><option value="essay">مقالي (تصحيح يدوي)</option><option value="matching">توصيل</option><option value="fill_blank">إكمال الفراغات</option><option value="ordering">ترتيب العناصر</option><option value="multiple_select">اختيار أكثر من إجابة</option></select><textarea className="field" rows={3} value={q.body} onChange={e=>updateQuestion(index,{body:e.target.value})} placeholder="اكتب السؤال هنا"/><label>مرفق السؤال (صورة أو PDF، حتى 5 ميجابايت)</label><input className="field" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={e=>updateQuestion(index,{attachment:e.target.files?.[0]??null})}/>{q.attachment&&<p className="tiny">المرفق المحدد: {q.attachment.name}</p>}<div className="form-grid"><div><label>الصعوبة</label><select className="field" value={q.difficulty} onChange={e=>updateQuestion(index,{difficulty:Number(e.target.value)})}><option value={1}>سهل</option><option value={2}>متوسط</option><option value={3}>صعب</option></select></div></div>{q.type==="multiple_choice"&&<><label>الاختيارات وحدد الإجابة الصحيحة</label>{q.options.map((option,optionIndex)=><div className="row-between" key={optionIndex}><input className="field" value={option} onChange={e=>updateOption(index,optionIndex,e.target.value)} placeholder={"الاختيار "+(optionIndex+1)}/><label className="tiny"><input type="radio" name={"correct-"+index} checked={q.correct===optionIndex} onChange={()=>updateQuestion(index,{correct:optionIndex})}/> صحيحة</label></div>)}</>}{q.type==="multiple_select"&&<><label>الاختيارات وحدد كل الإجابات الصحيحة</label>{q.options.map((option,optionIndex)=><label className="answer" key={optionIndex}><input type="checkbox" checked={q.selectedCorrectOptions.includes(optionIndex)} onChange={e=>updateQuestion(index,{selectedCorrectOptions:e.target.checked?[...q.selectedCorrectOptions,optionIndex]:q.selectedCorrectOptions.filter(value=>value!==optionIndex)})}/><input className="field" value={option} onChange={e=>updateOption(index,optionIndex,e.target.value)} placeholder={"الاختيار "+(optionIndex+1)}/><span>إجابة صحيحة</span></label>)}</>}{q.type==="fill_blank"&&<label>الإجابات المقبولة لكل فراغ (سطر لكل فراغ، والبدائل بينها |)<textarea className="field" rows={4} value={q.fillBlankAnswers} onChange={e=>updateQuestion(index,{fillBlankAnswers:e.target.value})} placeholder={"القاهرة | Cairo\nالنيل"}/></label>}{q.type==="ordering"&&<label>العناصر بالترتيب الصحيح (سطر لكل عنصر، سيعرضها النظام بترتيب مختلط)<textarea className="field" rows={5} value={q.orderItems} onChange={e=>updateQuestion(index,{orderItems:e.target.value})} placeholder={"الخطوة الأولى\nالخطوة الثانية\nالخطوة الثالثة"}/></label>}{q.type==="true_false"&&<label>الإجابة الصحيحة <select className="field" value={String(q.correctBoolean)} onChange={e=>updateQuestion(index,{correctBoolean:e.target.value==="true"})}><option value="true">صح</option><option value="false">خطأ</option></select></label>}{q.type==="short_answer"&&<label>الإجابات المقبولة (كل إجابة في سطر)<textarea className="field" rows={3} value={q.acceptedAnswers} onChange={e=>updateQuestion(index,{acceptedAnswers:e.target.value})}/></label>}{q.type==="essay"&&<label>معيار التصحيح (اختياري)<textarea className="field" rows={3} value={q.rubric} onChange={e=>updateQuestion(index,{rubric:e.target.value})}/></label>}{q.type==="matching"&&<label>أزواج التوصيل، كل سطر: العنصر = المطابقة<textarea className="field" rows={4} value={q.matchingPairs} onChange={e=>updateQuestion(index,{matchingPairs:e.target.value})} placeholder={"القاهرة = مصر\nباريس = فرنسا"}/></label>}</article>)}
 <button className="btn btn-light" onClick={()=>setQuestions(old=>[...old,{body:"",type:"multiple_choice",options:["","","",""],correct:0,correctBoolean:true,acceptedAnswers:"",rubric:"",matchingPairs:"",fillBlankAnswers:"",orderItems:"",selectedCorrectOptions:[],difficulty:2,attachment:null}])}>＋ إضافة سؤال آخر</button><button className="btn" disabled={busy} onClick={createExam}>{busy?"جارٍ الحفظ والنشر...":"حفظ الاختبار ونشره"}</button></section>
 <section id="teacher-results" className="panel portal-panel"><h2>اختباراتك ونتائج الطلاب</h2><button className="btn btn-light" disabled={busy||exams.every(e=>e.attempts.length===0)} onClick={exportResults}>تصدير نتائج الطلاب CSV</button>{exams.length?exams.map(e=><article className="result-row" key={e.id}><div><strong>{e.title}</strong><p className="tiny">{e.status==="published"?"منشور":"مسودة"} · {e.duration_minutes??"—"} دقيقة · {e.classes?.name??"كل طلاب الصف"} · {e.attempts.length} محاولة</p>{e.attempts.map(a=><p className="tiny" key={a.id}>{a.student?.display_name||"طالب"} — {a.submitted_at?((a.score??0)+" / "+(a.max_score??0)):"لم يسلّم بعد"}</p>)}</div><div><strong>{e.attempts.filter(a=>a.submitted_at).length} تسليم</strong>{e.attempts.length===0&&<button className="btn btn-light" disabled={busy||selectedExistingQuestionIds.length===0} onClick={()=>void appendQuestionsToExam(e)}>إضافة أسئلة البنك المحددة</button>}{e.attempts.length>0&&<p className="tiny">الأسئلة مقفولة بعد بدء المحاولات</p>}</div></article>):<p className="muted">لم تنشئ اختبارات بعد.</p>}</section><section className="panel portal-panel"><h2>مركز أدوات المعلم</h2><p className="muted">كل أدوات التدريس والمتابعة في مساحة واحدة.</p><div className="admin-tools-grid"><Link className="btn btn-light" href="/teacher/classes/">إدارة الفصول والطلاب</Link><Link className="btn btn-light" href="/teacher/learning/">الدروس والواجبات</Link><Link className="btn btn-light" href="/teacher/insights/">تحليلات الاختبارات</Link><Link className="btn btn-light" href="/teacher/reports/">تقارير PDF وCSV</Link><Link className="btn btn-light" href="/teacher/tools/">الملف المهني وأدوات المعلم</Link><Link className="btn btn-light" href="/ai/">مساعد فلوك الذكي</Link></div></section><footer className="footer">FLOQ — فلوك · بوابة المعلم</footer>
      </main>;
}
