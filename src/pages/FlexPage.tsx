import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PageTransition, Section } from "@/components/shared";
import { supabase } from "@/integrations/supabase/client";
import { Send, Download, Sparkles, Crown, Flame } from "lucide-react";
import feezLogo from "@/assets/feez-logo.png";
import { getCachedScan, type WalletFeeData } from "@/lib/solana-api";

interface FlexMessage {
  id: string;
  display_name: string;
  wallet_address: string | null;
  message: string | null;
  flex_card: any;
  created_at: string;
}

interface FlexCardData {
  wallet: string;
  totalFees: number;
  totalTxns: number;
  topProgram: string;
  peakDay: string;
}

const walletDataToCard = (wallet: string, data: WalletFeeData): FlexCardData => ({
  wallet,
  totalFees: data.total_fees_sol,
  totalTxns: data.total_tx,
  topProgram: data.most_used_program || "none",
  peakDay: `peak: ${data.peak_fee_sol.toFixed(6)} sol`,
});

const FlexCard = ({ data, onDownload, compact }: { data: FlexCardData; onDownload?: () => void; compact?: boolean }) => {
  const shortWallet = `${data.wallet.slice(0, 6)}...${data.wallet.slice(-4)}`;
  return (
    <div className={`flex-card relative overflow-hidden rounded-xl border border-border/20 bg-gradient-to-br from-card/60 via-card/30 to-background ${compact ? 'p-4' : 'p-6'}`} id="flex-card-render">
      <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, hsl(var(--foreground)) 1px, transparent 1px), radial-gradient(circle at 80% 70%, hsl(var(--foreground)) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-foreground/10 to-transparent" />
      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <img src={feezLogo} alt="feez" className="h-4 w-4 opacity-40" />
            <span className="text-[10px] text-muted-foreground/30 tracking-widest uppercase">feez flex</span>
          </div>
          {onDownload && (
            <button onClick={onDownload} className="text-muted-foreground/30 hover:text-foreground/60 transition-colors">
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <p className="font-mono text-xs text-muted-foreground/50 mb-3">{shortWallet}</p>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground/30">lifetime fees</p>
            <p className="font-mono text-lg text-foreground mt-0.5">{data.totalFees}<span className="text-muted-foreground/30 text-xs ml-1">sol</span></p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground/30">transactions</p>
            <p className="font-mono text-lg text-foreground mt-0.5">{data.totalTxns.toLocaleString()}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground/30">top program</p>
            <p className="text-sm text-foreground/70 mt-0.5 truncate">{data.topProgram}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground/30">peak burn</p>
            <p className="text-sm text-foreground/70 mt-0.5">{data.peakDay}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

const FlexPage = () => {
  const [displayName, setDisplayName] = useState("");
  const [sessionName, setSessionName] = useState<string | null>(null);
  const [sessionWallet, setSessionWallet] = useState<string | null>(null);
  const [walletInput, setWalletInput] = useState("");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<FlexMessage[]>([]);
  const [generatedCard, setGeneratedCard] = useState<FlexCardData | null>(null);
  const [lastSent, setLastSent] = useState(0);
  const [flexWalletInput, setFlexWalletInput] = useState("");
  const [cardLoading, setCardLoading] = useState(false);
  const [cardError, setCardError] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load messages
  useEffect(() => {
    const loadMessages = async () => {
      const { data } = await supabase
        .from("flex_messages")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(100);
      if (data) setMessages(data as FlexMessage[]);
    };
    loadMessages();

    const channel = supabase
      .channel("flex-chat")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "flex_messages" }, (payload) => {
        setMessages((prev) => [...prev, payload.new as FlexMessage]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Auto scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleJoin = () => {
    if (displayName.trim().length >= 1 && displayName.trim().length <= 30) {
      setSessionName(displayName.trim());
      setSessionWallet(walletInput.trim() || null);
    }
  };

  const handleSend = async () => {
    if (!sessionName || !message.trim()) return;
    if (Date.now() - lastSent < 3000) return;
    if (message.length > 280) return;

    setLastSent(Date.now());
    const msg = message.trim();
    setMessage("");

    await supabase.from("flex_messages").insert({
      display_name: sessionName,
      wallet_address: sessionWallet,
      message: msg,
    });
  };

  // Cache-only card generation — no scanning
  const handleGenerateCard = async () => {
    if (!flexWalletInput.trim()) return;
    setCardLoading(true);
    setCardError("");

    try {
      const data = await getCachedScan(flexWalletInput.trim());
      if (data) {
        setGeneratedCard(walletDataToCard(flexWalletInput.trim(), data));
      } else {
        setCardError("wallet not scanned yet. scan it from the dashboard first.");
      }
    } catch (err: any) {
      setCardError(err.message || "failed to load wallet data");
    }

    setCardLoading(false);
  };

  const handlePostCard = async () => {
    if (!sessionName || !generatedCard) return;
    if (Date.now() - lastSent < 3000) return;
    setLastSent(Date.now());

    await supabase.from("flex_messages").insert({
      display_name: sessionName,
      wallet_address: sessionWallet,
      flex_card: generatedCard as unknown as import("@/integrations/supabase/types").Json,
    });
  };

  const handleDownload = useCallback(() => {
    if (!generatedCard) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, 1120, 550);

    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.font = "11px monospace";
    ctx.fillText("FEEZ FLEX", 80, 90);

    const short = `${generatedCard.wallet.slice(0, 6)}...${generatedCard.wallet.slice(-4)}`;
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.font = "16px monospace";
    ctx.fillText(short, 80, 140);

    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.font = "11px sans-serif";
    ctx.fillText("LIFETIME FEES", 80, 210);
    ctx.fillStyle = "#ffffff";
    ctx.font = "48px monospace";
    ctx.fillText(`${generatedCard.totalFees} SOL`, 80, 270);

    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.font = "11px sans-serif";
    ctx.fillText("TRANSACTIONS", 80, 340);
    ctx.fillStyle = "#ffffff";
    ctx.font = "36px monospace";
    ctx.fillText(generatedCard.totalTxns.toLocaleString(), 80, 385);

    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.font = "11px sans-serif";
    ctx.fillText("TOP PROGRAM", 80, 450);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "20px sans-serif";
    ctx.fillText(generatedCard.topProgram, 80, 480);

    ctx.fillText("PEAK DAY", 500, 420);
    ctx.fillText(generatedCard.peakDay, 500, 450);

    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.font = "10px monospace";
    ctx.fillText("feez.app", 1050, 570);

    const link = document.createElement("a");
    link.download = "feez-flex-card.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [generatedCard]);

  // Entry gate
  if (!sessionName) {
    return (
      <PageTransition>
        <div className="flex min-h-screen items-center justify-center px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full max-w-sm"
          >
            <div className="flex items-center justify-center gap-2 mb-3">
              <Flame className="h-5 w-5 text-foreground/40" />
            </div>
            <h1 className="text-headline text-foreground text-center mb-2">flex your friction.</h1>
            <p className="text-body text-muted-foreground/50 text-center mb-10">see who really burns blockspace.</p>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-muted-foreground/30 mb-2 block">display name *</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                  maxLength={30}
                  placeholder="your name"
                  className="w-full rounded-xl border border-border/25 bg-card/15 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/25 outline-none focus:border-foreground/15 transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-widest text-muted-foreground/30 mb-2 block">wallet address (optional)</label>
                <input
                  type="text"
                  value={walletInput}
                  onChange={(e) => setWalletInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                  placeholder="paste solana wallet"
                  className="w-full rounded-xl border border-border/25 bg-card/15 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/25 outline-none focus:border-foreground/15 transition-all"
                />
              </div>
              <button
                onClick={handleJoin}
                disabled={!displayName.trim()}
                className="w-full rounded-xl bg-foreground/10 py-3 text-sm font-medium text-foreground transition-all hover:bg-foreground/20 disabled:opacity-20"
              >
                enter flex
              </button>
            </div>
          </motion.div>
        </div>
      </PageTransition>
    );
  }

  // Top burners from recent flex cards
  const topBurners = messages
    .filter((m) => m.flex_card)
    .reduce((acc, m) => {
      const card = m.flex_card as FlexCardData;
      const existing = acc.find((a) => a.name === m.display_name);
      if (!existing) acc.push({ name: m.display_name, fees: card.totalFees });
      else if (card.totalFees > existing.fees) existing.fees = card.totalFees;
      return acc;
    }, [] as { name: string; fees: number }[])
    .sort((a, b) => b.fees - a.fees)
    .slice(0, 5);

  return (
    <PageTransition>
      <div className="flex flex-col h-screen pt-16">
        {/* Top burner strip */}
        {topBurners.length > 0 && (
          <div className="flex items-center gap-6 border-b border-border/10 px-6 py-2.5 overflow-x-auto bg-card/5">
            <span className="text-[9px] uppercase tracking-widest text-muted-foreground/25 shrink-0 flex items-center gap-1.5">
              <Flame className="h-3 w-3 text-orange-500/40" />
              top burners
            </span>
            {topBurners.map((b, i) => (
              <div key={b.name} className="flex items-center gap-1.5 shrink-0">
                {i < 3 && <Crown className="h-3 w-3 text-yellow-500/50" />}
                <span className="text-[11px] text-foreground/60 font-medium">{b.name}</span>
                <span className="font-mono text-[10px] text-muted-foreground/30">{b.fees.toFixed(2)} sol</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-1 overflow-hidden">
          {/* Chat feed */}
          <div className="flex flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-0.5">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <Flame className="h-8 w-8 text-muted-foreground/10" />
                  <p className="text-muted-foreground/20 text-sm">no messages yet. be the first to flex.</p>
                </div>
              )}
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15 }}
                    className="group py-2.5 px-3 -mx-3 rounded-lg hover:bg-card/20 transition-colors"
                  >
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs font-semibold text-foreground/80">{msg.display_name}</span>
                      {msg.wallet_address && (
                        <span className="font-mono text-[9px] text-muted-foreground/20">
                          {msg.wallet_address.slice(0, 4)}...{msg.wallet_address.slice(-4)}
                        </span>
                      )}
                      <span className="text-[9px] text-muted-foreground/15 ml-auto shrink-0">
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    {msg.message && <p className="text-sm text-foreground/60 mt-1 leading-relaxed">{msg.message}</p>}
                    {msg.flex_card && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3 }}
                        className="mt-2 max-w-xs"
                      >
                        <FlexCard data={msg.flex_card as FlexCardData} compact />
                      </motion.div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
              <div ref={chatEndRef} />
            </div>

            {/* Message input */}
            <div className="border-t border-border/10 px-4 sm:px-6 py-3 bg-card/5">
              <div className="flex items-center gap-3">
                <div className="flex-1 flex items-center gap-2 rounded-xl border border-border/15 bg-card/10 px-4 py-2.5">
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                    maxLength={280}
                    placeholder="type a message..."
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/20 outline-none"
                  />
                  <span className="text-[9px] text-muted-foreground/15 shrink-0">{message.length}/280</span>
                </div>
                <button
                  onClick={handleSend}
                  disabled={!message.trim() || Date.now() - lastSent < 3000}
                  className="rounded-xl bg-foreground/8 p-2.5 text-muted-foreground/40 hover:text-foreground/70 hover:bg-foreground/15 transition-all disabled:opacity-20"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Flex card generator sidebar */}
          <div className="hidden lg:flex w-[320px] flex-col border-l border-border/10 px-5 py-5 bg-card/5">
            <div className="flex items-center gap-2 mb-5">
              <Sparkles className="h-4 w-4 text-muted-foreground/30" />
              <h3 className="text-xs uppercase tracking-widest text-muted-foreground/40">generate flex card</h3>
            </div>

            <p className="text-[11px] text-muted-foreground/25 mb-4 leading-relaxed">
              enter a wallet that's already been scanned on the dashboard to generate a flex card.
            </p>

            <div className="space-y-3 mb-5">
              <input
                type="text"
                value={flexWalletInput}
                onChange={(e) => { setFlexWalletInput(e.target.value); setCardError(""); }}
                onKeyDown={(e) => e.key === "Enter" && handleGenerateCard()}
                placeholder="wallet address"
                className="w-full rounded-xl border border-border/20 bg-card/10 px-4 py-3 text-xs text-foreground placeholder:text-muted-foreground/20 outline-none focus:border-foreground/10 transition-all"
              />
              <button
                onClick={handleGenerateCard}
                disabled={cardLoading || !flexWalletInput.trim()}
                className="w-full rounded-xl bg-foreground/8 py-2.5 text-xs font-medium text-foreground transition-all hover:bg-foreground/15 disabled:opacity-20"
              >
                {cardLoading ? "loading…" : "generate card"}
              </button>
              {cardError && (
                <p className="text-[11px] text-red-400/60">{cardError}</p>
              )}
            </div>

            {generatedCard && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                <FlexCard data={generatedCard} onDownload={handleDownload} />
                <button
                  onClick={handlePostCard}
                  disabled={Date.now() - lastSent < 3000}
                  className="mt-3 w-full rounded-xl border border-border/15 py-2.5 text-xs text-foreground/60 transition-all hover:bg-foreground/5 hover:text-foreground disabled:opacity-20"
                >
                  post to chat
                </button>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default FlexPage;
