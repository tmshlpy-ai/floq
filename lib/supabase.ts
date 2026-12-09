import { createClient } from "@supabase/supabase-js";

// Browser publishable key only. Each portal persists its own isolated auth session.
// Database access is still enforced by Supabase RLS.
const SUPABASE_URL="https://oeurmdrvohdnhmsemgll.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_9YjW87TMKOAQiNS46YVmhQ_rQp_uEa5";

const adminDeviceFetch: typeof fetch = async (input, init) => {
 const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
 new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
 try {
  const token = typeof window !== "undefined" ? window.localStorage.getItem("floq_owner_admin_device_v1") : null;
  if (token && typeof window !== "undefined" && window.crypto?.subtle) {
   const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
   const hash = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
   const clientInfo = headers.get("x-client-info") ?? "supabase-js-web";
   headers.set("x-client-info", `${clientInfo} floq-device-hash=${hash}`);
  }
 } catch {
  // Without a valid device proof, database admin policies deny privileged access.
 }
 return globalThis.fetch(input, { ...init, headers });
};

function createPortalClient(storageKey:string,detectSessionInUrl=false,withAdminDeviceHeader=false){
 return createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
  auth:{storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl},
  ...(withAdminDeviceHeader ? { global: { fetch: adminDeviceFetch } } : {}),
 });
}
export const portalAuthStorageKeys={student:"floq-student-auth-v1",teacher:"floq-teacher-auth-v1",admin:"floq-admin-auth-v1",parent:"floq-parent-auth-v1",recovery:"floq-recovery-auth-v1"} as const;
export const supabase=createPortalClient(portalAuthStorageKeys.student);
export const teacherSupabase=createPortalClient(portalAuthStorageKeys.teacher);
export const adminSupabase=createPortalClient(portalAuthStorageKeys.admin,false,true);
export const parentSupabase=createPortalClient(portalAuthStorageKeys.parent);
export const recoverySupabase=createPortalClient(portalAuthStorageKeys.recovery,true);
