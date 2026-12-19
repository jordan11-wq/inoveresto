-- ============================================================================
-- 0008_customer_reviews.sql
-- Système de notation client post-paiement (Serveur & Restaurant)
-- Isolation multi-tenant stricte (RLS + FORCE RLS) et immuabilité (pas de DELETE)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  bill_id UUID NOT NULL REFERENCES public.bills(id) ON DELETE RESTRICT,
  table_id UUID NOT NULL REFERENCES public.restaurant_tables(id) ON DELETE RESTRICT,
  waiter_staff_id UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  waiter_name TEXT,
  waiter_rating INTEGER CHECK (waiter_rating IS NULL OR (waiter_rating >= 1 AND waiter_rating <= 5)),
  waiter_tags TEXT[] NOT NULL DEFAULT '{}',
  restaurant_rating INTEGER NOT NULL CHECK (restaurant_rating >= 1 AND restaurant_rating <= 5),
  service_speed_rating INTEGER CHECK (service_speed_rating IS NULL OR (service_speed_rating >= 1 AND service_speed_rating <= 5)),
  ambiance_rating INTEGER CHECK (ambiance_rating IS NULL OR (ambiance_rating >= 1 AND ambiance_rating <= 5)),
  restaurant_tags TEXT[] NOT NULL DEFAULT '{}',
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_customer_reviews_one_per_bill UNIQUE (bill_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_restaurant_created
  ON public.customer_reviews (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_waiter
  ON public.customer_reviews (restaurant_id, waiter_staff_id);

ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_reviews FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_reviews_select_staff ON public.customer_reviews;
CREATE POLICY customer_reviews_select_staff
  ON public.customer_reviews
  FOR SELECT
  USING (restaurant_id = public.get_my_restaurant_id());

-- Note : l'insertion par le consommateur passe par /api/consumer/reviews (service_role après vérification que la bill est payée).
-- Aucune politique FOR DELETE : les avis clients sont immuables pour garantir une évaluation sincère.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_reviews;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
