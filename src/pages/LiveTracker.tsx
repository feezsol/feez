import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Section, PageTransition, AnimatedCounter } from "@/components/shared";

interface TxEvent {
  id: string;
  program: string;
  fee: number;
  time: string;
  signature: string;
}

const programs = ["Jupiter", "Raydium", "Magic Eden", "Tensor", "Marinade", "Orca", "Phantom"];

const LiveTracker = () => {
  const [events, setEvents] = useState<TxEvent[]>([]);
  const [totalFees, setTotalFees] = useState(0);
  const [connected, setConnected] = useState(false);
  const [velocity, setVelocity] = useState<number[]>([]);
  const [avgFee, setAvgFee] = useState(0);

  useEffect(() => {
    if (!connected) return;
    const interval = setInterval(() => {
      const fee = Math.random() * 0.003 + 0.0001;
      const newEvent: TxEvent = {
        id: Math.random().toString(36).slice(2),
        program: programs[Math.floor(Math.random() * programs.length)],
        fee,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        signature: Math.random().toString(36).slice(2, 10) + "...",
      };
      setEvents((prev) => {
        const next = [newEvent, ...prev].slice(0, 60);
        setAvgFee(next.reduce((a, b) => a + b.fee, 0) / next.length);
        return next;
      });
      setTotalFees((prev) => prev + fee);
      setVelocity((prev) => [...prev, fee].slice(-30));
    }, 1200 + Math.random() * 1500);
    return () => clearInterval(interval);
  }, [connected]);

  return (
    <PageTransition>
      <Section className="pt-16 pb-10">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-headline text-foreground">Live Feed</h1>
            {connected && (
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-red-400 animate-pulse shadow-[0_0_10px_hsl(0_70%_60%/0.5)]" />
                <span className="text-caption text-muted-foreground/50">listening</span>
              </div>
            )}
          </div>
          <button
            onClick={() => setConnected(!connected)}
            className={`rounded-xl px-6 py-3 text-label font-medium transition-all duration-200 ${
              connected
                ? "border border-border/30 text-muted-foreground hover:text-foreground"
                : "bg-foreground text-primary-foreground hover:-translate-y-px hover:shadow-[0_4px_20px_-4px_hsl(0_0%_100%/0.1)]"
            }`}
          >
            {connected ? "Disconnect" : "Start Listening"}
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          {/* Terminal */}
          <div className="rounded-2xl border border-border/15 bg-card/12 font-mono overflow-hidden">
            <div className="flex items-center gap-3 border-b border-border/15 px-6 py-3">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/12" />
                <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/12" />
                <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground/12" />
              </div>
              <span className="text-[10px] text-muted-foreground/35">feez — live terminal</span>
            </div>

            <div className="grid grid-cols-4 border-b border-border/10 px-6 py-2.5">
              {["time", "program", "fee (SOL)", "sig"].map((h) => (
                <span key={h} className="text-[10px] uppercase tracking-wider text-muted-foreground/30">{h}</span>
              ))}
            </div>

            <div className="max-h-[560px] overflow-y-auto">
              <AnimatePresence>
                {events.length === 0 ? (
                  <div className="px-6 py-24 text-center">
                    {connected ? (
                      <motion.div animate={{ opacity: [0.3, 0.8, 0.3] }} transition={{ duration: 2, repeat: Infinity }}>
                        <div className="flex items-center justify-center gap-[3px] mb-4">
                          {Array.from({ length: 20 }).map((_, i) => (
                            <motion.div key={i}
                              animate={{ height: [4, 14 + Math.random() * 12, 4] }}
                              transition={{ duration: 1.5 + Math.random(), repeat: Infinity, delay: i * 0.06 }}
                              className="w-[2px] rounded-full bg-muted-foreground/20"
                            />
                          ))}
                        </div>
                        <p className="text-body text-muted-foreground/40">Waiting for transactions...</p>
                      </motion.div>
                    ) : (
                      <div>
                        <p className="text-body text-muted-foreground/30">Start listening to see live fees.</p>
                        <p className="mt-2 text-caption text-muted-foreground/20">Real-time Solana network fee stream.</p>
                      </div>
                    )}
                  </div>
                ) : (
                  events.map((e) => (
                    <motion.div key={e.id}
                      initial={{ opacity: 0, y: -12, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: "auto" }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="grid grid-cols-4 border-b border-border/6 px-6 py-3 hover:bg-secondary/6 transition-colors"
                    >
                      <span className="text-caption text-muted-foreground/40">{e.time}</span>
                      <span className="text-caption text-foreground/70">{e.program}</span>
                      <span className="text-caption text-foreground">{e.fee.toFixed(6)}</span>
                      <span className="text-caption text-muted-foreground/30">{e.signature}</span>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right panel */}
          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border border-border/15 bg-card/15 p-6">
              <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/40">Session Fees</p>
              <p className="mt-2.5 font-mono text-[22px] font-light text-foreground">
                <AnimatedCounter value={totalFees} decimals={6} suffix=" SOL" duration={0.3} />
              </p>
            </div>
            <div className="rounded-2xl border border-border/15 bg-card/15 p-6">
              <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/40">Events</p>
              <p className="mt-2.5 font-mono text-[22px] font-light text-foreground">{events.length}</p>
            </div>
            <div className="rounded-2xl border border-border/15 bg-card/15 p-6">
              <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/40">Avg Fee</p>
              <p className="mt-2.5 font-mono text-[22px] font-light text-foreground">{avgFee.toFixed(6)}</p>
            </div>
            <div className="rounded-2xl border border-border/15 bg-card/15 p-6">
              <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/40 mb-3">Fee Velocity</p>
              <div className="flex items-end gap-[2px] h-16">
                {velocity.length > 0 ? velocity.map((v, i) => (
                  <motion.div key={i}
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.min((v / 0.003) * 100, 100)}%` }}
                    className="flex-1 rounded-sm bg-foreground/15 hover:bg-foreground/25 transition-colors"
                  />
                )) : (
                  <div className="w-full h-full flex items-center justify-center text-caption text-muted-foreground/20">—</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Section>
    </PageTransition>
  );
};

export default LiveTracker;
