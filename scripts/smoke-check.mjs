import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const output = join(process.cwd(), "out");
const pages = [
  ["الرئيسية", "index.html"],
  ["بوابة الطالب", "student/index.html"],
  ["بوابة المعلم", "teacher/index.html"],
  ["بوابة الإدارة", "admin/index.html"],
  ["استعادة كلمة المرور", "reset-password/index.html"],
];

for (const [label, relativePath] of pages) {
  const file = join(output, relativePath);
  assert.ok(existsSync(file), `الصفحة غير موجودة بعد التصدير: ${label} (${relativePath})`);
  const html = readFileSync(file, "utf8");
  assert.match(html, /<html[^>]*lang="ar"/i, `لغة الصفحة ليست عربية: ${label}`);
  assert.match(html, /FLOQ|فلوك/i, `اسم المنصة غير موجود في الصفحة: ${label}`);
  console.log(`✓ ${label}`);
}

console.log("نجحت جميع اختبارات التصدير الأساسية.");
