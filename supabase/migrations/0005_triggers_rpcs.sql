-- ============================================================================
-- 0005_triggers_rpcs.sql
-- Triggers métier (déduction stock auto, rupture auto) & RPCs consommateur sécurisées
-- ============================================================================

-- 1. Trigger : Déduction automatique du stock & retrait auto du menu lors de la validation d'une commande
CREATE OR REPLACE FUNCTION public.fn_deduct_stock_on_order_validated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
  v_rec RECORD;
  v_new_qty NUMERIC(12,3);
  v_dish RECORD;
BEGIN
  IF (OLD.status IS DISTINCT FROM 'validated' AND NEW.status = 'validated') THEN
    -- Déduction des recettes des plats
    FOR v_item IN
      SELECT oi.id, oi.menu_item_id, oi.item_name_snapshot, oi.quantity
      FROM public.order_items oi
      WHERE oi.order_id = NEW.id
    LOOP
      FOR v_rec IN
        SELECT ri.stock_item_id, ri.qty_required
        FROM public.recipe_ingredients ri
        WHERE ri.menu_item_id = v_item.menu_item_id
          AND ri.restaurant_id = NEW.restaurant_id
      LOOP
        UPDATE public.stock_items
        SET current_qty = GREATEST(0, current_qty - (v_rec.qty_required * v_item.quantity)),
            updated_at = now()
        WHERE id = v_rec.stock_item_id AND restaurant_id = NEW.restaurant_id
        RETURNING current_qty INTO v_new_qty;

        INSERT INTO public.stock_movements (
          restaurant_id, stock_item_id, type, qty_delta, qty_after, order_id, note, created_by
        ) VALUES (
          NEW.restaurant_id,
          v_rec.stock_item_id,
          'sale_deduction',
          -(v_rec.qty_required * v_item.quantity),
          COALESCE(v_new_qty, 0),
          NEW.id,
          'Déduction auto ' || NEW.order_number || ' (' || v_item.item_name_snapshot || ')',
          NEW.validated_by
        );
      END LOOP;

      -- Déduction des recettes des suppléments (ex: œuf, portion d'attiéké)
      FOR v_rec IN
        SELECT ri.stock_item_id, ri.qty_required, oim.modifier_name_snapshot
        FROM public.order_item_modifiers oim
        JOIN public.recipe_ingredients ri
          ON ri.modifier_option_id = oim.modifier_option_id
         AND ri.restaurant_id = NEW.restaurant_id
        WHERE oim.order_item_id = v_item.id
      LOOP
        UPDATE public.stock_items
        SET current_qty = GREATEST(0, current_qty - (v_rec.qty_required * v_item.quantity)),
            updated_at = now()
        WHERE id = v_rec.stock_item_id AND restaurant_id = NEW.restaurant_id
        RETURNING current_qty INTO v_new_qty;

        INSERT INTO public.stock_movements (
          restaurant_id, stock_item_id, type, qty_delta, qty_after, order_id, note, created_by
        ) VALUES (
          NEW.restaurant_id,
          v_rec.stock_item_id,
          'sale_deduction',
          -(v_rec.qty_required * v_item.quantity),
          COALESCE(v_new_qty, 0),
          NEW.id,
          'Supplément ' || v_rec.modifier_name_snapshot || ' (' || NEW.order_number || ')',
          NEW.validated_by
        );
      END LOOP;
    END LOOP;

    -- Retrait automatique des plats en rupture de stock
    FOR v_dish IN
      SELECT DISTINCT mi.id, mi.name
      FROM public.menu_items mi
      JOIN public.recipe_ingredients ri ON ri.menu_item_id = mi.id
      JOIN public.stock_items si ON si.id = ri.stock_item_id
      WHERE mi.restaurant_id = NEW.restaurant_id
        AND mi.is_available = true
        AND mi.auto_disable_on_out_of_stock = true
        AND si.current_qty < ri.qty_required
    LOOP
      UPDATE public.menu_items
      SET is_available = false,
          out_of_stock_reason = 'auto_stock',
          updated_at = now()
      WHERE id = v_dish.id;

      INSERT INTO public.audit_logs (
        restaurant_id, actor_name, actor_role, entity_type, entity_id, action, summary
      ) VALUES (
        NEW.restaurant_id,
        'Système Stock',
        'system',
        'menu_item',
        v_dish.id::text,
        'auto_out_of_stock',
        v_dish.name || ' retiré automatiquement du menu (rupture de stock)'
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_deduct_stock_on_order_validated ON public.orders;
CREATE TRIGGER trg_deduct_stock_on_order_validated
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_deduct_stock_on_order_validated();

-- 2. RPC Consommateur (anon) : Lecture sécurisée du menu actif via qr_token uniquement
CREATE OR REPLACE FUNCTION public.get_consumer_menu_by_qr(p_qr_token UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table RECORD;
  v_resto RECORD;
BEGIN
  SELECT * INTO v_table
  FROM public.restaurant_tables
  WHERE qr_token = p_qr_token AND is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Table ou QR code invalide');
  END IF;

  SELECT id, slug, name, tagline, logo_url, address, payment_mode
  INTO v_resto
  FROM public.restaurants
  WHERE id = v_table.restaurant_id AND is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Restaurant indisponible');
  END IF;

  RETURN jsonb_build_object(
    'restaurant', to_jsonb(v_resto),
    'table', jsonb_build_object(
      'id', v_table.id,
      'number', v_table.table_number,
      'label', v_table.label,
      'zone', v_table.zone
    ),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'sortOrder', c.sort_order) ORDER BY c.sort_order)
      FROM public.menu_categories c
      WHERE c.restaurant_id = v_resto.id AND c.is_active = true
    ), '[]'::jsonb),
    'menuItems', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', m.id,
        'categoryId', m.category_id,
        'name', m.name,
        'description', m.description,
        'priceFcfa', m.price_fcfa,
        'imageUrl', m.image_url,
        'prepMinutes', m.prep_minutes,
        'isAvailable', m.is_available
      ) ORDER BY m.sort_order)
      FROM public.menu_items m
      WHERE m.restaurant_id = v_resto.id
        AND m.is_available = true
        AND m.is_archived = false
    ), '[]'::jsonb)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_consumer_menu_by_qr(UUID) TO anon, authenticated;
