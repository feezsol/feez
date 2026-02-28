import { useState } from "react";
import { motion } from "framer-motion";
import { Section, PageTransition, FadeIn } from "@/components/shared";

const Settings = () => {
  const [showUsd, setShowUsd] = useState(true);
  const [defaultRange, setDefaultRange] = useState("30d");

  return (
    <PageTransition>
      <Section className="pt-16 pb-10">
        <h1 className="text-[clamp(1.3rem,2.5vw,1.8rem)] font-light tracking-tight text-foreground">Settings</h1>
        <p className="mt-2 text-[14px] text-muted-foreground/60">Configure preferences.</p>

        <FadeIn delay={0.1} className="mt-10">
          <h2 className="text-[15px] font-medium text-foreground">Preferences</h2>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-border/30 bg-card/20 p-4">
              <div>
                <p className="text-[14px] text-foreground">Show USD Equivalent</p>
                <p className="text-[12px] text-muted-foreground/50">Display fees in both SOL and USD.</p>
              </div>
              <button
                onClick={() => setShowUsd(!showUsd)}
                className={`relative h-5 w-9 rounded-full transition-colors ${showUsd ? "bg-foreground" : "bg-secondary"}`}
              >
                <motion.div
                  animate={{ x: showUsd ? 16 : 2 }}
                  transition={{ type: "spring", bounce: 0.2, duration: 0.3 }}
                  className={`absolute top-0.5 h-4 w-4 rounded-full ${showUsd ? "bg-primary-foreground" : "bg-muted-foreground"}`}
                />
              </button>
            </div>

            <div className="rounded-xl border border-border/30 bg-card/20 p-4">
              <p className="text-[14px] text-foreground">Default Time Range</p>
              <p className="text-[12px] text-muted-foreground/50">Set default range for dashboard charts.</p>
              <div className="mt-3 flex rounded-lg bg-secondary/30 p-0.5 w-fit">
                {["7d", "30d", "90d", "Lifetime"].map((r) => (
                  <button
                    key={r}
                    onClick={() => setDefaultRange(r)}
                    className={`relative rounded-md px-3 py-1 text-[12px] transition-colors ${
                      defaultRange === r ? "text-foreground" : "text-muted-foreground/60"
                    }`}
                  >
                    {defaultRange === r && (
                      <motion.div
                        layoutId="settings-range"
                        className="absolute inset-0 rounded-md bg-accent/60"
                        style={{ zIndex: -1 }}
                        transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                      />
                    )}
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </FadeIn>
      </Section>
    </PageTransition>
  );
};

export default Settings;
