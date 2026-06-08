import { Router } from "express";
import { db } from "@workspace/db";
import { targetsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/targets", async (req, res) => {
  const targets = await db.select().from(targetsTable).orderBy(targetsTable.createdAt);
  const mapped = targets.map(t => ({
    id: t.id,
    value: t.value,
    type: t.type,
    label: t.label,
    notes: t.notes,
    createdAt: t.createdAt.toISOString(),
  }));
  res.json({ targets: mapped, total: mapped.length });
});

router.post("/targets", async (req, res) => {
  const { value, type, label, notes } = req.body;
  if (!value || !type) {
    res.status(400).json({ error: "value and type are required" });
    return;
  }
  const [target] = await db.insert(targetsTable).values({ value, type, label: label ?? null, notes: notes ?? null }).returning();
  res.status(201).json({
    id: target.id,
    value: target.value,
    type: target.type,
    label: target.label,
    notes: target.notes,
    createdAt: target.createdAt.toISOString(),
  });
});

router.delete("/targets/:id", async (req, res) => {
  await db.delete(targetsTable).where(eq(targetsTable.id, req.params["id"]));
  res.json({ success: true, deleted: 1 });
});

export default router;
