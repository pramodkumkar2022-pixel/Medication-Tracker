import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { patientsTable } from "./patients";

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patientsTable.id, { onDelete: "cascade" }),
  senderRole: text("sender_role", { enum: ["doctor", "patient"] }).notNull(),
  senderName: text("sender_name").notNull(),
  content: text("content").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Message = typeof messagesTable.$inferSelect;
