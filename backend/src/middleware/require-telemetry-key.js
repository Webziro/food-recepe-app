import crypto from "node:crypto";
import { ENV } from "../config/env.js";

function keysMatch(provided, expected) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireTelemetryKey(req, res, next) {
  const expectedKey = ENV.TELEMETRY_API_KEY;
  if (!expectedKey) {
    return res.status(503).json({ error: "Telemetry service is not configured" });
  }

  const providedKey = req.get("x-api-key")?.trim();
  if (!providedKey || !keysMatch(providedKey, expectedKey)) {
    return res.status(401).json({ error: "Invalid or missing API key" });
  }

  next();
}
