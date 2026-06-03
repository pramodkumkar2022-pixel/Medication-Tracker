import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "medtrack_salt").digest("hex");
}

router.post("/auth/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  req.session = { userId: user.id, role: user.role };
  res.json({ id: user.id, username: user.username, role: user.role, name: user.name });
});

router.post("/auth/logout", (req, res) => {
  req.session = null;
  res.json({ message: "Logged out" });
});

router.get("/auth/me", async (req, res) => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId));
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }
  res.json({ id: user.id, username: user.username, role: user.role, name: user.name });
});

router.post("/auth/seed", async (_req, res) => {
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, "doctor"));
  if (existing.length === 0) {
    await db.insert(usersTable).values({
      username: "doctor",
      passwordHash: hashPassword("doctor123"),
      role: "doctor",
      name: "Dr. Sarah Mitchell",
    });
  }
  res.json({ message: "Default account ready. Login: doctor / doctor123" });
});

export default router;
