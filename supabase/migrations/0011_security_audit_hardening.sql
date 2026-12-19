-- ============================================================================
-- 0011_security_audit_hardening.sql
-- Corrections des points bloquants identifiés lors de l'audit de sécurité :
-- 1. Bloquer la modification des champs d'abonnement sur restaurants par authenticated
-- 2. Empêcher l'escalade de rôle manager -> owner et la désactivation d'un owner
-- 3. Cloisonner le bucket Storage menu-images par restaurant_id + rôle owner/manager
-- 4. Cibler TO authenticated sur customer_reviews_select_staff
-- ============================================================================

-- 1. Protection des colonnes sensibles de public.restaurants (abonnement / statut actif)
CREATE OR REPLACE FUNCTION public.fn_guard_restaurant_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'authenticated' THEN
    IF NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan
       OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
       OR NEW.subscription_price_fcfa IS DISTINCT FROM OLD.subscription_price_fcfa
       OR NEW.subscription_ends_at IS DISTINCT FROM OLD.subscription_ends_at
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.slug IS DISTINCT FROM OLD.slug THEN
      RAISE EXCEPTION 'Modification des champs d''abonnement ou de statut réservée au serveur.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_guard_restaurant_sensitive_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_restaurant_sensitive_fields ON public.restaurants;
CREATE TRIGGER trg_guard_restaurant_sensitive_fields
  BEFORE UPDATE ON public.restaurants
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_guard_restaurant_sensitive_fields();

-- 2. Protection anti-escalade de rôle sur public.staff_members
CREATE OR REPLACE FUNCTION public.fn_guard_staff_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
BEGIN
  IF current_setting('role', true) = 'authenticated' THEN
    -- Jamais autoriser le transfert d'un membre vers un autre restaurant ou user_id
    IF NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Modification de restaurant_id ou user_id interdite.'
        USING ERRCODE = '42501';
    END IF;

    v_caller_role := public.get_my_role();

    -- Seul un owner peut modifier un owner ou promouvoir quelqu'un au rôle owner
    IF v_caller_role <> 'owner' THEN
      IF OLD.role = 'owner' OR NEW.role = 'owner' THEN
        RAISE EXCEPTION 'Seul le propriétaire (owner) peut gérer le rôle owner.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_guard_staff_role_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_staff_role_escalation ON public.staff_members;
CREATE TRIGGER trg_guard_staff_role_escalation
  BEFORE UPDATE ON public.staff_members
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_guard_staff_role_escalation();

-- Restreindre aussi l'INSERT staff par un manager (ne peut pas créer un owner)
DROP POLICY IF EXISTS "manager_manage_staff_insert" ON public.staff_members;
CREATE POLICY "manager_manage_staff_insert"
  ON public.staff_members FOR INSERT TO authenticated
  WITH CHECK (
    restaurant_id = public.get_my_restaurant_id()
    AND (
      public.get_my_role() = 'owner'
      OR (public.get_my_role() = 'manager' AND role <> 'owner')
    )
  );

-- 3. Cloisonnement strict multi-restaurants du bucket Storage menu-images
DROP POLICY IF EXISTS "menu_images_staff_upload" ON storage.objects;
DROP POLICY IF EXISTS "menu_images_staff_update" ON storage.objects;
DROP POLICY IF EXISTS "menu_images_staff_delete" ON storage.objects;

CREATE POLICY "menu_images_staff_upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] = public.get_my_restaurant_id()::text
    AND public.get_my_role() IN ('owner', 'manager')
  );

CREATE POLICY "menu_images_staff_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] = public.get_my_restaurant_id()::text
    AND public.get_my_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] = public.get_my_restaurant_id()::text
    AND public.get_my_role() IN ('owner', 'manager')
  );

CREATE POLICY "menu_images_staff_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'menu-images'
    AND (storage.foldername(name))[1] = public.get_my_restaurant_id()::text
    AND public.get_my_role() IN ('owner', 'manager')
  );

-- 4. Cibler explicitement TO authenticated sur customer_reviews
DROP POLICY IF EXISTS "customer_reviews_select_staff" ON public.customer_reviews;
CREATE POLICY "customer_reviews_select_staff"
  ON public.customer_reviews FOR SELECT TO authenticated
  USING (restaurant_id = public.get_my_restaurant_id());
