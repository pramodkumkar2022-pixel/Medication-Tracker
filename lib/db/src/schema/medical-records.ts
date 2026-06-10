import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { patientsTable } from "./patients";

export const medicalRecordsTable = pgTable("medical_records", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patientsTable.id, { onDelete: "cascade" }).unique(),
  allergies: text("allergies").default(""),
  pastDiagnoses: text("past_diagnoses").default(""),
  currentMedications: text("current_medications").default(""),
  surgicalHistory: text("surgical_history").default(""),
  familyHistory: text("family_history").default(""),
  doctorNotes: text("doctor_notes").default(""),
  lastEditedBy: text("last_edited_by").default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type MedicalRecord = typeof medicalRecordsTable.$inferSelect;
