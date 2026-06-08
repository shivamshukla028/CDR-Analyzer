import { Router } from "express";
import { db } from "@workspace/db";
import { cdrRecordsTable, ipdrRecordsTable, targetsTable } from "@workspace/db";
import { count, sum, countDistinct, sql, desc } from "drizzle-orm";

const router = Router();

router.get("/analysis/summary", async (req, res) => {
  const [
    cdrResult,
    ipdrResult,
    targetResult,
    uniqueCallers,
    uniqueCallees,
    uniqueSrcIps,
    uniqueDstIps,
    cdrDuration,
    ipdrBytes,
    callTypes,
    protocols,
    cdrDates,
    ipdrDates,
  ] = await Promise.all([
    db.select({ count: count() }).from(cdrRecordsTable),
    db.select({ count: count() }).from(ipdrRecordsTable),
    db.select({ count: count() }).from(targetsTable),
    db.select({ count: countDistinct(cdrRecordsTable.caller) }).from(cdrRecordsTable),
    db.select({ count: countDistinct(cdrRecordsTable.callee) }).from(cdrRecordsTable),
    db.select({ count: countDistinct(ipdrRecordsTable.srcIp) }).from(ipdrRecordsTable),
    db.select({ count: countDistinct(ipdrRecordsTable.dstIp) }).from(ipdrRecordsTable),
    db.select({ total: sum(cdrRecordsTable.duration) }).from(cdrRecordsTable),
    db.select({ totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable),
    db.select({ type: cdrRecordsTable.callType, count: count() }).from(cdrRecordsTable).groupBy(cdrRecordsTable.callType),
    db.select({ protocol: ipdrRecordsTable.protocol, count: count() }).from(ipdrRecordsTable).groupBy(ipdrRecordsTable.protocol),
    db.select({ min: sql<string>`min(timestamp)`, max: sql<string>`max(timestamp)` }).from(cdrRecordsTable),
    db.select({ min: sql<string>`min(session_start)`, max: sql<string>`max(session_start)` }).from(ipdrRecordsTable),
  ]);

  // Count anomalies (same logic as anomaly endpoint but just count)
  const anomalyCount = await db
    .select({ caller: cdrRecordsTable.caller, count: count() })
    .from(cdrRecordsTable)
    .groupBy(cdrRecordsTable.caller)
    .having(sql`count(*) > 50`);

  const bytesIn = parseInt(ipdrBytes[0]?.totalIn ?? "0", 10) || 0;
  const bytesOut = parseInt(ipdrBytes[0]?.totalOut ?? "0", 10) || 0;

  res.json({
    cdrCount: cdrResult[0]?.count ?? 0,
    ipdrCount: ipdrResult[0]?.count ?? 0,
    targetCount: targetResult[0]?.count ?? 0,
    uniqueCallers: uniqueCallers[0]?.count ?? 0,
    uniqueCallees: uniqueCallees[0]?.count ?? 0,
    uniqueSrcIps: uniqueSrcIps[0]?.count ?? 0,
    uniqueDstIps: uniqueDstIps[0]?.count ?? 0,
    totalCallDuration: parseInt(cdrDuration[0]?.total ?? "0", 10) || 0,
    totalBytesTransferred: bytesIn + bytesOut,
    anomalyCount: anomalyCount.length,
    dateRangeCdr: { from: cdrDates[0]?.min ?? null, to: cdrDates[0]?.max ?? null },
    dateRangeIpdr: { from: ipdrDates[0]?.min ?? null, to: ipdrDates[0]?.max ?? null },
    callTypeBreakdown: callTypes.map(r => ({ type: r.type, count: r.count })),
    protocolBreakdown: protocols.map(r => ({ protocol: r.protocol, count: r.count })),
  });
});

router.get("/analysis/network", async (req, res) => {
  const type = (req.query["type"] as string) || "cdr";
  const limit = Math.min(500, parseInt(req.query["limit"] as string || "100", 10));

  const targets = await db.select({ value: targetsTable.value }).from(targetsTable);
  const targetSet = new Set(targets.map(t => t.value));

  if (type === "cdr") {
    const edges = await db
      .select({ source: cdrRecordsTable.caller, target: cdrRecordsTable.callee, weight: count(), totalDuration: sum(cdrRecordsTable.duration) })
      .from(cdrRecordsTable)
      .groupBy(cdrRecordsTable.caller, cdrRecordsTable.callee)
      .orderBy(desc(count()))
      .limit(limit);

    const nodeMap = new Map<string, { id: string; label: string; type: string; callCount: number; isTarget: boolean }>();
    edges.forEach(e => {
      [e.source, e.target].forEach(id => {
        if (!nodeMap.has(id)) {
          nodeMap.set(id, { id, label: id, type: targetSet.has(id) ? "target" : "caller", callCount: 0, isTarget: targetSet.has(id) });
        }
        nodeMap.get(id)!.callCount += e.weight;
      });
    });

    const nodes = Array.from(nodeMap.values());
    const mappedEdges = edges.map(e => ({
      source: e.source,
      target: e.target,
      weight: e.weight,
      totalDuration: parseInt(e.totalDuration ?? "0", 10) || 0,
      totalBytes: 0,
    }));

    res.json({ nodes, edges: mappedEdges, totalNodes: nodes.length, totalEdges: mappedEdges.length });
  } else {
    const edges = await db
      .select({ source: ipdrRecordsTable.srcIp, target: ipdrRecordsTable.dstIp, weight: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) })
      .from(ipdrRecordsTable)
      .groupBy(ipdrRecordsTable.srcIp, ipdrRecordsTable.dstIp)
      .orderBy(desc(count()))
      .limit(limit);

    const nodeMap = new Map<string, { id: string; label: string; type: string; callCount: number; isTarget: boolean }>();
    edges.forEach(e => {
      [e.source, e.target].forEach(id => {
        if (!nodeMap.has(id)) {
          nodeMap.set(id, { id, label: id, type: targetSet.has(id) ? "target" : "ip", callCount: 0, isTarget: targetSet.has(id) });
        }
        nodeMap.get(id)!.callCount += e.weight;
      });
    });

    const nodes = Array.from(nodeMap.values());
    const mappedEdges = edges.map(e => ({
      source: e.source,
      target: e.target,
      weight: e.weight,
      totalDuration: 0,
      totalBytes: (parseInt(e.totalIn ?? "0", 10) || 0) + (parseInt(e.totalOut ?? "0", 10) || 0),
    }));

    res.json({ nodes, edges: mappedEdges, totalNodes: nodes.length, totalEdges: mappedEdges.length });
  }
});

router.get("/analysis/timeline", async (req, res) => {
  const type = (req.query["type"] as string) || "both";
  const granularity = (req.query["granularity"] as string) || "day";

  const truncMap: Record<string, string> = { hour: "hour", day: "day", week: "week", month: "month" };
  const trunc = truncMap[granularity] ?? "day";
  const dateFormat = trunc === "hour" ? "YYYY-MM-DD HH24:00" : trunc === "day" ? "YYYY-MM-DD" : trunc === "week" ? "YYYY-IW" : "YYYY-MM";

  // Use sql.raw for the literal strings — PG won't accept them as parameters
  const truncLiteral = sql.raw(trunc);
  const fmtLiteral = sql.raw(`'${dateFormat}'`);

  let cdrData: { date: string; cdrCount: number; totalDuration: number }[] = [];
  let ipdrData: { date: string; ipdrCount: number; totalBytes: number }[] = [];

  if (type === "cdr" || type === "both") {
    const rows = await db
      .select({
        date: sql<string>`to_char(date_trunc('${truncLiteral}', "timestamp"), ${fmtLiteral})`,
        cdrCount: count(),
        totalDuration: sum(cdrRecordsTable.duration),
      })
      .from(cdrRecordsTable)
      .groupBy(sql`date_trunc('${truncLiteral}', "timestamp")`)
      .orderBy(sql`date_trunc('${truncLiteral}', "timestamp")`);
    cdrData = rows.map(r => ({ date: r.date, cdrCount: r.cdrCount, totalDuration: parseInt(r.totalDuration ?? "0", 10) || 0 }));
  }

  if (type === "ipdr" || type === "both") {
    const rows = await db
      .select({
        date: sql<string>`to_char(date_trunc('${truncLiteral}', session_start), ${fmtLiteral})`,
        ipdrCount: count(),
        totalIn: sum(ipdrRecordsTable.bytesIn),
        totalOut: sum(ipdrRecordsTable.bytesOut),
      })
      .from(ipdrRecordsTable)
      .groupBy(sql`date_trunc('${truncLiteral}', session_start)`)
      .orderBy(sql`date_trunc('${truncLiteral}', session_start)`);
    ipdrData = rows.map(r => ({ date: r.date, ipdrCount: r.ipdrCount, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0) }));
  }

  // Merge by date
  const dateMap = new Map<string, { date: string; cdrCount: number; ipdrCount: number; totalDuration: number; totalBytes: number }>();
  cdrData.forEach(r => { dateMap.set(r.date, { date: r.date, cdrCount: r.cdrCount, ipdrCount: 0, totalDuration: r.totalDuration, totalBytes: 0 }); });
  ipdrData.forEach(r => {
    if (dateMap.has(r.date)) {
      const existing = dateMap.get(r.date)!;
      existing.ipdrCount = r.ipdrCount;
      existing.totalBytes = r.totalBytes;
    } else {
      dateMap.set(r.date, { date: r.date, cdrCount: 0, ipdrCount: r.ipdrCount, totalDuration: 0, totalBytes: r.totalBytes });
    }
  });

  const data = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  res.json({ data, granularity });
});

router.get("/analysis/frequency", async (req, res) => {
  const type = (req.query["type"] as string) || "cdr";
  const limit = Math.min(100, parseInt(req.query["limit"] as string || "20", 10));

  const targets = await db.select({ value: targetsTable.value }).from(targetsTable);
  const targetSet = new Set(targets.map(t => t.value));

  let topCallers: { value: string; count: number; totalDuration: number; totalBytes: number; isTarget: boolean }[] = [];
  let topCallees: { value: string; count: number; totalDuration: number; totalBytes: number; isTarget: boolean }[] = [];
  let topSrcIps: { value: string; count: number; totalDuration: number; totalBytes: number; isTarget: boolean }[] = [];
  let topDstIps: { value: string; count: number; totalDuration: number; totalBytes: number; isTarget: boolean }[] = [];
  let topDomains: { value: string; count: number; totalDuration: number; totalBytes: number; isTarget: boolean }[] = [];
  let topProtocols: { value: string; count: number; totalDuration: number; totalBytes: number; isTarget: boolean }[] = [];

  if (type === "cdr") {
    const [callers, callees] = await Promise.all([
      db.select({ value: cdrRecordsTable.caller, cnt: count(), dur: sum(cdrRecordsTable.duration) }).from(cdrRecordsTable).groupBy(cdrRecordsTable.caller).orderBy(desc(count())).limit(limit),
      db.select({ value: cdrRecordsTable.callee, cnt: count(), dur: sum(cdrRecordsTable.duration) }).from(cdrRecordsTable).groupBy(cdrRecordsTable.callee).orderBy(desc(count())).limit(limit),
    ]);
    topCallers = callers.map(r => ({ value: r.value, count: r.cnt, totalDuration: parseInt(r.dur ?? "0", 10) || 0, totalBytes: 0, isTarget: targetSet.has(r.value) }));
    topCallees = callees.map(r => ({ value: r.value, count: r.cnt, totalDuration: parseInt(r.dur ?? "0", 10) || 0, totalBytes: 0, isTarget: targetSet.has(r.value) }));
  } else {
    const [srcIps, dstIps, domains, protos] = await Promise.all([
      db.select({ value: ipdrRecordsTable.srcIp, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable).groupBy(ipdrRecordsTable.srcIp).orderBy(desc(count())).limit(limit),
      db.select({ value: ipdrRecordsTable.dstIp, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable).groupBy(ipdrRecordsTable.dstIp).orderBy(desc(count())).limit(limit),
      db.select({ value: ipdrRecordsTable.domain, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable).where(sql`domain is not null`).groupBy(ipdrRecordsTable.domain).orderBy(desc(count())).limit(limit),
      db.select({ value: ipdrRecordsTable.protocol, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) }).from(ipdrRecordsTable).groupBy(ipdrRecordsTable.protocol).orderBy(desc(count())).limit(limit),
    ]);
    topSrcIps = srcIps.map(r => ({ value: r.value, count: r.cnt, totalDuration: 0, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0), isTarget: targetSet.has(r.value) }));
    topDstIps = dstIps.map(r => ({ value: r.value, count: r.cnt, totalDuration: 0, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0), isTarget: targetSet.has(r.value) }));
    topDomains = domains.map(r => ({ value: r.value ?? "", count: r.cnt, totalDuration: 0, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0), isTarget: targetSet.has(r.value ?? "") }));
    topProtocols = protos.map(r => ({ value: r.value, count: r.cnt, totalDuration: 0, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0), isTarget: false }));
  }

  res.json({ topCallers, topCallees, topSrcIps, topDstIps, topDomains, topProtocols });
});

router.get("/analysis/anomalies", async (req, res) => {
  const type = (req.query["type"] as string) || "both";
  const anomalies: {
    id: string; type: string; severity: string; description: string;
    endpoint: string; count: number; detectedAt: string; recordType: string;
  }[] = [];

  if (type === "cdr" || type === "both") {
    // High frequency callers (>50 calls)
    const highFreq = await db
      .select({ caller: cdrRecordsTable.caller, cnt: count() })
      .from(cdrRecordsTable)
      .groupBy(cdrRecordsTable.caller)
      .having(sql`count(*) > 50`)
      .orderBy(desc(count()))
      .limit(20);

    highFreq.forEach((r, i) => {
      anomalies.push({
        id: `hf-cdr-${i}`,
        type: "high_frequency",
        severity: r.cnt > 200 ? "critical" : r.cnt > 100 ? "high" : "medium",
        description: `${r.caller} made ${r.cnt} calls — unusually high frequency`,
        endpoint: r.caller,
        count: r.cnt,
        detectedAt: new Date().toISOString(),
        recordType: "cdr",
      });
    });

    // Night-time calls (0-5 AM)
    const nightCalls = await db
      .select({ caller: cdrRecordsTable.caller, cnt: count() })
      .from(cdrRecordsTable)
      .where(sql`extract(hour from timestamp) between 0 and 4`)
      .groupBy(cdrRecordsTable.caller)
      .having(sql`count(*) > 10`)
      .orderBy(desc(count()))
      .limit(10);

    nightCalls.forEach((r, i) => {
      anomalies.push({
        id: `uh-cdr-${i}`,
        type: "unusual_hour",
        severity: "medium",
        description: `${r.caller} made ${r.cnt} calls between midnight and 5 AM`,
        endpoint: r.caller,
        count: r.cnt,
        detectedAt: new Date().toISOString(),
        recordType: "cdr",
      });
    });

    // Repeated contact (same pair > 20 times)
    const repeatedContacts = await db
      .select({ caller: cdrRecordsTable.caller, callee: cdrRecordsTable.callee, cnt: count() })
      .from(cdrRecordsTable)
      .groupBy(cdrRecordsTable.caller, cdrRecordsTable.callee)
      .having(sql`count(*) > 20`)
      .orderBy(desc(count()))
      .limit(10);

    repeatedContacts.forEach((r, i) => {
      anomalies.push({
        id: `rc-cdr-${i}`,
        type: "repeated_contact",
        severity: r.cnt > 100 ? "high" : "medium",
        description: `${r.caller} → ${r.callee}: ${r.cnt} contacts`,
        endpoint: r.caller,
        count: r.cnt,
        detectedAt: new Date().toISOString(),
        recordType: "cdr",
      });
    });
  }

  if (type === "ipdr" || type === "both") {
    // Large data transfers (>100MB)
    const largeTransfers = await db
      .select({ srcIp: ipdrRecordsTable.srcIp, totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut), cnt: count() })
      .from(ipdrRecordsTable)
      .groupBy(ipdrRecordsTable.srcIp)
      .having(sql`sum(bytes_in) + sum(bytes_out) > 104857600`)
      .orderBy(desc(sql`sum(bytes_in) + sum(bytes_out)`))
      .limit(10);

    largeTransfers.forEach((r, i) => {
      const total = (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0);
      const mb = Math.round(total / 1024 / 1024);
      anomalies.push({
        id: `lt-ipdr-${i}`,
        type: "large_transfer",
        severity: mb > 1000 ? "critical" : mb > 500 ? "high" : "medium",
        description: `${r.srcIp} transferred ${mb} MB total`,
        endpoint: r.srcIp,
        count: r.cnt,
        detectedAt: new Date().toISOString(),
        recordType: "ipdr",
      });
    });

    // High session frequency IPs
    const highFreqIps = await db
      .select({ srcIp: ipdrRecordsTable.srcIp, cnt: count() })
      .from(ipdrRecordsTable)
      .groupBy(ipdrRecordsTable.srcIp)
      .having(sql`count(*) > 100`)
      .orderBy(desc(count()))
      .limit(10);

    highFreqIps.forEach((r, i) => {
      anomalies.push({
        id: `hf-ipdr-${i}`,
        type: "high_frequency",
        severity: r.cnt > 500 ? "critical" : r.cnt > 200 ? "high" : "medium",
        description: `${r.srcIp} initiated ${r.cnt} sessions`,
        endpoint: r.srcIp,
        count: r.cnt,
        detectedAt: new Date().toISOString(),
        recordType: "ipdr",
      });
    });
  }

  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
  anomalies.forEach(a => { bySeverity[a.severity as keyof typeof bySeverity]++; });

  res.json({ anomalies, total: anomalies.length, bySeverity });
});

router.get("/analysis/top-contacts", async (req, res) => {
  const type = (req.query["type"] as string) || "cdr";
  const limit = Math.min(50, parseInt(req.query["limit"] as string || "10", 10));

  const targets = await db.select({ value: targetsTable.value }).from(targetsTable);
  const targetSet = new Set(targets.map(t => t.value));

  if (type === "cdr") {
    const [pairs, mostActive] = await Promise.all([
      db
        .select({ a: cdrRecordsTable.caller, b: cdrRecordsTable.callee, cnt: count(), dur: sum(cdrRecordsTable.duration), first: sql<string>`min(timestamp)`, last: sql<string>`max(timestamp)` })
        .from(cdrRecordsTable)
        .groupBy(cdrRecordsTable.caller, cdrRecordsTable.callee)
        .orderBy(desc(count()))
        .limit(limit),
      db
        .select({ value: cdrRecordsTable.caller, cnt: count(), dur: sum(cdrRecordsTable.duration) })
        .from(cdrRecordsTable)
        .groupBy(cdrRecordsTable.caller)
        .orderBy(desc(count()))
        .limit(limit),
    ]);

    res.json({
      pairs: pairs.map(r => ({ a: r.a, b: r.b, contactCount: r.cnt, totalDuration: parseInt(r.dur ?? "0", 10) || 0, totalBytes: 0, firstSeen: r.first, lastSeen: r.last })),
      mostActive: mostActive.map(r => ({ value: r.value, count: r.cnt, totalDuration: parseInt(r.dur ?? "0", 10) || 0, totalBytes: 0, isTarget: targetSet.has(r.value) })),
    });
  } else {
    const [pairs, mostActive] = await Promise.all([
      db
        .select({ a: ipdrRecordsTable.srcIp, b: ipdrRecordsTable.dstIp, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut), first: sql<string>`min(session_start)`, last: sql<string>`max(session_start)` })
        .from(ipdrRecordsTable)
        .groupBy(ipdrRecordsTable.srcIp, ipdrRecordsTable.dstIp)
        .orderBy(desc(count()))
        .limit(limit),
      db
        .select({ value: ipdrRecordsTable.srcIp, cnt: count(), totalIn: sum(ipdrRecordsTable.bytesIn), totalOut: sum(ipdrRecordsTable.bytesOut) })
        .from(ipdrRecordsTable)
        .groupBy(ipdrRecordsTable.srcIp)
        .orderBy(desc(count()))
        .limit(limit),
    ]);

    res.json({
      pairs: pairs.map(r => ({ a: r.a, b: r.b, contactCount: r.cnt, totalDuration: 0, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0), firstSeen: r.first, lastSeen: r.last })),
      mostActive: mostActive.map(r => ({ value: r.value, count: r.cnt, totalDuration: 0, totalBytes: (parseInt(r.totalIn ?? "0", 10) || 0) + (parseInt(r.totalOut ?? "0", 10) || 0), isTarget: targetSet.has(r.value) })),
    });
  }
});

export default router;
