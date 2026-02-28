import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import FlexPage from "./pages/FlexPage";
import BurnTool from "./pages/BurnTool";
import CompareWallets from "./pages/CompareWallets";
import Leaderboard from "./pages/Leaderboard";
import ApiPage from "./pages/ApiPage";
import DocsPage from "./pages/DocsPage";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Index />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/flex" element={<FlexPage />} />
            <Route path="/burn" element={<BurnTool />} />
            <Route path="/compare" element={<CompareWallets />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/api" element={<ApiPage />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
