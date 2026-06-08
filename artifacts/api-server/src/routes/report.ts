import { Router } from "express";
import PDFDocument from "pdfkit";
import { db } from "@workspace/db";
import { cdrRecordsTable, ipdrRecordsTable, targetsTable } from "@workspace/db";
import { count, sum, countDistinct, sql, desc } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

router.get("/report/generate", async (req, res) => {
  const password = (req.query["password"] as string) || "";
  const title = (req.query["title"] as string) || "Intelligence Analysis Report";
  const investigator = (req.query["investigator"] as string) || "System Generated";

  try {
    const [
      cdrCount,
      ipdrCount,
      targetCount,
      uniqueCallers,
      uniqueSrcIps,
      cdrDuration,
      ipdrBytes,
      anomalyCount,
      topCallers,
      topIps,
      callTypes,
      protocols,
      targets,
      contactPairs,
      anomalies,
      cdrDates,
      ipdrDates,
    ] = await Promise.all([
      db.select({ count: count() }).from(cdrRecordsTable),
      db.select({ count: count() }).from(ipdrRecordsTable),
      db.select({ count: count() }).from(targetsTable),
      db.select({ count: countDistinct(cdrRecordsTable.caller) }).from(cdrRecordsTable),
      db.select({ count: countDistinct(ipdrRecordsTable.srcIp) }).from(ipdrRecordsTable),
      db.select({ total: sum(cdrRecordsTable.duration) }).from(cdrRecordsTable),
      db.select({ totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable),
      db.select({ caller: cdrRecordsTable.caller, cnt: count() }).from(cdrRecordsTable).groupBy(cdrRecordsTable.caller).having(sql`count(*) > 50`),
      db.select({ value: cdrRecordsTable.caller, cnt: count(), dur: sum(cdrRecordsTable.duration) }).from(cdrRecordsTable).groupBy(cdrRecordsTable.caller).orderBy(desc(count())).limit(15),
      db.select({ value: ipdrRecordsTable.srcIp, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable).groupBy(ipdrRecordsTable.srcIp).orderBy(desc(count())).limit(15),
      db.select({ type: cdrRecordsTable.callType, count: count() }).from(cdrRecordsTable).groupBy(cdrRecordsTable.callType),
      db.select({ protocol: ipdrRecordsTable.protocol, count: count() }).from(ipdrRecordsTable).groupBy(ipdrRecordsTable.protocol),
      db.select().from(targetsTable).orderBy(targetsTable.createdAt),
      db.select({ a: cdrRecordsTable.caller, b: cdrRecordsTable.callee, cnt: count(), dur: sum(cdrRecordsTable.duration) }).from(cdrRecordsTable).groupBy(cdrRecordsTable.caller, cdrRecordsTable.callee).orderBy(desc(count())).limit(20),
      // Anomalies
      db.select({ caller: cdrRecordsTable.caller, cnt: count() }).from(cdrRecordsTable).groupBy(cdrRecordsTable.caller).having(sql`count(*) > 50`).orderBy(desc(count())).limit(20),
      db.select({ min: sql<string>`min(timestamp)`, max: sql<string>`max(timestamp)` }).from(cdrRecordsTable),
      db.select({ min: sql<string>`min(session_start)`, max: sql<string>`max(session_start)` }).from(ipdrRecordsTable),
    ]);

    const totalBytes = (parseInt(ipdrBytes[0]?.totalIn ?? "0", 10) || 0) + (parseInt(ipdrBytes[0]?.totalOut ?? "0", 10) || 0);
    const totalDuration = parseInt(cdrDuration[0]?.total ?? "0", 10) || 0;

    function fmtBytes(b: number) {
      if (b > 1e9) return `${(b / 1e9).toFixed(2)} GB`;
      if (b > 1e6) return `${(b / 1e6).toFixed(2)} MB`;
      if (b > 1e3) return `${(b / 1e3).toFixed(2)} KB`;
      return `${b} B`;
    }
    function fmtDur(s: number) {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return `${h}h ${m}m`;
    }

    const docOptions: ConstructorParameters<typeof PDFDocument>[0] = {
      size: "A4",
      margin: 50,
      info: {
        Title: title,
        Author: investigator,
        Creator: "Qyntraix Cyber Defense — CDR/IPDR Intelligence Platform",
        CreationDate: new Date(),
      },
    };

    if (password) {
      (docOptions as Record<string, unknown>)["userPassword"] = password;
      (docOptions as Record<string, unknown>)["ownerPassword"] = password + "_owner";
      (docOptions as Record<string, unknown>)["permissions"] = {
        printing: "highResolution",
        modifying: false,
        copying: false,
        annotating: false,
        fillingForms: false,
        contentAccessibility: false,
        documentAssembly: false,
      };
    }

    const doc = new PDFDocument(docOptions);

    const filename = `qyntraix_cdr_report_${new Date().toISOString().slice(0, 10)}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    doc.pipe(res);

    // ── COVER PAGE ──────────────────────────────────────────────────────────
    const W = doc.page.width;
    doc.rect(0, 0, W, 200).fill("#0d1b2a");
    doc.fillColor("#3b82f6").fontSize(32).font("Helvetica-Bold").text("QYNTRAIX", 50, 55);
    doc.fillColor("#60a5fa").fontSize(13).font("Helvetica-Bold").text("CYBER DEFENSE", 50, 93);
    doc.fillColor("#94a3b8").fontSize(10).font("Helvetica").text("CDR & IPDR INTELLIGENCE ANALYSIS PLATFORM  |  SECURING BEYOND LIMITS", 50, 113);
    doc.moveDown(0.5);
    doc.fillColor("#ffffff").fontSize(18).font("Helvetica-Bold").text(title, 50, 130, { width: W - 100 });

    doc.fillColor("#1e293b").rect(0, 200, W, 80).fill();
    doc.fillColor("#64748b").fontSize(9).font("Helvetica").text(`Generated: ${new Date().toLocaleString()}`, 50, 215);
    doc.text(`Investigator: ${investigator}`, 50, 230);
    doc.text(`Classification: CONFIDENTIAL${password ? " — PASSWORD PROTECTED" : ""}`, 50, 245);

    doc.fillColor("#0f172a").rect(0, 280, W, doc.page.height).fill();

    // ── SECTION HELPER ───────────────────────────────────────────────────────
    let y = 320;
    function sectionHeader(text: string) {
      doc.addPage();
      y = 50;
      doc.fillColor("#3b82f6").rect(50, y, W - 100, 3).fill();
      doc.fillColor("#1e3a5f").rect(50, y + 3, W - 100, 28).fill();
      doc.fillColor("#ffffff").fontSize(13).font("Helvetica-Bold").text(text.toUpperCase(), 60, y + 8);
      y += 45;
    }

    function tableRow(cols: string[], widths: number[], isHeader = false, xStart = 50) {
      const rowH = isHeader ? 20 : 16;
      if (y + rowH > doc.page.height - 60) { doc.addPage(); y = 50; }
      if (isHeader) {
        doc.fillColor("#1e3a5f").rect(xStart, y, widths.reduce((a, b) => a + b, 0), rowH).fill();
      } else if (y % 32 < 16) {
        doc.fillColor("#0f172a").rect(xStart, y, widths.reduce((a, b) => a + b, 0), rowH).fill();
      }
      let x = xStart;
      cols.forEach((col, i) => {
        const color = isHeader ? "#93c5fd" : "#cbd5e1";
        doc.fillColor(color).fontSize(isHeader ? 8 : 8).font(isHeader ? "Helvetica-Bold" : "Helvetica")
          .text(col, x + 4, y + (isHeader ? 6 : 4), { width: widths[i] - 8, ellipsis: true });
        x += widths[i];
      });
      y += rowH;
    }

    // ── PAGE 2: EXECUTIVE SUMMARY ────────────────────────────────────────────
    doc.addPage();
    y = 50;
    doc.fillColor("#3b82f6").fontSize(16).font("Helvetica-Bold").text("EXECUTIVE SUMMARY", 50, y);
    y += 30;

    const stats = [
      ["CDR Records", cdrCount[0]?.count.toLocaleString() ?? "0"],
      ["IPDR Sessions", ipdrCount[0]?.count.toLocaleString() ?? "0"],
      ["Tracked Targets", targetCount[0]?.count.toLocaleString() ?? "0"],
      ["Unique Callers", uniqueCallers[0]?.count.toLocaleString() ?? "0"],
      ["Unique Source IPs", uniqueSrcIps[0]?.count.toLocaleString() ?? "0"],
      ["Total Call Duration", fmtDur(totalDuration)],
      ["Total Data Transferred", fmtBytes(totalBytes)],
      ["High-Frequency Anomalies", anomalyCount.length.toString()],
      ["CDR Date Range", cdrDates[0]?.min ? `${new Date(cdrDates[0].min).toLocaleDateString()} – ${new Date(cdrDates[0].max).toLocaleDateString()}` : "N/A"],
      ["IPDR Date Range", ipdrDates[0]?.min ? `${new Date(ipdrDates[0].min).toLocaleDateString()} – ${new Date(ipdrDates[0].max).toLocaleDateString()}` : "N/A"],
    ];

    const colW = (W - 100) / 2;
    stats.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = 50 + col * colW;
      const sy = y + row * 38;
      doc.fillColor("#0f172a").rect(sx + 2, sy, colW - 8, 32).fill();
      doc.fillColor("#475569").fontSize(7).font("Helvetica").text(label.toUpperCase(), sx + 10, sy + 6);
      doc.fillColor("#f1f5f9").fontSize(13).font("Helvetica-Bold").text(value, sx + 10, sy + 15);
    });
    y += Math.ceil(stats.length / 2) * 38 + 20;

    // Call type breakdown
    if (callTypes.length) {
      doc.fillColor("#475569").fontSize(8).font("Helvetica-Bold").text("CALL TYPE DISTRIBUTION", 50, y);
      y += 12;
      callTypes.forEach(ct => {
        const pct = cdrCount[0]?.count ? Math.round((ct.count / cdrCount[0].count) * 100) : 0;
        doc.fillColor("#1e293b").rect(50, y, (W - 100) * 0.6, 12).fill();
        doc.fillColor("#3b82f6").rect(50, y, (W - 100) * 0.6 * pct / 100, 12).fill();
        doc.fillColor("#94a3b8").fontSize(7).text(`${ct.type}: ${ct.count.toLocaleString()} (${pct}%)`, 50 + (W - 100) * 0.6 + 6, y + 2);
        y += 16;
      });
    }

    // Protocol breakdown
    if (protocols.length) {
      y += 10;
      doc.fillColor("#475569").fontSize(8).font("Helvetica-Bold").text("PROTOCOL DISTRIBUTION (IPDR)", 50, y);
      y += 12;
      const totalSess = protocols.reduce((a, p) => a + p.count, 0);
      protocols.forEach(p => {
        const pct = totalSess ? Math.round((p.count / totalSess) * 100) : 0;
        doc.fillColor("#1e293b").rect(50, y, (W - 100) * 0.6, 12).fill();
        doc.fillColor("#f59e0b").rect(50, y, (W - 100) * 0.6 * pct / 100, 12).fill();
        doc.fillColor("#94a3b8").fontSize(7).text(`${p.protocol}: ${p.count.toLocaleString()} (${pct}%)`, 50 + (W - 100) * 0.6 + 6, y + 2);
        y += 16;
      });
    }

    // ── TRACKED TARGETS ───────────────────────────────────────────────────────
    if (targets.length) {
      sectionHeader("Tracked Investigation Targets");
      tableRow(["Value", "Type", "Label", "Notes", "Added"], [170, 60, 100, 130, 85], true);
      targets.forEach(t => {
        tableRow([t.value, t.type.toUpperCase(), t.label ?? "—", t.notes?.slice(0, 40) ?? "—", new Date(t.createdAt).toLocaleDateString()], [170, 60, 100, 130, 85]);
      });
    }

    // ── TOP CALLERS ──────────────────────────────────────────────────────────
    if (topCallers.length) {
      sectionHeader("Top Callers (CDR Analysis)");
      tableRow(["Phone Number", "Total Calls", "Total Duration"], [200, 130, 215], true);
      topCallers.forEach(r => {
        tableRow([r.value, r.cnt.toLocaleString(), fmtDur(parseInt(r.dur ?? "0", 10) || 0)], [200, 130, 215]);
      });
    }

    // ── TOP SOURCE IPs ────────────────────────────────────────────────────────
    if (topIps.length) {
      sectionHeader("Top Source IPs (IPDR Analysis)");
      tableRow(["IP Address", "Sessions", "Data Transferred"], [200, 130, 215], true);
      topIps.forEach(r => {
        const bytes = (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0);
        tableRow([r.value, r.cnt.toLocaleString(), fmtBytes(bytes)], [200, 130, 215]);
      });
    }

    // ── TOP CONTACT PAIRS ─────────────────────────────────────────────────────
    if (contactPairs.length) {
      sectionHeader("Top Communication Pairs");
      tableRow(["Caller", "Callee", "Contacts", "Duration"], [170, 170, 80, 125], true);
      contactPairs.slice(0, 20).forEach(p => {
        tableRow([p.a, p.b, p.cnt.toLocaleString(), fmtDur(parseInt(p.dur ?? "0", 10) || 0)], [170, 170, 80, 125]);
      });
    }

    // ── ANOMALIES ─────────────────────────────────────────────────────────────
    if (anomalies.length) {
      sectionHeader("High-Frequency Anomalies");
      doc.fillColor("#94a3b8").fontSize(8).text("Callers with more than 50 total calls flagged as high-frequency anomalies.", 50, y);
      y += 20;
      tableRow(["Endpoint", "Call Count", "Severity"], [250, 130, 165], true);
      anomalies.forEach(a => {
        const sev = a.cnt > 200 ? "CRITICAL" : a.cnt > 100 ? "HIGH" : "MEDIUM";
        tableRow([a.caller, a.cnt.toLocaleString(), sev], [250, 130, 165]);
      });
    }

    // ── FOOTER / DISCLAIMER ───────────────────────────────────────────────────
    doc.addPage();
    doc.fillColor("#0d1b2a").rect(0, 0, W, doc.page.height).fill();
    doc.fillColor("#3b82f6").rect(50, 100, W - 100, 3).fill();
    doc.fillColor("#94a3b8").fontSize(10).font("Helvetica-Bold").text("DISCLAIMER", 50, 120);
    doc.fillColor("#64748b").fontSize(9).font("Helvetica")
      .text("This report is generated by the CEREBRO Intelligence Analysis Platform and is intended for authorized investigative use only. The information contained herein is confidential and may be subject to legal privilege. Unauthorized disclosure, copying, or use of this report is strictly prohibited.", 50, 140, { width: W - 100 });
    doc.fillColor("#475569").fontSize(8).text(`Report generated: ${new Date().toISOString()}`, 50, 220);
    doc.text(`Platform: CEREBRO CDR & IPDR Analysis Platform`, 50, 235);
    if (password) {
      doc.fillColor("#f59e0b").fontSize(8).text("This document is password protected. Unauthorized access is prohibited.", 50, 250);
    }

    doc.end();
  } catch (err) {
    logger.error({ err }, "Report generation error");
    if (!res.headersSent) {
      res.status(500).json({ error: "Report generation failed" });
    }
  }
});

// Geo data for map — extract unique locations from CDR records
router.get("/analysis/locations", async (req, res) => {
  const cellTowers = await db
    .select({ location: cdrRecordsTable.location, cellTower: cdrRecordsTable.cellTower, count: count() })
    .from(cdrRecordsTable)
    .where(sql`location is not null`)
    .groupBy(cdrRecordsTable.location, cdrRecordsTable.cellTower)
    .orderBy(desc(count()))
    .limit(500);

  const parsed: { lat: number; lng: number; label: string; count: number; type: "cell_tower" }[] = [];
  const unparsed: { location: string; cellTower: string | null; count: number }[] = [];

  cellTowers.forEach(r => {
    if (!r.location) return;
    // Try "lat,lon" or "lat, lon" format
    const latLonMatch = r.location.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
    if (latLonMatch) {
      const lat = parseFloat(latLonMatch[1]);
      const lng = parseFloat(latLonMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        parsed.push({ lat, lng, label: r.cellTower ?? r.location, count: r.count, type: "cell_tower" });
        return;
      }
    }
    unparsed.push({ location: r.location, cellTower: r.cellTower, count: r.count });
  });

  res.json({ mapped: parsed, unmapped: unparsed, total: cellTowers.length });
});

export default router;
