import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { BarChart3, MessageCircle, GitCompare, Flame, Trophy, Code } from "lucide-react";

const items = [
  { label: "Dashboard", path: "/", icon: BarChart3 },
  { label: "Flex", path: "/flex", icon: MessageCircle },
  { label: "Compare", path: "/compare", icon: GitCompare },
  { label: "Burn", path: "/burn", icon: Flame },
  { label: "Board", path: "/leaderboard", icon: Trophy },
  { label: "API", path: "/api", icon: Code },
];

const DockNav = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <motion.nav
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.4, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pb-5 pointer-events-none"
    >
      <div className="pointer-events-auto dock-nav flex items-center gap-1 rounded-2xl border border-border/20 bg-background/60 px-3 py-2.5 shadow-[0_-4px_40px_-8px_hsl(0_0%_0%/0.7),inset_0_1px_0_0_hsl(0_0%_100%/0.04)]"
        style={{ minWidth: "min(520px, 90vw)" }}
      >
        {items.map((item) => {
          const active = location.pathname === item.path;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className="group relative flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 transition-all duration-200"
            >
              {active && (
                <motion.div
                  layoutId="dock-active"
                  className="absolute inset-0 rounded-xl bg-secondary/80 shadow-[0_0_20px_-4px_hsl(0_0%_100%/0.06)]"
                  style={{ zIndex: -1 }}
                  transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                />
              )}
              <motion.div
                animate={active ? { scale: 1.08 } : { scale: 1 }}
                transition={{ type: "spring", bounce: 0.3, duration: 0.4 }}
              >
                <item.icon
                  className={`h-[22px] w-[22px] transition-all duration-200 ${
                    active
                      ? "text-foreground drop-shadow-[0_0_6px_hsl(0_0%_100%/0.15)]"
                      : "text-muted-foreground/50 group-hover:text-foreground/70"
                  }`}
                  strokeWidth={1.5}
                />
              </motion.div>
              <span
                className={`text-[10px] font-medium leading-none transition-all duration-200 ${
                  active ? "text-foreground" : "text-muted-foreground/35 group-hover:text-muted-foreground/60"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
};

export default DockNav;
