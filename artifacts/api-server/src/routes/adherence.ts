import { Router, type IRouter } from "express";
import { db, adherenceLogsTable, medicationsTable } from "@workspace/db";
import { eq, and, gte, desc } from "drizzle-orm";

const router: IRouter = Router();

function computeRisk(adherenceRate: number, missedDoses: number): "green" | "yellow" | "red" {
  if (adherenceRate < 60 || missedDoses >= 3) return "red";
  if (adherenceRate < 85 || missedDoses >= 2) return "yellow";
  return "green";
}

router.get("/adherence", async (req, res) => {
  const { patientId, date } = req.query;
  const conditions = [];
  if (patientId) conditions.push(eq(adherenceLogsTable.patientId, Number(patientId)));
  if (date) conditions.push(eq(adherenceLogsTable.date, String(date)));

  const logs =
    conditions.length > 0
      ? await db
          .select({
            log: adherenceLogsTable,
            drug: medicationsTable.drug,
            dose: medicationsTable.dose,
          })
          .from(adherenceLogsTable)
          .leftJoin(medicationsTable, eq(adherenceLogsTable.medicationId, medicationsTable.id))
          .where(and(...conditions))
          .orderBy(desc(adherenceLogsTable.date))
      : await db
          .select({
            log: adherenceLogsTable,
            drug: medicationsTable.drug,
            dose: medicationsTable.dose,
          })
          .from(adherenceLogsTable)
          .leftJoin(medicationsTable, eq(adherenceLogsTable.medicationId, medicationsTable.id))
          .orderBy(desc(adherenceLogsTable.date));

  res.json(
    logs.map(({ log, drug, dose }) => ({
      ...log,
      takenAt: log.takenAt?.toISOString() ?? null,
      drug,
      dose,
    }))
  );
});

router.post("/adherence", async (req, res) => {
  const { medicationId, patientId, date, timeSlot, status } = req.body;
  if (!medicationId || !patientId || !date || !timeSlot || !status) {
    res.status(400).json({ error: "All fields required" });
    return;
  }

  const existing = await db
    .select()
    .from(adherenceLogsTable)
    .where(
      and(
        eq(adherenceLogsTable.medicationId, Number(medicationId)),
        eq(adherenceLogsTable.patientId, Number(patientId)),
        eq(adherenceLogsTable.date, date),
        eq(adherenceLogsTable.timeSlot, timeSlot)
      )
    );

  let log;
  if (existing.length > 0) {
    const [updated] = await db
      .update(adherenceLogsTable)
      .set({ status, takenAt: status === "taken" ? new Date() : null })
      .where(eq(adherenceLogsTable.id, existing[0].id))
      .returning();
    log = updated;
  } else {
    const [created] = await db
      .insert(adherenceLogsTable)
      .values({
        medicationId: Number(medicationId),
        patientId: Number(patientId),
        date,
        timeSlot,
        status,
        takenAt: status === "taken" ? new Date() : null,
      })
      .returning();
    log = created;
  }
  res.json({ ...log, takenAt: log.takenAt?.toISOString() ?? null });
});

router.get("/adherence/stats/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const days = Number(req.query.days ?? 30);
  const since = new Date();
  since.setDate(since.getDate() - days);
  const dateStr = since.toISOString().split("T")[0];

  const logs = await db
    .select()
    .from(adherenceLogsTable)
    .where(and(eq(adherenceLogsTable.patientId, patientId), gte(adherenceLogsTable.date, dateStr)));

  const total = logs.length;
  const taken = logs.filter((l) => l.status === "taken").length;
  const missed = logs.filter((l) => l.status === "missed").length;
  const pending = logs.filter((l) => l.status === "pending").length;
  const adherenceRate = total > 0 ? Math.round((taken / total) * 100) : 100;

  // daily breakdown
  const byDate: Record<string, { taken: number; missed: number; pending: number; total: number }> = {};
  for (const log of logs) {
    if (!byDate[log.date]) byDate[log.date] = { taken: 0, missed: 0, pending: 0, total: 0 };
    byDate[log.date][log.status]++;
    byDate[log.date].total++;
  }
  const dailyBreakdown = Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({ date, ...counts }));

  res.json({
    patientId,
    adherenceRate,
    takenDoses: taken,
    missedDoses: missed,
    pendingDoses: pending,
    totalDoses: total,
    riskLevel: computeRisk(adherenceRate, missed),
    dailyBreakdown,
  });
});

router.get("/adherence/today/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const today = new Date().toISOString().split("T")[0];

  const meds = await db.select().from(medicationsTable).where(eq(medicationsTable.patientId, patientId));
  const todayLogs = await db
    .select()
    .from(adherenceLogsTable)
    .where(and(eq(adherenceLogsTable.patientId, patientId), eq(adherenceLogsTable.date, today)));

  const logMap = new Map<string, (typeof adherenceLogsTable.$inferSelect)>();
  for (const log of todayLogs) {
    logMap.set(`${log.medicationId}-${log.timeSlot}`, log);
  }

  const slots = [];
  for (const med of meds) {
    for (const timeSlot of med.timeSlots) {
      const key = `${med.id}-${timeSlot}`;
      const existing = logMap.get(key);
      slots.push({
        id: existing?.id ?? null,
        medicationId: med.id,
        drug: med.drug,
        dose: med.dose,
        timeSlot,
        status: existing?.status ?? "pending",
        logId: existing?.id ?? null,
      });
    }
  }

  res.json(slots);
});

export default router;
