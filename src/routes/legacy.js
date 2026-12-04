import { Router } from "express";
import { getDb } from "../config/db.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { emailValue, safeText, validateObject } from "../utils/validation.js";

const router = Router();
const bloodGroups = new Set(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);

router.get("/new-groups", asyncHandler(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("bloodDonors").find().sort({ createdAt: -1 }).limit(300).toArray());
}));

router.post("/new-groups", asyncHandler(async (req, res) => {
  const input = validateObject(req.body, { name: safeText(100), bloodGroup: safeText(3), villageName: safeText(150), email: emailValue });
  input.bloodGroup = input.bloodGroup.toUpperCase();
  if (!bloodGroups.has(input.bloodGroup)) return res.status(400).json({ message: "bloodGroup must be one of A+, A-, B+, B-, AB+, AB-, O+, O-." });
  const db = await getDb();
  const result = await db.collection("bloodDonors").insertOne({ ...input, createdAt: new Date() });
  res.status(201).json({ acknowledged: result.acknowledged, insertedId: result.insertedId });
}));

export default router;
