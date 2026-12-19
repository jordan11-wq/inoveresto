-- ============================================================================
-- 0009_fullstack_polish.sql
-- 1. Suivi de la monnaie espèces à remettre au serveur (payments.change_pending)
-- 2. Ajout de bills et restaurant_tables à la publication Supabase Realtime
-- 3. Bucket Storage public "menu-images" pour l'upload de photos de plats
-- ============================================================================

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS change_pending BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.bills;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

-- Bucket Storage public pour les photos de plats du menu
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'menu-images',
  'menu-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS menu_images_public_read ON storage.objects;
CREATE POLICY menu_images_public_read
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS menu_images_staff_upload ON storage.objects;
CREATE POLICY menu_images_staff_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'menu-images');

DROP POLICY IF EXISTS menu_images_staff_update ON storage.objects;
CREATE POLICY menu_images_staff_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'menu-images');
