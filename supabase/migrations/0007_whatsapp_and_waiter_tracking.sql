-- ============================================================================
-- 0007_whatsapp_and_waiter_tracking.sql
-- 1. Rapport automatique du soir via WhatsApp (document PDF + lien direct)
-- 2. Traçabilité du nom du serveur sur chaque encaissement (payments)
-- ============================================================================

ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS auto_report_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS auto_report_whatsapp_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS auto_report_send_hour INTEGER NOT NULL DEFAULT 23
    CHECK (auto_report_send_hour >= 0 AND auto_report_send_hour <= 23),
  ADD COLUMN IF NOT EXISTS auto_report_window_start TEXT NOT NULL DEFAULT '06:00',
  ADD COLUMN IF NOT EXISTS auto_report_window_end TEXT NOT NULL DEFAULT '23:00',
  ADD COLUMN IF NOT EXISTS last_auto_report_sent_at TIMESTAMPTZ;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS waiter_staff_id UUID REFERENCES public.staff_members(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS waiter_name TEXT;

CREATE INDEX IF NOT EXISTS idx_payments_waiter_staff_id ON public.payments(restaurant_id, waiter_staff_id);
