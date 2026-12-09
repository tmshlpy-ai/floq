import { createClient } from "@supabase/supabase-js";

// Browser publishable key only. Each portal persists its own isolated auth session.
// Database access is still enforced by Supabase RLS.
const SUPABASE_URL="https://pgaxtparyylxouvieyci.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_o0Hn14M_EktjprmXOffTAg_fe5eXWcv";

function createPortalClient(storageKey:string,detectSessionInUrl=false){
 return createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
  auth:{storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl},
 });
}
export const portalAuthStorageKeys={student:"smart-test-student-auth-v1",teacher:"smart-test-teacher-auth-v1",admin:"smart-test-admin-auth-v1",parent:"smart-test-parent-auth-v1",recovery:"smart-test-recovery-auth-v1"} as const;
export const supabase=createPortalClient(portalAuthStorageKeys.student);
export const teacherSupabase=createPortalClient(portalAuthStorageKeys.teacher);
export const adminSupabase=createPortalClient(portalAuthStorageKeys.admin);
export const parentSupabase=createPortalClient(portalAuthStorageKeys.parent);
export const recoverySupabase=createPortalClient(portalAuthStorageKeys.recovery,true);
