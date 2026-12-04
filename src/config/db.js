import { MongoClient } from "mongodb";
import { env } from "./env.js";

let client;
let database;
let connectPromise;
let indexesPromise;

export async function connectToDatabase() {
  if (database) return database;
  if (!connectPromise) {
    client = new MongoClient(env.mongodbUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    connectPromise = client.connect().then((connectedClient) => {
      database = connectedClient.db(env.dbName);
      return database;
    }).catch((error) => {
      connectPromise = undefined;
      throw error;
    });
  }
  return connectPromise;
}

export async function getDb() {
  const db = await connectToDatabase();
  if (!indexesPromise) {
    indexesPromise = Promise.all([
      db.collection("events").createIndex({ eventDate: 1 }),
      db.collection("events").createIndex({ creatorId: 1, eventDate: 1 }),
      db.collection("eventRegistrations").createIndex({ eventId: 1, userId: 1 }, { unique: true }),
      db.collection("eventRegistrations").createIndex({ userId: 1, eventDate: 1 }),
      db.collection("groups").createIndex({ userEmail: 1, createdAt: -1 }),
      db.collection("groups").createIndex({ members: 1 }),
      db.collection("products").createIndex({ createdAt: -1 }),
      db.collection("bloodDonors").createIndex({ bloodGroup: 1, villageName: 1 }),
    ]).catch((error) => {
      indexesPromise = undefined;
      throw error;
    });
  }
  await indexesPromise;
  return db;
}

export async function closeDatabase() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
  connectPromise = undefined;
  indexesPromise = undefined;
}
