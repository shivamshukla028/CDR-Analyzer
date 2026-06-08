import { useState } from "react";
import { useListCdrRecords, useClearCdrRecords, getGetAnalysisSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Download, Trash2, ChevronLeft, ChevronRight, Phone } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const CALL_TYPE_COLOR: Record<string, string> = {
  voice: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  sms: "bg-green-500/20 text-green-400 border-green-500/30",
  data: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  video: "bg-orange-500/20 text-orange-400 border-orange-500/30",
};

function formatDur(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export default function CdrRecords() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [callType, setCallType] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const queryClient = useQueryClient();
  const clearMutation = useClearCdrRecords();

  const params = {
    page,
    limit: 50,
    ...(search ? { search } : {}),
    ...(callType && callType !== "all" ? { call_type: callType } : {}),
  };

  const { data, isLoading } = useListCdrRecords(params);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  }

  function handleExport() {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    window.open(`/api/export/cdr?${qs}`, "_blank");
  }

  async function handleClear() {
    if (!confirm("Clear all CDR records? This cannot be undone.")) return;
    await clearMutation.mutateAsync();
    queryClient.invalidateQueries({ queryKey: getGetAnalysisSummaryQueryKey() });
    toast({ title: "CDR records cleared" });
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-lg font-bold font-mono tracking-wide">CDR RECORDS</h1>
          <p className="text-xs text-muted-foreground">
            {data ? `${data.total.toLocaleString()} total records` : "—"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button variant="destructive" size="sm" onClick={handleClear} disabled={clearMutation.isPending} className="gap-1.5">
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-48">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              placeholder="Search caller, callee, location..."
              className="pl-8 h-8 text-sm font-mono bg-secondary/50"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary">Search</Button>
        </form>
        <Select value={callType} onValueChange={v => { setCallType(v); setPage(1); }}>
          <SelectTrigger className="w-32 h-8 text-sm bg-secondary/50">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="voice">Voice</SelectItem>
            <SelectItem value="sms">SMS</SelectItem>
            <SelectItem value="data">Data</SelectItem>
            <SelectItem value="video">Video</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border">
              <tr className="text-left">
                {["Caller", "Callee", "Type", "Duration", "Timestamp", "IMEI", "Cell Tower", "Location"].map(h => (
                  <th key={h} className="px-3 py-2.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground whitespace-nowrap bg-secondary/30">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-3 py-2"><Skeleton className="h-4 w-full" /></td>
                    ))}
                  </tr>
                ))
              ) : !data?.records?.length ? (
                <tr>
                  <td colSpan={8} className="px-3 py-16 text-center text-muted-foreground">
                    <Phone className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">No CDR records found</p>
                    <p className="text-xs mt-1">Upload a CDR file to begin analysis</p>
                  </td>
                </tr>
              ) : (
                data.records.map(r => (
                  <tr key={r.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-3 py-2 font-mono text-xs text-blue-400">{r.caller}</td>
                    <td className="px-3 py-2 font-mono text-xs text-amber-400">{r.callee}</td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${CALL_TYPE_COLOR[r.call_type] ?? ""}`}>{r.call_type}</Badge>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{formatDur(r.duration)}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground whitespace-nowrap">{new Date(r.timestamp).toLocaleString()}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.imei ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.cell_tower ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.location ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground font-mono">
            Page {data.page} of {data.totalPages}
          </p>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-7 w-7 p-0">
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(data.totalPages, p + 1))} disabled={page === data.totalPages} className="h-7 w-7 p-0">
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
