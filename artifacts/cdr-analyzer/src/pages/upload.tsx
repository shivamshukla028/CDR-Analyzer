import { useState, useRef, useCallback } from "react";
import { useUploadCdr, useUploadIpdr, getGetAnalysisSummaryQueryKey, getListCdrRecordsQueryKey, getListIpdrRecordsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { UploadCloud, CheckCircle, XCircle, FileText, Phone, Wifi } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface UploadState {
  status: "idle" | "uploading" | "success" | "error";
  records?: number;
  errors?: string[];
  message?: string;
  filename?: string;
}

function DropZone({
  label, icon: Icon, accept, onFile, uploadState,
}: {
  label: string;
  icon: React.ElementType;
  accept: string;
  onFile: (f: File) => void;
  uploadState: UploadState;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  }, [onFile]);

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <Icon className="w-4 h-4 text-primary" />
        <span className="text-sm font-mono font-semibold tracking-wide">{label}</span>
        <span className="text-xs text-muted-foreground ml-auto">CSV · JSON · Excel</span>
      </div>

      <div className="p-4 space-y-4">
        {/* Drop area */}
        <div
          onDragEnter={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all
            ${dragging ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-secondary/20"}`}
        >
          <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
          <UploadCloud className={`w-8 h-8 mx-auto mb-2 transition-colors ${dragging ? "text-primary" : "text-muted-foreground"}`} />
          <p className="text-sm text-muted-foreground">
            {dragging ? "Drop to upload" : "Drag & drop or click to browse"}
          </p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            Supports standard CDR/IPDR formats. First row must be headers.
          </p>
        </div>

        {/* Status */}
        {uploadState.status === "uploading" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono">{uploadState.filename}</span>
              <span>Parsing...</span>
            </div>
            <Progress value={undefined} className="h-1.5 animate-pulse" />
          </div>
        )}

        {uploadState.status === "success" && (
          <div className="flex items-start gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
            <CheckCircle className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-green-400 font-mono">{uploadState.message}</p>
              {uploadState.records !== undefined && (
                <p className="text-xs text-muted-foreground mt-0.5">{uploadState.records.toLocaleString()} records imported from <span className="font-mono">{uploadState.filename}</span></p>
              )}
            </div>
          </div>
        )}

        {uploadState.status === "error" && (
          <div className="flex items-start gap-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-red-400 font-mono">Upload failed</p>
              {uploadState.errors?.map((e, i) => <p key={i} className="text-xs text-muted-foreground mt-0.5">{e}</p>)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Upload() {
  const queryClient = useQueryClient();
  const cdrMutation = useUploadCdr();
  const ipdrMutation = useUploadIpdr();

  const [cdrState, setCdrState] = useState<UploadState>({ status: "idle" });
  const [ipdrState, setIpdrState] = useState<UploadState>({ status: "idle" });

  async function handleCdrFile(file: File) {
    setCdrState({ status: "uploading", filename: file.name });
    const fd = new FormData();
    fd.append("file", file);
    try {
      const result = await cdrMutation.mutateAsync({ data: fd as unknown as { file: Blob } });
      setCdrState({ status: "success", records: result.recordsImported, message: result.message, errors: result.errors ?? [], filename: file.name });
      queryClient.invalidateQueries({ queryKey: getGetAnalysisSummaryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListCdrRecordsQueryKey() });
      toast({ title: `Imported ${result.recordsImported} CDR records` });
    } catch (err) {
      setCdrState({ status: "error", errors: [err instanceof Error ? err.message : "Upload failed"], filename: file.name });
    }
  }

  async function handleIpdrFile(file: File) {
    setIpdrState({ status: "uploading", filename: file.name });
    const fd = new FormData();
    fd.append("file", file);
    try {
      const result = await ipdrMutation.mutateAsync({ data: fd as unknown as { file: Blob } });
      setIpdrState({ status: "success", records: result.recordsImported, message: result.message, errors: result.errors ?? [], filename: file.name });
      queryClient.invalidateQueries({ queryKey: getGetAnalysisSummaryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListIpdrRecordsQueryKey() });
      toast({ title: `Imported ${result.recordsImported} IPDR records` });
    } catch (err) {
      setIpdrState({ status: "error", errors: [err instanceof Error ? err.message : "Upload failed"], filename: file.name });
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-bold font-mono tracking-wide">DATA IMPORT</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Upload CDR and IPDR files for analysis</p>
      </div>

      {/* Format guide */}
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Supported Column Names</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Phone className="w-3.5 h-3.5 text-blue-400" />
              <p className="text-xs font-mono text-blue-400">CDR Fields</p>
            </div>
            <div className="space-y-1 text-xs font-mono text-muted-foreground">
              <p><span className="text-primary/70">caller</span> / a_number / from / msisdn_a</p>
              <p><span className="text-primary/70">callee</span> / b_number / to / msisdn_b</p>
              <p><span className="text-primary/70">call_type</span> / type / service_type</p>
              <p><span className="text-primary/70">duration</span> / duration_seconds / call_duration</p>
              <p><span className="text-primary/70">timestamp</span> / date / call_date / datetime</p>
              <p><span className="text-primary/70">imei</span>, imsi, cell_tower / cell_id, location / lac</p>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Wifi className="w-3.5 h-3.5 text-amber-400" />
              <p className="text-xs font-mono text-amber-400">IPDR Fields</p>
            </div>
            <div className="space-y-1 text-xs font-mono text-muted-foreground">
              <p><span className="text-primary/70">src_ip</span> / source_ip / client_ip</p>
              <p><span className="text-primary/70">dst_ip</span> / dest_ip / server_ip</p>
              <p><span className="text-primary/70">protocol</span> / proto</p>
              <p><span className="text-primary/70">bytes_in</span> / download_bytes / rx_bytes</p>
              <p><span className="text-primary/70">bytes_out</span> / upload_bytes / tx_bytes</p>
              <p><span className="text-primary/70">session_start</span> / start_time / timestamp</p>
              <p>domain / hostname, application / app, user_id</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DropZone label="CDR Records" icon={Phone} accept=".csv,.json,.xlsx,.xls,.txt" onFile={handleCdrFile} uploadState={cdrState} />
        <DropZone label="IPDR Records" icon={Wifi} accept=".csv,.json,.xlsx,.xls,.txt" onFile={handleIpdrFile} uploadState={ipdrState} />
      </div>

      {/* Sample format */}
      <div className="bg-card border border-border rounded-lg p-4">
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Sample CSV Format</p>
        <div className="space-y-2">
          <div>
            <Badge variant="outline" className="text-[10px] mb-1.5 text-blue-400 border-blue-500/30">CDR</Badge>
            <pre className="text-xs font-mono bg-secondary/50 p-3 rounded overflow-x-auto text-muted-foreground">{`caller,callee,call_type,duration,timestamp,imei,cell_tower
+14155551234,+14155555678,voice,120,2024-01-15 09:23:00,355123456789012,BTS_001
+14155551234,+14155559999,sms,0,2024-01-15 10:01:00,,BTS_002`}</pre>
          </div>
          <div>
            <Badge variant="outline" className="text-[10px] mb-1.5 text-amber-400 border-amber-500/30">IPDR</Badge>
            <pre className="text-xs font-mono bg-secondary/50 p-3 rounded overflow-x-auto text-muted-foreground">{`src_ip,dst_ip,protocol,bytes_in,bytes_out,session_start,domain,application
192.168.1.10,8.8.8.8,UDP,512,256,2024-01-15 08:00:00,dns.google,DNS
10.0.0.5,142.250.80.46,TCP,2048000,512000,2024-01-15 09:00:00,google.com,HTTPS`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
