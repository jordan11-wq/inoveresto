import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";

const querySchema = z.object({
  qrToken: z.string().uuid("Jeton QR invalide"),
});

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`menu:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Réessayez dans quelques secondes." },
      { status: 429 }
    );
  }

  const parsed = querySchema.safeParse({
    qrToken: req.nextUrl.searchParams.get("qrToken"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "QR code invalide." },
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

  const { data, error } = await admin.rpc("get_consumer_menu_by_qr", {
    p_qr_token: parsed.data.qrToken,
  });

  if (error || !data || data.error) {
    return NextResponse.json(
      { error: data?.error || "Table introuvable." },
      { status: 404 }
    );
  }

  return NextResponse.json(data, { status: 200 });
}
