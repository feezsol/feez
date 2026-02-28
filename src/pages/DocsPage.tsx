import { Section, PageTransition, ScrollFadeIn } from "@/components/shared";

const sections = [
  { title: "Getting Started", content: "Feez is a Solana wallet fee analytics platform. Paste any public wallet address into the dashboard to get a complete fee breakdown. No wallet connection required for read-only analysis." },
  { title: "Wallet Dashboard", content: "The dashboard shows total fees in SOL and USD, transaction count, average fee per transaction, program breakdown, fee heatmap, and an efficiency score. Data is fetched from Solana RPC and processed in real-time." },
  { title: "Efficiency Score", content: "The Wallet Efficiency Score (0–100) measures how efficiently a wallet uses Solana. It factors in failed transaction rate, high fee spikes, bot spam detection, and DEX routing efficiency." },
  { title: "Token Burn Tool", content: "The burn tool lets you destroy unwanted SPL tokens without needing SOL in your wallet. Feez covers the network fee through a relayer system." },
  { title: "Live Fee Tracker", content: "When connected, the live tracker monitors your wallet for new transactions via WebSocket. Each transaction's fee is displayed in real-time." },
  { title: "Compare Wallets", content: "Enter two wallet addresses to see a side-by-side comparison of fee metrics including total fees, efficiency scores, and program breakdowns." },
  { title: "API Access", content: "Feez provides a REST API for programmatic access to fee data. See the API page for endpoints, request formats, and example responses." },
  { title: "Security", content: "Feez never requires or stores private keys. All wallet scanning is read-only using public data. The burn tool uses signed transactions — your keys never leave your wallet." },
];

const DocsPage = () => (
  <PageTransition>
    <Section className="pt-16 pb-10">
      <h1 className="text-[clamp(1.3rem,2.5vw,1.8rem)] font-light tracking-tight text-foreground">Documentation</h1>
      <p className="mt-2 text-[14px] text-muted-foreground/60">Everything you need to know about Feez.</p>

      <div className="mt-10 space-y-0">
        {sections.map((s, i) => (
          <ScrollFadeIn key={i} delay={i * 0.03}>
            <div className="border-b border-border/15 py-8 first:pt-0 last:border-0">
              <h2 className="text-[15px] font-medium text-foreground">{s.title}</h2>
              <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted-foreground/60">{s.content}</p>
            </div>
          </ScrollFadeIn>
        ))}
      </div>
    </Section>
  </PageTransition>
);

export default DocsPage;
