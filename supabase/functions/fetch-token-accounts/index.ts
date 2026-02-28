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
    const { wallet } = await req.json();

    if (!wallet || typeof wallet !== "string" || wallet.length < 32 || wallet.length > 44) {
      return new Response(JSON.stringify({ error: "Invalid wallet address" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const HELIUS_API_KEY = Deno.env.get("HELIUS_API_KEY");
    if (!HELIUS_API_KEY) {
      return new Response(JSON.stringify({ error: "Helius API key not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const heliusUrl = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

    // Fetch token accounts
    const tokenRes = await fetch(heliusUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTokenAccountsByOwner",
        params: [
          wallet,
          { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
          { encoding: "jsonParsed" },
        ],
      }),
    });

    const tokenJson = await tokenRes.json();
    const tokenAccounts = tokenJson.result?.value || [];

    const accounts = tokenAccounts.map((item: any) => {
      const info = item.account.data.parsed.info;
      const balance = info.tokenAmount?.uiAmount || 0;
      const decimals = info.tokenAmount?.decimals || 0;
      const rentLamports = item.account.lamports;

      return {
        pubkey: item.pubkey,
        mint: info.mint,
        balance,
        decimals,
        rentLamports,
        rentSol: rentLamports / 1_000_000_000,
      };
    });

    // Fetch metadata for mints via Helius DAS
    const mints = [...new Set(accounts.map((a: any) => a.mint))] as string[];
    let metaMap: Record<string, { symbol?: string; name?: string; logo?: string }> = {};

    if (mints.length > 0) {
      try {
        const metaRes = await fetch(`https://api.helius.xyz/v0/token-metadata?api-key=${HELIUS_API_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mintAccounts: mints.slice(0, 100), includeOffChain: true }),
        });
        const metaJson = await metaRes.json();

        if (Array.isArray(metaJson)) {
          for (const item of metaJson) {
            if (item?.account) {
              metaMap[item.account] = {
                symbol: item.onChainMetadata?.metadata?.data?.symbol?.replace(/\0/g, "").trim() ||
                        item.offChainMetadata?.metadata?.symbol || undefined,
                name: item.onChainMetadata?.metadata?.data?.name?.replace(/\0/g, "").trim() ||
                      item.offChainMetadata?.metadata?.name || undefined,
                logo: item.offChainMetadata?.metadata?.image || undefined,
              };
            }
          }
        }
      } catch {
        // Metadata is optional, continue without it
      }
    }

    // Enrich accounts with metadata
    const enriched = accounts.map((a: any) => ({
      ...a,
      symbol: metaMap[a.mint]?.symbol || undefined,
      name: metaMap[a.mint]?.name || undefined,
      logo: metaMap[a.mint]?.logo || undefined,
    }));

    return new Response(JSON.stringify({ accounts: enriched }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
