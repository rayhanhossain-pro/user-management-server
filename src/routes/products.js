import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { requireAuth, requireEmail } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { httpUrl, parseObjectId, safeText, validateObject } from "../utils/validation.js";

const router = Router();
const fields = { productName: safeText(150), image: httpUrl, description: safeText(3000) };
const toId = (id) => new ObjectId(parseObjectId(id));
const ownedBy = (user) => ({ $or: [{ ownerId: user.id }, ...(user.email ? [{ ownerEmail: user.email }] : [])] });

router.get("/", asyncHandler(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("products").find().sort({ createdAt: -1 }).limit(200).toArray());
}));

router.post("/", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const input = validateObject(req.body, fields);
  const product = { ...input, ownerId: req.user.id, ownerEmail: req.user.email, createdAt: new Date() };
  const db = await getDb();
  const result = await db.collection("products").insertOne(product);
  res.status(201).json({ acknowledged: result.acknowledged, insertedId: result.insertedId });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const db = await getDb();
  const product = await db.collection("products").findOne({ _id: toId(req.params.id) });
  if (!product) return res.status(404).json({ message: "Product not found." });
  res.json(product);
}));

async function updateProduct(req, res) {
  const input = validateObject(req.body, fields, { partial: true });
  if (!Object.keys(input).length) return res.status(400).json({ message: "Provide at least one field to update." });
  const db = await getDb();
  const id = toId(req.params.id);
  const result = await db.collection("products").findOneAndUpdate({ _id: id, ...ownedBy(req.user) }, { $set: { ...input, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!result) {
    const exists = await db.collection("products").findOne({ _id: id }, { projection: { _id: 1 } });
    return res.status(exists ? 403 : 404).json({ message: exists ? "You can only update your own products." : "Product not found." });
  }
  res.json(result);
}
router.patch("/:id", requireAuth, requireEmail, asyncHandler(updateProduct));
router.put("/:id", requireAuth, requireEmail, asyncHandler(updateProduct));

router.delete("/:id", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const id = toId(req.params.id);
  const result = await db.collection("products").deleteOne({ _id: id, ...ownedBy(req.user) });
  if (!result.deletedCount) {
    const exists = await db.collection("products").findOne({ _id: id }, { projection: { _id: 1 } });
    return res.status(exists ? 403 : 404).json({ message: exists ? "You can only delete your own products." : "Product not found." });
  }
  res.json({ acknowledged: true, deletedCount: 1 });
}));

export default router;
