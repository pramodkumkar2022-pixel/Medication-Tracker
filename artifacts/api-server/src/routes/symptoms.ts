import { Router, type IRouter } from "express";
import { db, symptomLogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

// Pattern recognition rules: keyword → potential condition
const CONDITION_PATTERNS: Array<{ keywords: string[]; condition: string }> = [
  { keywords: ["chest pain", "chest tightness", "shortness of breath", "arm pain", "jaw pain"], condition: "Possible cardiac event" },
  { keywords: ["headache", "vision", "dizziness", "confusion", "weakness", "numbness"], condition: "Possible neurological concern" },
  { keywords: ["blood glucose", "thirst", "frequent urination", "blurred vision", "fatigue"], condition: "Possible glycaemic instability" },
  { keywords: ["swelling", "edema", "weight gain", "shortness of breath"], condition: "Possible fluid retention / heart failure" },
  { keywords: ["rash", "hives", "itching", "swelling", "difficulty breathing"], condition: "Possible allergic reaction" },
  { keywords: ["fever", "chills", "infection", "redness", "pus"], condition: "Possible infection" },
  { keywords: ["cough", "wheezing", "sputum", "breathlessness"], condition: "Possible respiratory issue" },
  { keywords: ["nausea", "vomiting", "abdominal pain", "diarrhea"], condition: "Possible GI disturbance" },
  { keywords: ["depression", "anxiety", "hopeless", "panic", "suicidal"], condition: "Possible mental health concern" },
  { keywords: ["joint pain", "stiffness", "swollen joints"], condition: "Possible inflammatory arthritis" },
];

function detectConditions(symptoms: string, notes: string): string[] {
  const text = `${symptoms} ${notes}`.toLowerCase();
  const flagged: string[] = [];

  for (const { keywords, condition } of CONDITION_PATTERNS) {
    const matchCount = keywords.filter((kw) => text.includes(kw)).length;
    if (matchCount >= 2 || (keywords.length === 1 && text.includes(keywords[0]!))) {
      flagged.push(condition);
    }
  }

  return [...new Set(flagged)];
}

router.get("/symptoms/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const logs = await db
    .select()
    .from(symptomLogsTable)
    .where(eq(symptomLogsTable.patientId, patientId))
    .orderBy(desc(symptomLogsTable.createdAt));
  res.json(logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })));
});

router.post("/symptoms/:patientId", async (req, res) => {
  const patientId = Number(req.params.patientId);
  const { symptoms, severity, notes } = req.body;

  if (!symptoms || !severity) {
    res.status(400).json({ error: "symptoms and severity required" });
    return;
  }

  const flaggedConditions = detectConditions(symptoms, notes ?? "");

  const [log] = await db
    .insert(symptomLogsTable)
    .values({ patientId, symptoms, severity: Number(severity), notes: notes ?? "", flaggedConditions })
    .returning();

  res.status(201).json({ ...log, createdAt: log.createdAt.toISOString() });
});

export default router;
