import { pgTable, text, integer, boolean, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const cdrRecordsTable = pgTable("cdr_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  caller: text("caller").notNull(),
  callee: text("callee").notNull(),
  callType: text("call_type").notNull().default("voice"),
  duration: integer("duration").notNull().default(0),
  timestamp: timestamp("timestamp").notNull(),
  imei: text("imei"),
  imsi: text("imsi"),
  cellTower: text("cell_tower"),
  location: text("location"),
  roaming: boolean("roaming").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCdrSchema = createInsertSchema(cdrRecordsTable).omit({ id: true, createdAt: true });
export type InsertCdr = z.infer<typeof insertCdrSchema>;
export type CdrRecord = typeof cdrRecordsTable.$inferSelect;
