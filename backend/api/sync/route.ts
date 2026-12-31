import { NextRequest, NextResponse } from "next/server";
import { executeLiveSync } from "@backend/lib/syncEngine";


export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get("key");
    const expectedKey = process.env.CRON_SECRET || "solis2026";

    if (key !== expectedKey) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    const result = await executeLiveSync();
    const retryAfter = result.plants.find((plant: any) => plant.retryAfter)?.retryAfter;
    return NextResponse.json(result, {
      status: result.statusCode || (result.success ? 200 : 502),
      headers: {
        "Cache-Control": "no-store, max-age=0",
        ...(retryAfter ? {"Retry-After": String(retryAfter)} : {}),
      },
    });
  } catch (error: any) {
    console.error("Error in /api/sync:", error);
    const upstreamStatus = Number(error?.status);
    const status = Number.isInteger(upstreamStatus) && upstreamStatus >= 400 && upstreamStatus <= 599
      ? upstreamStatus
      : 500;
    return NextResponse.json(
      {
        success: false,
        status,
        error: error instanceof Error ? error.message : String(error),
        ...(error?.upstreamCode ? {upstreamCode: String(error.upstreamCode)} : {}),
      },
      {
        status,
        headers: {
          "Cache-Control": "no-store, max-age=0",
          ...(error?.retryAfter ? {"Retry-After": String(error.retryAfter)} : {}),
        },
      }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
