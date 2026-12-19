import { NextResponse } from "next/server";
import type { StaffRole } from "@/lib/domain/types";
import { createSupabaseServerClient } from "./server";
export {
  ROLE_HOME,
  getAllowedRolesForPath,
  canRoleAccessPath,
} from "./roles";

export interface AuthenticatedStaffRecord {
  id: string;
  restaurant_id: string;
  role: StaffRole;
  first_name: string;
  last_name: string;
  is_active: boolean;
}

/**
 * Vérification serveur (Server Components & Route Handlers) — défense en profondeur
 * en complément du middleware. Valide le JWT via getClaims() puis vérifie staff_members actif.
 */
export async function getServerAuthContext() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false as const, supabase: null, userId: null, email: null, staff: null };
  }

  const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsErr || !claims?.sub) {
    return { configured: true as const, supabase, userId: null, email: null, staff: null };
  }

  const userId = String(claims.sub);
  const email = typeof claims.email === "string" ? claims.email : null;

  const { data: staff } = await supabase
    .from("staff_members")
    .select("id, restaurant_id, role, first_name, last_name, is_active")
    .eq("user_id", userId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  return {
    configured: true as const,
    supabase,
    userId,
    email,
    staff: (staff as AuthenticatedStaffRecord | null) ?? null,
  };
}

/**
 * Garde d'authentification pour les API Route Handlers protégés.
 */
export async function requireStaffApiAuth(allowedRoles?: StaffRole[]) {
  const ctx = await getServerAuthContext();

  if (!ctx.configured || !ctx.supabase) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Supabase non configuré." },
        { status: 503 }
      ),
    };
  }

  if (!ctx.userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Non authentifié." },
        { status: 401 }
      ),
    };
  }

  if (!ctx.staff) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Aucun profil staff actif associé à ce compte." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(ctx.staff.role)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Permissions insuffisantes pour cette action." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    supabase: ctx.supabase,
    userId: ctx.userId,
    email: ctx.email,
    staff: ctx.staff,
  };
}
