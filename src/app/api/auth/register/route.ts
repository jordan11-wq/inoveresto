import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  restaurantName: z.string().min(2).max(100),
  address: z.string().min(2).max(200).default("Abidjan, Côte d'Ivoire"),
  phone: z.string().min(6).max(30),
  paymentMode: z.enum(["postpaid", "prepaid"]).default("postpaid"),
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  // Champ honeypot anti-bot (doit rester vide)
  website: z.string().max(200).optional(),
});

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40) +
    "-" +
    Math.random().toString(36).slice(2, 6)
  );
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`register:${ip}`, 5, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Trop de tentatives d'inscription. Veuillez patienter quelques minutes.",
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Veuillez vérifier les informations saisies." },
      { status: 400 }
    );
  }

  // Rejet silencieux des soumissions automatisées ayant rempli le champ honeypot
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return NextResponse.json(
      { error: "Soumission refusée." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        mode: "demo",
        message:
          "Mode démo actif (Supabase non configuré) — redirection vers l'espace gérant.",
      },
      { status: 200 }
    );
  }

  const { data: userRes, error: userErr } = await admin.auth.admin.createUser({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
    },
    app_metadata: {
      role: "owner",
    },
  });

  if (userErr || !userRes.user) {
    const isDuplicate = userErr?.message?.toLowerCase().includes("already");
    return NextResponse.json(
      {
        error: isDuplicate
          ? "Un compte existe déjà avec cette adresse email."
          : userErr?.message || "Impossible de créer le compte.",
      },
      { status: 400 }
    );
  }

  const slug = slugify(parsed.data.restaurantName);
  const { data: resto, error: restoErr } = await admin
    .from("restaurants")
    .insert({
      slug,
      name: parsed.data.restaurantName,
      address: parsed.data.address,
      phone: parsed.data.phone,
      auto_report_whatsapp_phone: parsed.data.phone,
      payment_mode: parsed.data.paymentMode,
      subscription_plan: "pro",
      subscription_status: "trial",
    })
    .select("id, slug, name")
    .single();

  if (restoErr || !resto) {
    await admin.auth.admin.deleteUser(userRes.user.id).catch(() => null);
    return NextResponse.json(
      { error: "Impossible de créer l'établissement." },
      { status: 500 }
    );
  }

  const { error: staffErr } = await admin.from("staff_members").insert({
    restaurant_id: resto.id,
    user_id: userRes.user.id,
    first_name: parsed.data.firstName,
    last_name: parsed.data.lastName,
    email: parsed.data.email.trim().toLowerCase(),
    phone: parsed.data.phone,
    role: "owner",
  });

  if (staffErr) {
    await admin.from("restaurants").delete().eq("id", resto.id);
    await admin.auth.admin.deleteUser(userRes.user.id).catch(() => null);
    return NextResponse.json(
      { error: "Impossible d'associer le compte propriétaire au restaurant." },
      { status: 500 }
    );
  }

  // Enregistre restaurant_id dans app_metadata (non modifiable par l'utilisateur)
  await admin.auth.admin
    .updateUserById(userRes.user.id, {
      app_metadata: { role: "owner", restaurant_id: resto.id },
    })
    .catch(() => null);

  // Crée 4 tables initiales prêtes à l'emploi
  await admin.from("restaurant_tables").insert(
    [1, 2, 3, 4].map((num) => ({
      restaurant_id: resto.id,
      table_number: num,
      label: `Table ${num}`,
      zone: "Salle",
      capacity: 4,
    }))
  );

  // Crée les catégories de démarrage pour un onboarding instantané
  await admin.from("menu_categories").insert([
    { restaurant_id: resto.id, name: "Grillades & Braises", sort_order: 1 },
    { restaurant_id: resto.id, name: "Plats Ivoiriens", sort_order: 2 },
    { restaurant_id: resto.id, name: "Accompagnements", sort_order: 3 },
    { restaurant_id: resto.id, name: "Boissons", sort_order: 4 },
  ]);

  // Crée les 3 groupes de personnalisation de base (Piment, Retraits, Suppléments)
  const { data: createdGroups } = await admin
    .from("modifier_groups")
    .insert([
      {
        restaurant_id: resto.id,
        name: "Niveau de piment",
        type: "choice",
        is_required: false,
        min_select: 0,
        max_select: 1,
      },
      {
        restaurant_id: resto.id,
        name: "Retraits (Gratuit)",
        type: "removal",
        is_required: false,
        min_select: 0,
        max_select: 5,
      },
      {
        restaurant_id: resto.id,
        name: "Suppléments (Ajouts)",
        type: "addition",
        is_required: false,
        min_select: 0,
        max_select: 6,
      },
    ])
    .select("id, type");

  const choiceGroup = createdGroups?.find((g) => g.type === "choice");
  const removalGroup = createdGroups?.find((g) => g.type === "removal");
  const addGroup = createdGroups?.find((g) => g.type === "addition");

  const defaultOptions: Array<Record<string, unknown>> = [];
  if (choiceGroup) {
    defaultOptions.push(
      { restaurant_id: resto.id, group_id: choiceGroup.id, name: "Sans piment", price_delta_fcfa: 0, sort_order: 1 },
      { restaurant_id: resto.id, group_id: choiceGroup.id, name: "Peu de piment", price_delta_fcfa: 0, sort_order: 2 },
      { restaurant_id: resto.id, group_id: choiceGroup.id, name: "Plus de piment", price_delta_fcfa: 0, sort_order: 3 }
    );
  }
  if (removalGroup) {
    defaultOptions.push(
      { restaurant_id: resto.id, group_id: removalGroup.id, name: "Sans oignon", price_delta_fcfa: 0, sort_order: 1 },
      { restaurant_id: resto.id, group_id: removalGroup.id, name: "Sans tomate", price_delta_fcfa: 0, sort_order: 2 },
      { restaurant_id: resto.id, group_id: removalGroup.id, name: "Sans cube Maggi", price_delta_fcfa: 0, sort_order: 3 }
    );
  }
  if (addGroup) {
    defaultOptions.push(
      { restaurant_id: resto.id, group_id: addGroup.id, name: "Alloco extra", price_delta_fcfa: 1000, sort_order: 1 },
      { restaurant_id: resto.id, group_id: addGroup.id, name: "Portion d'attiéké extra", price_delta_fcfa: 500, sort_order: 2 },
      { restaurant_id: resto.id, group_id: addGroup.id, name: "Œuf dur / sauté", price_delta_fcfa: 300, sort_order: 3 }
    );
  }
  if (defaultOptions.length > 0) {
    await admin.from("modifier_options").insert(defaultOptions);
  }

  return NextResponse.json(
    { restaurant: resto, userId: userRes.user.id },
    { status: 201 }
  );
}
