
-- Add last_signature to wallet_scans for incremental scanning
ALTER TABLE public.wallet_scans ADD COLUMN IF NOT EXISTS last_signature text;

-- Create scan_metrics table for performance monitoring
CREATE TABLE public.scan_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet text NOT NULL,
  scan_range text NOT NULL DEFAULT '30d',
  strategy text NOT NULL DEFAULT 'parallel',
  total_time_ms integer NOT NULL DEFAULT 0,
  rpc_calls integer NOT NULL DEFAULT 0,
  transactions_processed integer NOT NULL DEFAULT 0,
  cache_hit boolean NOT NULL DEFAULT false,
  incremental boolean NOT NULL DEFAULT false,
  new_transactions integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.scan_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read scan metrics"
  ON public.scan_metrics FOR SELECT USING (true);

CREATE POLICY "Service can insert scan metrics"
  ON public.scan_metrics FOR INSERT WITH CHECK (true);

-- Index for quick lookups
CREATE INDEX idx_scan_metrics_created ON public.scan_metrics (created_at DESC);
CREATE INDEX idx_scan_metrics_wallet ON public.scan_metrics (wallet, scan_range);

-- Index on wallet_scans for faster concurrency checks
CREATE INDEX IF NOT EXISTS idx_wallet_scans_status ON public.wallet_scans (status) WHERE status = 'scanning';

-- Add index on wallet_fee_totals for cache lookups
CREATE INDEX IF NOT EXISTS idx_wallet_fee_totals_lookup ON public.wallet_fee_totals (wallet, scan_range);
