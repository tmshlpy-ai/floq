import { test, expect } from "@playwright/test";

test("public home loads",async({page})=>{
 await page.goto("./");
 await expect(page.locator("body")).toContainText("FLOQ");
});

test("student analytics route renders",async({page})=>{
 await page.goto("student/insights/");
 await expect(page.getByRole("heading",{name:"تحليلات تقدّمك"})).toBeVisible();
});

test("certificate route renders",async({page})=>{
 await page.goto("student/certificates/");
 await expect(page.getByRole("heading",{name:"شهاداتي"})).toBeVisible();
});

test("teacher analytics route renders",async({page})=>{
 await page.goto("teacher/insights/");
 await expect(page.getByRole("heading",{name:"تحليلات الاختبارات والطلاب"})).toBeVisible();
});

test("teacher reports route stays protected before sign-in",async({page})=>{
 await page.goto("teacher/reports/");
 await expect(page.getByRole("heading",{name:"تقارير مقارنة نتائج الطلاب"})).toBeVisible();
 await expect(page.locator("body")).toContainText("سجّل الدخول من بوابة المعلم");
 await expect(page.getByRole("combobox",{name:"الفترة الزمنية للتقرير"})).toHaveCount(0);
});

test("learning assistant route renders",async({page})=>{
 await page.goto("ai/");
 await expect(page.getByRole("heading",{name:"مساعد فلوك التعليمي"})).toBeVisible();
});

for(const route of ["student/","teacher/","admin/"]){
 test(`portal route ${route} loads without a saved login session`,async({page})=>{
  await page.goto(route);
  await expect(page.locator("body")).toContainText("البريد الإلكتروني");
  await expect(page.locator("body")).toContainText("كلمة المرور");
 });
}

for(const route of ["student/","teacher/","admin/","student/insights/","student/certificates/","teacher/insights/","teacher/reports/","ai/"]){
 test(`mobile viewport has no horizontal overflow on ${route}`,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto(route);
  await expect(page.locator("body")).toContainText("FLOQ");
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
  expect(overflow).toBe(false);
 });
}



test("homepage explains the four-step student journey", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "ابدأ في أربع خطوات واضحة" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "مركز المساعدة الذكية" })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "متابعة ولي الأمر" })).toHaveCount(1);
});


test("resource hub provides searchable teacher and content discovery", async ({ page }) => {
  await page.goto("resources/");
  await expect(page.getByLabel("ابحث عن معلم أو تخصص")).toBeVisible();
  await expect(page.getByLabel("ابحث في المحتوى التعليمي")).toBeVisible();
  await expect(page.getByLabel("فلترة الفيديوهات حسب الصف")).toBeVisible();
  await expect(page.getByLabel("فلترة الفيديوهات حسب المادة")).toBeVisible();
});

test("public university directory renders with searchable map links", async ({ page }) => {
  await page.goto("universities/");
  await expect(page.getByRole("heading", { name: "دليل الجامعات والكليات" })).toBeVisible();
  await expect(page.getByLabel("ابحث عن جامعة أو كلية أو تخصص")).toBeVisible();
  await expect(page.getByLabel("المحافظة")).toBeVisible();
});

test("school directory links to all 27 governorates and labels external sources", async ({ page }) => {
  await page.goto("schools/");
  await expect(page.getByRole("heading", { name: "دليل استرشادي لمدارس المحافظات الـ27" })).toBeVisible();
  await expect(page.locator(".schools-external-grid a")).toHaveCount(27);
  await expect(page.locator('.schools-external-actions a[href="https://search.emis.gov.eg/"]')).toBeVisible();
  await expect(page.locator(".schools-external-directory .tiny")).toContainText("لا ننسخ سجلاته");
});


test("password recovery keeps the user in the requested teacher portal", async ({ page }) => {
  await page.goto("reset-password/?portal=teacher");
  await expect(page.getByRole("link", { name: "العودة إلى تسجيل الدخول" })).toHaveAttribute("href", /teacher/);
});

test("teacher signup explains that approval is required before teacher tools unlock", async ({ page }) => {
  await page.goto("teacher/");
  await page.getByRole("button", { name: /ليس لديك حساب معلم/ }).click();
  await expect(page.locator("body")).toContainText("يراجع المدير الحساب ويفعّل صلاحية المعلم");
});

test("student login accepts legacy passwords shorter than signup minimum", async ({ page }) => {
  await page.goto("student/");
  await page.getByLabel("البريد الإلكتروني").fill("student@example.invalid");
  await page.getByLabel("كلمة المرور").fill("Ab1!xy");
  await expect(page.getByRole("button", { name: "دخول الطالب" })).toBeEnabled();
});

test("parent login accepts legacy passwords shorter than signup minimum", async ({ page }) => {
  await page.goto("parent/");
  await page.locator('input[type="email"]').fill("parent@example.invalid");
  await page.locator('input[type="password"]').fill("Ab1!xy");
  await expect(page.getByRole("button", { name: "دخول" })).toBeEnabled();
});

test("temporary announcement RPC failure does not block the public homepage", async ({ page }) => {
  await page.route("**/rpc/get_platform_announcement", route => route.fulfill({ status: 502, body: "temporary gateway error" }));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /تعلّم بوضوح/ })).toBeVisible();
});

test("student sign-in controls are keyboard reachable",async({page})=>{
 await page.goto("student/");
 await page.keyboard.press("Tab");
 const focused=await page.evaluate(()=>document.activeElement?.tagName.toLowerCase());
 expect(focused).not.toBe("body");
});


test("email confirmation callback route renders and is not indexed",async({page})=>{
 await page.goto("auth/callback/?portal=student&next=%2Fstudent%2F");
 await expect(page.getByRole("heading",{name:"تأكيد حسابك"})).toBeVisible();
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
});

test("password reset route rejects a missing recovery session",async({page})=>{
 await page.goto("reset-password/");
 await expect(page.locator("body")).toContainText("رابط الاستعادة غير صالح");
});

import AxeBuilder from "@axe-core/playwright";

for (const route of ["", "student/", "teacher/", "admin/"]) {
  test(`WCAG 2.1 AA automated accessibility scan: ${route || "home"}`, async ({ page }) => {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations.map(v => ({
      id: v.id, impact: v.impact, description: v.description,
      nodes: v.nodes.map(n => n.target)
    })), null, 2)).toEqual([]);
  });
}

test("student portal form controls expose accessible names", async ({ page }) => {
  await page.goto("student/");
  const controls = page.locator("input:not([type=hidden]), select, textarea, button");
  const count = await controls.count();
  for (let i = 0; i < count; i++) {
    const control = controls.nth(i);
    if (!(await control.isVisible())) continue;
    const name = await control.getAttribute("aria-label")
      || await control.getAttribute("title")
      || await control.evaluate(el => {
        const id = el.getAttribute("id");
        const label = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
        if (el instanceof HTMLButtonElement) return el.innerText.trim();
        return label?.textContent?.trim() || el.closest("label")?.textContent?.trim() || "";
      });
    expect(name?.trim(), `Control ${i} has no accessible name`).not.toBe("");
  }
});


test("student learning center route renders and requires a student session", async ({ page }) => {
  await page.goto("student/learning/");
  await expect(page.getByRole("heading", { name: "مركز التعلم" })).toBeVisible();
  await expect(page.locator("body")).toContainText("سجّل الدخول");
});

test("student leaderboard route renders with privacy-first copy", async ({ page }) => {
  await page.goto("student/leaderboard/");
  await expect(page.getByRole("heading", { name: "لوحة الشرف" })).toBeVisible();
  await expect(page.locator("body")).toContainText("تسجيل الدخول مطلوب");
});

test("student challenges route renders", async ({ page }) => {
  await page.goto("student/challenges/");
  await expect(page.getByRole("heading", { name: "التحديات التعليمية" })).toBeVisible();
  await expect(page.locator("body")).toContainText("سجّل الدخول");
});


test("dark mode toggle persists after reload", async ({ page }) => {
  await page.goto("student/");
  const toggle = page.getByRole("button", { name: "تفعيل الوضع الليلي" });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "تفعيل الوضع النهاري" })).toBeVisible();
});


test("student daily study plan renders and protects its data", async ({ page }) => {
  await page.goto("student/study-plan/");
  await expect(page.getByRole("heading", { name: "خطة مذاكرتي" })).toBeVisible();
  await expect(page.locator("body")).toContainText("سجّل الدخول");
});


test("parent portal route is responsive and renders",async({page})=>{await page.setViewportSize({width:320,height:800});await page.goto("parent/");await expect(page.getByRole("heading",{name:"متابعة الأبناء"})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);});
test("student parent-link route renders",async({page})=>{await page.goto("student/parent-link/");await expect(page.getByRole("heading",{name:"ربط حساب ولي الأمر"})).toBeVisible();});
test("teacher class management route renders",async({page})=>{await page.goto("teacher/classes/");await expect(page.getByRole("heading",{name:"فصولي وطلابي"})).toBeVisible();});
test("student classes route renders",async({page})=>{await page.goto("student/classes/");await expect(page.getByRole("heading",{name:"الفصول الدراسية"})).toBeVisible();});

test("student activity history route renders",async({page})=>{await page.goto("student/activity/");await expect(page.getByRole("heading",{name:"سجل نشاطي"})).toBeVisible();await expect(page.locator("body")).toContainText("سجّل الدخول");});
for(const route of ["student/","teacher/","admin/","student/learning/","student/study-plan/","student/activity/","student/classes/","student/parent-link/","teacher/classes/","parent/"]){
 for(const width of [320,360,768]){
  test(`responsive viewport ${width}px has no horizontal overflow on ${route}`,async({page})=>{await page.setViewportSize({width,height:820});await page.goto(route);const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);expect(overflow).toBe(false);});
 }
}

test("admin content review route renders",async({page})=>{await page.goto("admin/review/");await expect(page.getByRole("heading",{name:"اعتماد المحتوى"})).toBeVisible();await expect(page.locator("body")).toContainText("سجّل الدخول");});

test("student mistakes review route renders",async({page})=>{await page.goto("student/mistakes/");await expect(page.getByRole("heading",{name:"أخطائي وتدريباتي"})).toBeVisible();await expect(page.locator("body")).toContainText("سجّل الدخول");});

test("admin analytics route renders",async({page})=>{await page.goto("admin/analytics/");await expect(page.getByRole("heading",{name:"تقارير وإحصائيات المنصة"})).toBeVisible();await expect(page.locator("body")).toContainText("سجّل الدخول");});

test("admin settings route renders",async({page})=>{await page.goto("admin/settings/");await expect(page.getByRole("heading",{name:"إعدادات المنصة"})).toBeVisible();await expect(page.locator("body")).toContainText("سجّل الدخول");});

test("student portfolio route renders and requires a student session",async({page})=>{
 await page.goto("student/portfolio/");
 await expect(page.getByRole("heading",{name:"ملف إنجاز الطالب"})).toBeVisible();
 await expect(page.locator("body")).toContainText("سجّل الدخول");
});

test("teacher university course catalog is protected before sign-in",async({page})=>{
 await page.goto("teacher/courses/");
 await expect(page.getByRole("heading",{name:"مقررات الجامعة"})).toBeVisible();
 await expect(page.locator("body")).toContainText("سجّل الدخول من بوابة المعلم أولًا");
});

test("student past exams archive renders its university course sections",async({page})=>{
 await page.goto("student/past-exams/");
 await expect(page.getByRole("heading",{name:"أرشيف امتحانات التربية وعلوم الرياضة"})).toBeVisible();
 await expect(page.locator("body")).toContainText("جامعة بنها");
 await expect(page.locator("body")).toContainText("جامعة دمياط");
});

test("teacher tools route explains the required teacher session",async({page})=>{
 await page.goto("teacher/tools/");
 await expect(page.getByRole("heading",{name:"ملف المعلم والموارد والتقييم العملي"})).toBeVisible();
 await expect(page.locator("body")).toContainText("تحتاج إلى تسجيل الدخول");
});

test("support and feedback route renders",async({page})=>{
 await page.goto("support/");
 await expect(page.getByRole("heading",{name:"البلاغات وتقييم المنصة"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"إرسال بلاغ"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"تقييم تجربتك"})).toBeVisible();
});

test("resource directory route renders",async({page})=>{
 await page.goto("resources/");
 await expect(page.getByRole("heading",{name:"الموارد التعليمية والجامعات"})).toBeVisible();
 await expect(page.getByRole("heading",{name:/دليل الجامعات المصرية/})).toBeVisible();
});

for(const route of ["student/portfolio/","teacher/tools/","support/","resources/","universities/","admin/services/"]){
 test(`new service route ${route} has no mobile horizontal overflow`,async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto(route);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
}

test("admin health dashboard requires an admin session",async({page})=>{
 await page.goto("admin/health/");
 await expect(page.getByRole("heading",{name:"صحة المنصة والخدمات"})).toBeVisible();
 await expect(page.locator("body")).toContainText("تسجيل دخول المدير مطلوب");
});

for(const route of ["student/portfolio/","support/","resources/"]){
 test(`accessibility scan for ${route}`,async({page})=>{
  await page.goto(route,{waitUntil:"domcontentloaded"});
  await page.locator("main").waitFor();
  const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  expect(results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))).toEqual([]);
 });
}


test("guided student registration walks through school details one step at a time",async({page})=>{
 await page.goto("student/register/");
 await expect(page.getByRole("heading",{name:"خلّينا نجهز مساحتك التعليمية"})).toBeVisible();
 await expect(page.getByLabel("اسم الطالب بالكامل")).toBeVisible();
 await page.getByLabel("اسم الطالب بالكامل").fill("طالب تجريبي");
 await page.getByRole("button",{name:/التالي/}).click();
 await expect(page.getByText("الخطوة 2 من 6")).toBeVisible();
 await page.getByRole("button",{name:/طالب$/}).click();
 await page.getByRole("button",{name:/التالي/}).click();
 await expect(page.getByText("الخطوة 3 من 6")).toBeVisible({ timeout: 10000 });
 await page.getByRole("button",{name:/مدرسة/}).click();
 await page.getByRole("button",{name:/التالي/}).click();
 await expect(page.getByLabel("المحافظة")).toBeVisible({ timeout: 10000 });
 await page.getByLabel("المحافظة").selectOption({label:"بني سويف"});
 await page.getByLabel("نوع المدرسة").selectOption("government");
 await page.getByLabel("اسم المدرسة").fill("مدرسة اختبار");
 await page.getByRole("button",{name:/التالي/}).click();
 await expect(page.getByLabel("الصف الدراسي")).toBeVisible();
 await page.getByLabel("الصف الدراسي").selectOption({label:"الصف الأول الابتدائي"});
 await page.getByRole("button",{name:/التالي/}).click();
 await expect(page.getByLabel("البريد الإلكتروني")).toBeVisible();
 await expect(page.getByLabel("كلمة المرور")).toBeVisible();
});

test("student registration wizard fits a narrow mobile viewport",async({page})=>{
 await page.setViewportSize({width:320,height:800});
 await page.goto("student/register/");
 await expect(page.getByRole("heading",{name:"خلّينا نجهز مساحتك التعليمية"})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("admin institution directory remains protected before sign-in",async({page})=>{
 await page.goto("admin/institutions/");
 await expect(page.getByRole("heading",{name:"الجامعات والكليات والمدارس"})).toBeVisible();
 await expect(page.locator("body")).toContainText("سجّل الدخول من بوابة المدير أولًا");
});


test("FLOQ homepage presents the main student and teacher entry points", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /تعلّم بوضوح/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /ابدأ رحلتك التعليمية/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /دخول المعلم/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "القائمة الرئيسية" })).toBeVisible();
});

for (const width of [320, 360, 390, 768]) {
  test(`homepage has no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("./");
    await expect(page.getByRole("heading", { name: /تعلّم بوضوح/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("PWA manifest exposes standalone install metadata", async ({ page, request }) => {
  await page.goto("./");
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifestHref).toContain("manifest.webmanifest");
  const response = await request.get("http://127.0.0.1:4173/floq/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/floq/");
  expect(manifest.icons.length).toBeGreaterThan(0);
});

test("service worker registers with the FLOQ app scope", async ({ page }) => {
  await page.goto("./");
  await page.waitForFunction(() => "serviceWorker" in navigator);
  await page.waitForFunction(async () => Boolean(await navigator.serviceWorker.getRegistration("/floq/")), null, { timeout: 10000 });
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration("/floq/"))?.scope ?? "");
  expect(scope).toContain("/floq/");
});


test("public verified school directory renders and is mobile-friendly", async ({ page }) => {
  await page.goto("schools/");
  await expect(page.getByRole("heading", { name: "دليل المدارس المصرية" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "تغطية المحافظات" })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test("resource directory includes verified sports science course catalog", async ({ page }) => {
  await page.goto("resources/");
  await expect(page.getByRole("heading", { name: /مقررات كليات علوم الرياضة/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /دليل الجامعات المصرية/ })).toBeVisible();
});


test("PWA exposes Android and iOS home-screen icon assets", async ({ page, request }) => {
  await page.goto("./");
  const response = await request.get("http://127.0.0.1:4173/floq/manifest.webmanifest");
  const manifest = await response.json();
  for (const size of ["192x192", "512x512"]) {
    const icon = manifest.icons.find((item: { sizes: string }) => item.sizes === size);
    expect(icon).toBeTruthy();
    const asset = await request.get("http://127.0.0.1:4173" + icon.src);
    expect(asset.ok()).toBeTruthy();
    expect(asset.headers()["content-type"]).toContain("image/png");
  }
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", /icon-192\.png/);
});


test("school directory distinguishes official aggregate counts from verified names", async ({ page }) => {
  await page.goto("schools/");
  await expect(page.getByText("٦٢٬٦٩٠", { exact: true })).toBeVisible();
  await expect(page.getByText("إجمالي الإحصاء الرسمي: ٦٬٢٩٢ مدرسة")).toBeVisible();
  await expect(page.getByText(/هذه الأرقام إحصائية ولا تتضمن أسماء المدارس/)).toBeVisible();
});


test("SEO sitemap lists public routes and excludes private portals", async ({ page }) => {
  await page.goto("./");
  const sitemapUrl = new URL("sitemap.xml", page.url()).toString();
  const robotsUrl = new URL("robots.txt", page.url()).toString();
  const sitemapResponse = await page.request.get(sitemapUrl);
  expect(sitemapResponse.ok()).toBeTruthy();
  const sitemap = await sitemapResponse.text();
  expect(sitemap).toContain("/schools/");
  expect(sitemap).toContain("/universities/");
  expect(sitemap).toContain("/resources/");
  expect(sitemap).toContain("/support/");
  expect(sitemap).not.toContain("/student/");
  expect(sitemap).not.toContain("/admin/");
  const robotsResponse = await page.request.get(robotsUrl);
  expect(robotsResponse.ok()).toBeTruthy();
  const robots = await robotsResponse.text();
  expect(robots).toContain("/floq/admin/");
  expect(robots).toContain("/floq/student/");
});


test("private portals carry a noindex robots directive", async ({ page }) => {
  for (const route of ["student/", "teacher/", "admin/", "parent/", "reset-password/"]) {
    await page.goto(route);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
});
