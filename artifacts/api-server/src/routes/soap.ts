import { Router, type IRouter } from "express";
import { db, soapNotesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/soap/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const notes = await db
    .select()
    .from(soapNotesTable)
    .where(eq(soapNotesTable.patientId, patientId))
    .orderBy(desc(soapNotesTable.createdAt));
  res.json(notes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })));
});

router.post("/soap/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const { doctorName, visitDate, subjective, objective, assessment, plan } = req.body;

  if (!doctorName || !visitDate) {
    res.status(400).json({ error: "doctorName and visitDate required" });
    return;
  }

  const [note] = await db
    .insert(soapNotesTable)
    .values({
      patientId,
      doctorName,
      visitDate,
      subjective: subjective ?? "",
      objective: objective ?? "",
      assessment: assessment ?? "",
      plan: plan ?? "",
    })
    .returning();

  res.status(201).json({ ...note, createdAt: note.createdAt.toISOString() });
});

export default router;
