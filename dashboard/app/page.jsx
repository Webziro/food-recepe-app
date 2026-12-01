"use client";

import { useCallback, useEffect, useState } from "react";

const TARGET_TESTERS = Number(process.env.NEXT_PUBLIC_TARGET_TESTERS) || 12;

function shortenId(id) {
  if (!id || id.length <= 12) return id || "-";
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

function formatTime(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function shortDateLabel(dateStr) {
  return dateStr.slice(5);
}

export default function TelemetryDashboardPage() {
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = useCallback(async (selectedDays) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/stats?days=${selectedDays}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || `Request failed (${response.status})`);
      }
      setStats(data);
    } catch (err) {
      setError(err.message || "Failed to load telemetry stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats(days);
  }, [days, fetchStats]);

  const today = stats?.today;
  const dateWindow = stats?.dateWindow || [];
  const testers = stats?.testers || [];
  const dailyBreakdown = stats?.dailyBreakdown || [];

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1 className="title">Closed Beta Tester Activity</h1>
          <p className="subtitle">
            Anonymous daily check-ins &amp; active minutes for Google Play 14-day closed testing
            {stats?.generatedAt ? ` • Updated ${formatTime(stats.generatedAt)}` : ""}
          </p>
        </div>

        <div className="controls">
          <select
            className="select"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label="Window days"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>

          <button
            className="button button-primary"
            onClick={() => fetchStats(days)}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="cards">
        <div className="card">
          <div className="card-label">Testers Active Today ({today?.date || "UTC"})</div>
          <div className="card-value">
            {today ? `${today.activeDevices} / ${TARGET_TESTERS}` : "—"}
          </div>
          <div className="card-hint">
            {today && today.activeDevices >= TARGET_TESTERS
              ? "Target met for today"
              : "Unique anonymous devices today"}
          </div>
        </div>

        <div className="card">
          <div className="card-label">Signed-In Testers Today</div>
          <div className="card-value">
            {today ? `${today.authenticatedDevices} / ${TARGET_TESTERS}` : "—"}
          </div>
          <div className="card-hint">Devices with an active Supabase login</div>
        </div>

        <div className="card">
          <div className="card-label">Avg Time Spent Today</div>
          <div className="card-value">
            {today ? `${today.avgMinutesPerDevice} min` : "—"}
          </div>
          <div className="card-hint">
            {today ? `${today.totalMinutes} total tester-minutes` : "Across active devices"}
          </div>
        </div>

        <div className="card">
          <div className="card-label">Total Sessions Today</div>
          <div className="card-value">{today ? today.totalSessions : "—"}</div>
          <div className="card-hint">{testers.length} unique devices seen in {days}d window</div>
        </div>
      </section>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">{days}-Day Consistency Matrix</h2>
          <div className="legend">
            <span>
              <span className="pill pill-green">3m</span> Signed in
            </span>
            <span>
              <span className="pill pill-amber">2m</span> Opened (signed out)
            </span>
            <span>
              <span className="pill pill-gray">—</span> Inactive
            </span>
          </div>
        </div>

        {loading && !stats ? (
          <div className="empty">Loading tester metrics...</div>
        ) : testers.length === 0 ? (
          <div className="empty">No tester heartbeats recorded in the last {days} days yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Device ID</th>
                  <th>Active Days</th>
                  <th>Total Time</th>
                  {dateWindow.map((dateStr) => (
                    <th key={dateStr} className="matrix-cell">
                      {shortDateLabel(dateStr)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {testers.map((tester) => (
                  <tr key={tester.deviceId}>
                    <td className="mono" title={tester.deviceId}>
                      {shortenId(tester.deviceId)}
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          tester.activeDays >= days ? "pill-green" : "pill-amber"
                        }`}
                      >
                        {tester.activeDays} / {days}
                      </span>
                    </td>
                    <td>{tester.totalMinutes} min</td>
                    {dateWindow.map((dateStr) => {
                      const mins = tester.dailyMinutes?.[dateStr];
                      const auth = tester.dailyAuth?.[dateStr];
                      return (
                        <td key={dateStr} className="matrix-cell">
                          {mins ? (
                            <span className={`pill ${auth ? "pill-green" : "pill-amber"}`}>
                              {mins}m
                            </span>
                          ) : (
                            <span className="pill pill-gray">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Daily Breakdown</h2>
        </div>

        {dailyBreakdown.length === 0 ? (
          <div className="empty">No daily session breakdown available yet.</div>
        ) : (
          dailyBreakdown.map((day) => (
            <div key={day.date} className="day-block">
              <div className="day-block-header">
                <strong>{day.date} (UTC)</strong>
                <span className="subtitle">
                  {day.uniqueDevices} unique devices ({day.authenticatedDevices} signed in) •{" "}
                  {day.totalSessions} sessions • {day.totalMinutes} total min (avg{" "}
                  {day.avgMinutesPerDevice} min/device)
                </span>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Device ID</th>
                      <th>Auth Status</th>
                      <th>First Active</th>
                      <th>Last Active</th>
                      <th>Sessions</th>
                      <th>Time Spent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {day.devices.map((device) => (
                      <tr key={device.deviceId}>
                        <td className="mono" title={device.deviceId}>
                          {shortenId(device.deviceId)}
                        </td>
                        <td>
                          <span
                            className={`pill ${
                              device.isAuthenticated ? "pill-green" : "pill-amber"
                            }`}
                          >
                            {device.isAuthenticated ? "Signed In" : "Signed Out"}
                          </span>
                        </td>
                        <td>{formatTime(device.firstStartedAt)}</td>
                        <td>{formatTime(device.lastPingAt)}</td>
                        <td>{device.sessions}</td>
                        <td>
                          <strong>{device.totalMinutes} min</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
