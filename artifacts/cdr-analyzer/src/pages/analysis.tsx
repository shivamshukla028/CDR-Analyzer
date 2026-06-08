import { useState } from "react";
import { useGetFrequencyAnalysis, useGetAnomalies, useGetTopContacts } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle } from "lucide-react";

const SEVERITY_COLOR: Record<string, string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-blue-500 text-white",
};

function formatBytes(b: number) {
  if (b > 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b > 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  if (b > 1e3) return `${(b / 1e3).toFixed(1)} KB`;
  return `${b} B`;
}

function FreqChart({ title, data, color }: { title: string; data: { value: string; count: number; isTarget: boolean }[]; color: string }) {
  const chartData = data.slice(0, 15).map(d => ({ name: d.value.length > 16 ? d.value.slice(0, 16) + "…" : d.value, count: d.count, isTarget: d.isTarget }));
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">{title}</p>
      {!data.length ? (
        <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">No data</div>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
            <XAxis type="number" tick={{ fontSize: 10, fill: "#6b7280" }} tickLine={false} axisLine={false} />
            <YAxis dataKey="name" type="category" tick={{ fontSize: 9, fill: "#6b7280" }} tickLine={false} axisLine={false} width={90} />
            <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 4, fontSize: 12 }} formatter={(v, n) => [v, "Count"]} />
            <Bar dataKey="count" fill={color} radius={[0, 2, 2, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

export default function Analysis() {
  const [freqType, setFreqType] = useState<"cdr" | "ipdr">("cdr");
  const { data: freq, isLoading: freqLoading } = useGetFrequencyAnalysis({ type: freqType, limit: 20 });
  const { data: anomalies, isLoading: anomLoading } = useGetAnomalies({ type: "both" });
  const { data: contacts, isLoading: conLoading } = useGetTopContacts({ type: freqType, limit: 10 });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-bold font-mono tracking-wide">ANALYSIS</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Frequency analysis, top contacts, and anomaly detection</p>
      </div>

      {/* Frequency type toggle */}
      <Tabs value={freqType} onValueChange={v => setFreqType(v as "cdr" | "ipdr")}>
        <TabsList className="bg-secondary/50 h-8">
          <TabsTrigger value="cdr" className="text-xs h-6 px-3">CDR Analysis</TabsTrigger>
          <TabsTrigger value="ipdr" className="text-xs h-6 px-3">IPDR Analysis</TabsTrigger>
        </TabsList>

        <TabsContent value="cdr" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {freqLoading ? <Skeleton className="h-56" /> : <FreqChart title="Top Callers" data={freq?.topCallers ?? []} color="#3b82f6" />}
            {freqLoading ? <Skeleton className="h-56" /> : <FreqChart title="Top Callees" data={freq?.topCallees ?? []} color="#f59e0b" />}
          </div>
        </TabsContent>

        <TabsContent value="ipdr" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {freqLoading ? <Skeleton className="h-56" /> : <FreqChart title="Top Source IPs" data={freq?.topSrcIps ?? []} color="#3b82f6" />}
            {freqLoading ? <Skeleton className="h-56" /> : <FreqChart title="Top Destination IPs" data={freq?.topDstIps ?? []} color="#f59e0b" />}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {freqLoading ? <Skeleton className="h-56" /> : <FreqChart title="Top Domains" data={freq?.topDomains ?? []} color="#10b981" />}
            {freqLoading ? <Skeleton className="h-56" /> : <FreqChart title="Top Protocols" data={freq?.topProtocols ?? []} color="#8b5cf6" />}
          </div>
        </TabsContent>
      </Tabs>

      {/* Top contact pairs */}
      <div className="bg-card border border-border rounded-lg p-4">
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Top Communication Pairs</p>
        {conLoading ? <Skeleton className="h-40" /> : !contacts?.pairs?.length ? (
          <div className="h-20 flex items-center justify-center text-muted-foreground text-sm">No data</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left border-b border-border">
                  {["Endpoint A", "Endpoint B", "Contacts", freqType === "cdr" ? "Total Duration" : "Total Data", "First Seen", "Last Seen"].map(h => (
                    <th key={h} className="pb-2 pr-4 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {contacts.pairs.map((p, i) => (
                  <tr key={i} className="hover:bg-secondary/20">
                    <td className="py-2 pr-4 font-mono text-blue-400">{p.a}</td>
                    <td className="py-2 pr-4 font-mono text-amber-400">{p.b}</td>
                    <td className="py-2 pr-4 font-mono">{p.contactCount.toLocaleString()}</td>
                    <td className="py-2 pr-4 font-mono text-green-400">{freqType === "cdr" ? `${Math.floor(p.totalDuration / 60)}m ${p.totalDuration % 60}s` : formatBytes(p.totalBytes)}</td>
                    <td className="py-2 pr-4 font-mono text-muted-foreground">{p.firstSeen ? new Date(p.firstSeen).toLocaleDateString() : "—"}</td>
                    <td className="py-2 font-mono text-muted-foreground">{p.lastSeen ? new Date(p.lastSeen).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Anomalies */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Anomaly Detection</p>
          {anomalies && (
            <div className="flex gap-2 text-xs">
              {Object.entries(anomalies.bySeverity).map(([k, v]) => v > 0 && (
                <span key={k} className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${SEVERITY_COLOR[k]}`}>{k.toUpperCase()}: {v}</span>
              ))}
            </div>
          )}
        </div>
        {anomLoading ? (
          <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : !anomalies?.anomalies?.length ? (
          <div className="py-8 text-center text-muted-foreground">
            <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No anomalies detected — upload data to begin analysis</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {anomalies.anomalies.map(a => (
              <div key={a.id} className="flex items-start gap-3 p-3 rounded border border-border bg-secondary/20">
                <Badge className={`text-[10px] px-1.5 py-0.5 shrink-0 ${SEVERITY_COLOR[a.severity]}`}>{a.severity.toUpperCase()}</Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-mono text-muted-foreground">{a.description}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-[10px] text-muted-foreground/60 font-mono">{a.type.replace(/_/g, " ")}</span>
                    <span className="text-[10px] text-muted-foreground/60 font-mono uppercase">{a.recordType}</span>
                    <span className="text-[10px] text-muted-foreground/60 font-mono">{new Date(a.detectedAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <span className="text-xs font-mono text-muted-foreground shrink-0">{a.count.toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
