import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const backendUrl = process.env.TELEMETRY_BACKEND_URL?.trim()?.replace(/\/$/, "");
  const apiKey = process.env.TELEMETRY_API_KEY?.trim();

  if (!backendUrl || !apiKey) {
    return NextResponse.json(
      { error: "Dashboard environment variables (TELEMETRY_BACKEND_URL, TELEMETRY_API_KEY) are not configured." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const daysParam = Number(searchParams.get("days") || "14");
  const days = Number.isInteger(daysParam) && daysParam >= 1 && daysParam <= 90 ? daysParam : 14;

  try {
    const response = await fetch(`${backendUrl}/telemetry/stats?days=${days}`, {
      headers: { "x-api-key": apiKey },
      cache: "no-store",
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error || `Backend responded with ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Failed to reach telemetry backend" },
      { status: 502 }
    );
  }
}
