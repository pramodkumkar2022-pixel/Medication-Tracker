import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import crypto from "crypto";

const router: IRouter = Router();

const APPROVAL_EMAIL = "pramodkumkar2022@gmail.com";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "medtrack_salt").digest("hex");
}

router.post("/auth/login", async (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!username || !password) {
    res.status(400).json({ error: "Username and password required" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  if (user.status === "pending") {
    res.status(403).json({
      error: `Your account is waiting for approval. Please send an email to ${APPROVAL_EMAIL} to get your account approved.`,
      status: "pending",
      approvalEmail: APPROVAL_EMAIL,
    });
    return;
  }

  if (user.status === "rejected") {
    res.status(403).json({
      error: `Your account request was not approved. Please contact ${APPROVAL_EMAIL} for assistance.`,
      status: "rejected",
      approvalEmail: APPROVAL_EMAIL,
    });
    return;
  }

  req.session = { userId: user.id, role: user.role };
  res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
  });
});

router.post("/auth/register", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const role = req.body?.role === "doctor" || req.body?.role === "patient" ? req.body.role : null;

  if (!name || !email || !username || !password || !role) {
    res.status(400).json({ error: "Full name, email, username, password, and role are required." });
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }

  if (username.length < 3) {
    res.status(400).json({ error: "Username must be at least 3 characters long." });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters long." });
    return;
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (existing.length > 0) {
    res.status(409).json({ error: "That username is already taken. Please choose another one." });
    return;
  }

  const [created] = await db
    .insert(usersTable)
    .values({
      username,
      passwordHash: hashPassword(password),
      role,
      name,
      email,
      status: "pending",
    })
    .returning();

  res.status(201).json({
    id: created.id,
    username: created.username,
    role: created.role,
    name: created.name,
    email: created.email,
    status: created.status,
    approvalEmail: APPROVAL_EMAIL,
    message: `Account request submitted! Please email ${APPROVAL_EMAIL} so your account can be approved.`,
  });
});

router.post("/auth/logout", (req, res) => {
  req.session = null;
  res.json({ message: "Logged out" });
});

router.get("/doctors", async (_req, res) => {
  const doctors = await db
    .select()
    .from(usersTable)
    .where(and(eq(usersTable.role, "doctor"), eq(usersTable.status, "approved")));
  res.json(doctors.map((d) => ({ id: d.id, name: d.name })));
});

router.get("/auth/users", async (_req, res) => {
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  res.json(
    users.map((u) => ({
      id: u.id,
      username: u.username,
      role: u.role,
      name: u.name,
      email: u.email,
      status: u.status,
      createdAt: u.createdAt,
    })),
  );
});

router.patch("/auth/users/:id/status", async (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  if (status !== "approved" && status !== "rejected" && status !== "pending") {
    res.status(400).json({ error: "Status must be approved, pending, or rejected" });
    return;
  }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (existing.username === "doctor" && status !== "approved") {
    res.status(400).json({ error: "The primary doctor account cannot be deactivated." });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set({ status })
    .where(eq(usersTable.id, id))
    .returning();

  res.json({
    id: updated.id,
    username: updated.username,
    role: updated.role,
    name: updated.name,
    email: updated.email,
    status: updated.status,
    createdAt: updated.createdAt,
  });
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
  res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
  });
});

router.post("/auth/seed", async (_req, res) => {
  const existingDoctor = await db.select().from(usersTable).where(eq(usersTable.username, "doctor"));
  if (existingDoctor.length === 0) {
    await db.insert(usersTable).values({
      username: "doctor",
      passwordHash: hashPassword("doctor123"),
      role: "doctor",
      name: "Dr. Sarah Mitchell",
      email: APPROVAL_EMAIL,
      status: "approved",
    });
  }
  const existingPatient = await db.select().from(usersTable).where(eq(usersTable.username, "patient"));
  if (existingPatient.length === 0) {
    await db.insert(usersTable).values({
      username: "patient",
      passwordHash: hashPassword("patient123"),
      role: "patient",
      name: "Patient Portal User",
      status: "approved",
    });
  }
  res.json({ message: "Default accounts ready. Doctor: doctor / doctor123 — Patient: patient / patient123" });
});

export default router;
