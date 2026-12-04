export const safeText = (max = 200) => (value, field = "field") => {
  if (typeof value !== "string") throw new Error(`${field} must be a string.`);
  const clean = value.trim();
  if (!clean) throw new Error(`${field} is required.`);
  if (clean.length > max) throw new Error(`${field} must be ${max} characters or fewer.`);
  return clean;
};

export const httpUrl = (value, field = "URL") => {
  if (typeof value !== "string") throw new Error(`${field} must be a URL.`);
  const clean = value.trim();
  let parsed;
  try { parsed = new URL(clean); } catch { throw new Error(`${field} must be a valid URL.`); }
  if (!/^https?:$/.test(parsed.protocol)) throw new Error(`${field} must use HTTP or HTTPS.`);
  if (clean.length > 2048) throw new Error(`${field} is too long.`);
  return clean;
};

export const optionalHttpUrl = (value, field = "URL") => value === "" || value === undefined || value === null ? "" : httpUrl(value, field);
export const emailValue = (value, field = "email") => {
  if (typeof value !== "string") throw new Error(`${field} is required.`);
  const clean = value.trim().toLowerCase();
  if (clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error(`${field} must be a valid email address.`);
  return clean;
};
export const nonEmptyString = (max = 5000) => (value, field = "field") => safeText(max)(value, field);
export const dateString = (value, field = "eventDate") => {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required.`);
  if (!Number.isFinite(new Date(value).getTime())) throw new Error(`${field} must be a valid date.`);
  return value;
};

export function validateObject(body, rules, { partial = false, strict = true, optionalFields = [] } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    const error = new Error("Request body must be a JSON object.");
    error.status = 400;
    throw error;
  }
  if (strict) {
    const unknown = Object.keys(body).filter((key) => !Object.hasOwn(rules, key));
    if (unknown.length) {
      const error = new Error(`Unknown field(s): ${unknown.join(", ")}.`);
      error.status = 400;
      throw error;
    }
  }
  const result = {};
  for (const [field, validator] of Object.entries(rules)) {
    if (body[field] === undefined) {
      if (optionalFields.includes(field)) continue;
      if (!partial) {
        const error = new Error(`${field} is required.`);
        error.status = 400;
        throw error;
      }
      continue;
    }
    try {
      result[field] = validator(body[field], field);
    } catch (error) {
      error.status = 400;
      throw error;
    }
  }
  return result;
}

export function parseObjectId(value) {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    const error = new Error("Invalid MongoDB record ID.");
    error.status = 400;
    throw error;
  }
  return value;
}

export function futureDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
    const error = new Error("Event date must be a valid future date.");
    error.status = 400;
    throw error;
  }
  return date;
}
