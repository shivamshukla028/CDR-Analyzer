import { useGetAnalysisSummary, useGetTimeline, useGetAnomalies } from "@workspace/api-client-react";
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { AlertTriangle, Phone, Globe, Clock, Database, Users, Wifi, Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

const SEVERITY_COLOR: Record<string, string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-blue-500 text-white",
};

const PIE_COLORS = ["#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444", "#06b6d4"];

function StatCard({ icon: Icon, label, value, sub }: { icon: React.ElementType; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="bg-card border border-border rounded-lg p-4 flex items-start gap-3">
      <div className="p-2 rounded-md bg-primary/10">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-mono">{label}</p>
        <p className="text-2xl font-bold font-mono mt-0.5">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function formatBytes(b: number) {
  if (b > 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b > 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  if (b > 1e3) return `${(b / 1e3).toFixed(1)} KB`;
  return `${b} B`;
}

function formatDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function Dashboard() {
  const { data: summary, isLoading: sumLoading } = useGetAnalysisSummary();
  const { data: timeline, isLoading: tlLoading } = useGetTimeline({ type: "both", granularity: "day" });
  const { data: anomalies } = useGetAnomalies({ type: "both" });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-bold font-mono tracking-wide">INTELLIGENCE DASHBOARD</h1>
        <p className="text-xs text-muted-foreground mt-0.5">System overview — CDR & IPDR corpus analysis</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {sumLoading ? (
          Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)
        ) : (
          <>
            <StatCard icon={Phone} label="CDR Records" value={(summary?.cdrCount ?? 0).toLocaleString()} sub={`${summary?.uniqueCallers ?? 0} unique callers`} />
            <StatCard icon={Wifi} label="IPDR Sessions" value={(summary?.ipdrCount ?? 0).toLocaleString()} sub={`${summary?.uniqueSrcIps ?? 0} unique source IPs`} />
            <StatCard icon={Users} label="Targets" value={(summary?.targetCount ?? 0).toLocaleString()} sub="tracked endpoints" />
            <StatCard icon={AlertTriangle} label="Anomalies" value={(summary?.anomalyCount ?? 0).toLocaleString()} sub="detected patterns" />
            <StatCard icon={Clock} label="Call Duration" value={formatDuration(summary?.totalCallDuration ?? 0)} sub="total voice time" />
            <StatCard icon={Database} label="Data Transferred" value={formatBytes(summary?.totalBytesTransferred ?? 0)} sub="IP session total" />
            <StatCard icon={Globe} label="Unique IPs" value={(summary?.uniqueDstIps ?? 0).toLocaleString()} sub="distinct destinations" />
            <StatCard icon={Activity} label="Unique Callees" value={(summary?.uniqueCallees ?? 0).toLocaleString()} sub="distinct numbers" />
          </>
        )}
      </div>

      {/* Timeline + breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Timeline */}
        <div className="lg:col-span-2 bg-card border border-border rounded-lg p-4">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Activity Timeline</p>
          {tlLoading ? (
            <Skeleton className="h-48" />
          ) : !timeline?.data?.length ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data — upload CDR or IPDR files to begin</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={timeline.data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="cdrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ipdrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#6b7280" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 4, fontSize: 12 }} />
                <Area type="monotone" dataKey="cdrCount" stroke="#3b82f6" fill="url(#cdrGrad)" strokeWidth={2} name="CDR" dot={false} />
                <Area type="monotone" dataKey="ipdrCount" stroke="#f59e0b" fill="url(#ipdrGrad)" strokeWidth={2} name="IPDR" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Call Type Breakdown */}
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Call Type Breakdown</p>
          {sumLoading ? <Skeleton className="h-48" /> : !summary?.callTypeBreakdown?.length ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data</div>
          ) : (
            <div className="space-y-2">
              <ResponsiveContainer width="100%" height={120}>
                <PieChart>
                  <Pie data={summary.callTypeBreakdown} dataKey="count" nameKey="type" cx="50%" cy="50%" outerRadius={50} strokeWidth={0}>
                    {summary.callTypeBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 4, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1">
                {summary.callTypeBreakdown.map((item, i) => (
                  <div key={item.type} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="text-muted-foreground capitalize">{item.type}</span>
                    </div>
                    <span className="font-mono">{item.count.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Protocol + Anomalies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Protocol Distribution</p>
          {sumLoading ? <Skeleton className="h-40" /> : !summary?.protocolBreakdown?.length ? (
            <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">No IPDR data</div>
          ) : (
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={summary.protocolBreakdown} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                <XAxis dataKey="protocol" tick={{ fontSize: 10, fill: "#6b7280" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#6b7280" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 4, fontSize: 12 }} />
                <Bar dataKey="count" fill="#f59e0b" radius={[2, 2, 0, 0]} name="Sessions" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Recent Anomalies</p>
          {!anomalies?.anomalies?.length ? (
            <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">No anomalies detected</div>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {anomalies.anomalies.slice(0, 8).map(a => (
                <div key={a.id} className="flex items-start gap-2 p-2 rounded bg-secondary/50">
                  <Badge className={`text-[10px] px-1.5 py-0.5 shrink-0 ${SEVERITY_COLOR[a.severity]}`}>{a.severity.toUpperCase()}</Badge>
                  <p className="text-xs text-muted-foreground leading-tight">{a.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
