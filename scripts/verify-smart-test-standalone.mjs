import fs from "node:fs";
import vm from "node:vm";

const files = ["smart-test-standalone/index.html", "smart-test-standalone/teacher.html"];
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((source) => source.trim().length);
  if (!scripts.length) throw new Error("No inline scripts found in " + file);
  scripts.forEach((source, index) => {
    try {
      new vm.Script(source, { filename: file + "#inline-" + (index + 1) });
    } catch (error) {
      throw new Error(file + " inline script " + (index + 1) + ": " + error.message);
    }
  });
  console.log("PASS " + file + ": parsed " + scripts.length + " inline scripts");
  const handlers = [...html.matchAll(/on(?:click|change|input|submit)=["']\s*([A-Za-z_$][\w$]*)\s*\(/g)]
    .map((match) => match[1])
    .filter((name) => name !== "if");
  const declared = new Set([
    ...[...html.matchAll(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map((match) => match[1]),
    ...[...html.matchAll(/(?:window\.)?([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\b/g)].map((match) => match[1]),
    "alert", "confirm", "prompt", "setTimeout", "clearTimeout", "setInterval", "clearInterval"
  ]);
  const missingHandlers = [...new Set(handlers.filter((name) => !declared.has(name)))];
  if (missingHandlers.length) throw new Error(file + " has buttons with missing handlers: " + missingHandlers.join(", "));
  console.log("PASS " + file + ": " + handlers.length + " inline event handlers point to declared functions");

}

const routes = JSON.parse(fs.readFileSync("smart-test-standalone/vercel.json", "utf8"));
const routeSources = (routes.rewrites || []).map((route) => route.source);
if (!routeSources.includes("/student") || !routeSources.includes("/teacher")) {
  throw new Error("Expected student and teacher route rewrites");
}
console.log("PASS vercel.json: student and teacher rewrites found");

const studentHtml = fs.readFileSync("smart-test-standalone/index.html", "utf8");
const teacherHtml = fs.readFileSync("smart-test-standalone/teacher.html", "utf8");
const assertions = [
  ["student portal contains no staff login card", !studentHtml.includes('id="admin-login"')],
  ["teacher portal contains no student registration card", !teacherHtml.includes('id="student-register"')],
  ["teacher portal has its own title", teacherHtml.includes("<title>بوابة المعلم | اختبر بذكاء SMART TEST</title>")],
  ["teacher portal labels the staff login", teacherHtml.includes("دخول المعلم أو مدير المنصة")],
  ["both portals safely handle their separate auth cards", studentHtml.includes("if(studentRegister)") && teacherHtml.includes("if(adminLogin)")],
  ["student portal is configured as student mode", studentHtml.includes("const ADMIN_MODE=false")],
  ["teacher portal is configured as staff mode", teacherHtml.includes("const ADMIN_MODE=true")],
  ["teacher role is accepted", teacherHtml.includes("if(ADMIN_MODE&&!['admin','teacher'].includes(p.role))")],
  ["teacher and admin enter the staff dashboard", teacherHtml.includes("if(ADMIN_MODE&&['admin','teacher'].includes(p.role))")],
  ["staff dashboard role guard", teacherHtml.includes("if(!profile||!['admin','teacher'].includes(profile.role))return;")],
  ["teacher-only controls are hidden", teacherHtml.includes("button.classList.toggle('hidden',teacherMode)")],
  ["login audit remains admin-only", teacherHtml.includes("if(!ADMIN_MODE||profile?.role!=='admin')return;")],
  ["teacher data refresh enters the staff dashboard", teacherHtml.includes("if(ADMIN_MODE&&['admin','teacher'].includes(profile.role))renderAdmin();")],
  ["student role management stays admin-only", teacherHtml.includes("if(!profile||profile.role!=='admin')return;")],
  ["student submit has no confirmation popup", !studentHtml.includes("if(!auto&&!confirm('هل أنت متأكد من تسليم الاختبار؟'))return;")],
  ["teacher submit has no confirmation popup", !teacherHtml.includes("if(!auto&&!confirm('هل أنت متأكد من تسليم الاختبار؟'))return;")],
  ["student login records last-seen presence", studentHtml.includes("client.rpc('record_profile_presence'")],
  ["staff login records last-seen presence", teacherHtml.includes("client.rpc('record_profile_presence'")],
  ["teacher attempt query includes student last-seen", teacherHtml.includes("profiles(full_name,grade,last_seen_at)")],
  ["teacher result lists show last login", teacherHtml.includes("a.profiles?.last_seen_at")],
  ["teacher can open the student roster tab", teacherHtml.includes("studentsLabel.textContent=teacherMode?'طلاب امتحاناتي':'الطلاب'")],
  ["teacher roster is filtered to grades they teach", teacherHtml.includes("client.from('profiles').select('id,full_name,grade,last_seen_at')")],
  ["teacher roster counts in-progress attempts", teacherHtml.includes("inProgress:own.filter(a=>a.status==='in_progress').length")],
  ["teacher roster counts exams not yet started", teacherHtml.includes("notStarted:Math.max(0,publishedIds.size-attemptedPublished.size)")],
  ["teacher roster displays last login", teacherHtml.includes("smartTeacherDateTimeChip(p.lastSeen)")],
  ["student portal does not expose the staff answer-key editor", !studentHtml.includes("مفاتيح الإجابة الناقصة") && !studentHtml.includes("saveMissingAnswerKey(questionId)")],
  ["staff portal loads answer keys under staff RLS", teacherHtml.includes("client.from('question_keys').select('question_id,correct_option_id')")],
  ["staff portal lists questions missing answer keys", teacherHtml.includes("مفاتيح الإجابة الناقصة")],
  ["missing answer keys require a deliberate option selection", teacherHtml.includes("saveMissingAnswerKey(questionId)") && teacherHtml.includes("correct_option_id:optionId")],
  ["answer-key editor is staff-role guarded", teacherHtml.includes("if(!profile||!['admin','teacher'].includes(profile.role))return;")],
  ["teacher account signup form exists", teacherHtml.includes('id="teacher-signup"')],
  ["teacher signup uses Supabase Auth email registration", teacherHtml.includes("client.auth.signUp({email,password,options:{data:{full_name:name}}})")],
  ["teacher signup does not grant the teacher role automatically", !teacherHtml.includes("options:{data:{full_name:name,role:'teacher'}}")],
  ["teacher signup requires administrator approval", teacherHtml.includes("يعتمد المدير دور «معلم»")],
  ["teacher signup suppresses accidental student auto-login", teacherHtml.includes("authTransition=true") && teacherHtml.includes("client.auth.signOut()")]
];
for (const [label, passed] of assertions) {
  if (!passed) throw new Error("Failed portal requirement: " + label);
  console.log("PASS portal requirement: " + label);
}
if (teacherHtml.includes("if(ADMIN_MODE&&profile.role==='admin')renderAdmin()")) {
  throw new Error("A teacher refresh path is still restricted to administrators");
}
if (studentHtml.includes("sb_secret_") || teacherHtml.includes("sb_secret_") ||
    studentHtml.includes("service_role") || teacherHtml.includes("service_role")) {
  throw new Error("A privileged Supabase secret must never be shipped to the browser");
}
console.log("PASS security: no privileged Supabase service-role secret in browser files");
console.log("PASS teacher portal: no stale admin-only dashboard refresh gate");
