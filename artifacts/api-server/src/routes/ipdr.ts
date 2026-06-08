import { Router } from "express";
import { db } from "@workspace/db";
import { ipdrRecordsTable } from "@workspace/db";
import { ilike, and, gte, lte, eq, or, count } from "drizzle-orm";

const router = Router();

router.get("/records/ipdr", async (req, res) => {
  const page = Math.max(1, parseInt(req.query["page"] as string || "1", 10));
  const limit = Math.min(200, Math.max(1, parseInt(req.query["limit"] as string || "50", 10)));
  const offset = (page - 1) * limit;

  const conditions: ReturnType<typeof eq>[] = [];
  const search = req.query["search"] as string;
  const srcIp = req.query["src_ip"] as string;
  const dstIp = req.query["dst_ip"] as string;
  const protocol = req.query["protocol"] as string;
  const dateFrom = req.query["date_from"] as string;
  const dateTo = req.query["date_to"] as string;

  if (search) {
    conditions.push(
      or(
        ilike(ipdrRecordsTable.srcIp, `%${search}%`),
        ilike(ipdrRecordsTable.dstIp, `%${search}%`),
        ilike(ipdrRecordsTable.domain, `%${search}%`),
        ilike(ipdrRecordsTable.application, `%${search}%`),
        ilike(ipdrRecordsTable.userId, `%${search}%`),
      ) as ReturnType<typeof eq>
    );
  }
  if (srcIp) conditions.push(ilike(ipdrRecordsTable.srcIp, `%${srcIp}%`) as ReturnType<typeof eq>);
  if (dstIp) conditions.push(ilike(ipdrRecordsTable.dstIp, `%${dstIp}%`) as ReturnType<typeof eq>);
  if (protocol) conditions.push(eq(ipdrRecordsTable.protocol, protocol.toUpperCase()));
  if (dateFrom) conditions.push(gte(ipdrRecordsTable.sessionStart, new Date(dateFrom)) as ReturnType<typeof eq>);
  if (dateTo) conditions.push(lte(ipdrRecordsTable.sessionStart, new Date(dateTo)) as ReturnType<typeof eq>);

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalResult, records] = await Promise.all([
    db.select({ count: count() }).from(ipdrRecordsTable).where(where),
    db.select().from(ipdrRecordsTable).where(where).limit(limit).offset(offset).orderBy(ipdrRecordsTable.sessionStart),
  ]);

  const total = totalResult[0]?.count ?? 0;
  const mapped = records.map(r => ({
    id: r.id,
    src_ip: r.srcIp,
    dst_ip: r.dstIp,
    src_port: r.srcPort,
    dst_port: r.dstPort,
    protocol: r.protocol,
    bytes_in: r.bytesIn,
    bytes_out: r.bytesOut,
    session_start: r.sessionStart.toISOString(),
    session_end: r.sessionEnd?.toISOString() ?? null,
    user_id: r.userId,
    application: r.application,
    domain: r.domain,
    created_at: r.createdAt.toISOString(),
  }));

  res.json({ records: mapped, total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.delete("/records/ipdr", async (req, res) => {
  const result = await db.delete(ipdrRecordsTable).returning({ id: ipdrRecordsTable.id });
  res.json({ success: true, deleted: result.length });
});

router.get("/export/ipdr", async (req, res) => {
  const conditions: ReturnType<typeof eq>[] = [];
  const search = req.query["search"] as string;
  const srcIp = req.query["src_ip"] as string;
  const dateFrom = req.query["date_from"] as string;
  const dateTo = req.query["date_to"] as string;

  if (search) conditions.push(or(ilike(ipdrRecordsTable.srcIp, `%${search}%`), ilike(ipdrRecordsTable.dstIp, `%${search}%`)) as ReturnType<typeof eq>);
  if (srcIp) conditions.push(ilike(ipdrRecordsTable.srcIp, `%${srcIp}%`) as ReturnType<typeof eq>);
  if (dateFrom) conditions.push(gte(ipdrRecordsTable.sessionStart, new Date(dateFrom)) as ReturnType<typeof eq>);
  if (dateTo) conditions.push(lte(ipdrRecordsTable.sessionStart, new Date(dateTo)) as ReturnType<typeof eq>);

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const records = await db.select().from(ipdrRecordsTable).where(where).orderBy(ipdrRecordsTable.sessionStart);

  const header = "id,src_ip,dst_ip,src_port,dst_port,protocol,bytes_in,bytes_out,session_start,session_end,user_id,application,domain";
  const rows = records.map(r =>
    [r.id, r.srcIp, r.dstIp, r.srcPort ?? "", r.dstPort ?? "", r.protocol, r.bytesIn, r.bytesOut, r.sessionStart.toISOString(), r.sessionEnd?.toISOString() ?? "", r.userId ?? "", r.application ?? "", r.domain ?? ""].join(",")
  );
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=ipdr_records.csv");
  res.send([header, ...rows].join("\n"));
});

export default router;
