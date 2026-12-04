import test from "node:test";
import assert from "node:assert/strict";
import { parseObjectId, futureDate, safeText, validateObject } from "../src/utils/validation.js";

test("validateObject trims and validates fields", () => {
  assert.deepEqual(validateObject({ title: "  Cleanup  " }, { title: safeText(100) }), { title: "Cleanup" });
});

test("validateObject rejects unknown fields", () => {
  assert.throws(() => validateObject({ title: "Test", ownerEmail: "spoof@example.com" }, { title: safeText(100) }), /Unknown field/);
});

test("validateObject supports partial updates", () => {
  assert.deepEqual(validateObject({ title: "Update" }, { title: safeText(100), description: safeText(1000) }, { partial: true }), { title: "Update" });
});

test("parseObjectId accepts a valid MongoDB ObjectId string", () => {
  assert.equal(parseObjectId("507f1f77bcf86cd799439011"), "507f1f77bcf86cd799439011");
});

test("parseObjectId rejects malformed IDs with a client error", () => {
  assert.throws(() => parseObjectId("not-an-id"), (error) => error.status === 400);
});

test("futureDate accepts a date in the future", () => {
  assert.ok(futureDate(new Date(Date.now() + 60_000).toISOString()) instanceof Date);
});

test("futureDate rejects past dates", () => {
  assert.throws(() => futureDate(new Date(Date.now() - 60_000).toISOString()), (error) => error.status === 400);
});
