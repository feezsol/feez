import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Section, PageTransition, FadeIn, AnimatedCounter } from "@/components/shared";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";

const genMiniChart = (seed: number) =>
  Array.from({ length: 20 }, (_, i) => ({ v: Math.sin(i * 0.4 + seed) * 20 + 30 + Math.random() * 10 }));

const mockData = (seed: number) => ({
  totalFees: +(seed * 1.234).toFixed(3),
  avgFee: +(seed * 0.000234).toFixed(6),
  topProgram: ["Jupiter", "Raydium", "Magic Eden"][seed % 3],
  efficiency: Math.round(60 + seed * 7) % 100,
  txPerDay: Math.round(12 + seed * 3.7),
  nftCost: +(seed * 0.045).toFixed(3),
  dexSpend: +(seed * 0.89).toFixed(3),
});

const CompareWallets = () => {
  const [wallet1, setWallet1] = useState("");
  const [wallet2, setWallet2] = useState("");
  const [compared, setCompared] = useState(false);

  const data1 = mockData(3);
  const data2 = mockData(7);
  const chart1 = useMemo(() => genMiniChart(3), []);
  const chart2 = useMemo(() => genMiniChart(7), []);

  const rows = [
    { label: "Total Fees", v1: data1.totalFees, v2: data2.totalFees, unit: " SOL", delta: -18 },
    { label: "Avg Fee / Tx", v1: data1.avgFee, v2: data2.avgFee, unit: " SOL", delta: -22 },
    { label: "Efficiency", v1: data1.efficiency, v2: data2.efficiency, unit: "/100", delta: 12 },
    { label: "Tx / Day", v1: data1.txPerDay, v2: data2.txPerDay, unit: "", delta: -34 },
    { label: "NFT Mint Cost", v1: data1.nftCost, v2: data2.nftCost, unit: " SOL", delta: -56 },
    { label: "DEX Spend", v1: data1.dexSpend, v2: data2.dexSpend, unit: " SOL", delta: -57 },
  ];

  const feeDelta = Math.abs(data1.totalFees - data2.totalFees);
  const walletAMore = data1.totalFees > data2.totalFees;

  const DeltaIcon = ({ delta }: { delta: number }) => {
    if (delta === 0) return <Minus className="h-3 w-3 text-muted-foreground/30" />;
    return delta > 0
      ? <ArrowUp className="h-3 w-3 text-emerald-400/70" />
      : <ArrowDown className="h-3 w-3 text-red-400/60" />;
  };

  const MiniChart = ({ data, color }: { data: { v: number }[]; color: string }) => (
    <ResponsiveContainer width="100%" height={60}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id={`mc-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.15} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={`url(#mc-${color})`} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );

  return (
    <PageTransition>
      <Section className="pt-16 pb-10">
        <h1 className="text-headline text-foreground">Compare Wallets</h1>
        <p className="mt-2 text-body text-muted-foreground/60">Side-by-side fee duel.</p>

        <div className="mt-10 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input type="text" value={wallet1} onChange={(e) => setWallet1(e.target.value)} placeholder="Wallet A"
            className="rounded-xl border border-border/30 bg-card/20 px-5 py-4 text-body text-foreground placeholder:text-muted-foreground/35 outline-none focus:border-foreground/15 transition-all" />
          <input type="text" value={wallet2} onChange={(e) => setWallet2(e.target.value)} placeholder="Wallet B"
            className="rounded-xl border border-border/30 bg-card/20 px-5 py-4 text-body text-foreground placeholder:text-muted-foreground/35 outline-none focus:border-foreground/15 transition-all" />
          <button onClick={() => { if (wallet1 && wallet2) setCompared(true); }}
            className="rounded-xl bg-foreground px-7 py-4 text-body font-medium text-primary-foreground transition-all hover:-translate-y-px hover:shadow-[0_4px_20px_-4px_hsl(0_0%_100%/0.1)]">
            Compare
          </button>
        </div>

        <AnimatePresence>
          {compared && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="mt-10">
              {/* Split charts */}
              <div className="grid gap-4 lg:grid-cols-2 mb-6">
                <FadeIn delay={0.05}>
                  <div className="rounded-2xl border border-border/15 bg-card/15 p-6">
                    <p className="font-mono text-caption text-muted-foreground/40 mb-3">{wallet1.slice(0, 8)}...</p>
                    <MiniChart data={chart1} color="hsl(0,0%,65%)" />
                    <div className="mt-4 flex justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground/35">Total Fees</p>
                        <p className="font-mono text-title text-foreground"><AnimatedCounter value={data1.totalFees} decimals={3} suffix=" SOL" /></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground/35">Efficiency</p>
                        <p className="font-mono text-title text-foreground">{data1.efficiency}/100</p>
                      </div>
                    </div>
                  </div>
                </FadeIn>
                <FadeIn delay={0.1}>
                  <div className="rounded-2xl border border-border/15 bg-card/15 p-6">
                    <p className="font-mono text-caption text-muted-foreground/40 mb-3">{wallet2.slice(0, 8)}...</p>
                    <MiniChart data={chart2} color="hsl(0,0%,45%)" />
                    <div className="mt-4 flex justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground/35">Total Fees</p>
                        <p className="font-mono text-title text-foreground"><AnimatedCounter value={data2.totalFees} decimals={3} suffix=" SOL" /></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground/35">Efficiency</p>
                        <p className="font-mono text-title text-foreground">{data2.efficiency}/100</p>
                      </div>
                    </div>
                  </div>
                </FadeIn>
              </div>

              {/* Comparison meter */}
              <FadeIn delay={0.15}>
                <div className="rounded-xl border border-border/15 bg-card/15 px-6 py-5 mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-caption text-muted-foreground/50">A</span>
                    <span className="text-body text-foreground font-medium">
                      {walletAMore ? "Wallet A" : "Wallet B"} burns <span className="text-foreground">{feeDelta.toFixed(3)} SOL</span> more
                    </span>
                    <span className="font-mono text-caption text-muted-foreground/50">B</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-secondary/40 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-foreground/50"
                      initial={{ width: "50%" }}
                      animate={{ width: walletAMore ? "65%" : "35%" }}
                      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                </div>
              </FadeIn>

              {/* Detail rows */}
              <div className="overflow-hidden rounded-2xl border border-border/15">
                <div className="grid grid-cols-[1fr_1fr_1fr_70px] border-b border-border/15 bg-card/20">
                  <div className="px-5 py-3 text-caption text-muted-foreground/40">Metric</div>
                  <div className="border-l border-border/10 px-5 py-3 font-mono text-caption text-muted-foreground/40">
                    {wallet1.slice(0, 6)}...
                  </div>
                  <div className="border-l border-border/10 px-5 py-3 font-mono text-caption text-muted-foreground/40">
                    {wallet2.slice(0, 6)}...
                  </div>
                  <div className="border-l border-border/10 px-5 py-3 text-caption text-muted-foreground/40">Δ</div>
                </div>
                {rows.map((row, i) => (
                  <motion.div key={row.label}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + i * 0.04, duration: 0.3 }}
                    className="grid grid-cols-[1fr_1fr_1fr_70px] border-b border-border/8 last:border-0 hover:bg-secondary/8 transition-colors"
                  >
                    <div className="px-5 py-4 text-body text-muted-foreground/60">{row.label}</div>
                    <div className="border-l border-border/8 px-5 py-4 font-mono text-label text-foreground">{row.v1}{row.unit}</div>
                    <div className="border-l border-border/8 px-5 py-4 font-mono text-label text-foreground">{row.v2}{row.unit}</div>
                    <div className="border-l border-border/8 px-5 py-4 flex items-center gap-1.5">
                      <DeltaIcon delta={row.delta} />
                      {row.delta !== 0 && (
                        <span className={`font-mono text-caption ${row.delta > 0 ? "text-emerald-400/60" : "text-red-400/50"}`}>
                          {Math.abs(row.delta)}%
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Section>
    </PageTransition>
  );
};

export default CompareWallets;
