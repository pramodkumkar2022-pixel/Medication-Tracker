import { Router, type IRouter } from "express";
import { db, messagesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/messages/unread", async (_req, res) => {
  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.isRead, false));

  const countMap = new Map<number, number>();
  for (const m of messages) {
    countMap.set(m.patientId, (countMap.get(m.patientId) ?? 0) + 1);
  }

  const result = Array.from(countMap.entries()).map(([patientId, unread]) => ({ patientId, unread }));
  res.json(result);
});

router.get("/messages/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.patientId, patientId))
    .orderBy(messagesTable.createdAt);
  res.json(messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })));
});

router.post("/messages/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const { senderRole, senderName, content } = req.body;

  if (!senderRole || !senderName || !content) {
    res.status(400).json({ error: "senderRole, senderName, content required" });
    return;
  }

  const [message] = await db
    .insert(messagesTable)
    .values({ patientId, senderRole, senderName, content })
    .returning();
  res.status(201).json({ ...message, createdAt: message.createdAt.toISOString() });
});

router.post("/messages/:patientId/read", async (req, res) => {
  const patientId = Number(req.params.patientId);
  await db
    .update(messagesTable)
    .set({ isRead: true })
    .where(eq(messagesTable.patientId, patientId));
  res.json({ message: "Marked as read" });
});

export default router;
