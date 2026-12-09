import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const output = join(process.cwd(), "out");
const appBasePath = (process.env.NEXT_BASE_PATH || "/floq/smart-test").replace(/\/$/, "");
const publicSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://tmshlpy-ai.github.io/floq/smart-test/").replace(/\/$/, "") + "/";
const pages = [
  ["الرئيسية", "index.html", false],
  ["دليل المدارس", "schools/index.html", false],
  ["صفحة 404", "404.html", false],
  ["بوابة الطالب", "student/index.html", true],
  ["بوابة المعلم", "teacher/index.html", true],
  ["بوابة الإدارة", "admin/index.html", true],
  ["تحليلات الطالب", "student/insights/index.html", true],
  ["شهادات الطالب", "student/certificates/index.html", true],
  ["تحليلات المعلم", "teacher/insights/index.html", true],
  ["تقارير المعلم", "teacher/reports/index.html", true],
  ["مساعد اختبر بذكاء", "ai/index.html", true],
  ["التحقق من الشهادات", "verify/index.html", true],
  ["استعادة كلمة المرور", "reset-password/index.html", true],
];

const htmlByPath = new Map();
for (const [label, relativePath, shouldNoindex] of pages) {
  const file = join(output, relativePath);
  assert.ok(existsSync(file), `الصفحة غير موجودة بعد التصدير: ${label} (${relativePath})`);
  const html = readFileSync(file, "utf8");
  assert.match(html, /<html[^>]*lang="ar"/i, `لغة الصفحة ليست عربية: ${label}`);
  assert.match(html, /SMART TEST|اختبر بذكاء/i, `اسم SMART TEST غير موجود في الصفحة: ${label}`);
  if (shouldNoindex) {
    assert.match(html, /noindex/i, `الصفحة الخاصة يجب ألا تُفهرس: ${label}`);
  }
  htmlByPath.set(relativePath, html);
  console.log(`✓ ${label}`);
}

const home = htmlByPath.get("index.html") ?? "";
assert.match(home, /schema\.org/i, "بيانات Schema.org غير موجودة في الصفحة العامة");
assert.match(home, /EducationalOrganization/i, "تعريف المؤسسة التعليمية غير موجود");

const robotsFile = join(output, "robots.txt");
const sitemapFile = join(output, "sitemap.xml");
assert.ok(existsSync(robotsFile), "ملف robots.txt غير موجود");
assert.ok(existsSync(sitemapFile), "ملف sitemap.xml غير موجود");

const robots = readFileSync(robotsFile, "utf8");
const sitemap = readFileSync(sitemapFile, "utf8");
assert.match(robots, /sitemap\.xml/i, "robots.txt لا يشير إلى sitemap");
assert.ok(sitemap.includes("<loc>" + publicSiteUrl + "</loc>"), "رابط الصفحة العامة غير موجود في sitemap");
const sitemapPaths = sitemap.split("<loc>").slice(1).map((entry) => {
  const path = new URL(entry.split("</loc>")[0]).pathname;
  return path.endsWith("/") ? path : `${path}/`;
});
for (const privatePath of [appBasePath + "/student/", appBasePath + "/teacher/", appBasePath + "/admin/", appBasePath + "/reset-password/"]) {
  assert.ok(!sitemapPaths.includes(privatePath), `مسار خاص موجود في sitemap: ${privatePath}`);
}


for (const asset of ["manifest.webmanifest", "sw.js", "offline.html"]) {
  assert.ok(existsSync(join(output, asset)), `ملف PWA غير موجود: ${asset}`);
}
const manifest = JSON.parse(readFileSync(join(output, "manifest.webmanifest"), "utf8"));
assert.equal(manifest.start_url, appBasePath + "/");
assert.equal(manifest.scope, appBasePath + "/");
assert.match(readFileSync(join(output, "sw.js"), "utf8"), /OFFLINE_URL/);
console.log("نجحت اختبارات الصفحات وSEO وملفات PWA الأساسية.");

assert.match(home, /home-hero/, "الواجهة الرئيسية الجديدة غير موجودة");
assert.match(home, /home-pathway-grid/, "مسارات التعليم غير موجودة في الرئيسية");
assert.match(readFileSync(join(output, "manifest.webmanifest"), "utf8"), /"display":\s*"standalone"/, "إعداد التثبيت المستقل غير موجود");
assert.ok(existsSync(join(output, "icon-192.png")), "أيقونة PWA بقياس 192 غير موجودة");
assert.ok(existsSync(join(output, "icon-512.png")), "أيقونة PWA بقياس 512 غير موجودة");
