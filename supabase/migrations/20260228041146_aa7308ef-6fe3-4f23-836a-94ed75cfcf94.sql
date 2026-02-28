
-- Create KOL wallets directory table
CREATE TABLE public.kol_wallets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  wallet TEXT NOT NULL UNIQUE,
  total_fees_sol NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.kol_wallets ENABLE ROW LEVEL SECURITY;

-- Anyone can read
CREATE POLICY "Anyone can read kol wallets"
ON public.kol_wallets FOR SELECT
USING (true);

-- Service can insert/update
CREATE POLICY "Service can insert kol wallets"
ON public.kol_wallets FOR INSERT
WITH CHECK (true);

CREATE POLICY "Service can update kol wallets"
ON public.kol_wallets FOR UPDATE
USING (true);
