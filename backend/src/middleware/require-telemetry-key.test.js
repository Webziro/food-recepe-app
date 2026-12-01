import test from "node:test";
import assert from "node:assert/strict";

process.env.TELEMETRY_API_KEY = "test-telemetry-secret";

const { requireTelemetryKey } = await import("./require-telemetry-key.js");
const { aggregateTelemetryStats } = await import("../services/telemetry-stats.js");

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("rejects telemetry requests without x-api-key", () => {
  const response = createResponse();
  let continued = false;

  requireTelemetryKey({ get: () => undefined }, response, () => {
    continued = true;
  });

  assert.equal(response.statusCode, 401);
  assert.equal(continued, false);
});

test("rejects telemetry requests with mismatched x-api-key", () => {
  const response = createResponse();
  let continued = false;

  requireTelemetryKey({ get: () => "wrong-key" }, response, () => {
    continued = true;
  });

  assert.equal(response.statusCode, 401);
  assert.equal(continued, false);
});

test("allows telemetry requests with matching x-api-key", () => {
  const response = createResponse();
  let continued = false;

  requireTelemetryKey({ get: () => "test-telemetry-secret" }, response, () => {
    continued = true;
  });

  assert.equal(continued, true);
});

test("aggregates daily tester stats and 14-day streaks", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");
  const stats = aggregateTelemetryStats(
    [
      {
        deviceId: "device-aaa-1111",
        sessionId: "sess-1",
        date: "2026-12-01",
        startedAt: "2026-12-01T08:00:00.000Z",
        lastPingAt: "2026-12-01T08:04:00.000Z",
        durationMinutes: 5,
        isAuthenticated: true,
      },
      {
        deviceId: "device-aaa-1111",
        sessionId: "sess-2",
        date: "2026-12-01",
        startedAt: "2026-12-01T10:00:00.000Z",
        lastPingAt: "2026-12-01T10:02:00.000Z",
        durationMinutes: 3,
        isAuthenticated: true,
      },
      {
        deviceId: "device-bbb-2222",
        sessionId: "sess-3",
        date: "2026-11-30",
        startedAt: "2026-11-30T15:00:00.000Z",
        lastPingAt: "2026-11-30T15:01:00.000Z",
        durationMinutes: 2,
        isAuthenticated: false,
      },
    ],
    { days: 14, now }
  );

  assert.equal(stats.today.date, "2026-12-01");
  assert.equal(stats.today.activeDevices, 1);
  assert.equal(stats.today.authenticatedDevices, 1);
  assert.equal(stats.today.totalSessions, 2);
  assert.equal(stats.today.totalMinutes, 8);
  assert.equal(stats.dailyBreakdown.length, 2);
  assert.equal(stats.dailyBreakdown[0].devices[0].totalMinutes, 8);
  assert.equal(stats.dailyBreakdown[0].devices[0].sessions, 2);
  assert.equal(stats.testers.length, 2);
  assert.equal(stats.dateWindow.length, 14);
});
