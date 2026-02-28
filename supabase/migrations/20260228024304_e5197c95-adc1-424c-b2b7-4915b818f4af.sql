
-- Add range column to wallet_scans
ALTER TABLE public.wallet_scans ADD COLUMN IF NOT EXISTS scan_range text NOT NULL DEFAULT '30d';

-- Drop existing unique constraint on wallet if any, add composite unique
DO $$ BEGIN
  -- Try dropping old unique index
  DROP INDEX IF EXISTS wallet_scans_wallet_key;
  DROP INDEX IF EXISTS wallet_scans_wallet_idx;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS wallet_scans_wallet_range_idx ON public.wallet_scans (wallet, scan_range);

-- Add range column to wallet_fee_totals  
ALTER TABLE public.wallet_fee_totals ADD COLUMN IF NOT EXISTS scan_range text NOT NULL DEFAULT '30d';

-- Drop existing unique constraint on wallet if any, add composite unique
DO $$ BEGIN
  DROP INDEX IF EXISTS wallet_fee_totals_wallet_key;
  DROP INDEX IF EXISTS wallet_fee_totals_wallet_idx;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS wallet_fee_totals_wallet_range_idx ON public.wallet_fee_totals (wallet, scan_range);
