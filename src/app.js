import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import eventsRouter from "./routes/events.js";
import groupsRouter from "./routes/groups.js";
import groupUserRouter from "./routes/group-user.js";
import productsRouter from "./routes/products.js";
import legacyRouter from "./routes/legacy.js";

const app = express();
const rateBuckets = new Map();
const rateWindowMs = 15 * 60 * 1000;
const rateLimit = 240;

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  if (env.isProduction) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS."));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) bucket = { count: 0, resetAt: now + rateWindowMs };
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  if (rateBuckets.size > 10000) {
    for (const [ip, value] of rateBuckets) if (now >= value.resetAt) rateBuckets.delete(ip);
  }
  res.setHeader("RateLimit-Limit", String(rateLimit));
  res.setHeader("RateLimit-Remaining", String(Math.max(rateLimit - bucket.count, 0)));
  res.setHeader("RateLimit-Reset", String(Math.ceil((bucket.resetAt - now) / 1000)));
  if (bucket.count > rateLimit) {
    res.setHeader("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ message: "Too many requests. Please try again later." });
  }
  next();
});

app.get("/", (req, res) => res.json({ name: "Assignment 8 API", status: "ok", documentation: "See README.md" }));
app.get("/health", (req, res) => res.json({ status: "healthy", timestamp: new Date().toISOString() }));

app.use("/events", eventsRouter);
app.use("/groups", groupsRouter);
app.use(groupUserRouter);
app.use("/products", productsRouter);
app.use(legacyRouter);

app.use((req, res) => res.status(404).json({ message: "Route not found." }));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.message === "Origin is not allowed by CORS.") return res.status(403).json({ message: "This origin is not allowed." });
  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (!env.isProduction) console.error(error);
  return res.status(status).json({ message: status >= 500 ? "Internal server error." : error.message });
});

export default app;
