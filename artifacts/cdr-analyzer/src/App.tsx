import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useLayoutEffect, useState } from "react";
import { Activity, Network, FileSpreadsheet, HardDrive, BarChart2, Crosshair, UploadCloud, Map, FileText } from "lucide-react";
import Dashboard from "@/pages/dashboard";
import CdrRecords from "@/pages/cdr-records";
import IpdrRecords from "@/pages/ipdr-records";
import NetworkGraphPage from "@/pages/network-graph";
import Analysis from "@/pages/analysis";
import Targets from "@/pages/targets";
import Upload from "@/pages/upload";
import MapPage from "@/pages/map";
import { ReportDialog } from "@/components/report-dialog";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } }
});

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: Activity },
  { href: "/cdr", label: "CDR Records", icon: FileSpreadsheet },
  { href: "/ipdr", label: "IPDR Records", icon: HardDrive },
  { href: "/network", label: "Network Graph", icon: Network },
  { href: "/map", label: "Geo Map", icon: Map },
  { href: "/analysis", label: "Analysis", icon: BarChart2 },
  { href: "/targets", label: "Targets", icon: Crosshair },
  { href: "/upload", label: "Data Import", icon: UploadCloud },
];

function Shell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden">
      {/* Sidebar */}
      <nav className="w-56 border-r border-border bg-card flex flex-col shrink-0">
        <div className="h-16 flex items-center px-3 border-b border-border gap-2.5">
          <img
            src="/qyntraix-logo.png"
            alt="Qyntraix"
            className="w-9 h-9 rounded object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-bold font-mono tracking-widest text-primary leading-none truncate">QYNTRAIX</p>
            <p className="text-[8.5px] text-blue-400/80 font-mono tracking-widest mt-0.5 truncate">CYBER DEFENSE</p>
            <p className="text-[7.5px] text-muted-foreground/50 font-mono tracking-widest mt-0.5 truncate">CDR / IPDR ANALYSIS</p>
          </div>
        </div>

        <div className="flex-1 py-3 flex flex-col gap-0.5 px-2 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = item.href === "/" ? location === "/" : location.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-mono font-medium transition-colors ${
                  isActive
                    ? "bg-primary/15 text-primary border border-primary/20"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground border border-transparent"
                }`}
              >
                <item.icon className="w-3.5 h-3.5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Report button at bottom */}
        <div className="px-2 py-3 border-t border-border space-y-2">
          <button
            onClick={() => setReportOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-mono font-medium text-amber-400 border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            Generate Report
          </button>
          <p className="text-[8px] font-mono text-muted-foreground/40 uppercase tracking-widest px-1">Securing Beyond Limits</p>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-auto bg-background">
        {children}
      </main>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center">
        <p className="text-4xl font-mono font-bold text-muted-foreground/20">404</p>
        <p className="text-sm text-muted-foreground mt-2">Page not found</p>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Shell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/cdr" component={CdrRecords} />
        <Route path="/ipdr" component={IpdrRecords} />
        <Route path="/network" component={NetworkGraphPage} />
        <Route path="/map" component={MapPage} />
        <Route path="/analysis" component={Analysis} />
        <Route path="/targets" component={Targets} />
        <Route path="/upload" component={Upload} />
        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

function App() {
  useLayoutEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
