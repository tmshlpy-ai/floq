import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("smart-test-standalone");
const port = Number(process.env.PORT || 4173);
const rewrites = new Map([
  ["/", "/index.html"],
  ["/student", "/student.html"],
  ["/student/", "/student.html"],
  ["/teacher", "/teacher.html"],
  ["/teacher/", "/teacher.html"],
  ["/admin", "/admin.html"],
  ["/admin/", "/admin.html"],
  ["/parent", "/parent.html"],
  ["/parent/", "/parent.html"]
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const mapped = rewrites.get(url.pathname) || url.pathname;
  const file = path.resolve(root, "." + mapped);
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403); res.end("Forbidden"); return;
  }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); res.end("Not found"); return; }
    res.writeHead(200, {
      "content-type": types[path.extname(file)] || "application/octet-stream",
      "cache-control": "no-store",
      "service-worker-allowed": "/"
    });
    res.end(data);
  });
}).listen(port, "127.0.0.1", () => {
  process.stdout.write("SMART TEST test server listening on " + port + "\n");
});
