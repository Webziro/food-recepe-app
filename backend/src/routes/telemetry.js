import express from "express";
import { gte, sql } from "drizzle-orm";
import { db } from "../config/db.js";
import { testerSessionsTable } from "../db/schema.js";
import { requireTelemetryKey } from "../middleware/require-telemetry-key.js";
import {
  aggregateTelemetryStats,
  buildDateWindow,
  getUtcDateString,
} from "../services/telemetry-stats.js";

const router = express.Router();

function isValidIdentifier(value) {
  return typeof value === "string" && value.trim().length >= 8 && value.trim().length <= 128;
}

router.use(requireTelemetryKey);

router.post("/heartbeat", async (req, res) => {
  try {
    const { deviceId, sessionId, isAuthenticated } = req.body ?? {};

    if (!isValidIdentifier(deviceId) || !isValidIdentifier(sessionId)) {
      return res.status(400).json({ error: "Valid deviceId and sessionId are required" });
    }

    const cleanDeviceId = deviceId.trim();
    const cleanSessionId = sessionId.trim();
    const isAuth = Boolean(isAuthenticated);
    const now = new Date();
    const date = getUtcDateString(now);

    await db
      .insert(testerSessionsTable)
      .values({
        deviceId: cleanDeviceId,
        sessionId: cleanSessionId,
        date,
        startedAt: now,
        lastPingAt: now,
        durationMinutes: 1,
        isAuthenticated: isAuth,
      })
      .onConflictDoUpdate({
        target: testerSessionsTable.sessionId,
        set: {
          lastPingAt: now,
          durationMinutes: sql`CASE WHEN EXTRACT(EPOCH FROM (${now.toISOString()}::timestamptz - ${testerSessionsTable.lastPingAt})) >= 45 THEN ${testerSessionsTable.durationMinutes} + 1 ELSE ${testerSessionsTable.durationMinutes} END`,
          isAuthenticated: sql`${testerSessionsTable.isAuthenticated} OR ${isAuth}`,
        },
      });

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Error recording telemetry heartbeat:", error);
    res.status(500).json({ error: "Failed to record heartbeat" });
  }
});

router.get("/stats", async (req, res) => {
  try {
    const parsedDays = Number(req.query.days);
    const days =
      Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 90 ? parsedDays : 14;

    const now = new Date();
    const dateWindow = buildDateWindow(days, now);
    const cutoffDate = dateWindow[0];

    const rows = await db
      .select()
      .from(testerSessionsTable)
      .where(gte(testerSessionsTable.date, cutoffDate));

    const stats = aggregateTelemetryStats(rows, { days, now });
    res.status(200).json(stats);
  } catch (error) {
    console.error("Error fetching telemetry stats:", error);
    res.status(500).json({ error: "Failed to fetch telemetry stats" });
  }
});

export default router;
