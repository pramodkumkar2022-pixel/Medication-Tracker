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

router.get("/doctors", async (_req, res) => {
  const doctors = await db.select().from(usersTable).where(eq(usersTable.role, "doctor"));
  res.json(doctors.map(d => ({ id: d.id, name: d.name })));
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
  const existingDoctor = await db.select().from(usersTable).where(eq(usersTable.username, "doctor"));
  if (existingDoctor.length === 0) {
    await db.insert(usersTable).values({
      username: "doctor",
      passwordHash: hashPassword("doctor123"),
      role: "doctor",
      name: "Dr. Sarah Mitchell",
    });
  }
  const existingPatient = await db.select().from(usersTable).where(eq(usersTable.username, "patient"));
  if (existingPatient.length === 0) {
    await db.insert(usersTable).values({
      username: "patient",
      passwordHash: hashPassword("patient123"),
      role: "patient",
      name: "Patient Portal User",
    });
  }
  res.json({ message: "Default accounts ready. Doctor: doctor / doctor123 — Patient: patient / patient123" });
});

export default router;
