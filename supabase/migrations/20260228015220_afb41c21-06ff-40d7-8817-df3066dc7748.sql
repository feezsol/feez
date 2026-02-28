
-- Wallet scan jobs and results
CREATE TABLE public.wallet_scans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scanning', 'completed', 'failed')),
  progress INTEGER NOT NULL DEFAULT 0,
  total_signatures INTEGER NOT NULL DEFAULT 0,
  processed_signatures INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  last_scanned_slot BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE(wallet)
);

-- Wallet fee totals (cached results)
CREATE TABLE public.wallet_fee_totals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet TEXT NOT NULL UNIQUE,
  total_tx INTEGER NOT NULL DEFAULT 0,
  total_trading_tx INTEGER NOT NULL DEFAULT 0,
  total_fees_sol NUMERIC(20,9) NOT NULL DEFAULT 0,
  total_trading_fees_sol NUMERIC(20,9) NOT NULL DEFAULT 0,
  total_priority_fees_sol NUMERIC(20,9) NOT NULL DEFAULT 0,
  total_failed_fees_sol NUMERIC(20,9) NOT NULL DEFAULT 0,
  total_successful_fees_sol NUMERIC(20,9) NOT NULL DEFAULT 0,
  most_used_program TEXT,
  peak_fee_sol NUMERIC(20,9) NOT NULL DEFAULT 0,
  program_breakdown JSONB DEFAULT '{}',
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.wallet_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_fee_totals ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Anyone can read wallet scans" ON public.wallet_scans FOR SELECT USING (true);
CREATE POLICY "Anyone can read wallet fee totals" ON public.wallet_fee_totals FOR SELECT USING (true);

-- Service role insert/update (edge functions use service role)
CREATE POLICY "Service can insert wallet scans" ON public.wallet_scans FOR INSERT WITH CHECK (true);
CREATE POLICY "Service can update wallet scans" ON public.wallet_scans FOR UPDATE USING (true);
CREATE POLICY "Service can insert fee totals" ON public.wallet_fee_totals FOR INSERT WITH CHECK (true);
CREATE POLICY "Service can update fee totals" ON public.wallet_fee_totals FOR UPDATE USING (true);

-- Enable realtime for progress tracking
ALTER PUBLICATION supabase_realtime ADD TABLE public.wallet_scans;
