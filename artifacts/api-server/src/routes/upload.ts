import { Router } from "express";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { db } from "@workspace/db";
import { cdrRecordsTable, ipdrRecordsTable } from "@workspace/db";
import { logger } from "../lib/logger";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

function parseTimestamp(val: string | undefined): Date {
  if (!val) return new Date();
  const d = new Date(val);
  return isNaN(d.getTime()) ? new Date() : d;
}

function parseInt2(val: string | undefined): number {
  if (!val) return 0;
  const n = parseInt(val, 10);
  return isNaN(n) ? 0 : n;
}

function parseBool(val: string | undefined): boolean {
  if (!val) return false;
  return val.toLowerCase() === "true" || val === "1" || val.toLowerCase() === "yes";
}

function parseFileContent(buffer: Buffer, mimetype: string): Record<string, string>[] {
  const text = buffer.toString("utf-8");
  try {
    const rows = parse(text, { columns: true, skip_empty_lines: true, trim: true, relax_quotes: true });
    return rows as Record<string, string>[];
  } catch {
    const lines = text.trim().split("\n");
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
    return lines.slice(1).map(line => {
      const vals = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
      return obj;
    });
  }
}

router.post("/upload/cdr", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ success: false, recordsImported: 0, message: "No file provided" });
    return;
  }
  const errors: string[] = [];
  let imported = 0;

  try {
    const rows = parseFileContent(req.file.buffer, req.file.mimetype);
    const BATCH = 500;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const records = batch.map((row, idx) => {
        const normalizedRow: Record<string, string> = {};
        Object.entries(row).forEach(([k, v]) => { normalizedRow[k.toLowerCase().replace(/\s+/g, "_")] = v; });
        return {
          caller: normalizedRow["caller"] || normalizedRow["a_number"] || normalizedRow["from"] || normalizedRow["msisdn_a"] || `UNKNOWN_${i + idx}`,
          callee: normalizedRow["callee"] || normalizedRow["b_number"] || normalizedRow["to"] || normalizedRow["msisdn_b"] || "UNKNOWN",
          callType: (normalizedRow["call_type"] || normalizedRow["type"] || normalizedRow["service_type"] || "voice").toLowerCase().replace(/\s+/g, "_"),
          duration: parseInt2(normalizedRow["duration"] || normalizedRow["duration_seconds"] || normalizedRow["call_duration"] || "0"),
          timestamp: parseTimestamp(normalizedRow["timestamp"] || normalizedRow["date"] || normalizedRow["call_date"] || normalizedRow["datetime"] || normalizedRow["start_time"]),
          imei: normalizedRow["imei"] || null,
          imsi: normalizedRow["imsi"] || null,
          cellTower: normalizedRow["cell_tower"] || normalizedRow["cell_id"] || normalizedRow["bts"] || null,
          location: normalizedRow["location"] || normalizedRow["lac"] || normalizedRow["area"] || null,
          roaming: parseBool(normalizedRow["roaming"] || normalizedRow["is_roaming"]),
        };
      });
      await db.insert(cdrRecordsTable).values(records);
      imported += records.length;
    }
  } catch (err) {
    logger.error({ err }, "CDR upload error");
    errors.push(err instanceof Error ? err.message : "Parse error");
  }

  res.json({ success: imported > 0 || errors.length === 0, recordsImported: imported, errors, message: `Imported ${imported} CDR records` });
});

router.post("/upload/ipdr", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ success: false, recordsImported: 0, message: "No file provided" });
    return;
  }
  const errors: string[] = [];
  let imported = 0;

  try {
    const rows = parseFileContent(req.file.buffer, req.file.mimetype);
    const BATCH = 500;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const records = batch.map((row, idx) => {
        const r: Record<string, string> = {};
        Object.entries(row).forEach(([k, v]) => { r[k.toLowerCase().replace(/\s+/g, "_")] = v; });
        return {
          srcIp: r["src_ip"] || r["source_ip"] || r["client_ip"] || `10.0.${i}.${idx}`,
          dstIp: r["dst_ip"] || r["dest_ip"] || r["destination_ip"] || r["server_ip"] || "0.0.0.0",
          srcPort: parseInt2(r["src_port"] || r["source_port"] || "0") || null,
          dstPort: parseInt2(r["dst_port"] || r["dest_port"] || r["destination_port"] || "0") || null,
          protocol: (r["protocol"] || r["proto"] || "TCP").toUpperCase(),
          bytesIn: parseInt2(r["bytes_in"] || r["download_bytes"] || r["rx_bytes"] || "0"),
          bytesOut: parseInt2(r["bytes_out"] || r["upload_bytes"] || r["tx_bytes"] || "0"),
          sessionStart: parseTimestamp(r["session_start"] || r["start_time"] || r["timestamp"] || r["date"]),
          sessionEnd: r["session_end"] || r["end_time"] ? parseTimestamp(r["session_end"] || r["end_time"]) : null,
          userId: r["user_id"] || r["username"] || r["subscriber_id"] || null,
          application: r["application"] || r["app"] || r["service"] || null,
          domain: r["domain"] || r["hostname"] || r["fqdn"] || null,
        };
      });
      await db.insert(ipdrRecordsTable).values(records);
      imported += records.length;
    }
  } catch (err) {
    logger.error({ err }, "IPDR upload error");
    errors.push(err instanceof Error ? err.message : "Parse error");
  }

  res.json({ success: imported > 0 || errors.length === 0, recordsImported: imported, errors, message: `Imported ${imported} IPDR records` });
});

export default router;
