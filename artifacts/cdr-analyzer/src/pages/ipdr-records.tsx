import { useState } from "react";
import { useListIpdrRecords, useClearIpdrRecords, getGetAnalysisSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Download, Trash2, ChevronLeft, ChevronRight, Wifi } from "lucide-react";

function formatBytes(b: number) {
  if (b > 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b > 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  if (b > 1e3) return `${(b / 1e3).toFixed(1)} KB`;
  return `${b} B`;
}

const PROTO_COLOR: Record<string, string> = {
  TCP: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  UDP: "bg-green-500/20 text-green-400 border-green-500/30",
  ICMP: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  HTTP: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  HTTPS: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
};

export default function IpdrRecords() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [protocol, setProtocol] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const queryClient = useQueryClient();
  const clearMutation = useClearIpdrRecords();

  const params = {
    page,
    limit: 50,
    ...(search ? { search } : {}),
    ...(protocol && protocol !== "all" ? { protocol } : {}),
  };

  const { data, isLoading } = useListIpdrRecords(params);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  }

  function handleExport() {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    window.open(`/api/export/ipdr?${qs}`, "_blank");
  }

  async function handleClear() {
    if (!confirm("Clear all IPDR records? This cannot be undone.")) return;
    await clearMutation.mutateAsync();
    queryClient.invalidateQueries({ queryKey: getGetAnalysisSummaryQueryKey() });
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-lg font-bold font-mono tracking-wide">IPDR RECORDS</h1>
          <p className="text-xs text-muted-foreground">{data ? `${data.total.toLocaleString()} total sessions` : "—"}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5"><Download className="w-3.5 h-3.5" />Export CSV</Button>
          <Button variant="destructive" size="sm" onClick={handleClear} disabled={clearMutation.isPending} className="gap-1.5"><Trash2 className="w-3.5 h-3.5" />Clear</Button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-48">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="Search IP, domain, user, app..." className="pl-8 h-8 text-sm font-mono bg-secondary/50" />
          </div>
          <Button type="submit" size="sm" variant="secondary">Search</Button>
        </form>
        <Select value={protocol} onValueChange={v => { setProtocol(v); setPage(1); }}>
          <SelectTrigger className="w-32 h-8 text-sm bg-secondary/50"><SelectValue placeholder="Protocol" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            {["TCP", "UDP", "ICMP", "HTTP", "HTTPS", "DNS"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border">
              <tr className="text-left">
                {["Source IP", "Dst IP", "Ports", "Protocol", "Bytes In", "Bytes Out", "Session Start", "Domain", "Application"].map(h => (
                  <th key={h} className="px-3 py-2.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground whitespace-nowrap bg-secondary/30">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i}>{Array.from({ length: 9 }).map((_, j) => <td key={j} className="px-3 py-2"><Skeleton className="h-4 w-full" /></td>)}</tr>
                ))
              ) : !data?.records?.length ? (
                <tr>
                  <td colSpan={9} className="px-3 py-16 text-center text-muted-foreground">
                    <Wifi className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No IPDR records found</p>
                    <p className="text-xs mt-1">Upload an IPDR file to begin analysis</p>
                  </td>
                </tr>
              ) : (
                data.records.map(r => (
                  <tr key={r.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-3 py-2 font-mono text-xs text-blue-400">{r.src_ip}</td>
                    <td className="px-3 py-2 font-mono text-xs text-amber-400">{r.dst_ip}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.src_port ?? "?"}/{r.dst_port ?? "?"}</td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${PROTO_COLOR[r.protocol] ?? ""}`}>{r.protocol}</Badge>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-green-400">{formatBytes(r.bytes_in)}</td>
                    <td className="px-3 py-2 font-mono text-xs text-red-400">{formatBytes(r.bytes_out)}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground whitespace-nowrap">{new Date(r.session_start).toLocaleString()}</td>
                    <td className="px-3 py-2 font-mono text-xs text-cyan-400">{r.domain ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.application ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground font-mono">Page {data.page} of {data.totalPages}</p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-7 w-7 p-0"><ChevronLeft className="w-3.5 h-3.5" /></Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data.totalPages, p + 1))} disabled={page === data.totalPages} className="h-7 w-7 p-0"><ChevronRight className="w-3.5 h-3.5" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
