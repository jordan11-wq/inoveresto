-- ============================================================================
-- 0004_rls_policies.sql
-- Cloisonnement multi-restaurants ABSOLU via Row Level Security (RLS)
-- Aucune fuite entre restaurants, aucun DELETE sur les tables financières/audit
-- ============================================================================

-- Fonctions helper SECURITY DEFINER (évite la récursion RLS sur staff_members)
CREATE OR REPLACE FUNCTION public.get_my_restaurant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT restaurant_id
  FROM public.staff_members
  WHERE user_id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.staff_members
  WHERE user_id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_staff_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.staff_members
  WHERE user_id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

-- Activation & Forçage RLS sur 100 % des tables
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants FORCE ROW LEVEL SECURITY;

ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members FORCE ROW LEVEL SECURITY;

ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables FORCE ROW LEVEL SECURITY;

ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories FORCE ROW LEVEL SECURITY;

ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items FORCE ROW LEVEL SECURITY;

ALTER TABLE public.modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_groups FORCE ROW LEVEL SECURITY;

ALTER TABLE public.modifier_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_options FORCE ROW LEVEL SECURITY;

ALTER TABLE public.menu_item_modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_modifier_groups FORCE ROW LEVEL SECURITY;

ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills FORCE ROW LEVEL SECURITY;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_modifiers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_items FORCE ROW LEVEL SECURITY;

ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients FORCE ROW LEVEL SECURITY;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements FORCE ROW LEVEL SECURITY;

ALTER TABLE public.daily_inventories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_inventories FORCE ROW LEVEL SECURITY;

ALTER TABLE public.inventory_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_lines FORCE ROW LEVEL SECURITY;

ALTER TABLE public.daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reports FORCE ROW LEVEL SECURITY;

-- ============================================================================
-- Politiques par table (strictement scopées par public.get_my_restaurant_id())
-- ============================================================================

-- 1. RESTAURANTS
CREATE POLICY "staff_select_own_restaurant" ON public.restaurants
  FOR SELECT TO authenticated
  USING (id = public.get_my_restaurant_id());

CREATE POLICY "manager_update_own_restaurant" ON public.restaurants
  FOR UPDATE TO authenticated
  USING (id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

-- 2. STAFF_MEMBERS
CREATE POLICY "staff_select_same_restaurant" ON public.staff_members
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_manage_staff_insert" ON public.staff_members
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_manage_staff_update" ON public.staff_members
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

-- 3. RESTAURANT_TABLES
CREATE POLICY "staff_select_tables" ON public.restaurant_tables
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_insert_tables" ON public.restaurant_tables
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_update_tables" ON public.restaurant_tables
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

-- 4. MENU_CATEGORIES
CREATE POLICY "staff_select_categories" ON public.menu_categories
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_write_categories" ON public.menu_categories
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_update_categories" ON public.menu_categories
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

-- 5. MENU_ITEMS (La cuisine peut aussi marquer un plat épuisé / disponible)
CREATE POLICY "staff_select_menu_items" ON public.menu_items
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_insert_menu_items" ON public.menu_items
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_or_kitchen_update_menu_items" ON public.menu_items
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'kitchen'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'kitchen'));

-- 6. MODIFIER_GROUPS & MODIFIER_OPTIONS & MENU_ITEM_MODIFIER_GROUPS
CREATE POLICY "staff_select_modifier_groups" ON public.modifier_groups
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_write_modifier_groups" ON public.modifier_groups
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_update_modifier_groups" ON public.modifier_groups
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "staff_select_modifier_options" ON public.modifier_options
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_write_modifier_options" ON public.modifier_options
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_update_modifier_options" ON public.modifier_options
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "staff_select_mimg" ON public.menu_item_modifier_groups
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "manager_write_mimg" ON public.menu_item_modifier_groups
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_delete_mimg" ON public.menu_item_modifier_groups
  FOR DELETE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

-- 7. BILLS (AUCUN DELETE AUTORISÉ)
CREATE POLICY "staff_select_bills" ON public.bills
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "waiter_manager_insert_bills" ON public.bills
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'waiter', 'cashier'));

CREATE POLICY "staff_update_bills" ON public.bills
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'waiter', 'cashier'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'waiter', 'cashier'));

-- 8. ORDERS, ORDER_ITEMS, ORDER_ITEM_MODIFIERS (AUCUN DELETE AUTORISÉ)
CREATE POLICY "staff_select_orders" ON public.orders
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "waiter_manager_insert_orders" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'waiter'));

CREATE POLICY "staff_update_orders" ON public.orders
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id())
  WITH CHECK (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "staff_select_order_items" ON public.order_items
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "waiter_manager_insert_order_items" ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'waiter'));

CREATE POLICY "staff_select_oim" ON public.order_item_modifiers
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());

CREATE POLICY "waiter_manager_insert_oim" ON public.order_item_modifiers
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'waiter'));

-- 9. PAYMENTS (Seuls Caisse / Gérant / Propriétaire peuvent confirmer ou créer manuellement ; AUCUN DELETE)
CREATE POLICY "staff_select_payments" ON public.payments
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier', 'waiter'));

CREATE POLICY "cashier_manager_insert_payments" ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'));

CREATE POLICY "cashier_manager_update_payments" ON public.payments
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'));

-- 10. AUDIT_LOGS (APPEND-ONLY : SELECT gérant/owner uniquement, AUCUN UPDATE NI DELETE)
CREATE POLICY "manager_select_audit_logs" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "staff_insert_audit_logs" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id());

-- 11. STOCK, RECETTES, MOUVEMENTS, INVENTAIRES, RAPPORTS
CREATE POLICY "staff_select_stock_items" ON public.stock_items
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'kitchen', 'cashier'));

CREATE POLICY "manager_write_stock_items" ON public.stock_items
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_update_stock_items" ON public.stock_items
  FOR UPDATE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'))
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_select_recipes" ON public.recipe_ingredients
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'kitchen'));

CREATE POLICY "manager_insert_recipes" ON public.recipe_ingredients
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_delete_recipes" ON public.recipe_ingredients
  FOR DELETE TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

-- stock_movements : APPEND-ONLY (AUCUN UPDATE / DELETE)
CREATE POLICY "manager_select_stock_movements" ON public.stock_movements
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_insert_stock_movements" ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_all_daily_inventories" ON public.daily_inventories
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'));

CREATE POLICY "manager_insert_daily_inventories" ON public.daily_inventories
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'));

CREATE POLICY "manager_select_inventory_lines" ON public.inventory_lines
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'));

CREATE POLICY "manager_insert_inventory_lines" ON public.inventory_lines
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager', 'cashier'));

CREATE POLICY "manager_select_daily_reports" ON public.daily_reports
  FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));

CREATE POLICY "manager_insert_daily_reports" ON public.daily_reports
  FOR INSERT TO authenticated
  WITH CHECK (restaurant_id = public.get_my_restaurant_id() AND public.get_my_role() IN ('owner', 'manager'));
