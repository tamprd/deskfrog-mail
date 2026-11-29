import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { syncPlans } from "@/lib/square";

export const runtime = "nodejs";
const url = (r: NextRequest) => r.nextUrl;

/** One-off: create the Square subscription plans. POST with Authorization: Bearer $CRON_SECRET. */
export async function POST(req: NextRequest) {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env.cronSecret}`);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Safe diagnostics only: never the token itself.
  const raw = process.env.SQUARE_ACCESS_TOKEN ?? "";
  const diag = {
    env: env.squareEnv,
    envRaw: JSON.stringify(process.env.SQUARE_ENV ?? null),
    tokenLength: raw.length,
    tokenHadSpaces: raw !== raw.trim(),
    appIdKind: env.squareApplicationId.startsWith("sandbox-") ? "sandbox" : env.squareApplicationId ? "production" : "missing",
  };
  try {
    const { sq } = await import("@/lib/square");
    const loc = await sq<{ locations?: { id: string; name: string }[] }>("/v2/locations").catch((e) => ({ error: (e as Error).message }));
    const locations = "locations" in loc ? (loc.locations ?? []).map((l) => `${l.name} (${l.id})`) : loc;
    if (url(req).searchParams.get("check")) return NextResponse.json({ ...diag, locations, locationId: process.env.SQUARE_LOCATION_ID?.trim() });
    return NextResponse.json({ ok: true, ...diag, plans: await syncPlans() });
  } catch (e) {
    return NextResponse.json({ ...diag, error: String((e as Error).message) }, { status: 500 });
  }
}
