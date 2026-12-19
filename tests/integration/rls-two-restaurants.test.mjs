/**
 * Test d'intégration RLS réel avec 2 faux restaurants sur Supabase :
 * - Restaurant A : Maquis Chez Tantie Awa
 * - Restaurant B : Le Grill du Plateau
 *
 * Exécution :
 *   NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run test:rls
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.log(
    "⏭️  Variables Supabase absentes : test RLS live ignoré (configurez .env.local puis lancez `npm run test:rls`)."
  );
  process.exit(0);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function run() {
  const suffix = Date.now().toString(36);
  const emailA = `owner.awa.${suffix}@test-inovresto.ci`;
  const emailB = `owner.plateau.${suffix}@test-inovresto.ci`;
  const password = "TestPassword2026!";

  console.log("1. Création de 2 utilisateurs et 2 restaurants isolés...");
  const { data: uA, error: eA } = await admin.auth.admin.createUser({
    email: emailA,
    password,
    email_confirm: true,
  });
  const { data: uB, error: eB } = await admin.auth.admin.createUser({
    email: emailB,
    password,
    email_confirm: true,
  });
  assert.ifError(eA);
  assert.ifError(eB);

  const { data: rA } = await admin
    .from("restaurants")
    .insert({
      slug: `tantie-awa-${suffix}`,
      name: "Maquis Chez Tantie Awa",
      payment_mode: "postpaid",
    })
    .select("*")
    .single();
  const { data: rB } = await admin
    .from("restaurants")
    .insert({
      slug: `grill-plateau-${suffix}`,
      name: "Le Grill du Plateau",
      payment_mode: "prepaid",
    })
    .select("*")
    .single();

  await admin.from("staff_members").insert([
    {
      restaurant_id: rA.id,
      user_id: uA.user.id,
      first_name: "Awa",
      last_name: "Koné",
      email: emailA,
      role: "owner",
    },
    {
      restaurant_id: rB.id,
      user_id: uB.user.id,
      first_name: "Marc",
      last_name: "Kouadio",
      email: emailB,
      role: "owner",
    },
  ]);

  const { data: tblA } = await admin
    .from("restaurant_tables")
    .insert({
      restaurant_id: rA.id,
      table_number: 7,
      label: "Table 7",
      zone: "Terrasse",
    })
    .select("*")
    .single();

  const { data: billA } = await admin
    .from("bills")
    .insert({
      restaurant_id: rA.id,
      table_id: tblA.id,
      total_fcfa: 15000,
    })
    .select("*")
    .single();

  const { data: orderA } = await admin
    .from("orders")
    .insert({
      restaurant_id: rA.id,
      bill_id: billA.id,
      table_id: tblA.id,
      order_number: "#001",
      subtotal_fcfa: 15000,
    })
    .select("*")
    .single();

  // Connexion en tant que Resto A et Resto B avec la clé ANON (RLS actif !)
  const clientA = createClient(url, anonKey);
  const clientB = createClient(url, anonKey);
  await clientA.auth.signInWithPassword({ email: emailA, password });
  await clientB.auth.signInWithPassword({ email: emailB, password });

  console.log("2. Vérification que Resto A voit ses propres données...");
  const { data: ordersSeenByA } = await clientA.from("orders").select("*");
  assert.equal(ordersSeenByA.length, 1);
  assert.equal(ordersSeenByA[0].id, orderA.id);

  console.log("3. Vérification que Resto B ne voit AUCUNE donnée de Resto A...");
  const { data: ordersSeenByB } = await clientB.from("orders").select("*");
  const { data: billsSeenByB } = await clientB.from("bills").select("*");
  const { data: tablesSeenByB } = await clientB
    .from("restaurant_tables")
    .select("*");
  assert.equal(ordersSeenByB.length, 0, "FUITE RLS : Resto B voit des commandes de A !");
  assert.equal(billsSeenByB.length, 0, "FUITE RLS : Resto B voit des additions de A !");
  assert.equal(tablesSeenByB.length, 0, "FUITE RLS : Resto B voit des tables de A !");

  console.log("4. Vérification que Resto A ne peut PAS supprimer sa propre commande (anti-fraude)...");
  await clientA.from("orders").delete().eq("id", orderA.id);
  const { data: stillExists } = await clientA
    .from("orders")
    .select("id")
    .eq("id", orderA.id);
  assert.equal(
    stillExists.length,
    1,
    "FAILLE ANTI-FRAUDE : une commande a pu être supprimée !"
  );

  console.log("5. Vérification qu'un client anon ne peut pas lire orders directement...");
  const anonClient = createClient(url, anonKey);
  const { data: anonOrders } = await anonClient.from("orders").select("*");
  assert.equal(anonOrders?.length ?? 0, 0, "FUITE ANON sur public.orders !");

  console.log("✅ SUCCÈS : Isolation RLS multi-restaurants & anti-suppression 100 % vérifiées !");
}

run().catch((err) => {
  console.error("❌ Échec du test d'isolation RLS :", err);
  process.exit(1);
});
