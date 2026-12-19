import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/lib/supabase/config";
import { ROLE_HOME } from "@/lib/supabase/auth";
import type { StaffRole } from "@/lib/domain/types";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const rawNext = searchParams.get("next");

  const supabase = await createSupabaseServerClient();
  if (!supabase || !token_hash || !type) {
    const errUrl = new URL("/login?error=lien_invalide", request.url);
    return NextResponse.redirect(errUrl);
  }

  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash,
  });

  if (error) {
    const errUrl = new URL("/login?error=lien_expire", request.url);
    return NextResponse.redirect(errUrl);
  }

  // Pour la récupération de mot de passe, rediriger vers /reset-password
  if (type === "recovery") {
    const resetTarget = getSafeRedirectPath(rawNext, "/reset-password");
    return NextResponse.redirect(new URL(resetTarget, request.url));
  }

  // Sinon déterminer l'espace correspondant au rôle actif
  let defaultHome = "/gerant";
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ? String(claimsData.claims.sub) : null;
  if (userId) {
    const { data: staff } = await supabase
      .from("staff_members")
      .select("role")
      .eq("user_id", userId)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    const role = staff?.role as StaffRole | undefined;
    if (role && ROLE_HOME[role]) {
      defaultHome = ROLE_HOME[role];
    } else {
      defaultHome = "/onboarding";
    }
  }

  const destination = getSafeRedirectPath(rawNext, defaultHome);
  return NextResponse.redirect(new URL(destination, request.url));
}
