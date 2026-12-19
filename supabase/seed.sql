-- ============================================================================
-- seed.sql : 2 restaurants distincts pour tester l'isolation RLS multi-tenant
-- Restaurant A : Maquis Chez Tantie Awa (Yopougon)
-- Restaurant B : Le Grill du Plateau (Plateau)
-- ============================================================================

INSERT INTO public.restaurants (id, slug, name, tagline, address, phone, payment_mode, subscription_plan, subscription_status)
VALUES
  (
    '11111111-1111-4111-8111-111111111111',
    'tantie-awa',
    'Maquis Chez Tantie Awa',
    'Poulet braisé, garba & ambiance Yopougon',
    'Yopougon Rue Princesse, Abidjan',
    '+225 07 11 11 11 11',
    'postpaid',
    'pro',
    'active'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'grill-plateau',
    'Le Grill du Plateau',
    'Fast-Grill & Déjeuners Express',
    'Avenue Chardy, Plateau, Abidjan',
    '+225 05 22 22 22 22',
    'prepaid',
    'pro',
    'active'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.restaurant_tables (restaurant_id, table_number, label, zone, capacity)
VALUES
  ('11111111-1111-4111-8111-111111111111', 1, 'Table 1', 'Terrasse', 4),
  ('11111111-1111-4111-8111-111111111111', 2, 'Table 2', 'Terrasse', 6),
  ('22222222-2222-4222-8222-222222222222', 1, 'Table 1', 'Salle climatisée', 4),
  ('22222222-2222-4222-8222-222222222222', 2, 'Table 2', 'Salle climatisée', 4)
ON CONFLICT DO NOTHING;
