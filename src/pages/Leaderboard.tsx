import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Section, PageTransition, AnimatedCounter } from "@/components/shared";
import { Trophy, Search, ExternalLink } from "lucide-react";
import { getLeaderboard, getKolWallets, type WalletFeeData, type KolWallet } from "@/lib/solana-api";

type Tab = "mostPaid" | "kols";
type SortKey = "totalFees" | "peakFee";

const medalColors = ["text-yellow-400", "text-gray-300", "text-amber-600"];

const Leaderboard = () => {
  const [tab, setTab] = useState<Tab>("mostPaid");
  const [sortBy, setSortBy] = useState<SortKey>("totalFees");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [wallets, setWallets] = useState<WalletFeeData[]>([]);
  const [kols, setKols] = useState<KolWallet[]>([]);
  const [loading, setLoading] = useState(true);
  const perPage = 20;

  useEffect(() => {
    Promise.all([getLeaderboard(), getKolWallets()]).then(([lb, kw]) => {
      setWallets(lb);
      setKols(kw);
      setLoading(false);
    });
  }, []);

  // Wallet leaderboard sorting/filtering
  const sorted = [...wallets]
    .sort((a, b) => {
      if (sortBy === "totalFees") return b.total_fees_sol - a.total_fees_sol;
      return b.peak_fee_sol - a.peak_fee_sol;
    })
    .filter((d) => !search || d.wallet.includes(search));

  const filteredKols = kols.filter(
    (k) => !search || k.name.toLowerCase().includes(search.toLowerCase()) || k.wallet.includes(search)
  );

  const paged = sorted.slice(page * perPage, (page + 1) * perPage);
  const pagedKols = filteredKols.slice(page * perPage, (page + 1) * perPage);

  const isKolTab = tab === "kols";
  const totalItems = isKolTab ? filteredKols.length : sorted.length;

  return (
    <PageTransition>
      <Section className="pt-16 pb-10">
        <div className="flex items-end justify-between mb-10">
          <div>
            <h1 className="text-headline text-foreground">leaderboard</h1>
            <p className="mt-2 text-body text-muted-foreground/60">
              {isKolTab
                ? `${kols.length} kol wallets tracked.`
                : wallets.length > 0
                  ? `${wallets.length} wallets scanned and ranked by real fee data.`
                  : "scan wallets to populate the leaderboard."}
            </p>
          </div>
          <div className="hidden sm:block">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground/30">
              {isKolTab ? "kols tracked" : "wallets tracked"}
            </p>
            <p className="font-mono text-title text-foreground">
              <AnimatedCounter value={isKolTab ? kols.length : wallets.length} decimals={0} />
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="flex rounded-xl bg-secondary/20 p-0.5">
            {([
              { key: "mostPaid" as Tab, label: "most paid" },
              { key: "kols" as Tab, label: "kols" },
            ]).map(({ key, label }) => (
              <button key={key}
                onClick={() => { setTab(key); setPage(0); if (key === "mostPaid") setSortBy("totalFees"); }}
                className={`relative rounded-lg px-4 py-2 text-caption transition-colors ${
                  tab === key ? "text-foreground" : "text-muted-foreground/50 hover:text-foreground/60"
                }`}
              >
                {tab === key && (
                  <motion.div layoutId="sort-pill" className="absolute inset-0 rounded-lg bg-accent/50"
                    style={{ zIndex: -1 }} transition={{ type: "spring", bounce: 0.12, duration: 0.4 }} />
                )}
                {label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/30" />
            <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder={isKolTab ? "search kol name or wallet" : "search wallet"}
              className="rounded-xl border border-border/25 bg-card/15 pl-9 pr-4 py-2.5 text-label text-foreground placeholder:text-muted-foreground/30 outline-none focus:border-foreground/15 w-56 transition-all" />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <p className="text-muted-foreground/30 text-sm">loading leaderboard…</p>
          </div>
        ) : isKolTab ? (
          /* KOL Directory */
          kols.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <p className="text-muted-foreground/40 text-sm">no kols tracked yet.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/15">
              <div className="sticky top-0 z-10 grid grid-cols-4 border-b border-border/15 bg-card/30 backdrop-blur-sm px-6 py-3">
                {["#", "name", "wallet", "total fees"].map((h) => (
                  <span key={h} className="text-[10px] uppercase tracking-wider text-muted-foreground/35">{h}</span>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={`kols-${page}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  {pagedKols.map((k, i) => {
                    const rank = page * perPage + i + 1;
                    return (
                      <motion.div key={k.wallet}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.02, duration: 0.25 }}
                        className="group grid grid-cols-4 border-b border-border/8 px-6 py-3.5 transition-all duration-150 hover:bg-secondary/10 last:border-0"
                      >
                        <span className="flex items-center gap-2 text-label text-foreground">
                          {rank <= 3 && <Trophy className={`h-3.5 w-3.5 ${medalColors[rank - 1]}`} strokeWidth={1.5} />}
                          {rank}
                        </span>
                        <span className="text-caption text-foreground font-medium">{k.name}</span>
                        <a
                          href={`/dashboard?wallet=${k.wallet}`}
                          className="font-mono text-caption text-muted-foreground/40 hover:text-foreground/80 transition-colors flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {k.wallet.slice(0, 6)}...{k.wallet.slice(-4)}
                          <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </a>
                        <span className="font-mono text-caption text-foreground">
                          {k.total_fees_sol > 0 ? `${k.total_fees_sol.toFixed(6)} sol` : "—"}
                        </span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>
          )
        ) : (
          /* Wallet Leaderboard */
          wallets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <p className="text-muted-foreground/40 text-sm">no wallets scanned yet.</p>
              <p className="text-muted-foreground/25 text-xs mt-1">scan a wallet from the dashboard to appear here.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/15">
              <div className="sticky top-0 z-10 grid grid-cols-5 border-b border-border/15 bg-card/30 backdrop-blur-sm px-6 py-3">
                {["#", "wallet", "total fees", "trading fees", "top program"].map((h) => (
                  <span key={h} className="text-[10px] uppercase tracking-wider text-muted-foreground/35">{h}</span>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={`${tab}-${page}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  {paged.map((d, i) => {
                    const rank = page * perPage + i + 1;
                    return (
                      <motion.div key={d.wallet}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.02, duration: 0.25 }}
                        className="group grid grid-cols-5 border-b border-border/8 px-6 py-3.5 transition-all duration-150 hover:bg-secondary/10 last:border-0 cursor-pointer"
                        onClick={() => window.location.href = `/dashboard?wallet=${d.wallet}`}
                      >
                        <span className="flex items-center gap-2 text-label text-foreground">
                          {rank <= 3 && <Trophy className={`h-3.5 w-3.5 ${medalColors[rank - 1]}`} strokeWidth={1.5} />}
                          {rank}
                        </span>
                        <span className="font-mono text-caption text-muted-foreground/40 group-hover:text-foreground/60 transition-colors">
                          {d.wallet.slice(0, 6)}...{d.wallet.slice(-4)}
                        </span>
                        <span className="font-mono text-caption text-foreground">{d.total_fees_sol.toFixed(6)} sol</span>
                        <span className="font-mono text-caption text-foreground/60">{d.total_trading_fees_sol.toFixed(6)} sol</span>
                        <span className="text-caption text-muted-foreground/50">{d.most_used_program || "—"}</span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>
          )
        )}

        {totalItems > perPage && (
          <div className="mt-6 flex items-center justify-center gap-4">
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}
              className="rounded-xl border border-border/25 px-5 py-2.5 text-caption text-foreground disabled:opacity-15 transition-all hover:-translate-y-px">
              previous
            </button>
            <span className="text-caption text-muted-foreground/35">page {page + 1}</span>
            <button onClick={() => setPage(page + 1)} disabled={(page + 1) * perPage >= totalItems}
              className="rounded-xl border border-border/25 px-5 py-2.5 text-caption text-foreground disabled:opacity-15 transition-all hover:-translate-y-px">
              next
            </button>
          </div>
        )}
      </Section>
    </PageTransition>
  );
};

export default Leaderboard;
