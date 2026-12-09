import fs from "node:fs";
import vm from "node:vm";

const files = ["smart-test-standalone/index.html", "smart-test-standalone/teacher.html"];
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((source) => source.trim().length);
  if (!scripts.length) throw new Error(`No inline scripts found in ${file}`);
  scripts.forEach((source, index) => {
    try { new vm.Script(source, { filename: `${file}#inline-${index + 1}` }); }
    catch (error) { throw new Error(`${file} inline script ${index + 1}: ${error.message}`); }
  });
  console.log(`PASS ${file}: parsed ${scripts.length} inline scripts`);
}
const routes = JSON.parse(fs.readFileSync("smart-test-standalone/vercel.json", "utf8"));
if (!Array.isArray(routes.rewrites) || routes.rewrites.length < 2) {
  throw new Error("Expected student and teacher route rewrites");
}
console.log("PASS vercel.json: student and teacher rewrites found");

const teacherHtml = fs.readFileSync("smart-test-standalone/teacher.html", "utf8");
for (const [label, needle] of [
  ["teacher role is accepted", "if(ADMIN_MODE&&!['admin','teacher'].includes(p.role))"],
  ["teacher and admin enter the staff dashboard", "if(ADMIN_MODE&&['admin','teacher'].includes(p.role))"],
  ["staff dashboard role guard", "if(!profile||!['admin','teacher'].includes(profile.role))return;"],
  ["teacher-only controls are hidden", "button.classList.toggle('hidden',teacherMode)"],
  ["login audit remains admin-only", "if(!ADMIN_MODE||profile?.role!=='admin')return;"],
  ["teacher data refresh enters the staff dashboard", "if(ADMIN_MODE&&['admin','teacher'].includes(profile.role))renderAdmin();"],
  ["student role management stays admin-only", "if(!profile||profile.role!=='admin')return;"]
  ["student role management stays admin-only", "if(!profile||profile.role!=='admin')return;"]
]) {
  if (!teacherHtml.includes(needle)) throw new Error(`Missing security/role check: ${label}`);
  console.log(`PASS teacher portal: ${label}`);
}


if (teacherHtml.includes("if(ADMIN_MODE&&profile.role==='admin')renderAdmin()")) {
  throw new Error("A teacher refresh path is still restricted to administrators");
}
