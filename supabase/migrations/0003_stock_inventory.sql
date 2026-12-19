-- ============================================================================
-- 0003_stock_inventory.sql
-- Stock, Recettes, Mouvements immuables, Inventaire du soir & Rapports Anti-Fraude
-- ============================================================================

-- 1. Articles de stock
CREATE TABLE IF NOT EXISTS public.stock_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('unit', 'portion', 'kg', 'g', 'l', 'cl')),
  current_qty NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (current_qty >= 0),
  opening_qty NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (opening_qty >= 0),
  alert_threshold NUMERIC(12, 3) NOT NULL DEFAULT 5 CHECK (alert_threshold >= 0),
  unit_cost_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_fcfa >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_items_restaurant_id ON public.stock_items(restaurant_id);

-- 2. Recettes (lien Plat ou Supplément -> Article stock)
CREATE TABLE IF NOT EXISTS public.recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE CASCADE,
  modifier_option_id UUID REFERENCES public.modifier_options(id) ON DELETE CASCADE,
  stock_item_id UUID NOT NULL REFERENCES public.stock_items(id) ON DELETE CASCADE,
  qty_required NUMERIC(12, 3) NOT NULL CHECK (qty_required > 0),
  CONSTRAINT chk_recipe_target CHECK (
    (menu_item_id IS NOT NULL AND modifier_option_id IS NULL)
    OR (menu_item_id IS NULL AND modifier_option_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_restaurant_id ON public.recipe_ingredients(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_menu_item ON public.recipe_ingredients(menu_item_id);

-- 3. Mouvements de stock (grand livre immuable)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  stock_item_id UUID NOT NULL REFERENCES public.stock_items(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('sale_deduction', 'restock', 'waste', 'inventory_adjustment', 'cancel_restore')),
  qty_delta NUMERIC(12, 3) NOT NULL,
  qty_after NUMERIC(12, 3) NOT NULL,
  unit_cost_fcfa INTEGER,
  order_id UUID REFERENCES public.orders(id) ON DELETE RESTRICT,
  note TEXT,
  created_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_restaurant_id ON public.stock_movements(restaurant_id, created_at DESC);

-- 4. Inventaires du soir
CREATE TABLE IF NOT EXISTS public.daily_inventories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  inventory_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'closed' CHECK (status IN ('draft', 'closed')),
  total_variance_fcfa INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, inventory_date)
);

CREATE TABLE IF NOT EXISTS public.inventory_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  inventory_id UUID NOT NULL REFERENCES public.daily_inventories(id) ON DELETE CASCADE,
  stock_item_id UUID NOT NULL REFERENCES public.stock_items(id) ON DELETE RESTRICT,
  theoretical_qty NUMERIC(12, 3) NOT NULL,
  actual_qty NUMERIC(12, 3) NOT NULL,
  variance_qty NUMERIC(12, 3) NOT NULL,
  variance_value_fcfa INTEGER NOT NULL DEFAULT 0,
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_inventory_lines_restaurant_id ON public.inventory_lines(restaurant_id);

-- 5. Rapports anti-fraude du soir
CREATE TABLE IF NOT EXISTS public.daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_sales_fcfa INTEGER NOT NULL DEFAULT 0,
  total_collected_fcfa INTEGER NOT NULL DEFAULT 0,
  breakdown_by_method JSONB NOT NULL DEFAULT '{}'::jsonb,
  unpaid_bills_count INTEGER NOT NULL DEFAULT 0,
  unpaid_bills_fcfa INTEGER NOT NULL DEFAULT 0,
  cancelled_orders_count INTEGER NOT NULL DEFAULT 0,
  cancelled_orders_fcfa INTEGER NOT NULL DEFAULT 0,
  stock_variance_fcfa INTEGER NOT NULL DEFAULT 0,
  fraud_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  generated_by UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, report_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_reports_restaurant_id ON public.daily_reports(restaurant_id, report_date DESC);
