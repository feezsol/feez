import { supabase } from "@/integrations/supabase/client";

export type ScanRange = "7d" | "30d" | "all";

export interface WalletFeeData {
  wallet: string;
  total_tx: number;
  total_trading_tx: number;
  total_fees_sol: number;
  total_trading_fees_sol: number;
  total_priority_fees_sol: number;
  total_failed_fees_sol: number;
  total_successful_fees_sol: number;
  most_used_program: string | null;
  peak_fee_sol: number;
  program_breakdown: Record<string, { count: number; fees: number }>;
  scanned_at: string;
  scan_range?: string;
}

export interface KolWallet {
  id: string;
  name: string;
  wallet: string;
  total_fees_sol: number;
  created_at: string;
}

export interface ScanProgress {
  id: string;
  wallet: string;
  status: string;
  progress: number;
  total_signatures: number;
  processed_signatures: number;
  error_message: string | null;
  scan_range?: string;
}

export interface ScanMetrics {
  avg_scan_time_ms: number;
  avg_rpc_calls: number;
  cache_hit_rate: number;
  total_scans: number;
  active_scans: number;
  incremental_rate: number;
  recent: Array<{
    wallet: string;
    range: string;
    time_ms: number;
    rpc_calls: number;
    txns: number;
    cached: boolean;
    incremental: boolean;
  }>;
}

export async function startWalletScan(
  wallet: string, force = false, range: ScanRange = "30d"
): Promise<{ status: string; data?: WalletFeeData; scan?: ScanProgress; message?: string }> {
  const res = await supabase.functions.invoke("scan-wallet", {
    body: { wallet, force, range },
  });

  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function getCachedScan(wallet: string, range: ScanRange = "30d"): Promise<WalletFeeData | null> {
  const { data } = await supabase
    .from("wallet_fee_totals")
    .select("*")
    .eq("wallet", wallet)
    .eq("scan_range", range)
    .maybeSingle();

  return data as unknown as WalletFeeData | null;
}

export function subscribeScanProgress(
  wallet: string, onUpdate: (scan: ScanProgress) => void, range: ScanRange = "30d"
) {
  const channel = supabase
    .channel(`scan-${wallet}-${range}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "wallet_scans", filter: `wallet=eq.${wallet}` },
      (payload) => {
        const scan = payload.new as ScanProgress;
        if (scan.scan_range === range) onUpdate(scan);
      }
    )
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

export async function getLeaderboard(): Promise<WalletFeeData[]> {
  const { data } = await supabase
    .from("wallet_fee_totals")
    .select("*")
    .order("total_fees_sol", { ascending: false })
    .limit(50);

  return (data || []) as unknown as WalletFeeData[];
}

export async function getKolWallets(): Promise<KolWallet[]> {
  const { data } = await supabase
    .from("kol_wallets")
    .select("*")
    .order("name", { ascending: true });

  return (data || []) as unknown as KolWallet[];
}

export async function getScanMetrics(): Promise<ScanMetrics | null> {
  const res = await supabase.functions.invoke("scan-metrics");
  if (res.error) return null;
  return res.data;
}
