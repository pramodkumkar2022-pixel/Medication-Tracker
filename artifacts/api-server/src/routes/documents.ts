import { Router, type IRouter } from "express";
import { db, patientDocumentsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/documents/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const { context } = req.query as { context?: string };

  const conditions = [eq(patientDocumentsTable.patientId, patientId)];
  if (context) {
    conditions.push(eq(patientDocumentsTable.context, context));
  }

  const docs = await db
    .select()
    .from(patientDocumentsTable)
    .where(and(...conditions))
    .orderBy(patientDocumentsTable.createdAt);

  res.json(docs.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() })));
});

router.post("/documents/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const { context, messageId, fileName, contentType, objectPath, uploadedBy } = req.body;

  if (!fileName || !contentType || !objectPath || !uploadedBy || !context) {
    res.status(400).json({ error: "fileName, contentType, objectPath, uploadedBy, context required" });
    return;
  }

  const [doc] = await db
    .insert(patientDocumentsTable)
    .values({ patientId, context: context ?? "history", messageId: messageId ?? null, fileName, contentType, objectPath, uploadedBy })
    .returning();

  res.status(201).json({ ...doc, createdAt: doc.createdAt.toISOString() });
});

export default router;
