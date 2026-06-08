import { useState } from "react";
import { useListTargets, useCreateTarget, useDeleteTarget, getListTargetsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Crosshair, Plus, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const TYPE_COLOR: Record<string, string> = {
  phone: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  ip: "bg-green-500/20 text-green-400 border-green-500/30",
  imei: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  imsi: "bg-orange-500/20 text-orange-400 border-orange-500/30",
};

export default function Targets() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListTargets();
  const createMutation = useCreateTarget();
  const deleteMutation = useDeleteTarget();

  const [form, setForm] = useState({ value: "", type: "phone", label: "", notes: "" });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.value.trim()) return;
    await createMutation.mutateAsync({ data: { value: form.value.trim(), type: form.type as "phone" | "ip" | "imei" | "imsi", label: form.label || undefined, notes: form.notes || undefined } });
    queryClient.invalidateQueries({ queryKey: getListTargetsQueryKey() });
    setForm({ value: "", type: "phone", label: "", notes: "" });
    toast({ title: "Target added" });
  }

  async function handleDelete(id: string) {
    await deleteMutation.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListTargetsQueryKey() });
    toast({ title: "Target removed" });
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-bold font-mono tracking-wide">TARGET MANAGEMENT</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Track phone numbers, IPs, IMEIs, and IMSIs under investigation</p>
      </div>

      {/* Add target form */}
      <div className="bg-card border border-border rounded-lg p-4">
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-4">Add Target</p>
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-mono">ENDPOINT VALUE</label>
              <Input
                value={form.value}
                onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
                placeholder="+1234567890 or 192.168.1.1"
                className="font-mono text-sm bg-secondary/50"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-mono">TYPE</label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger className="bg-secondary/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="phone">Phone Number</SelectItem>
                  <SelectItem value="ip">IP Address</SelectItem>
                  <SelectItem value="imei">IMEI</SelectItem>
                  <SelectItem value="imsi">IMSI</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-mono">LABEL (optional)</label>
              <Input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} placeholder="Subject A" className="font-mono text-sm bg-secondary/50" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-mono">NOTES (optional)</label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Investigation notes..." className="font-mono text-sm bg-secondary/50 h-20 resize-none" />
            </div>
          </div>
          <Button type="submit" disabled={createMutation.isPending || !form.value.trim()} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            Add Target
          </Button>
        </form>
      </div>

      {/* Target list */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Active Targets</p>
          <span className="text-xs font-mono text-muted-foreground">{data?.total ?? 0} total</span>
        </div>
        {isLoading ? (
          <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !data?.targets?.length ? (
          <div className="py-16 text-center text-muted-foreground">
            <Crosshair className="w-8 h-8 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No targets defined</p>
            <p className="text-xs mt-1">Add targets to highlight them in network graphs and analysis</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {data.targets.map(t => (
              <div key={t.id} className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-secondary/20 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm text-primary">{t.value}</span>
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${TYPE_COLOR[t.type]}`}>{t.type.toUpperCase()}</Badge>
                    {t.label && <span className="text-xs text-muted-foreground">— {t.label}</span>}
                  </div>
                  {t.notes && <p className="text-xs text-muted-foreground mt-1 font-mono">{t.notes}</p>}
                  <p className="text-[10px] text-muted-foreground/60 mt-1 font-mono">Added {new Date(t.createdAt).toLocaleDateString()}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(t.id)}
                  disabled={deleteMutation.isPending}
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
