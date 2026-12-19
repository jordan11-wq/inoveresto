import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffApiAuth } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const inviteSchema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  email: z.string().email(),
  phone: z.string().max(30).default(""),
  password: z.string().min(8).max(72),
  role: z.enum(["manager", "waiter", "kitchen", "cashier"]),
});

export async function POST(req: NextRequest) {
  // 1. Vérifier que l'appelant est authentifié et owner/manager (défense en profondeur serveur)
  const auth = await requireStaffApiAuth(["owner", "manager"]);
  if (!auth.ok) {
    return auth.response;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Clé serveur Supabase indisponible." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Champs invalides.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  // 2. Créer le compte Auth et placer role/restaurant_id dans app_metadata (non modifiable par le client)
  const { data: authCreated, error: authErr } =
    await admin.auth.admin.createUser({
      email: normalizedEmail,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        first_name: parsed.data.firstName,
        last_name: parsed.data.lastName,
      },
      app_metadata: {
        role: parsed.data.role,
        restaurant_id: auth.staff.restaurant_id,
      },
    });

  if (authErr || !authCreated.user) {
    const isDuplicate = authErr?.message?.toLowerCase().includes("already");
    return NextResponse.json(
      {
        error: isDuplicate
          ? "Un compte existe déjà avec cette adresse email."
          : authErr?.message || "Impossible de créer l'utilisateur.",
      },
      { status: 400 }
    );
  }

  const { data: staffRow, error: staffErr } = await admin
    .from("staff_members")
    .insert({
      restaurant_id: auth.staff.restaurant_id,
      user_id: authCreated.user.id,
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      email: normalizedEmail,
      phone: parsed.data.phone,
      role: parsed.data.role,
    })
    .select("*")
    .single();

  if (staffErr) {
    // Rollback pour ne jamais laisser un utilisateur Auth orphelin
    await admin.auth.admin.deleteUser(authCreated.user.id).catch(() => null);
    return NextResponse.json(
      { error: "Erreur lors de l'association au restaurant. Réessayez." },
      { status: 500 }
    );
  }

  return NextResponse.json({ staff: staffRow }, { status: 201 });
}
