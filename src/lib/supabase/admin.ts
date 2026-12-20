import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./config";

/**
 * Client Service Role — STRICTEMENT côté serveur (Route Handlers uniquement).
 * Contourne RLS uniquement après validation stricte du qr_token, session_token ou rôle authentifié.
 */
export function createSupabaseAdminClient() {
  const { url } = getSupabaseEnv();
  const serviceKey =
    process.env.INOVRESTO_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  if (!url || !serviceKey || serviceKey.includes("votre_cle")) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
