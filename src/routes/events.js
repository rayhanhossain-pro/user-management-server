import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { requireAuth, requireEmail } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { dateString, httpUrl, parseObjectId, safeText, validateObject, futureDate } from "../utils/validation.js";

const router = Router();
const eventRules = {
  title: safeText(120),
  description: safeText(5000),
  eventType: safeText(80),
  imageUrl: httpUrl,
  location: safeText(200),
  eventDate: dateString,
};
const objectId = (id) => new ObjectId(parseObjectId(id));
const ownerFilter = (user) => ({ $or: [{ creatorId: user.id }, ...(user.email ? [{ creatorEmail: user.email }] : [])] });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function eventWithCount(db, event) {
  const registeredCount = await db.collection("eventRegistrations").countDocuments({ eventId: event._id });
  return { ...event, registeredCount };
}

router.get("/", asyncHandler(async (req, res) => {
  const db = await getDb();
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 100, 1), 100);
  const filter = { eventDate: { $gt: new Date() } };
  if (req.query.eventType) filter.eventType = String(req.query.eventType).slice(0, 80);
  if (req.query.location) filter.location = { $regex: escapeRegex(String(req.query.location).slice(0, 100)), $options: "i" };
  res.json(await db.collection("events").find(filter).sort({ eventDate: 1 }).limit(limit).toArray());
}));

router.get("/recent", asyncHandler(async (req, res) => {
  const db = await getDb();
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 6, 1), 20);
  const events = await db.collection("events").find({ eventDate: { $gt: new Date() } }).sort({ eventDate: 1 }).limit(limit).toArray();
  res.json(events);
}));

router.get("/mine", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const events = await db.collection("events").find({ $or: [{ creatorId: req.user.id }, { creatorEmail: req.user.email }] }).sort({ eventDate: 1 }).toArray();
  res.json(events);
}));

router.get("/joined", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const registrations = await db.collection("eventRegistrations").find({ userId: req.user.id }).toArray();
  if (!registrations.length) return res.json([]);
  const eventIds = registrations.map((item) => item.eventId);
  const events = await db.collection("events").find({ _id: { $in: eventIds } }).toArray();
  const joinedAt = new Map(registrations.map((item) => [String(item.eventId), item.joinedAt]));
  events.sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
  res.json(events.map((event) => ({ ...event, joinedAt: joinedAt.get(String(event._id)) })));
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const db = await getDb();
  const event = await db.collection("events").findOne({ _id: objectId(req.params.id) });
  if (!event) return res.status(404).json({ message: "Event not found." });
  res.json(await eventWithCount(db, event));
}));

router.post("/", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const input = validateObject(req.body, eventRules);
  input.eventDate = futureDate(input.eventDate);
  const now = new Date();
  const event = { ...input, creatorId: req.user.id, creatorEmail: req.user.email, creatorName: req.user.name, createdAt: now, updatedAt: now };
  const db = await getDb();
  const result = await db.collection("events").insertOne(event);
  res.status(201).json({ ...event, _id: result.insertedId });
}));

router.post("/:id/join", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const id = objectId(req.params.id);
  const event = await db.collection("events").findOne({ _id: id });
  if (!event) return res.status(404).json({ message: "Event not found." });
  if (new Date(event.eventDate) <= new Date()) return res.status(409).json({ message: "This event has already passed." });
  const registration = { eventId: id, eventTitle: event.title, eventDate: event.eventDate, userId: req.user.id, userEmail: req.user.email, userName: req.user.name, joinedAt: new Date() };
  try {
    await db.collection("eventRegistrations").insertOne(registration);
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "You have already joined this event." });
    throw error;
  }
  res.status(201).json({ success: true, message: "Joined event successfully." });
}));

async function updateEvent(req, res) {
  const input = validateObject(req.body, eventRules, { partial: true });
  if (!Object.keys(input).length) return res.status(400).json({ message: "Provide at least one field to update." });
  if (input.eventDate !== undefined) input.eventDate = futureDate(input.eventDate);
  const db = await getDb();
  const id = objectId(req.params.id);
  const result = await db.collection("events").findOneAndUpdate({ _id: id, ...ownerFilter(req.user) }, { $set: { ...input, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!result) {
    const exists = await db.collection("events").findOne({ _id: id }, { projection: { _id: 1 } });
    return res.status(exists ? 403 : 404).json({ message: exists ? "You can only update events you created." : "Event not found." });
  }
  res.json(result);
}
router.put("/:id", requireAuth, requireEmail, asyncHandler(updateEvent));
router.patch("/:id", requireAuth, requireEmail, asyncHandler(updateEvent));

router.delete("/:id", requireAuth, requireEmail, asyncHandler(async (req, res) => {
  const db = await getDb();
  const id = objectId(req.params.id);
  const result = await db.collection("events").deleteOne({ _id: id, ...ownerFilter(req.user) });
  if (!result.deletedCount) {
    const exists = await db.collection("events").findOne({ _id: id }, { projection: { _id: 1 } });
    return res.status(exists ? 403 : 404).json({ message: exists ? "You can only delete events you created." : "Event not found." });
  }
  await db.collection("eventRegistrations").deleteMany({ eventId: id });
  res.json({ success: true, message: "Event deleted." });
}));

export default router;
