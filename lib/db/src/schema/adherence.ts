import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { medicationsTable } from "./medications";
import { patientsTable } from "./patients";

export const adherenceLogsTable = pgTable("adherence_logs", {
  id: serial("id").primaryKey(),
  medicationId: integer("medication_id").notNull().references(() => medicationsTable.id, { onDelete: "cascade" }),
  patientId: integer("patient_id").notNull().references(() => patientsTable.id, { onDelete: "cascade" }),
  date: text("date").notNull(), // YYYY-MM-DD
  timeSlot: text("time_slot").notNull(),
  status: text("status", { enum: ["taken", "missed", "pending"] }).notNull().default("pending"),
  takenAt: timestamp("taken_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAdherenceSchema = createInsertSchema(adherenceLogsTable).omit({ id: true, createdAt: true });
export type InsertAdherence = z.infer<typeof insertAdherenceSchema>;
export type AdherenceLog = typeof adherenceLogsTable.$inferSelect;
