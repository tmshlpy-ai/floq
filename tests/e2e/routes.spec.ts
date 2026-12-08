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

test("student sign-in controls are keyboard reachable",async({page})=>{
 await page.goto("student/");
 await page.keyboard.press("Tab");
 const focused=await page.evaluate(()=>document.activeElement?.tagName.toLowerCase());
 expect(focused).not.toBe("body");
});

test("password reset route rejects a missing recovery session",async({page})=>{
 await page.goto("reset-password/");
 await expect(page.locator("body")).toContainText("رابط الاستعادة غير صالح");
});
