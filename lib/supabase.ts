import { createClient } from "@supabase/supabase-js";

// Browser publishable key only. Each portal persists its own isolated auth session.
// Database access is still enforced by Supabase RLS.
const SUPABASE_URL="https://oeurmdrvohdnhmsemgll.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_9YjW87TMKOAQiNS46YVmhQ_rQp_uEa5";

function createPortalClient(storageKey:string,detectSessionInUrl=false){
 return createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
  auth:{storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl},
 });
}
export const portalAuthStorageKeys={student:"floq-student-auth-v1",teacher:"floq-teacher-auth-v1",admin:"floq-admin-auth-v1",parent:"floq-parent-auth-v1",recovery:"floq-recovery-auth-v1"} as const;
export const supabase=createPortalClient(portalAuthStorageKeys.student);
export const teacherSupabase=createPortalClient(portalAuthStorageKeys.teacher);
export const adminSupabase=createPortalClient(portalAuthStorageKeys.admin);
export const parentSupabase=createPortalClient(portalAuthStorageKeys.parent);
export const recoverySupabase=createPortalClient(portalAuthStorageKeys.recovery,true);
