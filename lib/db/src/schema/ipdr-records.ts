import { pgTable, text, integer, timestamp, uuid, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ipdrRecordsTable = pgTable("ipdr_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  srcIp: text("src_ip").notNull(),
  dstIp: text("dst_ip").notNull(),
  srcPort: integer("src_port"),
  dstPort: integer("dst_port"),
  protocol: text("protocol").notNull().default("TCP"),
  bytesIn: bigint("bytes_in", { mode: "number" }).notNull().default(0),
  bytesOut: bigint("bytes_out", { mode: "number" }).notNull().default(0),
  sessionStart: timestamp("session_start").notNull(),
  sessionEnd: timestamp("session_end"),
  userId: text("user_id"),
  application: text("application"),
  domain: text("domain"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertIpdrSchema = createInsertSchema(ipdrRecordsTable).omit({ id: true, createdAt: true });
export type InsertIpdr = z.infer<typeof insertIpdrSchema>;
export type IpdrRecord = typeof ipdrRecordsTable.$inferSelect;
