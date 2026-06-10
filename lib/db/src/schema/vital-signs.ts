import { pgTable, serial, integer, text, timestamp, real } from "drizzle-orm/pg-core";
import { patientsTable } from "./patients";

export const vitalSignsTable = pgTable("vital_signs", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patientsTable.id, { onDelete: "cascade" }),
  recordedBy: text("recorded_by").notNull(),
  bpSystolic: integer("bp_systolic"),
  bpDiastolic: integer("bp_diastolic"),
  heartRate: integer("heart_rate"),
  spo2: real("spo2"),
  temperature: real("temperature"),
  weight: real("weight"),
  bloodGlucose: integer("blood_glucose"),
  respiratoryRate: integer("respiratory_rate"),
  clinicalFindings: text("clinical_findings").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
