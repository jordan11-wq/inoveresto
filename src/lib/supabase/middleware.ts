import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  getSafeRedirectPath,
  getSupabaseEnv,
  isSupabaseConfigured,
} from "./config";
import {
  ROLE_HOME,
  canRoleAccessPath,
  getAllowedRolesForPath,
} from "./roles";
import type { StaffRole } from "@/lib/domain/types";

const AUTH_GUEST_ONLY_PATHS = ["/login", "/register", "/forgot-password"];

function redirectWithCookies(
  targetUrl: URL,
  supabaseResponse: NextResponse
): NextResponse {
  const redirectRes = NextResponse.redirect(targetUrl);
  supabaseResponse.cookies.getAll().forEach((cookie) => {
    redirectRes.cookies.set(cookie);
  });
  return redirectRes;
}

export async function updateSession(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // En mode démo local sans variables Supabase, ne bloque pas les écrans
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  // Les routes API gèrent elles-mêmes leur statut JSON 401/403 (évite les redirections HTML sur fetch)
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, anonKey } = getSupabaseEnv();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        if (headers) {
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        }
      },
    },
  });

  // IMPORTANT : ne rien placer entre createServerClient et getClaims().
  // Valide le JWT cryptographiquement (JWKS) et rafraîchit le cookie de session si nécessaire.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub
    ? String(claimsData.claims.sub)
    : null;

  const allowedRoles = getAllowedRolesForPath(pathname);
  const isOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  const isResetPassword =
    pathname === "/reset-password" || pathname.startsWith("/reset-password/");
  const isAuthGuestPage = AUTH_GUEST_ONLY_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  // Routes publiques (landing, /demo, /r/... QR client, /auth/confirm, /auth/callback, /auth/signout)
  if (!allowedRoles && !isOnboarding && !isResetPassword && !isAuthGuestPage) {
    return supabaseResponse;
  }

  // /reset-password nécessite une session de récupération valide
  if (isResetPassword) {
    if (!userId) {
      const forgotUrl = request.nextUrl.clone();
      forgotUrl.pathname = "/forgot-password";
      forgotUrl.searchParams.set("error", "session_expiree");
      return redirectWithCookies(forgotUrl, supabaseResponse);
    }
    return supabaseResponse;
  }

  // Pages invité (/login, /register, /forgot-password) : rediriger si déjà connecté et actif
  if (isAuthGuestPage) {
    if (!userId) {
      return supabaseResponse;
    }

    const { data: staff } = await supabase
      .from("staff_members")
      .select("role")
      .eq("user_id", userId)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    const role = staff?.role as StaffRole | undefined;
    if (!role) {
      // Utilisateur connecté sans profil staff actif : on laisse voir /login ou on laisse gérer
      return supabaseResponse;
    }

    const requestedNext = searchParams.get("next");
    const safeNext = getSafeRedirectPath(requestedNext, ROLE_HOME[role]);
    const destination = canRoleAccessPath(role, safeNext)
      ? safeNext
      : ROLE_HOME[role];

    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = destination;
    targetUrl.search = "";
    return redirectWithCookies(targetUrl, supabaseResponse);
  }

  // /onboarding : nécessite d'être connecté
  if (isOnboarding) {
    if (!userId) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return redirectWithCookies(loginUrl, supabaseResponse);
    }
    return supabaseResponse;
  }

  // Routes protégées (/gerant, /serveur, /cuisine, /caisse)
  if (!userId) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  // Vérification stricte du rôle actif en base (RLS garantit que l'utilisateur ne lit que son propre établissement)
  const { data: staff } = await supabase
    .from("staff_members")
    .select("role, is_active")
    .eq("user_id", userId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  const role = staff?.role as StaffRole | undefined;
  if (!role) {
    const onboardingUrl = request.nextUrl.clone();
    onboardingUrl.pathname = "/onboarding";
    onboardingUrl.search = "";
    return redirectWithCookies(onboardingUrl, supabaseResponse);
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = ROLE_HOME[role];
    homeUrl.search = "";
    return redirectWithCookies(homeUrl, supabaseResponse);
  }

  return supabaseResponse;
}
