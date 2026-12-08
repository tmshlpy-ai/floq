import { createClient } from "@supabase/supabase-js";

// This is a publishable client key. Database access is protected by RLS.
// Never place a Supabase service_role or secret key in this browser bundle.
export const supabase = createClient(
  "https://oeurmdrvohdnhmsemgll.supabase.co",
  "sb_publishable_9YjW87TMKOAQiNS46YVmhQ_rQp_uEa5",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);
