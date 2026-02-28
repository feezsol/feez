import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Section, AnimatedCounter, FadeIn, ScrollFadeIn, PageTransition, AnimatedBar } from "@/components/shared";
import { PieChart, Pie, Cell, Tooltip } from "recharts";
import { Lock, Share2, Check, Copy, Zap, BarChart3, Clock, Shield } from "lucide-react";
import { startWalletScan, getCachedScan, subscribeScanProgress, type WalletFeeData, type ScanRange } from "@/lib/solana-api";
import { supabase } from "@/integrations/supabase/client";

const pieColors = [
  "hsl(0,0%,85%)", "hsl(0,0%,68%)", "hsl(0,0%,52%)",
  "hsl(0,0%,38%)", "hsl(0,0%,26%)", "hsl(0,0%,16%)",
];

const RANGES: { value: ScanRange; label: string; disabled?: boolean }[] = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "all", label: "All Time", disabled: true },
];

const ShareButton = ({ wallet }: { wallet: string }) => {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/dashboard?wallet=${wallet}`;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "feez scan", url });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleShare}
      className="flex items-center gap-2 rounded-xl border border-border/20 px-5 py-2.5 text-xs text-muted-foreground/50 hover:text-foreground hover:border-foreground/20 transition-all"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
      {copied ? "link copied" : "share scan"}
    </button>
  );
};

const FEEZ_MINT = "FeezdBJohnson11111111111111111111111111111"; // Replace with actual $feez mint
const FEEZ_REQUIRED = 100_000;

const Dashboard = () => {
  const [searchParams] = useSearchParams();
  const walletParam = searchParams.get("wallet") || "";
  const [wallet, setWallet] = useState(walletParam);
  const [range, setRange] = useState<ScanRange>("7d");
  const [scanning, setScanning] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [realProgress, setRealProgress] = useState(0);
  const [totalSigs, setTotalSigs] = useState(0);
  const [processedSigs, setProcessedSigs] = useState(0);
  const [scanText, setScanText] = useState("initializing scan…");
  const [data, setData] = useState<WalletFeeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comingSoon, setComingSoon] = useState(false);
  const [showSlowNotice, setShowSlowNotice] = useState(false);
  const [phantomWallet, setPhantomWallet] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [feezBalance, setFeezBalance] = useState<number | null>(null);
  const animFrameRef = useRef<number>(0);
  const startTimeRef = useRef(0);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Show slow-scan notice after 10s of scanning
  useEffect(() => {
    if (scanning) {
      setShowSlowNotice(false);
      slowTimerRef.current = setTimeout(() => setShowSlowNotice(true), 7000);
    } else {
      setShowSlowNotice(false);
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    }
    return () => { if (slowTimerRef.current) clearTimeout(slowTimerRef.current); };
  }, [scanning]);

  // Smooth progress animation — rush to 60% in 1.5s for perceived speed
  const animateProgress = useCallback(() => {
    const elapsed = (Date.now() - startTimeRef.current) / 1000;
    // Never stops: rushes to 40% in 1s, then asymptotically approaches 99%
    const fakeTarget = elapsed < 0.4
      ? Math.min(25, elapsed * 65)
      : elapsed < 1.0
        ? Math.min(45, 25 + (elapsed - 0.4) * 33)
        : elapsed < 3.0
          ? Math.min(70, 45 + (elapsed - 1.0) * 12.5)
          : 70 + 29 * (1 - Math.exp(-(elapsed - 3.0) / 40)); // asymptotic to 99
    const target = Math.max(fakeTarget, realProgress);

    setDisplayProgress((prev) => {
      const diff = target - prev;
      // Always keep moving, even if tiny increments
      const step = Math.max(0.01, Math.abs(diff) * 0.12);
      if (diff > 0.01) return prev + step;
      if (diff < -0.01) return prev - step;
      return prev + 0.005; // never fully stop
    });

    if (realProgress < 100) {
      animFrameRef.current = requestAnimationFrame(animateProgress);
    } else {
      setDisplayProgress(100);
    }
  }, [realProgress]);

  useEffect(() => {
    if (!scanning) return;
    startTimeRef.current = Date.now();
    animFrameRef.current = requestAnimationFrame(animateProgress);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [scanning, animateProgress]);

  const runScan = useCallback(async (w: string, r: ScanRange, force = false) => {
    if (!w) return;
    setComingSoon(false);
    setScanning(true);
    setError(null);
    setDisplayProgress(0);
    setRealProgress(0);
    setData(null);

    let unsubscribe: (() => void) | null = null;

    try {
      // Check cache first
      const cached = await getCachedScan(w, r);
      if (cached && !force) {
        setData(cached);
        setScanning(false);
        return;
      }

      const result = await startWalletScan(w, force, r);

      if (result.status === "coming_soon") {
        setComingSoon(true);
        setScanning(false);
        return;
      }

      if (result.status === "completed" && result.data) {
        setData(result.data);
        setScanning(false);
        return;
      }

      // Subscribe to realtime progress
      unsubscribe = subscribeScanProgress(w, (scan) => {
        setRealProgress(scan.progress);
        setTotalSigs(scan.total_signatures);
        setProcessedSigs(scan.processed_signatures);

        if (scan.progress < 5) setScanText("warming up the rpc…");
        else if (scan.progress < 12) setScanText("fetching wallet signatures…");
        else if (scan.progress < 22) setScanText("pulling transaction history…");
        else if (scan.progress < 35) setScanText("decoding on-chain instructions…");
        else if (scan.progress < 48) setScanText("parsing fee structures…");
        else if (scan.progress < 58) setScanText("identifying dex interactions…");
        else if (scan.progress < 68) setScanText("mapping program usage…");
        else if (scan.progress < 78) setScanText("computing priority fee breakdown…");
        else if (scan.progress < 88) setScanText("aggregating trading metrics…");
        else if (scan.progress < 95) setScanText("finalizing your report…");
        else setScanText("polishing the numbers…");

        if (scan.status === "completed") {
          setRealProgress(100);
          getCachedScan(w, r).then((d) => {
            if (d) setData(d);
            setScanning(false);
          });
        } else if (scan.status === "failed") {
          setError(scan.error_message || "scan failed");
          setScanning(false);
        }
      }, r);

      // Fast poll fallback — 400ms for responsive UX
      const poll = setInterval(async () => {
        const fresh = await getCachedScan(w, r);
        if (fresh) {
          setData(fresh);
          setScanning(false);
          clearInterval(poll);
        }
      }, 400);
      setTimeout(() => clearInterval(poll), 120000);

    } catch (err: any) {
      setError(err.message || "failed to start scan");
      setScanning(false);
    }

    return () => { if (unsubscribe) unsubscribe(); };
  }, []);

  // Initial scan on load
  useEffect(() => {
    if (!walletParam) return;
    const cleanup = runScan(walletParam, range);
    return () => { cleanup?.then((fn) => fn?.()); };
  }, [walletParam]);

  // Re-scan when range changes (only if we have a wallet)
  const handleRangeChange = (newRange: ScanRange) => {
    if (newRange === range) return;
    if (newRange === "all") {
      setRange(newRange);
      setComingSoon(true);
      setData(null);
      setScanning(false);
      return;
    }
    setRange(newRange);
    if (walletParam) runScan(walletParam, newRange);
  };

  // Phantom wallet connect + token verification
  const connectAndVerify = async () => {
    try {
      const provider = (window as any)?.phantom?.solana;
      if (!provider?.isPhantom) {
        window.open("https://phantom.app/", "_blank");
        return;
      }
      const resp = await provider.connect();
      const pubkey = resp.publicKey.toString();
      setPhantomWallet(pubkey);
      setVerifying(true);

      // Check token balance via edge function
      const { data: tokenData, error: tokenError } = await supabase.functions.invoke("fetch-token-accounts", {
        body: { wallet: pubkey },
      });

      if (tokenError) throw tokenError;

      const feezAccount = (tokenData?.accounts || []).find(
        (a: any) => a.symbol?.toLowerCase() === "feez" || a.mint === FEEZ_MINT
      );
      const balance = feezAccount?.balance || 0;
      setFeezBalance(balance);
      setVerified(balance >= FEEZ_REQUIRED);
      setVerifying(false);
    } catch (err) {
      console.error("Verify failed:", err);
      setVerifying(false);
      setFeezBalance(0);
      setVerified(false);
    }
  };

  const disconnectPhantom = async () => {
    try {
      const provider = (window as any)?.phantom?.solana;
      if (provider) await provider.disconnect();
    } catch {}
    setPhantomWallet(null);
    setVerified(false);
    setFeezBalance(null);
  };

  // --- Range selector component ---
  const RangeSelector = () => {
    const [showAllTimePopover, setShowAllTimePopover] = useState(false);
    const popoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const handleMouseEnter = () => {
      if (popoverTimeout.current) clearTimeout(popoverTimeout.current);
      setShowAllTimePopover(true);
    };
    const handleMouseLeave = () => {
      popoverTimeout.current = setTimeout(() => setShowAllTimePopover(false), 300);
    };

    return (
      <div className="flex items-center gap-1 rounded-xl border border-border/15 bg-card/15 p-1">
        {RANGES.map((r) => {
          const isActive = range === r.value;
          const isDisabled = !!r.disabled && !verified;
          const isAllTime = r.value === "all";

          return (
            <div key={r.value} className="relative"
              onMouseEnter={isAllTime && !verified ? handleMouseEnter : undefined}
              onMouseLeave={isAllTime && !verified ? handleMouseLeave : undefined}
            >
              <button
                onClick={() => {
                  if (isAllTime && !verified) return;
                  handleRangeChange(r.value);
                }}
                className={`relative rounded-lg px-4 py-2 text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? "text-primary-foreground"
                    : isDisabled
                      ? "text-muted-foreground/30 cursor-default"
                      : "text-muted-foreground/50 hover:text-foreground"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="range-indicator"
                    className="absolute inset-0 rounded-lg bg-foreground"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {r.label}
                  {isAllTime && !verified && <Lock className="h-2.5 w-2.5" />}
                  {isAllTime && verified && <Zap className="h-2.5 w-2.5 text-foreground/60" />}
                </span>
              </button>

              {/* All Time hover popover */}
              <AnimatePresence>
                {isAllTime && showAllTimePopover && !verified && (
                  <motion.div
                    initial={{ opacity: 0, y: 4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-border/20 bg-background/95 backdrop-blur-xl p-4 shadow-[0_8px_40px_-12px_hsl(0,0%,0%/0.8)] z-50"
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                  >
                    <p className="text-[11px] leading-relaxed text-muted-foreground/60 mb-3">
                      hold <span className="text-foreground font-medium">100,000+ $feez</span> to unlock:
                    </p>

                    <div className="space-y-1.5 mb-4">
                      {[
                        { icon: Clock, text: "lifetime transaction history" },
                        { icon: BarChart3, text: "historical fee trends" },
                        { icon: Zap, text: "priority feature access" },
                        { icon: Shield, text: "unlimited rescans" },
                      ].map(({ icon: Icon, text }) => (
                        <div key={text} className="flex items-center gap-2">
                          <Icon className="h-3 w-3 text-foreground/30 shrink-0" />
                          <span className="text-[10px] text-muted-foreground/60">{text}</span>
                        </div>
                      ))}
                    </div>

                    {/* Connect / Status */}
                    {!phantomWallet ? (
                      <button
                        onClick={connectAndVerify}
                        className="w-full flex items-center justify-center gap-2 rounded-lg bg-foreground/90 px-3 py-2 text-[11px] font-medium text-background transition-all hover:bg-foreground active:scale-[0.98]"
                      >
                        <svg viewBox="0 0 40 40" className="h-3.5 w-3.5" fill="none">
                          <path d="M34.8 18.4c-.7-1.3-1.7-2.3-3-3.1a15.7 15.7 0 0 0-4.2-1.9c-.5-.1-1-.3-1.5-.3h-.2c-2.1 0-4.1.6-5.8 1.7a11 11 0 0 0-4 4.5c-.9 1.8-1.3 3.7-1.3 5.8 0 .5 0 1 .1 1.4.3 2 1.1 3.8 2.4 5.3a10 10 0 0 0 4.8 3.1c.8.2 1.6.3 2.4.3 1.4 0 2.8-.3 4-.9a9.3 9.3 0 0 0 5-5.7c.3-1 .4-2 .4-3 0-2.7-.8-5.1-2.4-7.1h-.1c-.2-.3-.4-.5-.6-.8z" fill="currentColor" className="text-foreground"/>
                          <circle cx="22" cy="23" r="2" fill="currentColor" className="text-background"/>
                          <circle cx="28" cy="23" r="2" fill="currentColor" className="text-background"/>
                        </svg>
                        connect wallet
                      </button>
                    ) : verifying ? (
                      <div className="flex items-center justify-center gap-2 rounded-lg border border-border/20 px-3 py-2">
                        <motion.div
                          className="h-3 w-3 rounded-full border-2 border-foreground/30 border-t-foreground/80"
                          animate={{ rotate: 360 }}
                          transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                        />
                        <span className="text-[10px] text-muted-foreground/60">verifying balance…</span>
                      </div>
                    ) : feezBalance !== null && !verified ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2">
                          <span className="text-[10px] text-muted-foreground/70">
                            {phantomWallet.slice(0, 4)}…{phantomWallet.slice(-4)}
                          </span>
                          <span className="text-[10px] font-medium text-destructive/80">
                            {feezBalance.toLocaleString()} $feez
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={connectAndVerify} className="flex-1 rounded-lg border border-border/20 px-2 py-1.5 text-[10px] text-muted-foreground/60 hover:text-foreground transition-colors">
                            retry
                          </button>
                          <button onClick={disconnectPhantom} className="flex-1 rounded-lg border border-border/20 px-2 py-1.5 text-[10px] text-muted-foreground/60 hover:text-foreground transition-colors">
                            disconnect
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    );
  };

  if (scanning) {
    return (
      <PageTransition className="flex min-h-screen items-center justify-center px-6">
        <div className="w-full max-w-sm text-center">
          {/* Pulsing orbital animation */}
          <div className="relative mx-auto mb-8 h-24 w-24">
            <motion.div
              className="absolute inset-0 rounded-full border border-foreground/10"
              animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0, 0.3] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div
              className="absolute inset-2 rounded-full border border-foreground/15"
              animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
            />
            <motion.div
              className="absolute inset-4 rounded-full border border-foreground/20"
              animate={{ rotate: 360 }}
              transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <motion.span
                className="font-mono text-lg font-light text-foreground"
                key={Math.round(displayProgress)}
              >
                {Math.round(displayProgress)}%
              </motion.span>
            </div>
          </div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground/40"
          >
            analyzing
          </motion.p>

          <p className="mt-2 font-mono text-caption text-muted-foreground/50">
            {walletParam.slice(0, 6)}…{walletParam.slice(-4)}
          </p>

          <div className="mt-3 flex justify-center"><RangeSelector /></div>

          {/* Progress bar */}
          <div className="mt-6 h-[1.5px] w-full overflow-hidden rounded-full bg-border/20">
            <motion.div
              className="h-full rounded-full bg-foreground/60"
              animate={{ width: `${displayProgress}%` }}
              transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            />
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={scanText}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="mt-4 text-sm text-foreground/70"
            >
              {scanText}
            </motion.p>
          </AnimatePresence>

          {totalSigs > 0 && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-1.5 font-mono text-[11px] text-muted-foreground/30"
            >
              {processedSigs.toLocaleString()} of {totalSigs.toLocaleString()} txns
            </motion.p>
          )}

          <AnimatePresence>
            {showSlowNotice && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="mt-6 rounded-xl border border-foreground/10 bg-foreground/[0.04] backdrop-blur-md px-5 py-4 text-left shadow-[0_0_20px_-4px_hsl(var(--foreground)/0.06)]"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <motion.div
                    className="h-1.5 w-1.5 rounded-full bg-foreground/40"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  />
                  <p className="text-xs font-medium text-foreground/80">
                    taking longer than usual
                  </p>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground/60 pl-3.5">
                  we're experiencing unusually high traffic right now — scan times are higher than expected. hang tight, your results are on the way.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PageTransition>
    );
  }

  if (error) {
    return (
      <PageTransition className="flex min-h-screen flex-col items-center justify-center px-6">
        <h1 className="text-headline text-foreground">scan failed</h1>
        <p className="mt-2 text-body text-muted-foreground/60">{error}</p>
        <button onClick={() => window.location.reload()} className="mt-6 rounded-xl bg-foreground/10 px-6 py-3 text-sm text-foreground hover:bg-foreground/20 transition-all">
          retry
        </button>
      </PageTransition>
    );
  }

  if (!data && !walletParam) {
    return (
      <PageTransition className="flex min-h-screen flex-col items-center justify-center px-6">
        <h1 className="text-headline text-foreground">wallet dashboard</h1>
        <p className="mt-2 text-body text-muted-foreground/60">enter a wallet address to begin analysis.</p>
        <div className="mt-8 flex w-full max-w-md gap-2">
          <input
            type="text" value={wallet} onChange={(e) => setWallet(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && wallet) window.location.href = `/dashboard?wallet=${wallet}`; }}
            placeholder="solana wallet address"
            className="flex-1 rounded-xl border border-border/40 bg-card/20 px-5 py-3.5 text-body text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-foreground/15"
          />
          <button
            onClick={() => { if (wallet) window.location.href = `/dashboard?wallet=${wallet}`; }}
            className="rounded-xl bg-foreground px-5 py-3.5 text-body font-medium text-primary-foreground transition-all hover:-translate-y-px"
          >scan</button>
        </div>
      </PageTransition>
    );
  }

  // Coming soon state for All Time
  if (comingSoon && !data) {
    return (
      <PageTransition>
        <Section className="pt-16 pb-8">
          <div className="flex items-center justify-between mb-10">
            <FadeIn>
              <p className="font-mono text-caption text-muted-foreground/50">{walletParam.slice(0, 12)}...{walletParam.slice(-8)}</p>
            </FadeIn>
            <RangeSelector />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border/15 bg-card/15 p-16 text-center"
          >
            <Lock className="h-6 w-6 text-muted-foreground/25 mx-auto mb-4" />
            <h3 className="text-title text-foreground mb-2">all-time scan</h3>
            <p className="text-body text-muted-foreground/50 max-w-sm mx-auto">
              full lifetime scans launching soon. try 7D or 30D for fast results now.
            </p>
            <span className="mt-4 inline-block rounded-full bg-foreground/5 px-3 py-1 text-[10px] font-medium uppercase tracking-widest text-muted-foreground/40">
              coming soon
            </span>
          </motion.div>
        </Section>
      </PageTransition>
    );
  }

  if (!data) return null;

  // Build program breakdown
  const programEntries = Object.entries(data.program_breakdown || {})
    .sort(([, a], [, b]) => b.fees - a.fees)
    .slice(0, 6);

  const programData = programEntries.map(([name, d]) => ({
    name, value: d.count, sol: d.fees,
  }));

  const failedRate = data.total_tx > 0 ? (data.total_failed_fees_sol / data.total_fees_sol) : 0;
  const efficiencyScore = Math.max(0, Math.round((1 - failedRate) * 100));
  const avgFee = data.total_tx > 0 ? data.total_fees_sol / data.total_tx : 0;

  // Fee composition segments
  const feeSegments = [
    { label: "trading", value: data.total_trading_fees_sol, color: "bg-foreground/70" },
    { label: "priority", value: data.total_priority_fees_sol, color: "bg-foreground/45" },
    { label: "failed", value: data.total_failed_fees_sol, color: "bg-foreground/20" },
  ].filter(s => s.value > 0);
  const maxSegment = Math.max(...feeSegments.map(s => s.value), 0.000001);

  return (
    <PageTransition>
      {/* Hero — Big total fees number */}
      <Section className="pt-20 pb-6">
        <div className="flex items-center justify-between mb-10">
          <FadeIn>
            <p className="font-mono text-caption text-muted-foreground/50">{walletParam.slice(0, 12)}...{walletParam.slice(-8)}</p>
          </FadeIn>
          <div className="flex items-center gap-3">
            <ShareButton wallet={walletParam} />
            <RangeSelector />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={range}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            {/* Hero card — big number */}
            <FadeIn>
              <div className="rounded-2xl border border-border/15 bg-card/15 p-8 lg:p-10">
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/40 mb-3">total fees burned</p>
                    <p className="font-mono text-4xl lg:text-5xl font-light text-foreground tracking-tight">
                      <AnimatedCounter value={data.total_fees_sol} suffix="" decimals={6} />
                      <span className="text-muted-foreground/40 ml-2 text-2xl lg:text-3xl">sol</span>
                    </p>
                  </div>
                  <div className="flex gap-8 lg:gap-10">
                    {[
                      { label: "transactions", value: data.total_tx },
                      { label: "dex trades", value: data.total_trading_tx },
                    ].map((s) => (
                      <div key={s.label}>
                        <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/40">{s.label}</p>
                        <p className="mt-1 font-mono text-xl font-light text-foreground">
                          <AnimatedCounter value={s.value} decimals={0} />
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Fee distribution bar — inline */}
                <div className="mt-8 pt-6 border-t border-border/10">
                  <div className="flex items-center gap-6 mb-3">
                    {feeSegments.map((seg) => (
                      <div key={seg.label} className="flex items-center gap-2">
                        <div className={`h-2 w-2 rounded-full ${seg.color}`} />
                        <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground/50">{seg.label}</span>
                        <span className="font-mono text-[11px] text-foreground/60">{((seg.value / data.total_fees_sol) * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border/10 flex">
                    {feeSegments.map((seg, i) => (
                      <motion.div
                        key={seg.label}
                        className={`h-full ${seg.color}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(seg.value / data.total_fees_sol) * 100}%` }}
                        transition={{ duration: 1.2, delay: 0.3 + i * 0.15, ease: "easeOut" }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </FadeIn>

            {/* Stat grid — 3x2 asymmetric */}
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              {[
                { label: "trading fees", value: data.total_trading_fees_sol, suffix: " sol", decimals: 6 },
                { label: "priority fees", value: data.total_priority_fees_sol, suffix: " sol", decimals: 6 },
                { label: "failed tx fees", value: data.total_failed_fees_sol, suffix: " sol", decimals: 6 },
                { label: "peak fee", value: data.peak_fee_sol, suffix: " sol", decimals: 6 },
              ].map((m, i) => (
                <FadeIn key={m.label} delay={0.1 + i * 0.04}>
                  <div className="rounded-xl border border-border/15 bg-card/15 p-5">
                    <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/45">{m.label}</p>
                    <p className="mt-2 font-mono text-lg font-light text-foreground">
                      <AnimatedCounter value={m.value} suffix={m.suffix} decimals={m.decimals} />
                    </p>
                  </div>
                </FadeIn>
              ))}
            </div>

            {/* Middle row: Insights + Efficiency score */}
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <FadeIn delay={0.25}>
                <div className="rounded-2xl border border-border/12 bg-card/12 p-7 h-full">
                  <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/35 mb-4">insights</p>
                  <div className="space-y-3">
                    {data.most_used_program && data.most_used_program !== "none" && (
                      <p className="text-body text-muted-foreground/70">
                        highest fee concentration on <span className="text-foreground font-medium">{data.most_used_program}</span>.
                      </p>
                    )}
                    <p className="text-body text-muted-foreground/70">
                      <span className="text-foreground font-medium">{((data.total_trading_tx / Math.max(data.total_tx, 1)) * 100).toFixed(1)}%</span> of your transactions are dex trades.
                    </p>
                    {data.total_failed_fees_sol > 0 && (
                      <p className="text-body text-muted-foreground/70">
                        you've burned <span className="text-foreground font-medium">{data.total_failed_fees_sol.toFixed(6)} sol</span> on failed transactions.
                      </p>
                    )}
                    {avgFee > 0 && (
                      <p className="text-body text-muted-foreground/70">
                        averaging <span className="text-foreground font-medium">{avgFee.toFixed(9)} sol</span> per transaction.
                      </p>
                    )}
                    {avgFee > 0 && (
                      <p className="text-body text-muted-foreground/70">
                        at current rates, <span className="text-foreground font-medium">{Math.round(data.total_fees_sol / avgFee).toLocaleString()} more txns</span> would double your spend.
                      </p>
                    )}
                  </div>
                </div>
              </FadeIn>

              <FadeIn delay={0.3}>
                <div className="rounded-2xl border border-border/12 bg-card/12 p-7 h-full">
                  <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/35 mb-5">wallet efficiency</p>
                  <div className="flex items-center gap-6 mb-6">
                    <div className="relative h-24 w-24 shrink-0">
                      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
                        <circle cx="40" cy="40" r="34" fill="none" stroke="hsl(0,0%,8%)" strokeWidth="3" />
                        <motion.circle cx="40" cy="40" r="34" fill="none" stroke="hsl(0,0%,55%)" strokeWidth="3" strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 34}
                          initial={{ strokeDashoffset: 2 * Math.PI * 34 }}
                          whileInView={{ strokeDashoffset: 2 * Math.PI * 34 * (1 - efficiencyScore / 100) }}
                          viewport={{ once: true }}
                          transition={{ duration: 1.5, ease: "easeOut" }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="font-mono text-2xl font-light text-foreground">
                          <AnimatedCounter value={efficiencyScore} decimals={0} />
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground/40 leading-relaxed">
                      based on success rate, trading activity, and fee optimization
                    </p>
                  </div>
                  <div className="space-y-4">
                    <AnimatedBar label="success rate" value={Math.round((1 - failedRate) * 100)} color="bg-foreground/50" />
                    <AnimatedBar label="trading ratio" value={Math.round((data.total_trading_tx / Math.max(data.total_tx, 1)) * 100)} color="bg-foreground/40" />
                    <AnimatedBar label="priority fee usage" value={Math.min(100, Math.round((data.total_priority_fees_sol / Math.max(data.total_fees_sol, 0.000001)) * 100))} color="bg-foreground/50" />
                  </div>
                </div>
              </FadeIn>
            </div>
          </motion.div>
        </AnimatePresence>
      </Section>

      {/* Programs — pie + list + fee composition */}
      {programData.length > 0 && (
        <Section className="py-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <ScrollFadeIn>
              <div className="rounded-2xl border border-border/15 bg-card/15 p-7 h-full flex flex-col items-center justify-center">
                <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/35 mb-4 self-start">program breakdown</p>
                <PieChart width={200} height={200}>
                  <Pie data={programData} dataKey="value" cx="50%" cy="50%" innerRadius={50} outerRadius={85} strokeWidth={0} animationDuration={1200} animationEasing="ease-out">
                    {programData.map((_, i) => <Cell key={i} fill={pieColors[i % pieColors.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(0,0%,5%)", border: "1px solid hsl(0,0%,12%)", borderRadius: 10, color: "hsl(0,0%,90%)", fontSize: 12 }} />
                </PieChart>
              </div>
            </ScrollFadeIn>

            <ScrollFadeIn delay={0.05}>
              <div className="rounded-2xl border border-border/15 bg-card/15 p-7 h-full">
                <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/35 mb-5">top programs</p>
                <div className="space-y-4">
                  {programData.map((p, i) => (
                    <motion.div key={p.name} initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, duration: 0.4 }}
                      className="flex items-center justify-between py-1 group">
                      <div className="flex items-center gap-3">
                        <div className="h-2.5 w-2.5 rounded-full transition-transform group-hover:scale-125" style={{ background: pieColors[i % pieColors.length] }} />
                        <span className="text-body text-foreground">{p.name}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-caption text-muted-foreground/40">{p.value} txns</span>
                        <span className="font-mono text-[12px] text-foreground">{p.sol.toFixed(6)}</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </ScrollFadeIn>

            <ScrollFadeIn delay={0.1}>
              <div className="rounded-2xl border border-border/15 bg-card/15 p-7 h-full">
                <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/35 mb-5">fee breakdown</p>
                <div className="space-y-5">
                  {feeSegments.map((seg, i) => (
                    <div key={seg.label}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] text-muted-foreground/60">{seg.label}</span>
                        <span className="font-mono text-[12px] text-foreground/80">{seg.value.toFixed(6)} sol</span>
                      </div>
                      <div className="h-[6px] w-full overflow-hidden rounded-full bg-border/15">
                        <motion.div
                          className={`h-full rounded-full ${seg.color}`}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${(seg.value / maxSegment) * 100}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.8, delay: i * 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 pt-4 border-t border-border/10 flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/30">avg / tx</span>
                  <span className="font-mono text-sm text-foreground">{avgFee.toFixed(9)} sol</span>
                </div>
              </div>
            </ScrollFadeIn>
          </div>
        </Section>
      )}

      {/* Footer */}
      <Section className="py-8 pb-24">
        <ScrollFadeIn className="text-center">
          <p className="text-caption text-muted-foreground/30">
            scanned at {new Date(data.scanned_at).toLocaleString()}
          </p>
          <div className="mt-3 flex items-center justify-center gap-3">
            <button
              onClick={() => runScan(walletParam, range, true)}
              className="rounded-xl border border-border/20 px-5 py-2.5 text-xs text-muted-foreground/50 hover:text-foreground hover:border-foreground/20 transition-all"
            >
              rescan wallet
            </button>
          </div>
        </ScrollFadeIn>
      </Section>
    </PageTransition>
  );
};

export default Dashboard;
