import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { requireAuth, requireEmail } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { optionalHttpUrl, parseObjectId, safeText, validateObject } from "../utils/validation.js";

const router = Router();
const fields = { name: safeText(120), subject: safeText(100), imageUrl: optionalHttpUrl };
const toId = (id) => new ObjectId(parseObjectId(id));
const ownedBy = (user) => ({ $or: [{ ownerId: user.id }, ...(user.email ? [{ userEmail: user.email }] : [])] });

router.get("/", asyncHandler(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("groups").find().sort({ createdAt: -1 }).limit(200).toArray());
}));

router.post("/", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const input = validateObject(req.body, fields, { optionalFields: ["imageUrl"] });
  input.imageUrl = input.imageUrl || "";
  const group = { ...input, userEmail: req.user.email, ownerId: req.user.id, members: [], createdAt: new Date() };
  const db = await getDb();
  const result = await db.collection("groups").insertOne(group);
  res.status(201).json({ acknowledged: result.acknowledged, insertedId: result.insertedId });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const db = await getDb();
  const group = await db.collection("groups").findOne({ _id: toId(req.params.id) });
  if (!group) return res.status(404).json({ message: "Group not found." });
  res.json(group);
}));

router.post("/:id/join", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const id = toId(req.params.id);
  const group = await db.collection("groups").findOne({ _id: id });
  if (!group) return res.status(404).json({ message: "Group not found." });
  if (group.ownerId === req.user.id || group.userEmail === req.user.email) return res.status(400).json({ message: "You are the creator of this group." });
  if (Array.isArray(group.members) && group.members.includes(req.user.email)) return res.status(409).json({ message: "You have already joined this group." });
  await db.collection("groups").updateOne({ _id: id }, { $addToSet: { members: req.user.email } });
  res.status(201).json({ success: true, message: "Joined successfully." });
}));

router.put("/:id", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const input = validateObject(req.body, fields, { partial: true });
  if (!Object.keys(input).length) return res.status(400).json({ message: "Provide at least one field to update." });
  const db = await getDb();
  const id = toId(req.params.id);
  const result = await db.collection("groups").findOneAndUpdate({ _id: id, ...ownedBy(req.user) }, { $set: input }, { returnDocument: "after" });
  if (!result) {
    const exists = await db.collection("groups").findOne({ _id: id }, { projection: { _id: 1 } });
    return res.status(exists ? 403 : 404).json({ message: exists ? "You can only update your own groups." : "Group not found." });
  }
  res.json(result);
}));

router.delete("/:id", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const id = toId(req.params.id);
  const result = await db.collection("groups").deleteOne({ _id: id, ...ownedBy(req.user) });
  if (!result.deletedCount) {
    const exists = await db.collection("groups").findOne({ _id: id }, { projection: { _id: 1 } });
    return res.status(exists ? 403 : 404).json({ message: exists ? "You can only delete your own groups." : "Group not found." });
  }
  res.json({ acknowledged: true, deletedCount: 1 });
}));

export default router;
