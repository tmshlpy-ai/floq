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

test("teacher reports route renders and period filter works",async({page})=>{
 await page.goto("teacher/reports/");
 await expect(page.getByRole("heading",{name:"تقارير مقارنة نتائج الطلاب"})).toBeVisible();
 const period=page.getByRole("combobox",{name:"الفترة الزمنية للتقرير"});
 await expect(period).toBeVisible();
 await period.selectOption("30");
 await expect(period).toHaveValue("30");
});

test("learning assistant route renders",async({page})=>{
 await page.goto("ai/");
 await expect(page.getByRole("heading",{name:"مساعد فلوك التعليمي"})).toBeVisible();
});

test("student analytics remains usable on a narrow mobile viewport",async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto("student/insights/");
 await expect(page.getByRole("heading",{name:"تحليلات تقدّمك"})).toBeVisible();
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
 expect(overflow).toBe(false);
});
