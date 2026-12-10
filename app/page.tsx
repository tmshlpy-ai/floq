// Student portal is the only active public entry point for this release.
// Vercel redirects the bare domain root to /student/ via vercel.json.
// Keep Next.js native output handling enabled on Vercel.
export { default } from "./student/page";
