import { Router } from "express";
import { getDb } from "../config/db.js";
import { requireAuth, requireEmail, requireSameEmail } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/my-groups/:email", requireAuth, requireEmail, requireSameEmail("email"), asyncHandler(async (req, res) => {
  const db = await getDb();
  const groups = await db.collection("groups").find({ $or: [{ ownerId: req.user.id }, { userEmail: req.user.email }] }).sort({ createdAt: -1 }).toArray();
  res.json(groups);
}));

router.get("/joined-groups/:email", requireAuth, requireEmail, requireSameEmail("email"), asyncHandler(async (req, res) => {
  const db = await getDb();
  const groups = await db.collection("groups").find({ members: req.user.email }).sort({ createdAt: -1 }).toArray();
  res.json(groups);
}));

export default router;
