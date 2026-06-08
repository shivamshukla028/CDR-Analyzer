import { Router } from "express";
import { db } from "@workspace/db";
import { cdrRecordsTable } from "@workspace/db";
import { ilike, and, gte, lte, eq, or, count, sql } from "drizzle-orm";

const router = Router();

router.get("/records/cdr", async (req, res) => {
  const page = Math.max(1, parseInt(req.query["page"] as string || "1", 10));
  const limit = Math.min(200, Math.max(1, parseInt(req.query["limit"] as string || "50", 10)));
  const offset = (page - 1) * limit;

  const conditions: ReturnType<typeof eq>[] = [];
  const search = req.query["search"] as string;
  const caller = req.query["caller"] as string;
  const callee = req.query["callee"] as string;
  const callType = req.query["call_type"] as string;
  const dateFrom = req.query["date_from"] as string;
  const dateTo = req.query["date_to"] as string;

  if (search) {
    conditions.push(
      or(
        ilike(cdrRecordsTable.caller, `%${search}%`),
        ilike(cdrRecordsTable.callee, `%${search}%`),
        ilike(cdrRecordsTable.cellTower, `%${search}%`),
        ilike(cdrRecordsTable.location, `%${search}%`),
      ) as ReturnType<typeof eq>
    );
  }
  if (caller) conditions.push(ilike(cdrRecordsTable.caller, `%${caller}%`) as ReturnType<typeof eq>);
  if (callee) conditions.push(ilike(cdrRecordsTable.callee, `%${callee}%`) as ReturnType<typeof eq>);
  if (callType) conditions.push(eq(cdrRecordsTable.callType, callType));
  if (dateFrom) conditions.push(gte(cdrRecordsTable.timestamp, new Date(dateFrom)) as ReturnType<typeof eq>);
  if (dateTo) conditions.push(lte(cdrRecordsTable.timestamp, new Date(dateTo)) as ReturnType<typeof eq>);

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalResult, records] = await Promise.all([
    db.select({ count: count() }).from(cdrRecordsTable).where(where),
    db.select().from(cdrRecordsTable).where(where).limit(limit).offset(offset).orderBy(cdrRecordsTable.timestamp),
  ]);

  const total = totalResult[0]?.count ?? 0;
  const mapped = records.map(r => ({
    id: r.id,
    caller: r.caller,
    callee: r.callee,
    call_type: r.callType,
    duration: r.duration,
    timestamp: r.timestamp.toISOString(),
    imei: r.imei,
    imsi: r.imsi,
    cell_tower: r.cellTower,
    location: r.location,
    roaming: r.roaming,
    created_at: r.createdAt.toISOString(),
  }));

  res.json({ records: mapped, total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.delete("/records/cdr", async (req, res) => {
  const result = await db.delete(cdrRecordsTable).returning({ id: cdrRecordsTable.id });
  res.json({ success: true, deleted: result.length });
});

router.get("/export/cdr", async (req, res) => {
  const conditions: ReturnType<typeof eq>[] = [];
  const search = req.query["search"] as string;
  const caller = req.query["caller"] as string;
  const callee = req.query["callee"] as string;
  const dateFrom = req.query["date_from"] as string;
  const dateTo = req.query["date_to"] as string;

  if (search) conditions.push(or(ilike(cdrRecordsTable.caller, `%${search}%`), ilike(cdrRecordsTable.callee, `%${search}%`)) as ReturnType<typeof eq>);
  if (caller) conditions.push(ilike(cdrRecordsTable.caller, `%${caller}%`) as ReturnType<typeof eq>);
  if (callee) conditions.push(ilike(cdrRecordsTable.callee, `%${callee}%`) as ReturnType<typeof eq>);
  if (dateFrom) conditions.push(gte(cdrRecordsTable.timestamp, new Date(dateFrom)) as ReturnType<typeof eq>);
  if (dateTo) conditions.push(lte(cdrRecordsTable.timestamp, new Date(dateTo)) as ReturnType<typeof eq>);

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const records = await db.select().from(cdrRecordsTable).where(where).orderBy(cdrRecordsTable.timestamp);

  const header = "id,caller,callee,call_type,duration,timestamp,imei,imsi,cell_tower,location,roaming";
  const rows = records.map(r =>
    [r.id, r.caller, r.callee, r.callType, r.duration, r.timestamp.toISOString(), r.imei ?? "", r.imsi ?? "", r.cellTower ?? "", r.location ?? "", r.roaming].join(",")
  );
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=cdr_records.csv");
  res.send([header, ...rows].join("\n"));
});

export default router;
