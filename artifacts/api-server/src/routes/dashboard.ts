import { Router, type IRouter } from "express";
import { db, patientsTable, adherenceLogsTable } from "@workspace/db";
import { eq, and, gte } from "drizzle-orm";

const router: IRouter = Router();

function computeRisk(adherenceRate: number, missedDoses: number): "green" | "yellow" | "red" {
  if (adherenceRate < 60 || missedDoses >= 3) return "red";
  if (adherenceRate < 85 || missedDoses >= 2) return "yellow";
  return "green";
}

router.get("/dashboard/stats", async (_req, res) => {
  const patients = await db.select().from(patientsTable);
  const today = new Date().toISOString().split("T")[0];
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const dateStr = thirtyDaysAgo.toISOString().split("T")[0];

  let totalAdherenceRates: number[] = [];
  let highRisk = 0;
  let medRisk = 0;
  let lowRisk = 0;

  for (const patient of patients) {
    const logs = await db
      .select()
      .from(adherenceLogsTable)
      .where(and(eq(adherenceLogsTable.patientId, patient.id), gte(adherenceLogsTable.date, dateStr)));
    const total = logs.length;
    const taken = logs.filter((l) => l.status === "taken").length;
    const missed = logs.filter((l) => l.status === "missed").length;
    const rate = total > 0 ? Math.round((taken / total) * 100) : 100;
    totalAdherenceRates.push(rate);
    const risk = computeRisk(rate, missed);
    if (risk === "red") highRisk++;
    else if (risk === "yellow") medRisk++;
    else lowRisk++;
  }

  const todayLogs = await db
    .select()
    .from(adherenceLogsTable)
    .where(eq(adherenceLogsTable.date, today));
  const dosesTakenToday = todayLogs.filter((l) => l.status === "taken").length;

  const overallRate =
    totalAdherenceRates.length > 0
      ? Math.round(totalAdherenceRates.reduce((a, b) => a + b, 0) / totalAdherenceRates.length)
      : 100;

  res.json({
    totalPatients: patients.length,
    highRiskPatients: highRisk,
    mediumRiskPatients: medRisk,
    lowRiskPatients: lowRisk,
    overallAdherenceRate: overallRate,
    totalDosesToday: todayLogs.length,
    dosesTakenToday,
  });
});

router.get("/dashboard/alerts", async (_req, res) => {
  const patients = await db.select().from(patientsTable);
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const dateStr = thirtyDaysAgo.toISOString().split("T")[0];

  const alerts = [];
  for (const patient of patients) {
    const logs = await db
      .select()
      .from(adherenceLogsTable)
      .where(and(eq(adherenceLogsTable.patientId, patient.id), gte(adherenceLogsTable.date, dateStr)));
    const total = logs.length;
    const taken = logs.filter((l) => l.status === "taken").length;
    const missed = logs.filter((l) => l.status === "missed").length;
    const rate = total > 0 ? Math.round((taken / total) * 100) : 100;
    const risk = computeRisk(rate, missed);

    if (risk === "red" || risk === "yellow") {
      let message = "";
      if (risk === "red") {
        message =
          rate < 60
            ? `Critical: adherence at ${rate}%`
            : `Critical: ${missed} missed doses in last 30 days`;
      } else {
        message =
          rate < 85
            ? `Warning: adherence at ${rate}%`
            : `Warning: ${missed} missed doses in last 30 days`;
      }
      alerts.push({
        patientId: patient.id,
        patientName: patient.name,
        riskLevel: risk,
        adherenceRate: rate,
        missedDoses: missed,
        message,
      });
    }
  }

  alerts.sort((a, b) => (a.riskLevel === "red" ? -1 : 1));
  res.json(alerts);
});

export default router;
