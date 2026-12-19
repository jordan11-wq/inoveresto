import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";

const reviewSchema = z.object({
  sessionToken: z.string().min(8),
  restaurantRating: z.number().int().min(1).max(5),
  waiterRating: z.number().int().min(1).max(5).optional(),
  serviceSpeedRating: z.number().int().min(1).max(5).optional(),
  ambianceRating: z.number().int().min(1).max(5).optional(),
  waiterTags: z.array(z.string().max(40)).max(6).optional().default([]),
  restaurantTags: z.array(z.string().max(40)).max(6).optional().default([]),
  comment: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`review:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données de notation invalides." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase non configuré (mode local actif)." },
      { status: 503 }
    );
  }

  // Seule une addition déjà réglée (status = "paid") peut être notée
  const { data: bill } = await admin
    .from("bills")
    .select("id, restaurant_id, table_id, status")
    .eq("session_token", parsed.data.sessionToken)
    .eq("status", "paid")
    .single();

  if (!bill) {
    return NextResponse.json(
      { error: "Addition introuvable ou non encore réglée." },
      { status: 404 }
    );
  }

  const { data: lastPayment } = await admin
    .from("payments")
    .select("waiter_staff_id, waiter_name")
    .eq("bill_id", bill.id)
    .eq("status", "confirmed")
    .order("confirmed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: review, error: insertErr } = await admin
    .from("customer_reviews")
    .insert({
      restaurant_id: bill.restaurant_id,
      bill_id: bill.id,
      table_id: bill.table_id,
      waiter_staff_id: lastPayment?.waiter_staff_id || null,
      waiter_name: lastPayment?.waiter_name || null,
      waiter_rating: parsed.data.waiterRating ?? null,
      waiter_tags: parsed.data.waiterTags,
      restaurant_rating: parsed.data.restaurantRating,
      service_speed_rating: parsed.data.serviceSpeedRating ?? null,
      ambiance_rating: parsed.data.ambianceRating ?? null,
      restaurant_tags: parsed.data.restaurantTags,
      comment: parsed.data.comment?.trim() || null,
    })
    .select("id, restaurant_rating, waiter_rating, waiter_name, created_at")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      return NextResponse.json(
        { error: "Vous avez déjà noté cette addition." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de votre avis." },
      { status: 500 }
    );
  }

  return NextResponse.json(review, { status: 201 });
}
