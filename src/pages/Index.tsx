import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import feezLogo from "@/assets/feez-logo.png";
import { Section, ScrollFadeIn, AnimatedCounter } from "@/components/shared";
import { ArrowRight, Zap, Shield, BarChart3 } from "lucide-react";

const mockChartPoints = Array.from({ length: 40 }, (_, i) => ({
  x: i,
  y: 30 + Math.sin(i * 0.35) * 20 + Math.random() * 6,
}));

const walletSnippets = [
  "7xKz...m2Pf", "DezX...q4Wk", "9bTr...pL3n", "Hm4j...k8Ys", "3vNq...w7Rd",
  "Fk9x...tB2m", "8pLn...vQ4z", "Aw3j...nR7k", "5mXb...hJ9t", "Kd2w...fP6s",
];

const Landing = () => {
  const [wallet, setWallet] = useState("");
  const hasSeenIntro = sessionStorage.getItem("feez-intro-seen");
  const [phase, setPhase] = useState<"intro" | "ready">(hasSeenIntro ? "ready" : "intro");
  const navigate = useNavigate();
  const [tickerValue, setTickerValue] = useState(0);

  useEffect(() => {
    if (phase === "intro") {
      const t = setTimeout(() => {
        setPhase("ready");
        sessionStorage.setItem("feez-intro-seen", "1");
      }, 1800);
      return () => clearTimeout(t);
    }
  }, [phase]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTickerValue((v) => v + Math.random() * 0.004 + 0.0001);
    }, 1100);
    return () => clearInterval(interval);
  }, []);

  const handleScan = () => {
    if (wallet.trim()) navigate(`/dashboard?wallet=${wallet.trim()}`);
  };

  const chartPath = useMemo(() => {
    const w = 500, h = 120;
    return mockChartPoints
      .map((p, i) => `${i === 0 ? "M" : "L"} ${(p.x / 39) * w} ${h - (p.y / 60) * h}`)
      .join(" ");
  }, []);

  return (
    <div className="relative">
      {/* Cinematic intro */}
      {phase === "intro" && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.5, delay: 1.3 }}
          onAnimationComplete={() => {}}
          className="fixed inset-0 z-30 flex items-center justify-center bg-background"
        >
          <motion.img
            src={feezLogo}
            alt="Feez"
            className="h-12 w-12"
            initial={{ opacity: 0, scale: 0.85, filter: "blur(6px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          />
        </motion.div>
      )}

      {/* Hero */}
      <section className="relative flex min-h-screen flex-col items-center justify-center px-6">
        {/* Ambient glow */}
        <div className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[800px] rounded-full bg-gradient-radial from-foreground/[0.03] to-transparent blur-3xl" />

        <motion.div
          initial={{ opacity: 0 }}
          animate={phase === "ready" ? { opacity: 1 } : {}}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex w-full max-w-[800px] flex-col items-center text-center"
        >
          {/* Hero branding */}
          <motion.div
            className="mb-8 flex items-center gap-3"
            initial={{ opacity: 0, y: 12 }}
            animate={phase === "ready" ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            <img src={feezLogo} alt="feez" className="h-8 w-8 opacity-60" />
            <span className="text-lg font-medium tracking-tight text-muted-foreground/50">feez</span>
          </motion.div>
          <motion.h1
            className="text-display text-foreground"
            initial={{ opacity: 0, y: 24 }}
            animate={phase === "ready" ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            We don't track gains.
          </motion.h1>
          <motion.h1
            className="text-display text-foreground"
            initial={{ opacity: 0, y: 24 }}
            animate={phase === "ready" ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            We track friction.
          </motion.h1>

          <motion.p
            className="mt-6 max-w-md text-body-lg text-muted-foreground"
            initial={{ opacity: 0, y: 14 }}
            animate={phase === "ready" ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            Feez reveals exactly how much Solana you've burned in transaction fees — and why.
          </motion.p>

          {/* Wallet input */}
          <motion.div
            className="mt-8 w-full max-w-md"
            initial={{ opacity: 0, y: 18 }}
            animate={phase === "ready" ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.8 }}
          >
            <div className="relative flex items-center rounded-xl border border-border/30 bg-card/15 transition-all duration-300 focus-within:border-foreground/15 focus-within:shadow-[0_0_40px_-12px_hsl(0_0%_100%/0.04)]">
              <input
                type="text"
                value={wallet}
                onChange={(e) => setWallet(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleScan()}
                placeholder="paste solana wallet address"
                className="flex-1 bg-transparent px-5 py-3 text-sm text-foreground placeholder:text-muted-foreground/30 outline-none"
              />
              <button
                onClick={handleScan}
                className="mr-1.5 flex items-center gap-1.5 rounded-lg bg-foreground/10 px-4 py-2 text-xs font-medium text-foreground transition-all duration-200 hover:bg-foreground/20"
              >
                scan <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </motion.div>

          {/* Dashboard preview */}
          <motion.div
            className="mt-20 w-full max-w-[680px]"
            initial={{ opacity: 0, y: 60 }}
            animate={phase === "ready" ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 1.1, delay: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="rounded-2xl border border-border/20 bg-card/30 p-6 shadow-[0_40px_120px_-30px_hsl(0_0%_0%/0.9)]"
            >
              <div className="flex items-center justify-between border-b border-border/15 pb-3">
                <div className="flex gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/15" />
                  <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/15" />
                  <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/15" />
                </div>
                <span className="font-mono text-caption text-muted-foreground/40">feez — analytics</span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-4">
                {[
                  { label: "Fees", val: tickerValue.toFixed(4), unit: " SOL" },
                  { label: "Txns", val: "12,384", unit: "" },
                  { label: "Avg", val: "0.000296", unit: " SOL" },
                  { label: "Score", val: "74", unit: "/100" },
                ].map((m) => (
                  <div key={m.label} className="text-center">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground/40">{m.label}</p>
                    <p className="mt-1.5 font-mono text-label text-foreground/70">
                      {m.val}<span className="text-muted-foreground/30">{m.unit}</span>
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <svg viewBox="0 0 500 120" className="w-full overflow-visible">
                  <defs>
                    <linearGradient id="preview-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(0 0% 100%)" stopOpacity="0.06" />
                      <stop offset="100%" stopColor="hsl(0 0% 100%)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={`${chartPath} L 500 120 L 0 120 Z`} fill="url(#preview-grad)" />
                  <motion.path
                    d={chartPath}
                    fill="none"
                    stroke="hsl(0 0% 45%)"
                    strokeWidth="1.5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 2.5, delay: 1.3, ease: "easeOut" }}
                  />
                </svg>
              </div>

              <div className="mt-2 overflow-hidden border-t border-border/15 pt-2">
                <div className="flex whitespace-nowrap animate-ticker">
                  {[...walletSnippets, ...walletSnippets].map((w, i) => (
                    <span key={i} className="mx-4 font-mono text-[10px] text-muted-foreground/25">
                      {w} → 0.{Math.floor(Math.random() * 9000 + 1000)} SOL
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </section>

      {/* Section: Why Fees Matter */}
      <Section className="py-32">
        <ScrollFadeIn>
          <div className="max-w-2xl">
            <p className="text-caption uppercase tracking-[0.2em] text-muted-foreground/40">The invisible tax</p>
            <h2 className="mt-4 text-headline text-foreground">
              Every onchain action has a cost.
              <br />
              <span className="text-muted-foreground">Most users never see it.</span>
            </h2>
            <p className="mt-5 text-body-lg leading-relaxed text-muted-foreground/70">
              Swaps, mints, transfers, failed transactions — they all burn SOL. Feez makes the invisible visible, so you can optimize every interaction.
            </p>
          </div>
        </ScrollFadeIn>
      </Section>

      {/* Section: Built for */}
      <Section className="pb-32">
        <ScrollFadeIn>
          <p className="text-caption uppercase tracking-[0.2em] text-muted-foreground/40">Built for</p>
        </ScrollFadeIn>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Zap, title: "DeFi Traders", desc: "Track DEX routing efficiency and compare fee spend across Jupiter, Raydium, and Orca." },
            { icon: Shield, title: "NFT Creators", desc: "Understand mint costs, failed transaction burn, and optimize collection launches." },
            { icon: BarChart3, title: "Protocol Teams", desc: "Analyze fee patterns across user wallets and benchmark against network averages." },
          ].map((card, i) => (
            <ScrollFadeIn key={card.title} delay={i * 0.08}>
              <div className="group rounded-2xl border border-border/20 bg-card/20 p-8 transition-all duration-300 hover:border-border/40 hover:bg-card/40 hover:shadow-[0_0_50px_-12px_hsl(0_0%_100%/0.04)] hover:-translate-y-0.5">
                <card.icon className="h-5 w-5 text-muted-foreground/50 transition-colors group-hover:text-foreground/70" strokeWidth={1.5} />
                <h3 className="mt-5 text-title text-foreground">{card.title}</h3>
                <p className="mt-2.5 text-body text-muted-foreground/60 leading-relaxed">{card.desc}</p>
              </div>
            </ScrollFadeIn>
          ))}
        </div>
      </Section>

      {/* Scrolling activity strip */}
      <div className="border-y border-border/10 py-5 overflow-hidden">
        <div className="flex whitespace-nowrap animate-ticker">
          {[...walletSnippets, ...walletSnippets, ...walletSnippets].map((w, i) => (
            <span key={i} className="mx-8 font-mono text-caption text-muted-foreground/20">
              {w} burned 0.{Math.floor(Math.random() * 9000 + 1000)} SOL
            </span>
          ))}
        </div>
      </div>

      {/* Global counter */}
      <Section className="py-28">
        <ScrollFadeIn className="text-center">
          <p className="text-caption uppercase tracking-[0.2em] text-muted-foreground/40">Total SOL burned globally (est.)</p>
          <p className="mt-4 font-mono text-headline font-light text-foreground/50">
            <AnimatedCounter value={847293.47} decimals={2} duration={3} />
            <span className="text-muted-foreground/30"> SOL</span>
          </p>
        </ScrollFadeIn>
      </Section>

      {/* Features grid */}
      <Section className="pb-32">
        <ScrollFadeIn>
          <p className="text-caption uppercase tracking-[0.2em] text-muted-foreground/40">Capabilities</p>
          <h2 className="mt-4 text-headline text-foreground">Everything you need to understand fee friction.</h2>
        </ScrollFadeIn>
        <div className="mt-10 grid gap-px rounded-2xl border border-border/15 overflow-hidden bg-border/10 sm:grid-cols-2 lg:grid-cols-3">
          {[
            "Real-Time Fee Breakdown",
            "Historical Fee Trends",
            "Fee Per Program Analytics",
            "NFT Mint Cost Tracking",
            "DEX Trading Fee Analysis",
            "Wallet Efficiency Score",
            "Time-of-Day Patterns",
            "SOL ↔ USD Tracking",
            "Burn Tokens Without SOL",
          ].map((feature, i) => (
            <ScrollFadeIn key={feature} delay={i * 0.03}>
              <div className="bg-background px-7 py-6 transition-colors duration-200 hover:bg-card/30">
                <p className="text-body text-foreground">{feature}</p>
              </div>
            </ScrollFadeIn>
          ))}
        </div>
      </Section>

      {/* CTA */}
      <Section className="pb-40">
        <ScrollFadeIn className="text-center">
          <h2 className="text-headline text-foreground">See the cost of being onchain.</h2>
          <p className="mt-4 text-body-lg text-muted-foreground/60 max-w-md mx-auto">
            Paste your wallet. Get the full picture. Zero setup.
          </p>
        </ScrollFadeIn>
      </Section>
    </div>
  );
};

export default Landing;
