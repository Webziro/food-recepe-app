import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  generateUuid,
  getOrCreateDeviceId,
  sendTelemetryHeartbeat,
} from "../services/telemetry";

const HEARTBEAT_INTERVAL_MS = 60_000;

export function useTelemetry(isAuthenticated) {
  const isAuthenticatedRef = useRef(Boolean(isAuthenticated));
  const sessionIdRef = useRef(null);
  const deviceIdRef = useRef(null);
  const intervalRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  isAuthenticatedRef.current = Boolean(isAuthenticated);

  useEffect(() => {
    let isMounted = true;

    const stopTimer = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const ping = async () => {
      if (!isMounted || !sessionIdRef.current) return;
      const deviceId = deviceIdRef.current || (await getOrCreateDeviceId());
      deviceIdRef.current = deviceId;
      if (!isMounted) return;

      await sendTelemetryHeartbeat({
        deviceId,
        sessionId: sessionIdRef.current,
        isAuthenticated: isAuthenticatedRef.current,
      });
    };

    const startForegroundSession = () => {
      stopTimer();
      sessionIdRef.current = generateUuid();
      void ping();
      intervalRef.current = setInterval(() => {
        void ping();
      }, HEARTBEAT_INTERVAL_MS);
    };

    if (appStateRef.current === "active") {
      startForegroundSession();
    }

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      const previousState = appStateRef.current;
      appStateRef.current = nextAppState;

      if (nextAppState === "active" && previousState !== "active") {
        startForegroundSession();
      } else if (nextAppState !== "active") {
        stopTimer();
      }
    });

    return () => {
      isMounted = false;
      stopTimer();
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !sessionIdRef.current || appStateRef.current !== "active") {
      return;
    }

    let cancelled = false;
    (async () => {
      const deviceId = deviceIdRef.current || (await getOrCreateDeviceId());
      deviceIdRef.current = deviceId;
      if (cancelled) return;

      await sendTelemetryHeartbeat({
        deviceId,
        sessionId: sessionIdRef.current,
        isAuthenticated: true,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);
}
