import { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Section, PageTransition, ScrollFadeIn } from "@/components/shared";
import { Flame, Check, Wallet, ExternalLink, Loader2, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { createCloseAccountInstruction, TOKEN_PROGRAM_ID } from "@solana/spl-token";

interface TokenAccount {
  pubkey: string;
  mint: string;
  balance: number;
  decimals: number;
  rentLamports: number;
  rentSol: number;
  symbol?: string;
  name?: string;
  logo?: string;
  usdValue?: number;
}

type ValueFilter = "all" | "1" | "5" | "10";

const BurnTool = () => {
  const [connected, setConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState("");
  const [accounts, setAccounts] = useState<TokenAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTokens, setSelectedTokens] = useState<Set<string>>(new Set());
  const [burning, setBurning] = useState(false);
  const [burned, setBurned] = useState(false);
  const [txSigs, setTxSigs] = useState<string[]>([]);
  const [burnProgress, setBurnProgress] = useState({ done: 0, total: 0 });
  const [valueFilter, setValueFilter] = useState<ValueFilter>("all");
  const [error, setError] = useState<string | null>(null);

  // Filter accounts based on value threshold to protect valuable tokens
  const filteredAccounts = useMemo(() => {
    if (valueFilter === "all") return accounts;
    const maxUsd = parseInt(valueFilter);
    return accounts.filter((a) => (a.usdValue ?? 0) <= maxUsd);
  }, [accounts, valueFilter]);

  const selectedRent = useMemo(() => {
    return accounts
      .filter((a) => selectedTokens.has(a.pubkey))
      .reduce((sum, a) => sum + a.rentSol, 0);
  }, [accounts, selectedTokens]);

  const handleConnect = useCallback(async () => {
    try {
      const phantom = (window as any).solana;
      if (phantom?.isPhantom) {
        const resp = await phantom.connect();
        const addr = resp.publicKey.toString();
        setWalletAddress(addr);
        setConnected(true);
        loadTokenAccounts(addr);
      } else {
        window.open("https://phantom.app", "_blank");
      }
    } catch (err) {
      console.error("Wallet connection failed:", err);
    }
  }, []);

  const loadTokenAccounts = async (wallet: string) => {
    setLoading(true);
    setError(null);
    try {
      // Fetch token accounts via edge function
      const { data, error: fnError } = await supabase.functions.invoke("fetch-token-accounts", {
        body: { wallet },
      });

      if (fnError) throw new Error(fnError.message);

      const tokenAccounts: TokenAccount[] = data.accounts || [];

      // Fetch USD prices from Jupiter
      const mints = [...new Set(tokenAccounts.filter((a) => a.balance > 0).map((a) => a.mint))];
      let prices: Record<string, number> = {};

      if (mints.length > 0) {
        try {
          const chunks: string[][] = [];
          for (let i = 0; i < mints.length; i += 100) {
            chunks.push(mints.slice(i, i + 100));
          }
          for (const chunk of chunks) {
            const priceRes = await fetch(`https://api.jup.ag/price/v2?ids=${chunk.join(",")}`);
            const priceJson = await priceRes.json();
            if (priceJson.data) {
              for (const [mint, info] of Object.entries(priceJson.data)) {
                prices[mint] = (info as any)?.price ? parseFloat((info as any).price) : 0;
              }
            }
          }
        } catch {
          // Prices are optional
        }
      }

      // Enrich with USD values
      const enriched = tokenAccounts.map((a) => ({
        ...a,
        usdValue: a.balance > 0 ? a.balance * (prices[a.mint] || 0) : 0,
      }));

      // Sort: zero-balance first (safest to burn), then by USD value ascending
      enriched.sort((a, b) => {
        if (a.balance === 0 && b.balance !== 0) return -1;
        if (a.balance !== 0 && b.balance === 0) return 1;
        return (a.usdValue ?? 0) - (b.usdValue ?? 0);
      });

      setAccounts(enriched);
    } catch (err: any) {
      setError(err.message || "Failed to load token accounts");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = useCallback(async () => {
    try {
      const phantom = (window as any).solana;
      if (phantom) await phantom.disconnect();
    } catch {}
    setConnected(false);
    setWalletAddress("");
    setSelectedTokens(new Set());
    setAccounts([]);
    setBurned(false);
    setTxSigs([]);
  }, []);

  const toggleToken = (pubkey: string) => {
    setSelectedTokens((prev) => {
      const next = new Set(prev);
      next.has(pubkey) ? next.delete(pubkey) : next.add(pubkey);
      return next;
    });
    setBurned(false);
  };

  const selectAll = () => {
    setSelectedTokens(new Set(filteredAccounts.map((a) => a.pubkey)));
    setBurned(false);
  };

  const deselectAll = () => {
    setSelectedTokens(new Set());
  };

  const handleBurn = async () => {
    if (selectedTokens.size === 0) return;

    const phantom = (window as any).solana;
    if (!phantom?.isPhantom) {
      setError("Phantom wallet not found");
      return;
    }

    setBurning(true);
    setError(null);
    setTxSigs([]);

    try {
      const owner = new PublicKey(walletAddress);
      const connection = new Connection("https://api.mainnet-beta.solana.com", "confirmed");
      const { blockhash } = await connection.getLatestBlockhash("confirmed");

      const toClose = accounts.filter((a) => selectedTokens.has(a.pubkey));

      // Build transactions - pack up to 15 closes per tx for safety
      const CLOSES_PER_TX = 15;
      const transactions: Transaction[] = [];

      for (let i = 0; i < toClose.length; i += CLOSES_PER_TX) {
        const batch = toClose.slice(i, i + CLOSES_PER_TX);
        const tx = new Transaction();
        tx.recentBlockhash = blockhash;
        tx.feePayer = owner;

        for (const account of batch) {
          tx.add(
            createCloseAccountInstruction(
              new PublicKey(account.pubkey),
              owner,
              owner,
              [],
              TOKEN_PROGRAM_ID
            )
          );
        }
        transactions.push(tx);
      }

      setBurnProgress({ done: 0, total: transactions.length });

      const sigs: string[] = [];
      for (let i = 0; i < transactions.length; i++) {
        const signed = await phantom.signTransaction(transactions[i]);
        const sig = await connection.sendRawTransaction(signed.serialize(), {
          skipPreflight: false,
          preflightCommitment: "confirmed",
        });
        await connection.confirmTransaction(sig, "confirmed");
        sigs.push(sig);
        setBurnProgress({ done: i + 1, total: transactions.length });
      }

      setTxSigs(sigs);
      setBurned(true);

      // Remove burned accounts from list
      setAccounts((prev) => prev.filter((a) => !selectedTokens.has(a.pubkey)));
      setSelectedTokens(new Set());
    } catch (err: any) {
      setError(err.message || "Transaction failed");
    } finally {
      setBurning(false);
    }
  };

  const totalReclaimable = filteredAccounts.reduce((a, t) => a + t.rentSol, 0);

  const formatUsd = (v: number) => {
    if (v < 0.01) return "<$0.01";
    return `$${v.toFixed(2)}`;
  };

  return (
    <PageTransition>
      <Section className="pt-16 pb-10">
        {/* Spot banner */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mb-8 relative overflow-hidden rounded-2xl border border-border/20 bg-gradient-to-r from-card/40 via-card/20 to-card/40 p-5 sm:p-6"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-foreground/[0.02] via-foreground/[0.04] to-foreground/[0.02]" />
          <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-radial from-foreground/[0.03] to-transparent blur-2xl" />
          <div className="relative flex items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foreground/[0.06] text-lg">✦</div>
            <div>
              <p className="text-sm font-medium text-foreground/90">zero sol? we'll spot you.</p>
              <p className="text-xs text-muted-foreground/40 mt-0.5">if your wallet is empty, we'll cover the gas so you can still reclaim your rent.</p>
            </div>
          </div>
        </motion.div>

        <div className="flex items-start justify-between mb-10">
          <div>
            <h1 className="text-headline text-foreground">Reclaim SOL</h1>
            <p className="mt-2 text-body text-muted-foreground/60">Close token accounts and reclaim rent. Use the value filter to protect valuable tokens.</p>
          </div>
          {connected ? (
            <div className="flex items-center gap-3">
              <span className="font-mono text-caption text-muted-foreground/50">{walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}</span>
              <button onClick={handleDisconnect}
                className="rounded-xl border border-border/25 px-4 py-2.5 text-label text-muted-foreground hover:text-foreground transition-all">
                Disconnect
              </button>
            </div>
          ) : (
            <button onClick={handleConnect}
              className="flex items-center gap-2 rounded-xl bg-foreground px-5 py-3 text-label font-medium text-primary-foreground transition-all hover:-translate-y-px hover:shadow-[0_4px_20px_-4px_hsl(0_0%_100%/0.1)]">
              <Wallet className="h-4 w-4" /> Connect Phantom
            </button>
          )}
        </div>

        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="mb-6 rounded-xl border border-destructive/20 bg-destructive/5 px-5 py-3 text-sm text-destructive">
            {error}
          </motion.div>
        )}

        {!connected ? (
          <ScrollFadeIn>
            <div className="rounded-2xl border border-border/15 bg-card/12 p-16 text-center">
              <Wallet className="h-8 w-8 text-muted-foreground/25 mx-auto mb-4" />
              <h3 className="text-title text-foreground mb-2">Connect your wallet</h3>
              <p className="text-body text-muted-foreground/50 max-w-sm mx-auto">
                Connect Phantom to scan your token accounts and find reclaimable SOL.
              </p>
            </div>
          </ScrollFadeIn>
        ) : loading ? (
          <div className="rounded-2xl border border-border/15 bg-card/12 p-16 text-center">
            <Loader2 className="h-6 w-6 text-muted-foreground/40 mx-auto mb-4 animate-spin" />
            <p className="text-body text-muted-foreground/50">Scanning token accounts…</p>
          </div>
        ) : accounts.length === 0 ? (
          <div className="rounded-2xl border border-border/15 bg-card/12 p-16 text-center">
            <p className="text-title text-foreground mb-2">No token accounts found</p>
            <p className="text-body text-muted-foreground/50">This wallet has no closeable token accounts.</p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            {/* Token list */}
            <div>
              {/* Value filter */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-muted-foreground/40" />
                  <p className="text-caption text-muted-foreground/45">show tokens worth up to:</p>
                  <div className="flex gap-1.5 ml-1">
                    {(["all", "1", "5", "10"] as ValueFilter[]).map((f) => (
                      <button key={f} onClick={() => { setValueFilter(f); setSelectedTokens(new Set()); }}
                        className={`rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                          valueFilter === f
                            ? "bg-foreground text-primary-foreground"
                            : "bg-card/30 text-muted-foreground/50 hover:text-foreground border border-border/20"
                        }`}>
                        {f === "all" ? "all" : `≤$${f}`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={selectAll}
                    className="text-caption text-muted-foreground/50 hover:text-foreground transition-colors">
                    Select all
                  </button>
                  {selectedTokens.size > 0 && (
                    <button onClick={deselectAll}
                      className="text-caption text-muted-foreground/50 hover:text-foreground transition-colors">
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <p className="text-caption text-muted-foreground/35 mb-3">
                {filteredAccounts.length} accounts · {filteredAccounts.filter((a) => a.balance === 0).length} empty
              </p>

              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {filteredAccounts.map((token) => {
                  const isSelected = selectedTokens.has(token.pubkey);
                  const isEmpty = token.balance === 0;
                  return (
                    <motion.button key={token.pubkey}
                      onClick={() => toggleToken(token.pubkey)}
                      whileHover={{ x: 2 }}
                      transition={{ duration: 0.12 }}
                      className={`w-full rounded-xl border p-4 text-left transition-all duration-200 ${
                        isSelected
                          ? "border-foreground/15 bg-card/40 shadow-[0_0_24px_-8px_hsl(0_0%_100%/0.04)]"
                          : "border-border/15 bg-card/10 hover:border-border/30 hover:bg-card/25"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          {token.logo ? (
                            <img src={token.logo} alt="" className="h-7 w-7 rounded-full bg-card/50 object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          ) : (
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-card/50 text-xs text-muted-foreground/40">
                              {token.symbol?.[0] || "?"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-body font-medium text-foreground truncate">
                                {token.symbol || token.name || `${token.mint.slice(0, 6)}…${token.mint.slice(-4)}`}
                              </span>
                              {isEmpty && (
                                <span className="rounded-md bg-foreground/5 px-1.5 py-0.5 text-[10px] text-muted-foreground/40">empty</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-[11px] text-muted-foreground/30">{token.mint.slice(0, 8)}…</span>
                              {!isEmpty && (
                                <span className="text-[11px] text-muted-foreground/40">
                                  {token.balance.toLocaleString()} · {formatUsd(token.usdValue ?? 0)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-caption text-muted-foreground/50">{token.rentSol.toFixed(6)} SOL</span>
                          <div className={`h-4 w-4 rounded-md border transition-all flex items-center justify-center ${
                            isSelected ? "bg-foreground border-foreground" : "border-border/40"
                          }`}>
                            {isSelected && <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />}
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Burn panel */}
            <div className="relative rounded-2xl border border-border/15 bg-card/15 p-7 overflow-hidden h-fit lg:sticky lg:top-20">
              <div className="pointer-events-none absolute inset-0 opacity-[0.015]">
                <svg viewBox="0 0 400 500" className="h-full w-full">
                  <motion.path d="M200 480 Q175 380 200 280 Q225 180 200 60" fill="none" stroke="white" strokeWidth="1"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 3, repeat: Infinity, repeatType: "reverse" }} />
                </svg>
              </div>

              <div className="relative z-10">
                <div className="flex items-center gap-2.5 mb-6">
                  <Flame className="h-4 w-4 text-muted-foreground/50" strokeWidth={1.5} />
                  <h2 className="text-title text-foreground">Reclaim Summary</h2>
                </div>

                <div className="space-y-4 mb-8">
                  <div className="flex justify-between">
                    <span className="text-caption text-muted-foreground/45">Total reclaimable</span>
                    <span className="font-mono text-label text-foreground">{totalReclaimable.toFixed(6)} SOL</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-caption text-muted-foreground/45">Selected accounts</span>
                    <span className="font-mono text-label text-foreground">{selectedTokens.size}</span>
                  </div>
                  {selectedTokens.size > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-caption text-muted-foreground/45">Non-empty selected</span>
                        <span className="font-mono text-label text-foreground">
                          {accounts.filter((a) => selectedTokens.has(a.pubkey) && a.balance > 0).length}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="border-t border-border/15 pt-4 flex justify-between">
                    <span className="text-label font-medium text-foreground">You'll receive</span>
                    <span className="font-mono text-title font-medium text-foreground">{selectedRent.toFixed(6)} SOL</span>
                  </div>
                </div>

                {/* Warning for non-empty accounts */}
                {accounts.filter((a) => selectedTokens.has(a.pubkey) && a.balance > 0).length > 0 && (
                  <div className="mb-4 rounded-lg border border-border/20 bg-card/30 px-4 py-3 text-xs text-muted-foreground/60">
                    ⚠️ some selected accounts still hold tokens. closing them will burn remaining balances permanently.
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {burned ? (
                    <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                      className="rounded-xl bg-secondary/15 p-6 text-center">
                      <Check className="h-5 w-5 text-emerald-400/70 mx-auto mb-2" />
                      <p className="text-body font-medium text-foreground">SOL Reclaimed!</p>
                      {txSigs.map((sig, i) => (
                        <a key={i} href={`https://solscan.io/tx/${sig}`} target="_blank" rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-mono text-caption text-muted-foreground/50 hover:text-foreground transition-colors">
                          tx {i + 1}: {sig.slice(0, 12)}… <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.button key="burn" onClick={handleBurn} disabled={burning || selectedTokens.size === 0}
                      whileHover={selectedTokens.size > 0 && !burning ? { y: -2 } : {}} whileTap={{ scale: 0.99 }}
                      className="w-full rounded-xl bg-foreground py-4 text-body font-medium text-primary-foreground transition-all disabled:opacity-30"
                    >
                      {burning ? (
                        <span className="flex items-center justify-center gap-2">
                          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                            className="h-4 w-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
                          {burnProgress.total > 1
                            ? `Reclaiming ${burnProgress.done}/${burnProgress.total}…`
                            : "Reclaiming…"}
                        </span>
                      ) : selectedTokens.size === 0 ? "Select accounts to reclaim" : `Reclaim ${selectedRent.toFixed(6)} SOL`}
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        )}
      </Section>
    </PageTransition>
  );
};

export default BurnTool;
