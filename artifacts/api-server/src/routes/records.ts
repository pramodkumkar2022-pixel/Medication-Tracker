import { Router, type IRouter } from "express";
import { db, medicalRecordsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/records/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const [record] = await db.select().from(medicalRecordsTable).where(eq(medicalRecordsTable.patientId, patientId));
  if (!record) {
    res.json({
      id: 0,
      patientId,
      allergies: "",
      pastDiagnoses: "",
      currentMedications: "",
      surgicalHistory: "",
      familyHistory: "",
      doctorNotes: "",
      updatedAt: new Date().toISOString(),
    });
    return;
  }
  res.json({ ...record, updatedAt: record.updatedAt.toISOString() });
});

router.put("/records/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const { allergies, pastDiagnoses, currentMedications, surgicalHistory, familyHistory, doctorNotes } = req.body;

  const existing = await db.select().from(medicalRecordsTable).where(eq(medicalRecordsTable.patientId, patientId));
  let record;

  if (existing.length === 0) {
    const [created] = await db
      .insert(medicalRecordsTable)
      .values({ patientId, allergies: allergies ?? "", pastDiagnoses: pastDiagnoses ?? "", currentMedications: currentMedications ?? "", surgicalHistory: surgicalHistory ?? "", familyHistory: familyHistory ?? "", doctorNotes: doctorNotes ?? "" })
      .returning();
    record = created;
  } else {
    const [updated] = await db
      .update(medicalRecordsTable)
      .set({ allergies: allergies ?? existing[0].allergies, pastDiagnoses: pastDiagnoses ?? existing[0].pastDiagnoses, currentMedications: currentMedications ?? existing[0].currentMedications, surgicalHistory: surgicalHistory ?? existing[0].surgicalHistory, familyHistory: familyHistory ?? existing[0].familyHistory, doctorNotes: doctorNotes ?? existing[0].doctorNotes, updatedAt: new Date() })
      .where(eq(medicalRecordsTable.patientId, patientId))
      .returning();
    record = updated;
  }

  res.json({ ...record, updatedAt: record.updatedAt.toISOString() });
});

export default router;
