import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEX_PROGRAMS: Record<string, string> = {
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4": "jupiter",
  "JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcPX7a": "jupiter v4",
  "JUP2jxvXaqu7NQY1GmNF4m1vodw12LVXYxbFL2uN9hA": "jupiter v2",
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": "raydium",
  "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK": "raydium clmm",
  "routeUGWgWzqBWFcrCfv8tritsqukccJPu3q5GPP3xS": "raydium route",
  "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc": "orca",
  "LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo": "meteora",
  "Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB": "meteora dlmm",
  "srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX": "openbook",
  "opnb2LAfJYbRMAHHvqjCwQxanZn7ReEHp1k81EQMQvR": "openbook v2",
  "PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGqdXY": "phoenix",
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P": "pump.fun",
};

const LAMPORTS_PER_SOL = 1_000_000_000;
type ScanRange = "7d" | "30d" | "all";

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CONCURRENT_SCANS = 5;
const SIGS_PER_PAGE = 1000;
const PARALLEL_TX = 30;          // concurrent getTransaction calls
const CHAIN_DEADLINE_MS = 45_000;

// ─── Helpers ────────────────────────────────────────────────────────────────
function getRangeCutoff(range: ScanRange): number | null {
  const now = Math.floor(Date.now() / 1000);
  if (range === "7d") return now - 7 * 86400;
  if (range === "30d") return now - 30 * 86400;
  return null;
}

function ok(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function err(msg: string, status = 400) {
  return new Response(JSON.stringify({ error: msg }), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 1: FAST SIGNATURE COLLECTION
// ═══════════════════════════════════════════════════════════════════════════
interface SigInfo {
  signature: string;
  blockTime: number;
  err: any;
}

async function fetchAllSignatures(
  wallet: string, rpcUrl: string, cutoffTime: number | null
): Promise<{ sigs: SigInfo[]; rpcCalls: number }> {
  const allSigs: SigInfo[] = [];
  let before: string | undefined;
  let rpcCalls = 0;

  while (true) {
    const params: any = { limit: SIGS_PER_PAGE };
    if (before) params.before = before;

    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1,
        method: "getSignaturesForAddress",
        params: [wallet, params],
      }),
    });
    rpcCalls++;

    if (!res.ok) { console.error(`[sigs] RPC ${res.status}`); break; }
    const json = await res.json();
    const sigs = json.result || [];
    if (sigs.length === 0) break;

    let hitCutoff = false;
    for (const s of sigs) {
      if (cutoffTime && s.blockTime && s.blockTime < cutoffTime) { hitCutoff = true; break; }
      allSigs.push({ signature: s.signature, blockTime: s.blockTime, err: s.err });
    }
    if (hitCutoff || sigs.length < SIGS_PER_PAGE) break;
    before = sigs[sigs.length - 1].signature;
  }

  return { sigs: allSigs, rpcCalls };
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 2: PARALLEL getTransaction
// Fire PARALLEL_TX concurrent RPC calls, each fetching one transaction
// Much faster than sequential Enhanced API pages
// ═══════════════════════════════════════════════════════════════════════════
async function fetchSingleTx(sig: string, rpcUrl: string): Promise<any> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0", id: 1,
          method: "getTransaction",
          params: [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }],
        }),
      });
      if (res.status === 429) {
        await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      if (!res.ok) return null;
      const json = await res.json();
      return json.result || null;
    } catch {
      if (attempt < 1) await new Promise(r => setTimeout(r, 200));
    }
  }
  return null;
}

// ─── TX Processing ─────────────────────────────────────────────────────────
interface Acc {
  totalFees: number; totalPriorityFees: number; totalFailedFees: number;
  totalSuccessfulFees: number; totalTradingFees: number; totalTradingTx: number;
  totalTx: number; peakFee: number;
  programCounts: Record<string, { count: number; fees: number }>;
}

function emptyAcc(): Acc {
  return { totalFees: 0, totalPriorityFees: 0, totalFailedFees: 0, totalSuccessfulFees: 0,
    totalTradingFees: 0, totalTradingTx: 0, totalTx: 0, peakFee: 0, programCounts: {} };
}

function accTx(acc: Acc, result: any) {
  if (!result || !result.meta) return;

  const fee = result.meta.fee || 0;
  const feeSol = fee / LAMPORTS_PER_SOL;
  const failed = result.meta.err != null;

  // Detect DEX programs from account keys
  const programs: string[] = [];
  const keys = result.transaction?.message?.accountKeys || [];
  for (const k of keys) {
    const pubkey = typeof k === "string" ? k : k?.pubkey;
    if (pubkey && DEX_PROGRAMS[pubkey]) {
      const name = DEX_PROGRAMS[pubkey];
      if (!programs.includes(name)) programs.push(name);
    }
  }

  acc.totalTx++;
  acc.totalFees += fee;
  if (feeSol > acc.peakFee) acc.peakFee = feeSol;
  acc.totalPriorityFees += Math.max(0, fee - 5000);
  if (failed) acc.totalFailedFees += fee;
  else acc.totalSuccessfulFees += fee;
  if (programs.length > 0) {
    acc.totalTradingTx++;
    acc.totalTradingFees += fee;
    for (const p of programs) {
      if (!acc.programCounts[p]) acc.programCounts[p] = { count: 0, fees: 0 };
      acc.programCounts[p].count++;
      acc.programCounts[p].fees += feeSol;
    }
  }
}

// ─── Save ───────────────────────────────────────────────────────────────────
async function saveResults(
  sb: any, wallet: string, range: ScanRange, acc: Acc, scanId: string,
  firstSig: string | undefined,
  m: { startTime: number; rpcCalls: number; sigMs: number; fetchMs: number; totalSigs: number }
) {
  let mostUsed = "none", maxC = 0;
  for (const [p, d] of Object.entries(acc.programCounts))
    if (d.count > maxC) { maxC = d.count; mostUsed = p; }

  const totalMs = Date.now() - m.startTime;
  console.log(
    `[scan] DONE: ${wallet} ${range}: ${acc.totalTx} txns, ` +
    `${(acc.totalFees / LAMPORTS_PER_SOL).toFixed(4)} SOL | ` +
    `${totalMs}ms (sigs:${m.sigMs}ms fetch:${m.fetchMs}ms) | ` +
    `${m.rpcCalls} RPC | ${m.totalSigs} sigs`
  );

  await Promise.all([
    sb.from("wallet_fee_totals").upsert({
      wallet, scan_range: range, total_tx: acc.totalTx, total_trading_tx: acc.totalTradingTx,
      total_fees_sol: parseFloat((acc.totalFees / LAMPORTS_PER_SOL).toFixed(9)),
      total_trading_fees_sol: parseFloat((acc.totalTradingFees / LAMPORTS_PER_SOL).toFixed(9)),
      total_priority_fees_sol: parseFloat((acc.totalPriorityFees / LAMPORTS_PER_SOL).toFixed(9)),
      total_failed_fees_sol: parseFloat((acc.totalFailedFees / LAMPORTS_PER_SOL).toFixed(9)),
      total_successful_fees_sol: parseFloat((acc.totalSuccessfulFees / LAMPORTS_PER_SOL).toFixed(9)),
      most_used_program: mostUsed,
      peak_fee_sol: parseFloat(acc.peakFee.toFixed(9)),
      program_breakdown: acc.programCounts,
      scanned_at: new Date().toISOString(),
    }, { onConflict: "wallet,scan_range" }),

    sb.from("wallet_scans").update({
      status: "completed", progress: 100,
      completed_at: new Date().toISOString(),
      processed_signatures: acc.totalTx,
      total_signatures: acc.totalTx,
      last_signature: firstSig || null,
    }).eq("id", scanId),

    sb.from("scan_metrics").insert({
      wallet, scan_range: range, strategy: "parallel_individual_v4",
      total_time_ms: totalMs, rpc_calls: m.rpcCalls,
      transactions_processed: acc.totalTx, cache_hit: false,
      incremental: false, new_transactions: acc.totalTx,
    }),
  ]);
}

// ═══════════════════════════════════════════════════════════════════════════
// PARALLEL PROCESSOR with progress + deadline
// ═══════════════════════════════════════════════════════════════════════════
async function processParallel(
  sigs: SigInfo[], acc: Acc, rpcUrl: string, startIdx: number,
  sb: any, scanId: string, totalSigs: number
): Promise<{ rpcCalls: number; timedOut: boolean; finalIdx: number }> {
  let rpcCalls = 0;
  const deadline = Date.now() + CHAIN_DEADLINE_MS;
  let idx = startIdx;
  let lastProgressUpdate = 0;

  while (idx < sigs.length) {
    if (Date.now() > deadline) return { rpcCalls, timedOut: true, finalIdx: idx };

    // Grab next chunk of PARALLEL_TX signatures
    const end = Math.min(idx + PARALLEL_TX, sigs.length);
    const chunk = sigs.slice(idx, end);
    idx = end;

    // Fire all in parallel
    const results = await Promise.all(
      chunk.map(s => fetchSingleTx(s.signature, rpcUrl))
    );
    rpcCalls += chunk.length;

    for (const result of results) {
      if (result) accTx(acc, result);
    }

    // Progress update (every ~200 txns)
    if (idx - lastProgressUpdate > 200) {
      lastProgressUpdate = idx;
      const progress = Math.min(95, 10 + Math.round((idx / totalSigs) * 85));
      await sb.from("wallet_scans").update({
        progress, processed_signatures: acc.totalTx,
      }).eq("id", scanId);
    }
  }

  return { rpcCalls, timedOut: false, finalIdx: idx };
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json();
    const { wallet, force, range: rawRange, _chain } = body;
    const range: ScanRange = rawRange === "7d" || rawRange === "30d" || rawRange === "all" ? rawRange : "30d";

    if (!wallet || typeof wallet !== "string" || wallet.length < 32 || wallet.length > 44)
      return err("Invalid wallet address");
    if (range === "all") return ok({ status: "coming_soon" });

    const HELIUS_API_KEY = Deno.env.get("HELIUS_API_KEY");
    if (!HELIUS_API_KEY) return err("Helius API key not configured", 500);
    const rpcUrl = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const startTime = Date.now();

    // ─── CHAIN CONTINUATION ──────────────────────────────────────────
    if (_chain) {
      return await handleChain(sb, wallet, range, rpcUrl, _chain, rawRange, force);
    }

    // ─── CACHE (5 min) ───────────────────────────────────────────────
    if (!force) {
      const { data: cached } = await sb
        .from("wallet_fee_totals").select("*")
        .eq("wallet", wallet).eq("scan_range", range).maybeSingle();

      if (cached && cached.total_tx > 0) {
        const age = Date.now() - new Date(cached.scanned_at).getTime();
        if (age < CACHE_TTL_MS) {
          await sb.from("scan_metrics").insert({
            wallet, scan_range: range, strategy: "cache",
            total_time_ms: Date.now() - startTime, rpc_calls: 0,
            transactions_processed: cached.total_tx, cache_hit: true,
            incremental: false, new_transactions: 0,
          });
          return ok({ status: "completed", data: cached });
        }
      }
    }

    // ─── CONCURRENCY ─────────────────────────────────────────────────
    const { count: active } = await sb
      .from("wallet_scans").select("id", { count: "exact", head: true })
      .eq("status", "scanning");
    if ((active || 0) >= MAX_CONCURRENT_SCANS) {
      const { data: ex } = await sb.from("wallet_scans").select("*")
        .eq("wallet", wallet).eq("scan_range", range).eq("status", "scanning").maybeSingle();
      if (ex) return ok({ status: "scanning", scan: ex });
      return ok({ status: "queued", message: "Server busy, retry shortly" });
    }

    // ─── EXISTING SCAN ───────────────────────────────────────────────
    const { data: ex } = await sb.from("wallet_scans").select("*")
      .eq("wallet", wallet).eq("scan_range", range).eq("status", "scanning").maybeSingle();
    if (ex) {
      const age = Date.now() - new Date(ex.created_at).getTime();
      if (age < 120000) return ok({ status: "scanning", scan: ex });
    }

    // ─── CREATE SCAN ─────────────────────────────────────────────────
    const { data: scan, error: sErr } = await sb.from("wallet_scans")
      .upsert({ wallet, scan_range: range, status: "scanning", progress: 3,
        processed_signatures: 0, total_signatures: 0,
        error_message: null, completed_at: null,
      }, { onConflict: "wallet,scan_range" }).select().single();
    if (sErr) return err("Failed to create scan: " + sErr.message, 500);

    // ═════════════════════════════════════════════════════════════════
    // PHASE 1: FAST SIGNATURE COLLECTION
    // ═════════════════════════════════════════════════════════════════
    const cutoff = getRangeCutoff(range);
    const sigStart = Date.now();
    const { sigs, rpcCalls: sigRpc } = await fetchAllSignatures(wallet, rpcUrl, cutoff);
    const sigMs = Date.now() - sigStart;
    const totalSigs = sigs.length;

    console.log(`[scan] Phase 1: ${totalSigs} sigs in ${sigMs}ms (${sigRpc} calls)`);
    await sb.from("wallet_scans").update({ total_signatures: totalSigs, progress: 10 }).eq("id", scan.id);

    if (totalSigs === 0) {
      await saveResults(sb, wallet, range, emptyAcc(), scan.id, undefined,
        { startTime, rpcCalls: sigRpc, sigMs, fetchMs: 0, totalSigs: 0 });
      return ok({ status: "scanning", scan });
    }

    // ═════════════════════════════════════════════════════════════════
    // PHASE 2: PARALLEL getTransaction (30 concurrent)
    // ═════════════════════════════════════════════════════════════════
    const fetchStart = Date.now();
    const acc = emptyAcc();
    const { rpcCalls: fetchRpc, timedOut, finalIdx } = await processParallel(
      sigs, acc, rpcUrl, 0, sb, scan.id, totalSigs
    );
    const fetchMs = Date.now() - fetchStart;

    if (!timedOut) {
      await saveResults(sb, wallet, range, acc, scan.id, sigs[0]?.signature,
        { startTime, rpcCalls: sigRpc + fetchRpc, sigMs, fetchMs, totalSigs });
      return ok({ status: "scanning", scan });
    }

    // ─── Self-chain for large wallets ──────────────
    console.log(`[scan] chaining: idx=${finalIdx}/${totalSigs}`);
    const fnUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/scan-wallet`;
    fetch(fnUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
      body: JSON.stringify({
        wallet, range: rawRange, force,
        _chain: {
          sigIdx: finalIdx, acc, scanId: scan.id,
          fetchRpc, sigRpc, sigMs, totalSigs, startTime,
          firstSig: sigs[0]?.signature,
        },
      }),
    }).catch(e => console.error("[scan] chain failed:", e));

    return ok({ status: "scanning", scan });

  } catch (e) {
    console.error("[scan] fatal:", e);
    return err((e as Error).message, 500);
  }
});

// ─── Chain Handler ──────────────────────────────────────────────────────────
async function handleChain(
  sb: any, wallet: string, range: ScanRange, rpcUrl: string,
  chain: any, rawRange: string, force: boolean
) {
  const { sigIdx, acc: prevAcc, scanId, fetchRpc: prevFetchRpc,
    sigRpc, sigMs, totalSigs, startTime, firstSig } = chain;

  const acc: Acc = prevAcc || emptyAcc();

  // Re-fetch signatures
  const cutoff = getRangeCutoff(range);
  const { sigs } = await fetchAllSignatures(wallet, rpcUrl, cutoff);

  const { rpcCalls: fetchRpc, timedOut, finalIdx } = await processParallel(
    sigs, acc, rpcUrl, sigIdx, sb, scanId, totalSigs
  );

  const totalFetchRpc = (prevFetchRpc || 0) + fetchRpc;
  const fetchMs = Date.now() - startTime - sigMs;

  if (!timedOut) {
    await saveResults(sb, wallet, range, acc, scanId, firstSig,
      { startTime, rpcCalls: sigRpc + totalFetchRpc, sigMs, fetchMs, totalSigs });
    return ok({ status: "completed" });
  }

  console.log(`[scan] chain+: idx=${finalIdx}/${totalSigs}`);
  const fnUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/scan-wallet`;
  fetch(fnUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
    body: JSON.stringify({
      wallet, range: rawRange, force,
      _chain: {
        sigIdx: finalIdx, acc, scanId,
        fetchRpc: totalFetchRpc, sigRpc, sigMs, totalSigs, startTime, firstSig,
      },
    }),
  }).catch(e => console.error("[scan] chain failed:", e));

  return ok({ status: "scanning" });
}
