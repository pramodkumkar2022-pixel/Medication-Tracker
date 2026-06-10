import { Router, type IRouter } from "express";
import { db, vitalSignsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/vitals/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const vitals = await db
    .select()
    .from(vitalSignsTable)
    .where(eq(vitalSignsTable.patientId, patientId))
    .orderBy(desc(vitalSignsTable.createdAt));
  res.json(vitals.map((v) => ({ ...v, createdAt: v.createdAt.toISOString() })));
});

router.post("/vitals/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const {
    recordedBy, bpSystolic, bpDiastolic, heartRate, spo2,
    temperature, weight, bloodGlucose, respiratoryRate, clinicalFindings
  } = req.body;

  if (!recordedBy) {
    res.status(400).json({ error: "recordedBy required" });
    return;
  }

  const [vital] = await db
    .insert(vitalSignsTable)
    .values({
      patientId,
      recordedBy,
      bpSystolic: bpSystolic ?? null,
      bpDiastolic: bpDiastolic ?? null,
      heartRate: heartRate ?? null,
      spo2: spo2 ?? null,
      temperature: temperature ?? null,
      weight: weight ?? null,
      bloodGlucose: bloodGlucose ?? null,
      respiratoryRate: respiratoryRate ?? null,
      clinicalFindings: clinicalFindings ?? "",
    })
    .returning();

  res.status(201).json({ ...vital, createdAt: vital.createdAt.toISOString() });
});

export default router;
