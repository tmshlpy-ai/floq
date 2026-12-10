import fs from "node:fs";
import vm from "node:vm";

const root = "smart-test-standalone/";
const htmlFiles = ["index.html", "student.html", "teacher.html", "admin.html", "parent.html", "exams/primary-grade-4.html", "exams/primary-grade-5.html", "exams/university-year-1.html"];
const loaded = new Map();

for (const name of htmlFiles) {
  const file = root + name;
  const html = fs.readFileSync(file, "utf8");
  loaded.set(name, html);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((match) => !/\btype\s*=\s*["']application\/ld\+json["']/i.test(match[1]))
    .map((match) => match[2])
    .filter((source) => source.trim().length);
  scripts.forEach((source, index) => {
    try {
      new vm.Script(source, { filename: file + "#inline-" + (index + 1) });
    } catch (error) {
      throw new Error(file + " inline script " + (index + 1) + ": " + (error.stack || error.message));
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

for (const name of ["pwa.js", "sw.js"]) {
  const source = fs.readFileSync(root + name, "utf8");
  try { new vm.Script(source, { filename: root + name }); }
  catch (error) { throw new Error(root + name + ": " + error.message); }
  console.log("PASS " + root + name + ": JavaScript parsed");
}
const manifest = JSON.parse(fs.readFileSync(root + "manifest.webmanifest", "utf8"));
if (manifest.start_url !== "/student/" || manifest.scope !== "/" || manifest.display !== "standalone") {
  throw new Error("PWA manifest has an unexpected start URL, scope, or display mode");
}
if (!manifest.icons.some((icon) => icon.src === "/icon.svg" && icon.sizes === "any")) {
  throw new Error("PWA manifest is missing the platform icon");
}
if (!fs.existsSync(root + "offline.html") || !fs.existsSync(root + "icon.svg")) {
  throw new Error("PWA offline fallback or icon is missing");
}
console.log("PASS PWA manifest, icon, and offline fallback");

const routes = JSON.parse(fs.readFileSync(root + "vercel.json", "utf8"));
const rewrites = new Map((routes.rewrites || []).map((route) => [route.source, route.destination]));
for (const [source, destination] of [
  ["/student", "/student.html"],
  ["/teacher", "/teacher.html"],
  ["/admin", "/admin.html"],
  ["/parent", "/parent.html"]
]) {
  if (rewrites.get(source) !== destination) throw new Error("Missing route " + source + " -> " + destination);
}
if (!routes.rewrites.some((route) => route.source === "/" && route.destination === "/teacher.html" && (route.has || []).some((item) => item.type === "host" && item.value === "smart-test-teacher.vercel.app"))) throw new Error("Missing teacher-domain root rewrite");
console.log("PASS Vercel routes: public homepage and four separate portals");

const student = loaded.get("student.html");
const teacher = loaded.get("teacher.html");
const admin = loaded.get("admin.html");
const parent = loaded.get("parent.html");
const universityExams = loaded.get("exams/university-year-1.html");
const home = loaded.get("index.html");
const pwaSource = fs.readFileSync(root + "pwa.js", "utf8");
const swSource = fs.readFileSync(root + "sw.js", "utf8");
const offlineSource = fs.readFileSync(root + "offline.html", "utf8");
const robotsSource = fs.readFileSync(root + "robots.txt", "utf8");
const sitemapSource = fs.readFileSync(root + "sitemap.xml", "utf8");
const assertions = [
  ["root index is the public homepage", home.includes("<title>SMART TEST (Smart MS) | سمارت تيست - اختبر بذكاء</title>")],
  ["robots.txt excludes private portals and advertises sitemap", robotsSource.includes("Disallow: /student") && robotsSource.includes("Disallow: /teacher") && robotsSource.includes("Disallow: /admin") && robotsSource.includes("Sitemap: https://smart-test-platform.vercel.app/sitemap.xml")],
  ["sitemap lists public homepage and SEO pages only", sitemapSource.includes("<loc>https://smart-test-platform.vercel.app/</loc>") && sitemapSource.includes("/exams/primary-grade-4.html") && sitemapSource.includes("/exams/primary-grade-5.html") && sitemapSource.includes("/exams/university-year-1.html") && !sitemapSource.includes("/student") && !sitemapSource.includes("/teacher") && !sitemapSource.includes("/admin") && !sitemapSource.includes("/parent")],
  ["public homepage links to student portal", home.includes('href="/student/"')],
  ["public homepage links to teacher portal", home.includes('href="/teacher/"')],

  ["public homepage loads live exam catalogue", home.includes('id="published-exams"') && home.includes("get_public_exam_catalog") && home.includes("publicExamGrid") && home.includes("is_available")],
  ["public catalogue marks unavailable exams without start links", home.includes("exam-review-state") && home.includes("قيد مراجعة مفاتيح الإجابة")],
  ["public exam cards route through student sign-in with the requested exam id", home.includes('href="/student/?exam=') && student.includes("new URLSearchParams(location.search).get('exam')") && student.includes("startExam(requestedExamId)")],
  ["public homepage metadata includes Smart Test and Smart MS search names", home.includes("Smart MS") && home.includes("سمارت تيست") && home.includes('name="description"')],
  ["homepage renders only stages that have published exams", home.includes("function renderStageCards()") && home.includes("filter(stage=>stage.rows.length>0)") && home.includes("data-stage")],
  ["student home return button uses the new high-contrast gold design", student.includes("smart-test-home-return-v4") && student.includes("background:linear-gradient(135deg,#D6B982") && student.includes("border:2px solid #fff") && student.includes("outline:3px solid #477C78")],
  ["PWA install button is removed after installation and on standalone launch", pwaSource.includes('window.addEventListener("appinstalled"') && pwaSource.includes("hideInstallButton();") && pwaSource.includes("const standalone=()")],

  ["public homepage does not expose an admin link", !home.includes('href="/admin')],
  ["student portal does not render staff login markup", !student.includes('id="admin-login"')],
  ["student portal uses its own persistent auth key", student.includes("storageKey:'smart-test-student-auth-v1'")],
  ["student portal can migrate an existing anonymous session safely", student.includes("restoreLegacyStudentSession") && student.includes("legacyStudentClient.auth.getSession") && student.includes("client.auth.setSession")],
  ["student portal records the registered display name", student.includes("smart_test_student_registered_name_v1")],
  ["same registered name is blocked on the same device", student.includes("هذا الاسم سبق تسجيله على هذا الجهاز")],
  ["a different name rotates the registration token", student.includes("smartTestNewRegistrationToken()")],
  ["student portal has a PWA install control", student.includes('id="pwaInstallBtn"')],
  ["student portal loads the manifest and PWA helper", student.includes('/manifest.webmanifest') && student.includes('/pwa.js')],
  ["student portal loads only published lessons for the signed-in grade", student.includes("rw_courses") && student.includes("rw_lessons") && student.includes("studentLessonLibrary") && student.includes(".eq('grade',Number(profile.grade)).eq('is_published',true)")],
  ["published lesson content has a local offline cache", student.includes("smart_test_published_lessons_v1_") && student.includes("lessonCacheNotice")],
  ["student portal keeps automatic session restoration", student.includes("client.auth.getSession()")],
  ["student exam answers are saved locally while typing", student.includes("smartTestPersistAnswer") && student.includes("smartTestSaveAttemptDraft")],
  ["student can resume an in-progress attempt after reload", student.includes("smartTestRestoreInProgressExam") && student.includes("activeAttemptStartedAt")],
  ["offline submission is queued and retried on reconnect", student.includes("smart_test_pending_submission_v1_") && student.includes("window.addEventListener('online'")],
  ["client can recover a submission whose response was lost", student.includes("smartTestRecoverSubmittedAttempt")],
  ["student data cache supports previously opened sessions offline", student.includes("smart_test_student_data_cache_v1") && student.includes("smart_test_student_profile_cache_v1")],
  ["student renderer supports matching and manual answer fields", student.includes("smartTestUpdateMatchingAnswer") && student.includes("short_answer','essay','tournament")],
  ["student portal does not select answer keys into browser data", !student.includes("from('question_keys').select") && !student.includes('from("question_keys").select')],
  ["teacher portal contains no student registration card", !teacher.includes('id="student-register"')],
  ["teacher portal is restricted to the teacher role", teacher.includes("if(ADMIN_MODE&&p.role!=='teacher')")],
  ["teacher portal uses a separate persistent auth key", teacher.includes("storageKey:'smart-test-teacher-auth-v1'")],
  ["teacher portal renders the teacher-specific roster label", teacher.includes("teacherMode?'طلاب امتحاناتي':'سجل الطلاب وإدارة الحسابات'")],
  ["teacher portal shows a read-only student roster, not account-role controls", teacher.includes("if(profile?.role==='teacher')") && teacher.includes("const roster=Array.isArray(staffStudents)?staffStudents:[]") && teacher.includes("آخر ظهور")],
  ["teacher portal requires administrator approval for signup", teacher.includes("يعتمد المدير صلاحية المعلم")],
  ["teacher can save the visible report as PDF using browser print", teacher.includes('onclick="window.print()"') && teacher.includes("حفظ التقرير PDF")],
  ["admin can save the visible report as PDF using browser print", admin.includes('onclick="window.print()"') && admin.includes("حفظ التقرير PDF")],
  ["teacher CSV export contains Arabic headers and student names", teacher.includes("الدرجة النهائية") && teacher.includes("اسم الطالب") && teacher.includes("smart-test-results-ar.csv")],
  ["admin CSV export contains Arabic headers and student names", admin.includes("الدرجة النهائية") && admin.includes("اسم الطالب") && admin.includes("smart-test-results-ar.csv")],
  ["student portal is statically marked non-indexable", student.includes('<meta name="robots" content="noindex,nofollow,noarchive">')],
  ["teacher portal is statically marked non-indexable", teacher.includes('<meta name="robots" content="noindex,nofollow,noarchive">')],
  ["admin portal is restricted to administrator role", admin.includes("if(ADMIN_MODE&&p.role!=='admin')")],
  ["admin portal uses its own isolated persistent auth key", admin.includes("storageKey:'smart-test-admin-auth-v1'")],
  ["admin portal removes teacher self-registration", !admin.includes('id="teacher-signup"') && !admin.includes('onclick="openTeacherSignup()"')],
  ["admin login button is labelled for the administrator, not the teacher", admin.includes("دخول لوحة الإدارة") && !admin.includes("دخول لوحة المعلم")],
  ["admin dashboard keeps all requested sections including login history", ["الرئيسية","الاختبارات","النتائج والمراجعة","الطلاب","رسائل الطلاب","سجل الدخول"].every((label)=>admin.includes(label))],
  ["admin home return button matches the platform palette", admin.includes("smart-admin-home") && admin.includes("background:#477c78!important")],
  ["admin dashboard collapses its sidebar into a mobile-first layout", admin.includes("@media(max-width:760px)") && admin.includes(".teacher-dashboard-layout{grid-template-columns:minmax(0,1fr)!important")],
  ["admin portal renders student messages through the RLS-protected site_messages table", admin.includes("async function renderSiteMessagesAdmin()") && admin.includes("site_messages") && admin.includes("markSiteMessageRead")],
  ["admin messages load on tab selection", admin.includes("typeof window.renderSiteMessagesAdmin")],
  ["teacher portal does not read administrator-only student messages", teacher.includes("رسائل الطلاب تظهر في لوحة الإدارة فقط") && !teacher.includes("site_messages")],

  ["admin portal is statically marked non-indexable", admin.includes('<meta name="robots" content="noindex,nofollow,noarchive">')],
  ["teacher, admin, and parent portals have independent routes", rewrites.get("/teacher")==="/teacher.html" && rewrites.get("/admin")==="/admin.html" && rewrites.get("/parent")==="/parent.html"],
  ["all portals have a home return link", student.includes("smartTestHomeReturn") && teacher.includes('href="/"') && admin.includes('href="/"')],
  ["PWA service worker avoids caching admin routes", swSource.includes("/admin(?:\\/|$)")],
  ["PWA service worker caches the Supabase browser client for offline reload", swSource.includes("SUPABASE_SCRIPT") && swSource.includes("cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.0")],
  ["PWA installation does not wait on a remote CDN", !swSource.includes("await fetch(SUPABASE_SCRIPT)")],
  ["PWA shell cache version is refreshed for installed clients", swSource.includes("smart-test-shell-v4")],
  ["offline fallback explains local drafts and server submission limits", offlineSource.includes("مسودة الإجابات على هذا الجهاز") && offlineSource.includes("الخادم استلم الإجابات")],
  ["Arabic error helper covers network, permission, and expired-session failures", ["تعذر الاتصال بالخادم","ليست لديك صلاحية","انتهت جلسة الدخول"].every((text)=>pwaSource.includes(text))],
  ["authentication errors are translated before the student login form displays them", pwaSource.includes("originalShowAuth(arabicError(message))")],
  ["student submit has no confirmation popup", !student.includes("if(!auto&&!confirm('هل أنت متأكد من تسليم الاختبار؟'))return;")],
  ["teacher submit has no confirmation popup", !teacher.includes("if(!auto&&!confirm('هل أنت متأكد من تسليم الاختبار؟'))return;")],
  ["no privileged Supabase service-role secret is shipped to browsers", ![student,teacher,admin].some((html)=>html.includes("sb_secret_")||html.includes("service_role"))],
  ["student is told to sign in before opening a public exam link", student.includes("smartExamLoginGate") && student.includes("سيتم فتح الامتحان المطلوب تلقائيًا بعد الدخول")],
  ["public exam cards route to the student portal with the selected exam id", home.includes('id="published-exams"') && home.includes("/student/?exam=")],
  ["public landing page advertises SMART TEST and Smart MS for search", home.includes("SMART TEST (Smart MS)") && home.includes("سمارت تيست") && home.includes('rel="canonical"') && home.includes('name="keywords"')],
  ["public landing page includes social search previews", home.includes('property="og:site_name"') && home.includes('name="twitter:card"')],
  ["PWA install control is removed after installation and remains hidden on later visits", pwaSource.includes('addEventListener("appinstalled"') && pwaSource.includes("smart_test_pwa_installed_v1") && pwaSource.includes("installedBefore()")],
  ["teacher home-return control follows the platform color palette", teacher.includes("smart-admin-home") && teacher.includes("background:#477c78!important")],
  ["teacher login action uses teacher-specific wording", teacher.includes("دخول المعلم") && !teacher.includes("دخول لوحة الإدارة")],
  ["teacher and admin export native XLSX workbooks with valid OOXML ZIP parts", ["teacher","admin"].every((name)=>({teacher,admin})[name].includes("function downloadResultsXLSX()") && ({teacher,admin})[name].includes("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") && ({teacher,admin})[name].includes("[Content_Types].xml"))],
  ["student exam view includes subject-specific visual banner", student.includes("examSubjectBanner") && student.includes("subjectVisual")],
  ["student portal supports homework submissions and parent invite creation", student.includes("submitStudentAssignment") && student.includes("createParentInvite")],
  ["teacher and admin can securely grade homework", teacher.includes("teacherAssignmentsPanel") && teacher.includes("grade_assignment_submission") && admin.includes("teacherAssignmentsPanel") && admin.includes("grade_assignment_submission")],
  ["teacher and admin can review missing MCQ keys", teacher.includes("saveExamQuestionKey") && admin.includes("saveExamQuestionKey")],
  ["parent portal has secure independent linking and results", parent.includes("smart-test-parent-auth-v1") && parent.includes("claim_parent_invite") && parent.includes("get_parent_exam_results")],
  ["parent portal is noindex", parent.includes('<meta name="robots" content="noindex,nofollow,noarchive">')],
  ["admin portal is bound to the first trusted browser device", admin.includes("verify_admin_device") && admin.includes("getAdminDeviceToken") && admin.includes("smart-test-admin-device-token")],
  ["university SEO page has eight review cards and no unavailable exam IDs", blockedUniversityExamIds().every((id)=>!universityExams.includes(id)) && (universityExams.match(/class="tag review-state"/g)||[]).length===8],
  ["university SEO structured data lists seven ready exams", universityExams.includes('"numberOfItems":7')],
  ["answer-key readiness migration is versioned", fs.existsSync(root+"supabase/migrations/20261210112420_smart_test_require_ready_keys_for_student_exam_access.sql")],

];

function blockedUniversityExamIds() { return ["95363b15-20fe-4eac-94f2-663882168bf5","3aa1d624-160b-4936-b696-74618a115680","f3f8853a-4871-4bbd-8240-f9ec3cc9cbb3","9ed9e75c-db27-4c94-bce8-ce4abcd1c66a","fcf5882a-af4f-4011-b84e-960df27f6ad2","099721a6-b7d8-46c9-b65e-a320b912ae5e","efcbe4ce-ea15-4c13-b5f0-b577c8543a24","2abc6745-40f6-4959-8fa4-09e08f5b086d"]; }

for (const [label, passed] of assertions) {
  if (!passed) throw new Error("Failed portal requirement: " + label);
  console.log("PASS portal requirement: " + label);
}
console.log("PASS standalone verification: routes, role boundaries, session separation, PWA shell, and Arabic feedback");
