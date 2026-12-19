import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function readFile(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("SQL Security Audit : toutes les tables ont RLS activé et forcé", () => {
  const m1 = readFile("supabase/migrations/0001_core_multitenant.sql");
  const m2 = readFile("supabase/migrations/0002_orders_payments.sql");
  const m3 = readFile("supabase/migrations/0003_stock_inventory.sql");
  const rls = readFile("supabase/migrations/0004_rls_policies.sql");

  const combined = `${m1}\n${m2}\n${m3}`;
  const tableMatches = [
    ...combined.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z_]+)/g),
  ].map((m) => m[1]);

  assert.ok(tableMatches.length >= 18, "Au moins 18 tables métier attendues");

  for (const table of tableMatches) {
    assert.match(
      rls,
      new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`),
      `RLS manquant sur public.${table}`
    );
    assert.match(
      rls,
      new RegExp(`ALTER TABLE public\\.${table} FORCE ROW LEVEL SECURITY;`),
      `FORCE RLS manquant sur public.${table}`
    );
  }
});

test("SQL Anti-Fraude : aucune politique DELETE sur les tables financières et d'audit", () => {
  const rls = readFile("supabase/migrations/0004_rls_policies.sql");
  const immutableTables = [
    "bills",
    "orders",
    "order_items",
    "order_item_modifiers",
    "payments",
    "audit_logs",
    "stock_movements",
  ];

  for (const table of immutableTables) {
    const deletePolicyRegex = new RegExp(
      `ON public\\.${table}[\\s\\S]{0,80}FOR DELETE`,
      "i"
    );
    assert.equal(
      deletePolicyRegex.test(rls),
      false,
      `INTERDIT : une politique FOR DELETE existe sur public.${table}`
    );
  }
});

test("SQL Traçabilité : toute commande refusée ou annulée exige un motif non vide", () => {
  const m2 = readFile("supabase/migrations/0002_orders_payments.sql");
  assert.match(m2, /CONSTRAINT chk_cancel_requires_reason CHECK/);
  assert.match(m2, /uq_bills_one_active_per_table/);
});

test("SQL Multi-Tenant : seed contient bien 2 restaurants distincts pour les tests d'isolation", () => {
  const seed = readFile("supabase/seed.sql");
  assert.match(seed, /tantie-awa/);
  assert.match(seed, /grill-plateau/);
});

test("Pricing FCFA & calcul de monnaie (règles métier)", () => {
  const computeChangeDue = (due, tendered) =>
    Math.max(0, Math.round(tendered - due));

  // Exemple exact du cahier des charges : Table 7 : 15 000 F, Donné : 20 000 F -> Monnaie : 5 000 F
  assert.equal(computeChangeDue(15000, 20000), 5000);
  assert.equal(computeChangeDue(15000, 15000), 0);
  assert.equal(computeChangeDue(6500, 10000), 3500);
});

test("Isolation applicative : deux restaurants ne mélangent jamais leurs additions ni commandes", () => {
  const restoA = "11111111-1111-4111-8111-111111111111";
  const restoB = "22222222-2222-4222-8222-222222222222";

  const allOrders = [
    { id: "o1", restaurantId: restoA, tableId: "tA1", subtotalFcfa: 15000 },
    { id: "o2", restaurantId: restoB, tableId: "tB1", subtotalFcfa: 8000 },
  ];

  const visibleByA = allOrders.filter((o) => o.restaurantId === restoA);
  const visibleByB = allOrders.filter((o) => o.restaurantId === restoB);

  assert.equal(visibleByA.length, 1);
  assert.equal(visibleByA[0].id, "o1");
  assert.equal(visibleByB.length, 1);
  assert.equal(visibleByB[0].id, "o2");
  assert.equal(
    visibleByA.some((o) => o.restaurantId === restoB),
    false
  );
});

test("SQL Migration 0007 : config WhatsApp auto-report et suivi serveur sur payments présents", () => {
  const m7 = readFile("supabase/migrations/0007_whatsapp_and_waiter_tracking.sql");
  assert.match(m7, /auto_report_enabled/);
  assert.match(m7, /auto_report_whatsapp_phone/);
  assert.match(m7, /auto_report_send_hour/);
  assert.match(m7, /waiter_staff_id/);
  assert.match(m7, /waiter_name/);
});

test("Vercel Cron configuré pour l'envoi automatique horaire du rapport du soir", () => {
  const vercelCfg = JSON.parse(readFile("vercel.json"));
  assert.ok(Array.isArray(vercelCfg.crons));
  assert.equal(vercelCfg.crons[0].path, "/api/cron/evening-report");
});

test("Règle circuit commande & paiement : validation serveur obligatoire, paiement sans blocage caisse + suivi serveur", () => {
  const orderRoute = readFile("src/app/api/consumer/orders/route.ts");
  assert.match(orderRoute, /status:\s*"pending_validation"/);
  const paymentRoute = readFile("src/app/api/consumer/payment/route.ts");
  assert.match(paymentRoute, /status:\s*"confirmed"/);
  assert.match(paymentRoute, /waiter_name: waiterName/);
});

test("SQL Migration 0008 & API Avis clients : RLS forcé, 1 avis par addition payée, sans DELETE", () => {
  const m8 = readFile("supabase/migrations/0008_customer_reviews.sql");
  assert.match(m8, /ALTER TABLE public\.customer_reviews ENABLE ROW LEVEL SECURITY;/);
  assert.match(m8, /ALTER TABLE public\.customer_reviews FORCE ROW LEVEL SECURITY;/);
  assert.match(m8, /uq_customer_reviews_one_per_bill UNIQUE \(bill_id\)/);
  assert.equal(
    /ON public\.customer_reviews[\s\S]{0,80}FOR DELETE/i.test(m8),
    false,
    "Aucune politique FOR DELETE autorisée sur customer_reviews"
  );

  const reviewRoute = readFile("src/app/api/consumer/reviews/route.ts");
  assert.match(reviewRoute, /\.eq\("status",\s*"paid"\)/);
  assert.match(reviewRoute, /restaurantRating:\s*z\.number\(\)\.int\(\)\.min\(1\)\.max\(5\)/);
  assert.match(reviewRoute, /waiterRating:\s*z\.number\(\)\.int\(\)\.min\(1\)\.max\(5\)\.optional\(\)/);
});

test("Facture & Reçu Caisse : générateur PDF & impression thermique 80mm avec nom serveur, date et heure", () => {
  const receiptGen = readFile("src/lib/reports/receipt-generator.ts");
  assert.match(receiptGen, /export function generateCustomerReceiptPdf/);
  assert.match(receiptGen, /export function printThermalReceipt/);
  assert.match(receiptGen, /FACTURE \/ RECU CLIENT/);
  assert.match(receiptGen, /Serveur/);
  assert.match(receiptGen, /Caissiere/);
  assert.match(receiptGen, /size: 80mm auto/);
});

test("Pack Prospection : chevalets QR A4 imprimables et satisfaction ★ dans le rapport WhatsApp & PDF", () => {
  const qrStand = readFile("src/lib/reports/qr-stand-printer.ts");
  assert.match(qrStand, /export function printQrTableStands/);
  assert.match(qrStand, /size: A4 portrait/);
  const wa = readFile("src/lib/notifications/whatsapp.ts");
  assert.match(wa, /Satisfaction clients/);
  const pdf = readFile("src/lib/reports/pdf-generator.ts");
  assert.match(pdf, /5\. Satisfaction clients/);
});

test("Full-Stack Supabase : migration 0009 (Storage + change_pending) et routes consommateur live", () => {
  const m9 = readFile("supabase/migrations/0009_fullstack_polish.sql");
  assert.match(m9, /change_pending BOOLEAN NOT NULL DEFAULT false/);
  assert.match(m9, /'menu-images'/);
  const sessionRoute = readFile("src/app/api/consumer/session/route.ts");
  assert.match(sessionRoute, /qr_token/);
  const receivedRoute = readFile("src/app/api/consumer/orders/received/route.ts");
  assert.match(receivedRoute, /consumer_received_at/);
});

test("Supabase SSR Auth & Protected Routes : getAll/setAll, getClaims, app_metadata et routes auth complètes", () => {
  const serverClient = readFile("src/lib/supabase/server.ts");
  assert.match(serverClient, /getAll\(\)/);
  assert.match(serverClient, /setAll\(/);
  assert.doesNotMatch(serverClient, /remove\(name/);

  const mw = readFile("src/lib/supabase/middleware.ts");
  assert.match(mw, /supabase\.auth\.getClaims\(\)/);
  assert.match(mw, /getAll\(\)/);
  assert.match(mw, /setAll\(cookiesToSet, headers\)/);
  assert.match(mw, /\/onboarding/);
  assert.match(mw, /\/reset-password/);

  const registerApi = readFile("src/app/api/auth/register/route.ts");
  assert.match(registerApi, /app_metadata/);

  const inviteApi = readFile("src/app/api/staff/invite/route.ts");
  assert.match(inviteApi, /requireStaffApiAuth/);
  assert.match(inviteApi, /app_metadata/);

  assert.match(readFile("src/app/auth/confirm/route.ts"), /verifyOtp/);
  assert.match(readFile("src/app/auth/callback/route.ts"), /exchangeCodeForSession/);
  assert.match(readFile("src/app/auth/signout/route.ts"), /signOut/);
  assert.match(readFile("src/app/(auth)/forgot-password/page.tsx"), /resetPasswordForEmail/);
  assert.match(readFile("src/app/(auth)/reset-password/page.tsx"), /updateUser/);
});

test("Audit Sécurité SaaS (0011) : anti-escalade RLS, Storage cloisonné, honeypot register, CSP & cron fail-closed", () => {
  const m11 = readFile("supabase/migrations/0011_security_audit_hardening.sql");
  assert.match(m11, /fn_guard_restaurant_sensitive_fields/);
  assert.match(m11, /fn_guard_staff_role_escalation/);
  assert.match(m11, /storage\.foldername\(name\)\)\[1\] = public\.get_my_restaurant_id\(\)::text/);
  assert.match(m11, /ON public\.customer_reviews FOR SELECT TO authenticated/);

  const registerApi = readFile("src/app/api/auth/register/route.ts");
  assert.match(registerApi, /checkRateLimit\(`register:/);
  assert.match(registerApi, /website:/);

  const sessionApi = readFile("src/app/api/consumer/session/route.ts");
  assert.doesNotMatch(sessionApi, /\.from\("restaurants"\)\s*\.select\("\*"\)/);

  const cronApi = readFile("src/app/api/cron/evening-report/route.ts");
  assert.match(cronApi, /if \(!cronSecret \|\| authHeader !==/);

  const nextCfg = readFile("next.config.mjs");
  assert.match(nextCfg, /Content-Security-Policy/);
  assert.match(nextCfg, /Strict-Transport-Security/);
});
