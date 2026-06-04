import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { patientsTable } from "./patients";

export const symptomLogsTable = pgTable("symptom_logs", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patientsTable.id, { onDelete: "cascade" }),
  symptoms: text("symptoms").notNull(),
  severity: integer("severity").notNull().default(1), // 1-5
  notes: text("notes").default(""),
  flaggedConditions: text("flagged_conditions").array().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SymptomLog = typeof symptomLogsTable.$inferSelect;
