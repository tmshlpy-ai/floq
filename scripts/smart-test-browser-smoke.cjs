const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");

let browser;

function readStoredZipEntries(buffer) {
  const entries = new Map();
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    assert.equal(method, 0, "XLSX ZIP entries should use stored compression");
    const size = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = buffer.toString("utf8", nameStart, nameStart + nameLength);
    entries.set(name, buffer.subarray(dataStart, dataStart + size).toString("utf8"));
    offset = dataStart + size;
  }
  return entries;
}

(async () => {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(15000);
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  // Seed a minimal Supabase client before any page script executes; CI never uses production accounts.
  await page.addInitScript(() => {
    const catalog = [
      {exam_id:"11111111-1111-4111-8111-111111111111",title:"اختبار علوم تجريبي",description:"اختبار للعرض الآلي",grade:4,duration_minutes:30,subject_name:"Science",question_count:5,is_available:true},
      {exam_id:"22222222-2222-4222-8222-222222222222",title:"اختبار قيد المراجعة",description:"اختبار لا يبدأ قبل استكمال المفتاح",grade:7,duration_minutes:25,subject_name:"Anatomy",question_count:4,is_available:false}
    ];
    const makeQuery = () => {
      let builder;
      const result = {data:[],error:null,count:0};
      builder = new Proxy({then:(resolve,reject)=>Promise.resolve(result).then(resolve,reject)}, {
        get:(target,key)=>{
          if(key==="then") return target.then;
          if(key==="single"||key==="maybeSingle") return ()=>Promise.resolve({data:null,error:null});
          return ()=>builder;
        }
      });
      return builder;
    };
    window.supabase = {createClient:()=>({
      rpc:async name=>({data:name==="get_public_exam_catalog"?catalog:name==="get_public_teacher_content"?[]:null,error:null}),
      from:()=>makeQuery(),
      auth:{
        getSession:async()=>({data:{session:null},error:null}),
        getUser:async()=>({data:{user:null},error:null}),
        onAuthStateChange:()=>({data:{subscription:{unsubscribe:()=>{}}}}),
        signOut:async()=>({error:null}),
        signInWithPassword:async()=>({data:{session:null,user:null},error:{message:"CI mock"}}),
        signInAnonymously:async()=>({data:{session:null,user:null},error:{message:"CI mock"}}),
        signUp:async()=>({data:{session:null,user:null},error:{message:"CI mock"}})
      },
      storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:""},error:null}),upload:async()=>({data:null,error:null}),remove:async()=>({data:[],error:null})})},
      channel:()=>({on(){return this},subscribe(){return this}}),
      removeChannel:async()=>({status:"ok"})
    })};
  });
  await page.route("**/supabase.min.js", route => route.abort());
  // Deterministic fixture for the public catalogue; this does not create or modify production data.
  await page.route("**/rest/v1/rpc/get_public_exam_catalog", route => route.fulfill({status:200,contentType:"application/json",body:JSON.stringify([{exam_id:"11111111-1111-4111-8111-111111111111",title:"اختبار علوم تجريبي",description:"اختبار للعرض الآلي",grade:4,duration_minutes:30,subject_name:"Science",question_count:5,is_available:true},{exam_id:"22222222-2222-4222-8222-222222222222",title:"اختبار قيد المراجعة",description:"اختبار لا يبدأ قبل استكمال المفتاح",grade:7,duration_minutes:25,subject_name:"Anatomy",question_count:4,is_available:false}])}));
  await page.route("**/rest/v1/rpc/get_public_teacher_content", route => route.fulfill({status:200,contentType:"application/json",body:"[]"}));

  const base = "http://127.0.0.1:4173";
  const routes = [
    { path: "/", title: "SMART TEST (Smart MS) | سمارت تيست - اختبر بذكاء", text: "كل مستخدم له مساحة مستقلة" },
    { path: "/student/", title: "اختبر بذكاء | بوابة الطالب - SMART TEST", text: "تسجيل الطالب" },
    { path: "/teacher/", title: "بوابة المعلم | اختبر بذكاء SMART TEST", text: "دخول المعلم" },
    { path: "/admin/", title: "لوحة الإدارة | اختبر بذكاء SMART TEST", text: "دخول المدير" },
    { path: "/parent/", title: "بوابة ولي الأمر | SMART TEST", text: "متابعة الأبناء" }
  ];

  for (const route of routes) {
    await page.goto(base + route.path, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(150);
    assert.equal(await page.title(), route.title, "unexpected title for " + route.path);
    assert.ok((await page.locator("body").innerText()).includes(route.text), "missing Arabic portal text for " + route.path);
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir
    }));
    assert.ok(dimensions.scroll <= dimensions.width + 2, "horizontal overflow on " + route.path + ": " + JSON.stringify(dimensions));
    assert.equal(dimensions.lang, "ar");
    assert.equal(dimensions.dir, "rtl");
  }

  await page.goto(base + "/student/", { waitUntil: "domcontentloaded" });
  const skipLink = page.locator(".skip-link");
  await page.keyboard.press("Tab");
  assert.ok(await skipLink.isVisible(), "student portal must expose a keyboard-accessible skip link");
  assert.ok(await page.locator("#main-content").count() === 1, "student portal must expose a main landmark");
  assert.ok((await page.locator("#view-home").getAttribute("aria-labelledby")) === "studentGreeting", "student home must have a programmatic heading");
  const studentHomeReturn = page.locator("#smartTestHomeReturn");
  await studentHomeReturn.waitFor({ state: "visible" });
  assert.ok((await studentHomeReturn.textContent()).includes("الصفحة الرئيسية"), "student home button label must be visibly updated");
  assert.equal(await studentHomeReturn.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)", "student home button should use its gold gradient background");
  assert.ok(await studentHomeReturn.evaluate(el => getComputedStyle(el).backgroundImage.includes("linear-gradient")), "student home button must use the new gold gradient");
  await studentHomeReturn.click();
  await page.waitForURL("**/?home=1");
  assert.equal(new URL(page.url()).pathname, "/");

  await page.goto(base + "/teacher/", { waitUntil: "domcontentloaded" });
  assert.ok(await page.locator("#teacher-signup").count() === 1, "teacher portal must provide a separate teacher application form");
  assert.ok((await page.locator("#admin-login").innerText()).includes("دخول المعلم"), "teacher portal must identify teacher login");
  await page.locator("#admin-login button[onclick=\"openTeacherSignup()\"]").click();
  assert.ok(await page.locator("#teacher-signup").isVisible(), "teacher application form should open from the teacher portal");
  const teacherSource = fs.readFileSync("smart-test-standalone/teacher.html", "utf8");
  const adminSource = fs.readFileSync("smart-test-standalone/admin.html", "utf8");
  assert.ok(teacherSource.includes("smart_test_teacher_application:pending"), "teacher application data must survive email confirmation in account metadata");
  assert.ok(teacherSource.includes("smartTestCompletePendingTeacherApplication(data.session||{user:data.user})"), "teacher login must resume an unsubmitted application after email confirmation");
  assert.ok(adminSource.includes("void renderTeacherApplications()"), "admin dashboard must load pending teacher applications");
  assert.ok(adminSource.includes("اعتماد المعلم") && adminSource.includes("رفض الطلب"), "admin dashboard must provide approve/reject actions");
  await page.goto(base + "/admin/", { waitUntil: "domcontentloaded" });
  assert.equal(await page.locator("#teacher-signup").count(), 0, "teacher application form must not be mixed into the admin portal");
  await page.evaluate(() => { profile = { role: "admin" }; currentUser = { id: "ci-admin" }; exams = []; attempts = []; document.querySelector("#view-auth")?.classList.add("hidden"); document.querySelector("#appViews")?.classList.remove("hidden"); ensureAdminView(); showView("admin"); ensureAdminReviewPanels(); });
  await page.locator("#teacherApplicationsPanel").waitFor({ state: "attached" });
  assert.ok((await page.locator("#teacherApplicationsPanel").textContent()).includes("طلبات انضمام المعلمين"), "admin dashboard must provide the teacher approval queue");
  await page.goto(base + "/teacher/", { waitUntil: "domcontentloaded" });
  const teacherHome = page.locator(".smart-admin-home");
  assert.ok(await teacherHome.isVisible(), "teacher home-return control should be visible");
  assert.equal(await teacherHome.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(71, 124, 120)");
  assert.equal((await page.locator('#admin-login button[onclick="submitAdminLogin()"]').textContent()).trim(), "دخول المعلم");
  await page.evaluate(() => { attempts = [{ status: "submitted", score: 8, manual_score: 1, max_score: 10, exams: { title: "اختبار تجريبي", grade: 4 }, profiles: { full_name: "طالب تجريبي" }, student_id: "demo", submitted_at: "2026-12-10T00:00:00Z" }]; });
  const [xlsxDownload] = await Promise.all([page.waitForEvent("download"), page.evaluate(() => window.downloadResultsXLSX())]);
  assert.equal(xlsxDownload.suggestedFilename(), "smart-test-results-ar.xlsx");
  const xlsxPath = await xlsxDownload.path();
  const xlsxBuffer = fs.readFileSync(xlsxPath);
  assert.equal(xlsxBuffer.readUInt32LE(0), 0x04034b50, "XLSX must be a ZIP-based Office workbook");
  const xlsxEntries = readStoredZipEntries(xlsxBuffer);
  assert.ok(xlsxEntries.has("[Content_Types].xml"));
  assert.ok(xlsxEntries.has("xl/workbook.xml"));
  const xlsxSheet = xlsxEntries.get("xl/worksheets/sheet1.xml");
  assert.ok(xlsxSheet.includes("الاختبار"));
  assert.ok(xlsxSheet.includes("اختبار تجريبي") && xlsxSheet.includes("طالب تجريبي"), "XLSX must contain Arabic attempt data");
  assert.ok(xlsxSheet.includes("<v>9</v>") && xlsxSheet.includes("<v>10</v>") && xlsxSheet.includes("<v>90</v>"), "XLSX must preserve numeric scores and percentage");

  await page.goto(base + "/exams/university-year-1.html", { waitUntil: "domcontentloaded" });
  assert.equal(await page.locator(".exam").count(), 15, "university page should retain all 15 records");
  assert.equal(await page.locator(".review-state").count(), 8, "unready university exams should be visible as under review");
  assert.equal(await page.locator(".exam .actions a[href*=\"/student/?exam=\"]").count(), 7, "only seven university exams should be startable");

  await page.goto(base + "/admin/", { waitUntil: "domcontentloaded" });
  const adminHome = page.locator(".smart-admin-home");
  assert.ok(await adminHome.isVisible(), "admin home-return control should be visible");
  assert.equal(await adminHome.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(71, 124, 120)");
  assert.equal((await page.locator('#admin-login button[onclick="submitAdminLogin()"]').textContent()).trim(), "دخول لوحة الإدارة");

  const studentSourceForA11y = fs.readFileSync("smart-test-standalone/student.html", "utf8");
  assert.ok(studentSourceForA11y.includes("studentRecentResults"), "student dashboard must show recent completed results");
  assert.ok(studentSourceForA11y.includes("question-options"), "student question choices must be grouped semantically");
  assert.ok(studentSourceForA11y.includes("aria-live=\\"polite\\""), "student updates must expose polite live regions");
  const adminSourceForA11y = fs.readFileSync("smart-test-standalone/admin.html", "utf8");
  assert.ok(adminSourceForA11y.includes("admin-command-center-v2"), "admin dashboard must include redesigned command center styles");
  assert.ok(adminSourceForA11y.includes("adminTeacherCount"), "admin dashboard must expose teacher account metrics");
  assert.ok(adminSourceForA11y.includes("أقسام لوحة الإدارة"), "admin navigation must have an accessible label");

  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.locator(".subject-card").first().waitFor();
  assert.equal(await page.locator("#gradeCards .stage").count(), 2, "homepage should hide preparatory/secondary stage cards when the catalogue has no exams in those stages");
  const visibleStages = (await page.locator("#gradeCards .stage").allTextContents()).join(" ");
  assert.ok(visibleStages.includes("المرحلة الابتدائية") && visibleStages.includes("التعليم الجامعي"), "homepage should retain only stages backed by published exams");
  assert.ok(!visibleStages.includes("المرحلة الإعدادية") && !visibleStages.includes("المرحلة الثانوية"), "homepage must not show empty stage cards");
  assert.ok(await page.locator(".subject-card").count() >= 2, "public homepage should show a visual card for each published subject");
  const firstSubject = await page.locator(".subject-card").first().getAttribute("data-subject");
  await page.locator(".subject-card").first().click();
  assert.equal(await page.locator("#publicSubjectFilter").inputValue(), firstSubject, "subject cards should filter the public exam catalogue");
  await page.locator("#publicSubjectFilter").selectOption("");
  assert.ok(await page.locator(".public-exam").count() >= 2, "public homepage should show the live catalogue fixture");
  assert.ok(await page.locator('a[href="/exams/subjects.html"]').count() === 1, "homepage should link to the searchable subject directory");
  const subjectPageResponse = await page.goto(base + "/exams/subjects.html", { waitUntil: "domcontentloaded" });
  assert.equal(subjectPageResponse.status(), 200, "subject SEO directory should load");
  assert.ok(await page.locator(".subject-section").count() >= 10, "subject directory should include all currently published subjects");
  assert.equal(await page.locator(".exam").count(), 21, "subject directory should list all 21 published exams");
  assert.equal(await page.locator(".review-state").count(), 8, "incomplete exams should be listed but not startable");
  const sitemapResponse = await page.request.get(base + "/sitemap.xml");
  assert.ok((await sitemapResponse.text()).includes("/exams/subjects.html"), "sitemap should include the subject directory");
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.locator(".public-exam").first().waitFor();
  assert.equal(await page.locator(".exam-review-state").count(), 1, "unready exams should remain visible but not startable");
  const firstExamHref = await page.locator(".public-exam a").first().getAttribute("href");
  assert.ok(firstExamHref && firstExamHref.startsWith("/student/?exam="), "public exam cards must send students through the login portal with an exam id");
  assert.equal(await page.locator('a[href="/student/"]').count(), 3);
  assert.equal(await page.locator('a[href="/teacher/"]').count(), 3);
  assert.equal(await page.locator('a[href="/admin/"]').count(), 0);
  assert.equal(await page.locator('a[href="/parent/"]').count(), 0, "parent portal should remain a separate route, not a homepage login CTA");
  await page.goto(base + "/student/", { waitUntil: "domcontentloaded" });
  assert.equal(await page.locator("#pwaInstallBtn").count(), 1);
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  assert.equal(await page.locator("#pwaInstallBtn").count(), 0, "install button should disappear after appinstalled");
  await page.reload({ waitUntil: "domcontentloaded" });
  assert.equal(await page.locator("#pwaInstallBtn").count(), 0, "install button should remain hidden after a successful install on later visits");
  const manifest = await page.evaluate(async () => (await (await fetch("/manifest.webmanifest")).json()));
  assert.equal(manifest.start_url, "/student/");
  assert.equal(manifest.display, "standalone");

  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await Promise.race([
    page.evaluate(async () => { await navigator.serviceWorker.ready; }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Service worker did not become ready within 15 seconds")), 15000))
  ]);
  if (!await page.evaluate(() => Boolean(navigator.serviceWorker.controller))) await page.reload({ waitUntil: "domcontentloaded" });
  await page.goto(base + "/student/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 10000 });
  const worker = await page.evaluate(async () => {
    const cache = await caches.open("smart-test-shell-v4");
    const keys = await cache.keys();
    return {
      controlled: Boolean(navigator.serviceWorker.controller),
      cachedStudent: keys.some(request => new URL(request.url).pathname === "/student/"),
      cachedTeacher: keys.some(request => new URL(request.url).pathname === "/teacher/"),
      cachedParent: keys.some(request => new URL(request.url).pathname === "/parent/"),
      cachedAdmin: keys.some(request => new URL(request.url).pathname === "/admin/"),
      cachedSupabase: keys.some(request => new URL(request.url).hostname === "cdn.jsdelivr.net" && new URL(request.url).pathname.includes("@supabase/supabase-js"))
    };
  });
  assert.ok(worker.controlled, "service worker did not control the app");
  assert.ok(worker.cachedStudent, "student portal shell was not cached");
  assert.ok(worker.cachedTeacher, "teacher portal shell was not cached");
  assert.ok(worker.cachedParent, "parent portal shell was not cached");
  assert.equal(worker.cachedAdmin, false, "admin portal must not be cached");
  if (worker.cachedSupabase) console.log("PASS Supabase CDN response cached by the service worker");
  else console.warn("WARN Supabase CDN cache not verified: external CDN did not return a cacheable response in this runner");

  await context.setOffline(true);
  await page.goto(base + "/student/", { waitUntil: "domcontentloaded" });
  assert.equal(await page.title(), "اختبر بذكاء | بوابة الطالب - SMART TEST");
  assert.ok((await page.locator("body").innerText()).includes("تسجيل الطالب"));
  await page.goto(base + "/admin/", { waitUntil: "domcontentloaded" });
  assert.equal(await page.title(), "أنت غير متصل — SMART TEST", "admin route must fall back to the safe offline page");
  await page.goto(base + "/parent/", { waitUntil: "domcontentloaded" });
  assert.equal(await page.title(), "بوابة ولي الأمر | SMART TEST", "parent portal shell should remain available offline");
  await context.setOffline(false);

  for (const viewport of [{ width: 360, height: 800 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1366, height: 768 }]) {
    await page.setViewportSize(viewport);
    for (const route of ["/", "/student/", "/teacher/", "/admin/", "/parent/", "/exams/university-year-1.html"]) {
      await page.goto(base + route, { waitUntil: "domcontentloaded" });
      const width = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      assert.ok(width.scroll <= width.client + 2, "responsive overflow at " + viewport.width + "px on " + route);
      if (route === "/student/") {
        const homeButton = page.locator("#smartTestHomeReturn");
        await homeButton.waitFor({ state: "visible" });
        assert.ok((await homeButton.textContent()).includes("الصفحة الرئيسية"), "student home button label missing at " + viewport.width + "px");
        const box = await homeButton.boundingBox();
        assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, "student home button must remain fully visible at " + viewport.width + "px");
      }
    }
  }

  assert.deepEqual(pageErrors, [], "browser JavaScript errors: " + pageErrors.join(" | "));
  await browser.close();
  process.stdout.write("PASS browser smoke: four portals, Arabic RTL, mobile widths, PWA cache, and offline fallback\n");
})().catch(async error => {
  console.error(error);
  try { await browser?.close(); } catch {}
  process.exitCode = 1;
});
