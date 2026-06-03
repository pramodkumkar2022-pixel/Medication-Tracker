import { Router, type IRouter } from "express";
import { db, medicationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/medications", async (req, res) => {
  const { patientId } = req.query;
  let meds;
  if (patientId) {
    meds = await db.select().from(medicationsTable).where(eq(medicationsTable.patientId, Number(patientId)));
  } else {
    meds = await db.select().from(medicationsTable);
  }
  res.json(meds.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })));
});

router.post("/medications", async (req, res) => {
  const { patientId, drug, dose, frequency, timeSlots } = req.body;
  if (!patientId || !drug || !dose || !frequency || !timeSlots) {
    res.status(400).json({ error: "All fields required" });
    return;
  }
  const [med] = await db
    .insert(medicationsTable)
    .values({
      patientId: Number(patientId),
      drug,
      dose,
      frequency,
      timeSlots: Array.isArray(timeSlots) ? timeSlots : [timeSlots],
    })
    .returning();
  res.status(201).json({ ...med, createdAt: med.createdAt.toISOString() });
});

router.get("/medications/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [med] = await db.select().from(medicationsTable).where(eq(medicationsTable.id, id));
  if (!med) {
    res.status(404).json({ error: "Medication not found" });
    return;
  }
  res.json({ ...med, createdAt: med.createdAt.toISOString() });
});

router.patch("/medications/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { drug, dose, frequency, timeSlots } = req.body;
  const update: Record<string, unknown> = {};
  if (drug !== undefined) update.drug = drug;
  if (dose !== undefined) update.dose = dose;
  if (frequency !== undefined) update.frequency = frequency;
  if (timeSlots !== undefined) update.timeSlots = Array.isArray(timeSlots) ? timeSlots : [timeSlots];
  const [med] = await db.update(medicationsTable).set(update).where(eq(medicationsTable.id, id)).returning();
  if (!med) {
    res.status(404).json({ error: "Medication not found" });
    return;
  }
  res.json({ ...med, createdAt: med.createdAt.toISOString() });
});

router.delete("/medications/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(medicationsTable).where(eq(medicationsTable.id, id));
  res.json({ message: "Medication deleted" });
});

export default router;
