export function getUtcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function buildDateWindow(days = 14, now = new Date()) {
  const dates = [];
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - offset);
    dates.push(getUtcDateString(d));
  }

  return dates;
}

export function aggregateTelemetryStats(rows, { days = 14, now = new Date() } = {}) {
  const todayDate = getUtcDateString(now);
  const dateWindow = buildDateWindow(days, now);

  const dayMap = new Map();
  const testerMap = new Map();

  for (const row of rows) {
    const date = row.date;
    const deviceId = row.deviceId;
    const minutes = Number(row.durationMinutes) || 0;
    const isAuth = Boolean(row.isAuthenticated);
    const startedAt = row.startedAt ? new Date(row.startedAt).toISOString() : null;
    const lastPingAt = row.lastPingAt ? new Date(row.lastPingAt).toISOString() : null;

    if (!dayMap.has(date)) {
      dayMap.set(date, {
        date,
        totalSessions: 0,
        totalMinutes: 0,
        devicesMap: new Map(),
      });
    }
    const dayEntry = dayMap.get(date);
    dayEntry.totalSessions += 1;
    dayEntry.totalMinutes += minutes;

    if (!dayEntry.devicesMap.has(deviceId)) {
      dayEntry.devicesMap.set(deviceId, {
        deviceId,
        firstStartedAt: startedAt,
        lastPingAt,
        sessions: 0,
        totalMinutes: 0,
        isAuthenticated: false,
      });
    }
    const dayDevice = dayEntry.devicesMap.get(deviceId);
    dayDevice.sessions += 1;
    dayDevice.totalMinutes += minutes;
    dayDevice.isAuthenticated = dayDevice.isAuthenticated || isAuth;
    if (startedAt && (!dayDevice.firstStartedAt || startedAt < dayDevice.firstStartedAt)) {
      dayDevice.firstStartedAt = startedAt;
    }
    if (lastPingAt && (!dayDevice.lastPingAt || lastPingAt > dayDevice.lastPingAt)) {
      dayDevice.lastPingAt = lastPingAt;
    }

    if (!testerMap.has(deviceId)) {
      testerMap.set(deviceId, {
        deviceId,
        totalSessions: 0,
        totalMinutes: 0,
        lastActiveAt: lastPingAt,
        activeDates: new Set(),
        authDates: new Set(),
        dailyMinutes: {},
        dailyAuth: {},
      });
    }
    const tester = testerMap.get(deviceId);
    tester.totalSessions += 1;
    tester.totalMinutes += minutes;
    tester.activeDates.add(date);
    if (isAuth) tester.authDates.add(date);
    tester.dailyMinutes[date] = (tester.dailyMinutes[date] || 0) + minutes;
    tester.dailyAuth[date] = Boolean(tester.dailyAuth[date] || isAuth);
    if (lastPingAt && (!tester.lastActiveAt || lastPingAt > tester.lastActiveAt)) {
      tester.lastActiveAt = lastPingAt;
    }
  }

  const dailyBreakdown = Array.from(dayMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((dayEntry) => {
      const devices = Array.from(dayEntry.devicesMap.values()).sort((a, b) =>
        (b.lastPingAt || "").localeCompare(a.lastPingAt || "")
      );
      const uniqueDevices = devices.length;
      const authenticatedDevices = devices.filter((d) => d.isAuthenticated).length;
      const avgMinutesPerDevice =
        uniqueDevices > 0 ? Math.round((dayEntry.totalMinutes / uniqueDevices) * 10) / 10 : 0;

      return {
        date: dayEntry.date,
        uniqueDevices,
        authenticatedDevices,
        totalSessions: dayEntry.totalSessions,
        totalMinutes: dayEntry.totalMinutes,
        avgMinutesPerDevice,
        devices,
      };
    });

  const todayEntry = dailyBreakdown.find((d) => d.date === todayDate);
  const today = todayEntry
    ? {
        date: todayDate,
        activeDevices: todayEntry.uniqueDevices,
        authenticatedDevices: todayEntry.authenticatedDevices,
        totalSessions: todayEntry.totalSessions,
        totalMinutes: todayEntry.totalMinutes,
        avgMinutesPerDevice: todayEntry.avgMinutesPerDevice,
      }
    : {
        date: todayDate,
        activeDevices: 0,
        authenticatedDevices: 0,
        totalSessions: 0,
        totalMinutes: 0,
        avgMinutesPerDevice: 0,
      };

  const testers = Array.from(testerMap.values())
    .map((t) => ({
      deviceId: t.deviceId,
      activeDays: t.activeDates.size,
      authenticatedDays: t.authDates.size,
      totalSessions: t.totalSessions,
      totalMinutes: t.totalMinutes,
      lastActiveAt: t.lastActiveAt,
      dailyMinutes: t.dailyMinutes,
      dailyAuth: t.dailyAuth,
    }))
    .sort((a, b) => b.activeDays - a.activeDays || b.totalMinutes - a.totalMinutes);

  return {
    generatedAt: now.toISOString(),
    windowDays: days,
    dateWindow,
    today,
    testers,
    dailyBreakdown,
  };
}
