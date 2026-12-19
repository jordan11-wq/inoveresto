-- ============================================================================
-- 0010_harden_security_definer_functions.sql
-- Durcissement des privilèges EXECUTE sur les fonctions SECURITY DEFINER
-- conformément aux recommandations de l'advisor sécurité Supabase.
-- ============================================================================

-- 1. Fonctions trigger & RPC serveur uniquement : aucun accès pour PUBLIC, anon ou authenticated
REVOKE ALL ON FUNCTION public.fn_deduct_stock_on_order_validated() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_consumer_menu_by_qr(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_consumer_menu_by_qr(UUID) TO service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rls_auto_enable'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- 2. Helpers RLS (filtrent strictement sur auth.uid() et is_active = true) :
--    interdit au rôle anon / PUBLIC, réservé uniquement à authenticated et service_role
REVOKE ALL ON FUNCTION public.get_my_restaurant_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_staff_id() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_my_restaurant_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_staff_id() TO authenticated, service_role;
