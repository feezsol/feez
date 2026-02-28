
-- Drop old wallet-only unique constraints
ALTER TABLE public.wallet_scans DROP CONSTRAINT IF EXISTS wallet_scans_wallet_key;
ALTER TABLE public.wallet_fee_totals DROP CONSTRAINT IF EXISTS wallet_fee_totals_wallet_key;
