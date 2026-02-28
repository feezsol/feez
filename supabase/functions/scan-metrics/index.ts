import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get metrics from last 24 hours
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: metrics } = await sb
      .from("scan_metrics")
      .select("*")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(200);

    if (!metrics || metrics.length === 0) {
      return new Response(JSON.stringify({
        avg_scan_time_ms: 0,
        avg_rpc_calls: 0,
        cache_hit_rate: 0,
        total_scans: 0,
        active_scans: 0,
        recent: [],
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const nonCached = metrics.filter(m => !m.cache_hit);
    const cached = metrics.filter(m => m.cache_hit);

    const avgScanTime = nonCached.length > 0
      ? Math.round(nonCached.reduce((s, m) => s + m.total_time_ms, 0) / nonCached.length)
      : 0;

    const avgRpcCalls = nonCached.length > 0
      ? Math.round(nonCached.reduce((s, m) => s + m.rpc_calls, 0) / nonCached.length)
      : 0;

    const cacheHitRate = metrics.length > 0
      ? Math.round((cached.length / metrics.length) * 100)
      : 0;

    // Active scans
    const { count: activeScans } = await sb
      .from("wallet_scans")
      .select("id", { count: "exact", head: true })
      .eq("status", "scanning");

    return new Response(JSON.stringify({
      avg_scan_time_ms: avgScanTime,
      avg_rpc_calls: avgRpcCalls,
      cache_hit_rate: cacheHitRate,
      total_scans: metrics.length,
      active_scans: activeScans || 0,
      incremental_rate: nonCached.length > 0
        ? Math.round((nonCached.filter(m => m.incremental).length / nonCached.length) * 100)
        : 0,
      recent: metrics.slice(0, 10).map(m => ({
        wallet: m.wallet.slice(0, 8) + "...",
        range: m.scan_range,
        time_ms: m.total_time_ms,
        rpc_calls: m.rpc_calls,
        txns: m.transactions_processed,
        cached: m.cache_hit,
        incremental: m.incremental,
      })),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
