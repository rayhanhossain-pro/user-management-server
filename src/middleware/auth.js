import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env.js";

let remoteJwks;
const getJwks = () => {
  if (!remoteJwks) remoteJwks = createRemoteJWKSet(new URL(env.jwksUrl));
  return remoteJwks;
};

export async function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ message: "A valid Bearer token is required." });

  try {
    const { payload } = await jwtVerify(match[1], getJwks(), {
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    });
    const userId = typeof payload.id === "string" ? payload.id : payload.sub;
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : undefined;
    if (!userId) return res.status(401).json({ message: "Token does not contain a user identity." });

    req.user = {
      id: userId,
      email,
      name: typeof payload.name === "string" ? payload.name : "",
      image: typeof payload.image === "string" ? payload.image : "",
      claims: payload,
    };
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

export function requireEmail(req, res, next) {
  if (!req.user?.email) return res.status(403).json({ message: "Verified user email is required for this operation." });
  return next();
}

export function requireSameEmail(paramName = "email") {
  return (req, res, next) => {
    const requested = String(req.params[paramName] || "").toLowerCase();
    if (!req.user?.email || requested !== req.user.email) {
      return res.status(403).json({ message: "You can only access your own records." });
    }
    return next();
  };
}
