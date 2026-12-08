import { test, expect } from "@playwright/test";
test("public home loads",async({page})=>{await page.goto("/floq/");await expect(page.locator("body")).toContainText("FLOQ");});
test("student analytics route renders",async({page})=>{await page.goto("/student/insights/");await expect(page.getByRole("heading",{name:"تحليلات تقدّمك"})).toBeVisible();});
test("certificate route renders",async({page})=>{await page.goto("/student/certificates/");await expect(page.getByRole("heading",{name:"شهاداتي"})).toBeVisible();});
test("teacher analytics route renders",async({page})=>{await page.goto("/teacher/insights/");await expect(page.getByRole("heading",{name:"تحليلات الاختبارات والطلاب"})).toBeVisible();});
test("teacher reports route renders",async({page})=>{await page.goto("/teacher/reports/");await expect(page.getByRole("heading",{name:"تقارير نتائج الطلاب"})).toBeVisible();});
test("learning assistant route renders",async({page})=>{await page.goto("/ai/");await expect(page.getByRole("heading",{name:"مساعد فلوك التعليمي"})).toBeVisible();});
