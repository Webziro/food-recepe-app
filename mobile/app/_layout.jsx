import { Slot } from "expo-router";
import SafeScreen from "@/components/SafeScreen";
import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { useTelemetry } from "../hooks/useTelemetry";

function AppShell() {
  const { user } = useAuth();
  useTelemetry(Boolean(user));

  return (
    <SafeScreen>
      <Slot />
    </SafeScreen>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
