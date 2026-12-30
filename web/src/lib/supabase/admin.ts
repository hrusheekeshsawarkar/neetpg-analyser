import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client with the secret key. It bypasses row level security, so use it only
 * in server code, after checking who is asking.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
