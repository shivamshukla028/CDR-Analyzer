import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileText, Download, Lock, Loader2, Eye, EyeOff } from "lucide-react";

interface ReportDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ReportDialog({ open, onClose }: ReportDialogProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [title, setTitle] = useState("Intelligence Analysis Report");
  const [investigator, setInvestigator] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setError("");
    if (password && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setGenerating(true);
    try {
      const params = new URLSearchParams();
      if (password) params.set("password", password);
      if (title) params.set("title", title);
      if (investigator) params.set("investigator", investigator);

      const res = await fetch(`/api/report/generate?${params}`);
      if (!res.ok) throw new Error("Report generation failed");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cerebro_report_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      onClose();
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono text-sm tracking-wide">
            <FileText className="w-4 h-4 text-primary" />
            GENERATE ANALYSIS REPORT
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Export a comprehensive PDF report of all analysis data. Optionally protect it with a password.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Report title */}
          <div className="space-y-1.5">
            <Label className="text-xs font-mono text-muted-foreground">REPORT TITLE</Label>
            <Input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Intelligence Analysis Report"
              className="font-mono text-sm bg-secondary/50"
            />
          </div>

          {/* Investigator */}
          <div className="space-y-1.5">
            <Label className="text-xs font-mono text-muted-foreground">INVESTIGATOR / ANALYST (optional)</Label>
            <Input
              value={investigator}
              onChange={e => setInvestigator(e.target.value)}
              placeholder="Agent Name / Badge Number"
              className="font-mono text-sm bg-secondary/50"
            />
          </div>

          {/* Password section */}
          <div className="border border-border rounded-lg p-3 space-y-3 bg-secondary/20">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-mono text-amber-400 font-medium">PASSWORD PROTECTION</span>
              <span className="text-xs text-muted-foreground ml-auto">(optional)</span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-mono text-muted-foreground">PDF PASSWORD</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Leave blank for no protection"
                  className="font-mono text-sm bg-secondary/50 pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {password && (
              <div className="space-y-1.5">
                <Label className="text-xs font-mono text-muted-foreground">CONFIRM PASSWORD</Label>
                <Input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className={`font-mono text-sm bg-secondary/50 ${confirmPassword && confirmPassword !== password ? "border-destructive" : ""}`}
                />
              </div>
            )}

            {password && (
              <p className="text-[10px] text-muted-foreground font-mono">
                The PDF will require this password to open. Keep it safe — it cannot be recovered from the file.
              </p>
            )}
          </div>

          {/* What's included */}
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-mono font-semibold text-foreground">Included in report:</p>
            {["Executive summary & key metrics", "Tracked investigation targets", "Top callers & source IPs", "Top communication pairs", "High-frequency anomaly list", "Call type & protocol breakdown"].map(item => (
              <div key={item} className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/60" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {error && (
            <p className="text-xs text-destructive font-mono">{error}</p>
          )}

          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1 text-xs">Cancel</Button>
            <Button onClick={handleGenerate} disabled={generating || (!!password && password !== confirmPassword)} className="flex-1 gap-2 text-xs">
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {generating ? "Generating..." : "Download PDF"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
