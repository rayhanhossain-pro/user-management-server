import "dotenv/config";

const csv = (value = "") => value.split(",").map((item) => item.trim()).filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 8000),
  mongodbUri: process.env.MONGODB_URI,
  dbName: process.env.DB_NAME || "studycircle",
  clientUrl: (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, ""),
  jwksUrl: process.env.AUTH_JWKS_URL || `${(process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, "")}/api/auth/jwks`,
  jwtIssuer: process.env.JWT_ISSUER || (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, ""),
  jwtAudience: process.env.JWT_AUDIENCE || (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, ""),
  corsOrigins: csv(process.env.CORS_ORIGINS || process.env.CLIENT_URL || "http://localhost:3000"),
  isProduction: process.env.NODE_ENV === "production",
};

export function assertEnvironment() {
  if (!env.mongodbUri) throw new Error("MONGODB_URI is required. Add it to your .env file.");
  if (env.isProduction && !process.env.CLIENT_URL) throw new Error("CLIENT_URL must be set to the deployed Better Auth client origin in production.");
  if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
    throw new Error("PORT must be a valid TCP port number.");
  }
}
