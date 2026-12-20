import { createBrowserClient } from "@supabase/ssr";

/** Browser client (used for direct photo uploads to Storage). */
export const supabaseBrowser = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
