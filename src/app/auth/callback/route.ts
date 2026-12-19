import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/lib/supabase/config";
import { ROLE_HOME } from "@/lib/supabase/auth";
import type { StaffRole } from "@/lib/domain/types";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");

  const supabase = await createSupabaseServerClient();
  if (!supabase || !code) {
    return NextResponse.redirect(
      new URL("/login?error=lien_invalide", request.url)
    );
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      new URL("/login?error=lien_expire", request.url)
    );
  }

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
    defaultHome = role && ROLE_HOME[role] ? ROLE_HOME[role] : "/onboarding";
  }

  const destination = getSafeRedirectPath(rawNext, defaultHome);
  return NextResponse.redirect(new URL(destination, request.url));
}
