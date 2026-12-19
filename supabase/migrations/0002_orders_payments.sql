-- ============================================================================
-- 0002_orders_payments.sql
-- Additions (bills), Commandes, Lignes, Paiements & Journal d'audit immuable
-- ============================================================================

-- 1. Additions (une seule addition ouverte à la fois par table)
CREATE TABLE IF NOT EXISTS public.bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  table_id UUID NOT NULL REFERENCES public.restaurant_tables(id) ON DELETE RESTRICT,
  session_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'payment_pending', 'paid', 'cancelled', 'unpaid_closed')),
  total_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (total_fcfa >= 0),
  paid_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (paid_fcfa >= 0),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  close_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_bills_restaurant_id ON public.bills(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_bills_table_status ON public.bills(table_id, status);

-- Garantit qu'une table n'a jamais deux additions ouvertes simultanément
CREATE UNIQUE INDEX IF NOT EXISTS uq_bills_one_active_per_table
  ON public.bills(table_id)
  WHERE status IN ('open', 'payment_pending');

-- 2. Commandes (Tickets) — AUCUNE SUPPRESSION PHYSIQUE AUTORISÉE
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE RESTRICT,
  table_id UUID NOT NULL REFERENCES public.restaurant_tables(id) ON DELETE RESTRICT,
  order_number TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'qr_consumer'
    CHECK (source IN ('qr_consumer', 'waiter_proxy')),
  status TEXT NOT NULL DEFAULT 'pending_validation'
    CHECK (status IN (
      'pending_validation',
      'awaiting_payment',
      'validated',
      'in_preparation',
      'ready',
      'on_the_way',
      'served',
      'refused',
      'cancelled'
    )),
  subtotal_fcfa INTEGER NOT NULL CHECK (subtotal_fcfa >= 0),
  consumer_note TEXT,
  created_by_staff_id UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  validated_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  validated_by_first_name TEXT,
  validated_at TIMESTAMPTZ,
  prepared_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  prep_started_at TIMESTAMPTZ,
  ready_at TIMESTAMPTZ,
  on_the_way_at TIMESTAMPTZ,
  served_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  served_by_first_name TEXT,
  served_at TIMESTAMPTZ,
  consumer_received_at TIMESTAMPTZ,
  cancelled_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  cancelled_by_name TEXT,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_cancel_requires_reason CHECK (
    status NOT IN ('refused', 'cancelled') OR (cancel_reason IS NOT NULL AND length(trim(cancel_reason)) > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_id ON public.orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_bill_id ON public.orders(bill_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(restaurant_id, status, created_at);

-- 3. Lignes de commande (snapshot prix & nom au moment de la commande)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE RESTRICT,
  item_name_snapshot TEXT NOT NULL,
  unit_price_fcfa INTEGER NOT NULL CHECK (unit_price_fcfa >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_fcfa INTEGER NOT NULL CHECK (line_total_fcfa >= 0),
  item_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_order_items_restaurant_id ON public.order_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- 4. Modificateurs choisis par ligne
CREATE TABLE IF NOT EXISTS public.order_item_modifiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  modifier_option_id UUID NOT NULL REFERENCES public.modifier_options(id) ON DELETE RESTRICT,
  modifier_name_snapshot TEXT NOT NULL,
  modifier_type_snapshot TEXT NOT NULL CHECK (modifier_type_snapshot IN ('addition', 'removal', 'choice')),
  price_delta_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (price_delta_fcfa >= 0)
);

CREATE INDEX IF NOT EXISTS idx_oim_restaurant_id ON public.order_item_modifiers(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_oim_order_item_id ON public.order_item_modifiers(order_item_id);

-- 5. Paiements (Wave, Orange Money, MTN MoMo, Moov Money, Espèces)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE RESTRICT,
  table_id UUID NOT NULL REFERENCES public.restaurant_tables(id) ON DELETE RESTRICT,
  method TEXT NOT NULL CHECK (method IN ('wave', 'orange_money', 'mtn_momo', 'moov_money', 'cash')),
  status TEXT NOT NULL DEFAULT 'declared' CHECK (status IN ('declared', 'confirmed', 'rejected')),
  amount_due_fcfa INTEGER NOT NULL CHECK (amount_due_fcfa > 0),
  amount_tendered_fcfa INTEGER CHECK (amount_tendered_fcfa IS NULL OR amount_tendered_fcfa >= amount_due_fcfa),
  change_due_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (change_due_fcfa >= 0),
  declared_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  confirmed_by_name TEXT,
  confirmed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  external_ref TEXT
);

CREATE INDEX IF NOT EXISTS idx_payments_restaurant_id ON public.payments(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(restaurant_id, status, declared_at);

-- 6. Journal d'audit immuable (append-only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  actor_staff_id UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_restaurant_id ON public.audit_logs(restaurant_id, created_at DESC);
