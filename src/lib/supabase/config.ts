export function isSupabaseConfigured(): boolean {
  const url =
    process.env.NEXT_PUBLIC_INOVRESTO_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_INOVRESTO_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return Boolean(url && key && !url.includes("votre-projet"));
}

export function getSupabaseEnv() {
  const url =
    process.env.NEXT_PUBLIC_INOVRESTO_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "";
  const anonKey =
    process.env.NEXT_PUBLIC_INOVRESTO_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  return { url, anonKey };
}

/**
 * Valide un chemin de redirection interne pour bloquer tout Open Redirect.
 */
export function getSafeRedirectPath(
  rawNext: string | null | undefined,
  fallback = "/gerant"
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}
