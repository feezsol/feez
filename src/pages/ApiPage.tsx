import { useState } from "react";
import { Section, PageTransition, ScrollFadeIn } from "@/components/shared";
import { Check, Copy, ChevronDown, Hash } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type Lang = "curl" | "javascript" | "python";

const endpoints = [
  {
    method: "GET",
    path: "/wallet/:address",
    description: "Complete fee analytics for a wallet including total fees, transaction count, efficiency score, and top programs.",
    examples: {
      curl: `curl -X GET "https://api.feez.dev/v1/wallet/9xKf...m2Pz" \\
  -H "Authorization: Bearer $FEEZ_API_KEY"`,
      javascript: `const res = await fetch(
  "https://api.feez.dev/v1/wallet/9xKf...m2Pz",
  { headers: { Authorization: \`Bearer \${process.env.FEEZ_API_KEY}\` } }
);
const data = await res.json();`,
      python: `import requests

res = requests.get(
    "https://api.feez.dev/v1/wallet/9xKf...m2Pz",
    headers={"Authorization": f"Bearer {FEEZ_API_KEY}"}
)
data = res.json()`,
    },
    response: `{
  "wallet": "9xKf...m2Pz",
  "totalFees": 3.667,
  "totalFeesUsd": 587.24,
  "totalTransactions": 12384,
  "avgFeePerTx": 0.000296,
  "efficiencyScore": 74,
  "topPrograms": [
    { "name": "Jupiter", "percentage": 34 },
    { "name": "Raydium", "percentage": 22 }
  ]
}`,
  },
  {
    method: "GET",
    path: "/leaderboard",
    description: "Top wallets ranked by total fee activity. Supports pagination with limit and offset params.",
    examples: {
      curl: `curl -X GET "https://api.feez.dev/v1/leaderboard?limit=10&offset=0" \\
  -H "Authorization: Bearer $FEEZ_API_KEY"`,
      javascript: `const res = await fetch(
  "https://api.feez.dev/v1/leaderboard?limit=10",
  { headers: { Authorization: \`Bearer \${process.env.FEEZ_API_KEY}\` } }
);
const data = await res.json();`,
      python: `res = requests.get(
    "https://api.feez.dev/v1/leaderboard?limit=10",
    headers={"Authorization": f"Bearer {FEEZ_API_KEY}"}
)
data = res.json()`,
    },
    response: `{
  "total": 284,
  "leaderboard": [
    { "wallet": "5xKf...", "totalFees": 48.234, "rank": 1, "efficiency": 82 },
    { "wallet": "7mPz...", "totalFees": 42.891, "rank": 2, "efficiency": 91 }
  ]
}`,
  },
  {
    method: "GET",
    path: "/wallet/:address/programs",
    description: "Fee breakdown by program for a wallet. Shows fee allocation across DEXes, NFT platforms, and protocols.",
    examples: {
      curl: `curl -X GET "https://api.feez.dev/v1/wallet/9xKf...m2Pz/programs" \\
  -H "Authorization: Bearer $FEEZ_API_KEY"`,
      javascript: `const res = await fetch(
  "https://api.feez.dev/v1/wallet/9xKf...m2Pz/programs",
  { headers: { Authorization: \`Bearer \${process.env.FEEZ_API_KEY}\` } }
);
const data = await res.json();`,
      python: `res = requests.get(
    "https://api.feez.dev/v1/wallet/9xKf...m2Pz/programs",
    headers={"Authorization": f"Bearer {FEEZ_API_KEY}"}
)
data = res.json()`,
    },
    response: `{
  "programs": [
    { "name": "Jupiter", "fees": 1.247, "percentage": 34, "transactions": 4211 },
    { "name": "Raydium", "fees": 0.807, "percentage": 22, "transactions": 2724 },
    { "name": "Magic Eden", "fees": 0.66, "percentage": 18, "transactions": 2229 }
  ]
}`,
  },
  {
    method: "GET",
    path: "/wallet/:address/heatmap",
    description: "Daily fee activity heatmap. Returns fee and transaction data per day for visualization.",
    examples: {
      curl: `curl -X GET "https://api.feez.dev/v1/wallet/9xKf...m2Pz/heatmap?range=90d" \\
  -H "Authorization: Bearer $FEEZ_API_KEY"`,
      javascript: `const res = await fetch(
  "https://api.feez.dev/v1/wallet/9xKf...m2Pz/heatmap?range=90d",
  { headers: { Authorization: \`Bearer \${process.env.FEEZ_API_KEY}\` } }
);
const data = await res.json();`,
      python: `res = requests.get(
    "https://api.feez.dev/v1/wallet/9xKf...m2Pz/heatmap?range=90d",
    headers={"Authorization": f"Bearer {FEEZ_API_KEY}"}
)
data = res.json()`,
    },
    response: `{
  "range": "90d",
  "heatmap": [
    { "date": "2024-03-14", "fees": 0.0234, "transactions": 18 },
    { "date": "2024-03-15", "fees": 0.0156, "transactions": 12 },
    { "date": "2024-03-16", "fees": 0.0412, "transactions": 31 }
  ]
}`,
  },
  {
    method: "POST",
    path: "/wallet/:address/compare",
    description: "Compare two wallets side-by-side. Returns delta metrics and relative efficiency.",
    examples: {
      curl: `curl -X POST "https://api.feez.dev/v1/wallet/compare" \\
  -H "Authorization: Bearer $FEEZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"walletA": "9xKf...m2Pz", "walletB": "5mXb...hJ9t"}'`,
      javascript: `const res = await fetch(
  "https://api.feez.dev/v1/wallet/compare",
  {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${process.env.FEEZ_API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ walletA: "9xKf...m2Pz", walletB: "5mXb...hJ9t" }),
  }
);
const data = await res.json();`,
      python: `res = requests.post(
    "https://api.feez.dev/v1/wallet/compare",
    headers={"Authorization": f"Bearer {FEEZ_API_KEY}"},
    json={"walletA": "9xKf...m2Pz", "walletB": "5mXb...hJ9t"}
)
data = res.json()`,
    },
    response: `{
  "walletA": { "totalFees": 3.667, "efficiency": 74 },
  "walletB": { "totalFees": 8.638, "efficiency": 56 },
  "delta": {
    "feesDiff": -57.5,
    "efficiencyDiff": 32.1,
    "winner": "walletA"
  }
}`,
  },
];

const sidebarItems = endpoints.map((e) => ({ method: e.method, path: e.path }));

const ApiPage = () => {
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("curl");
  const [expanded, setExpanded] = useState<number | null>(0);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(id);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  return (
    <PageTransition>
      <Section className="pt-16 pb-10">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          {/* Sidebar */}
          <div className="hidden lg:block">
            <div className="sticky top-16 space-y-1">
              <p className="text-caption uppercase tracking-[0.15em] text-muted-foreground/35 mb-4">Endpoints</p>
              {sidebarItems.map((item, i) => (
                <button key={i} onClick={() => { setExpanded(i); document.getElementById(`ep-${i}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
                  className={`w-full text-left rounded-lg px-3 py-2.5 text-caption transition-colors ${
                    expanded === i ? "bg-secondary/20 text-foreground" : "text-muted-foreground/50 hover:text-foreground/70"
                  }`}
                >
                  <span className={`font-mono text-[10px] mr-1.5 ${item.method === "POST" ? "text-emerald-400/50" : "text-blue-400/50"}`}>{item.method}</span>
                  {item.path}
                </button>
              ))}

              <div className="border-t border-border/10 pt-4 mt-4">
                <p className="text-caption uppercase tracking-[0.15em] text-muted-foreground/35 mb-3">Auth</p>
                <p className="text-caption text-muted-foreground/50 leading-relaxed">
                  All endpoints require a Bearer token. Get your API key from the Feez dashboard.
                </p>
              </div>
            </div>
          </div>

          {/* Main */}
          <div>
            <h1 className="text-headline text-foreground">API Reference</h1>
            <p className="mt-2 text-body text-muted-foreground/60">Access Feez data programmatically. RESTful. JSON responses.</p>
            <div className="mt-3 font-mono text-caption text-muted-foreground/35">
              Base URL: <span className="text-foreground/50">https://api.feez.dev/v1</span>
            </div>

            {/* Language toggle */}
            <div className="mt-8 flex rounded-xl bg-secondary/15 p-0.5 w-fit">
              {(["curl", "javascript", "python"] as Lang[]).map((l) => (
                <button key={l} onClick={() => setLang(l)}
                  className={`relative rounded-lg px-4 py-2 text-caption transition-colors capitalize ${
                    lang === l ? "text-foreground" : "text-muted-foreground/40 hover:text-foreground/60"
                  }`}
                >
                  {lang === l && (
                    <motion.div layoutId="lang-pill" className="absolute inset-0 rounded-lg bg-accent/40"
                      style={{ zIndex: -1 }} transition={{ type: "spring", bounce: 0.12, duration: 0.4 }} />
                  )}
                  {l}
                </button>
              ))}
            </div>

            <div className="mt-10 space-y-4">
              {endpoints.map((ep, i) => (
                <ScrollFadeIn key={i} delay={i * 0.03}>
                  <div id={`ep-${i}`} className="overflow-hidden rounded-2xl border border-border/15">
                    {/* Header */}
                    <button onClick={() => setExpanded(expanded === i ? null : i)}
                      className="w-full flex items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-card/20">
                      <div className="flex items-center gap-3">
                        <span className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-medium ${
                          ep.method === "POST" ? "bg-emerald-400/10 text-emerald-400/60" : "bg-blue-400/10 text-blue-400/60"
                        }`}>{ep.method}</span>
                        <span className="font-mono text-body text-foreground">{ep.path}</span>
                      </div>
                      <motion.div animate={{ rotate: expanded === i ? 180 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronDown className="h-4 w-4 text-muted-foreground/30" />
                      </motion.div>
                    </button>

                    <AnimatePresence>
                      {expanded === i && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
                          <div className="border-t border-border/15 px-6 py-4">
                            <p className="text-body text-muted-foreground/60 leading-relaxed">{ep.description}</p>
                          </div>

                          {/* Request */}
                          <div className="relative border-t border-border/10 bg-card/10 px-6 py-5">
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground/30">Request</span>
                              <button onClick={() => handleCopy(ep.examples[lang], `req-${i}`)}
                                className="flex items-center gap-1.5 rounded-md border border-border/15 px-2.5 py-1.5 text-muted-foreground/30 transition-colors hover:text-foreground hover:border-border/30">
                                {copiedIdx === `req-${i}` ? <><Check className="h-3 w-3" /> <span className="text-[10px]">Copied</span></> : <><Copy className="h-3 w-3" /> <span className="text-[10px]">Copy</span></>}
                              </button>
                            </div>
                            <pre className="overflow-x-auto font-mono text-caption text-foreground/55 leading-relaxed whitespace-pre-wrap">{ep.examples[lang]}</pre>
                          </div>

                          {/* Response */}
                          <div className="relative border-t border-border/10 bg-card/10 px-6 py-5">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] uppercase tracking-wider text-muted-foreground/30">Response</span>
                                <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-400/60">200</span>
                              </div>
                              <button onClick={() => handleCopy(ep.response, `res-${i}`)}
                                className="flex items-center gap-1.5 rounded-md border border-border/15 px-2.5 py-1.5 text-muted-foreground/30 transition-colors hover:text-foreground hover:border-border/30">
                                {copiedIdx === `res-${i}` ? <><Check className="h-3 w-3" /> <span className="text-[10px]">Copied</span></> : <><Copy className="h-3 w-3" /> <span className="text-[10px]">Copy</span></>}
                              </button>
                            </div>
                            <pre className="overflow-x-auto font-mono text-caption text-foreground/55 leading-relaxed whitespace-pre-wrap">{ep.response}</pre>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </ScrollFadeIn>
              ))}
            </div>

            {/* Rate limits */}
            <ScrollFadeIn className="mt-10">
              <div className="rounded-2xl border border-border/15 bg-card/12 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Hash className="h-4 w-4 text-muted-foreground/40" />
                  <h3 className="text-title text-foreground">Rate Limits</h3>
                </div>
                <div className="grid gap-4 sm:grid-cols-3 mt-4">
                  {[
                    { plan: "Free", limit: "100 req/day", rate: "1 req/sec" },
                    { plan: "Pro", limit: "10,000 req/day", rate: "10 req/sec" },
                    { plan: "Enterprise", limit: "Unlimited", rate: "Custom" },
                  ].map((p) => (
                    <div key={p.plan} className="rounded-xl border border-border/10 bg-card/10 p-4">
                      <p className="text-label font-medium text-foreground">{p.plan}</p>
                      <p className="mt-1 font-mono text-caption text-muted-foreground/50">{p.limit}</p>
                      <p className="font-mono text-caption text-muted-foreground/35">{p.rate}</p>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollFadeIn>
          </div>
        </div>
      </Section>
    </PageTransition>
  );
};

export default ApiPage;
