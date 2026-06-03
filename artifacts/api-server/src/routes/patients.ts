import { Router, type IRouter } from "express";
import { db, patientsTable, adherenceLogsTable } from "@workspace/db";
import { eq, and, gte, sql } from "drizzle-orm";

const router: IRouter = Router();

function computeRisk(adherenceRate: number, missedDoses: number): "green" | "yellow" | "red" {
  if (adherenceRate < 60 || missedDoses >= 3) return "red";
  if (adherenceRate < 85 || missedDoses >= 2) return "yellow";
  return "green";
}

async function getPatientStats(patientId: number) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const dateStr = thirtyDaysAgo.toISOString().split("T")[0];

  const logs = await db
    .select()
    .from(adherenceLogsTable)
    .where(and(eq(adherenceLogsTable.patientId, patientId), gte(adherenceLogsTable.date, dateStr)));

  const total = logs.length;
  const taken = logs.filter((l) => l.status === "taken").length;
  const missed = logs.filter((l) => l.status === "missed").length;
  const adherenceRate = total > 0 ? Math.round((taken / total) * 100) : 100;
  const riskLevel = computeRisk(adherenceRate, missed);
  return { adherenceRate, missedDoses: missed, riskLevel, total, taken };
}

router.get("/patients", async (_req, res) => {
  const patients = await db.select().from(patientsTable).orderBy(patientsTable.createdAt);
  const result = await Promise.all(
    patients.map(async (p) => {
      const stats = await getPatientStats(p.id);
      return {
        ...p,
        createdAt: p.createdAt.toISOString(),
        adherenceRate: stats.adherenceRate,
        riskLevel: stats.riskLevel,
        missedDoses: stats.missedDoses,
      };
    })
  );
  res.json(result);
});

router.post("/patients", async (req, res) => {
  const { name, age, gender, diagnosis, doctor } = req.body;
  if (!name || !age || !gender || !diagnosis || !doctor) {
    res.status(400).json({ error: "All fields required" });
    return;
  }
  const [patient] = await db
    .insert(patientsTable)
    .values({ name, age: Number(age), gender, diagnosis, doctor })
    .returning();
  res.status(201).json({ ...patient, createdAt: patient.createdAt.toISOString() });
});

router.get("/patients/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [patient] = await db.select().from(patientsTable).where(eq(patientsTable.id, id));
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  const stats = await getPatientStats(id);
  res.json({
    ...patient,
    createdAt: patient.createdAt.toISOString(),
    adherenceRate: stats.adherenceRate,
    riskLevel: stats.riskLevel,
    missedDoses: stats.missedDoses,
  });
});

router.patch("/patients/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { name, age, gender, diagnosis, doctor } = req.body;
  const update: Record<string, unknown> = {};
  if (name !== undefined) update.name = name;
  if (age !== undefined) update.age = Number(age);
  if (gender !== undefined) update.gender = gender;
  if (diagnosis !== undefined) update.diagnosis = diagnosis;
  if (doctor !== undefined) update.doctor = doctor;

  const [patient] = await db.update(patientsTable).set(update).where(eq(patientsTable.id, id)).returning();
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  const stats = await getPatientStats(id);
  res.json({
    ...patient,
    createdAt: patient.createdAt.toISOString(),
    adherenceRate: stats.adherenceRate,
    riskLevel: stats.riskLevel,
    missedDoses: stats.missedDoses,
  });
});

router.delete("/patients/:id", async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(patientsTable).where(eq(patientsTable.id, id));
  res.json({ message: "Patient deleted" });
});

router.get("/patients/:id/risk", async (req, res) => {
  const id = Number(req.params.id);
  const [patient] = await db.select().from(patientsTable).where(eq(patientsTable.id, id));
  if (!patient) {
    res.status(404).json({ error: "Patient not found" });
    return;
  }
  const stats = await getPatientStats(id);
  res.json({
    patientId: id,
    adherenceRate: stats.adherenceRate,
    missedDoses: stats.missedDoses,
    riskLevel: stats.riskLevel,
    totalDoses: stats.total,
    takenDoses: stats.taken,
  });
});

export { getPatientStats, computeRisk };
export default router;
