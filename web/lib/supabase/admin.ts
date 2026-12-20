import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. It bypasses RLS: use it only in the cron job, the confirm-token
 * page, email lookups and Storage clean-up after an RLS-checked delete. Never in client code.
 */
export const supabaseAdmin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
