import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * Deployment check. Confirms the app can reach its database and reports which
 * driver it picked, so a broken deploy is one request away from being
 * diagnosed rather than a blank 500 page.
 */
export async function GET() {
  try {
    const db = await getDb();
    const row = await db.get<{ count: number }>(`SELECT COUNT(*) AS count FROM users`);
    return NextResponse.json({
      ok: true,
      database: db.dialect,
      seededUsers: Number(row?.count ?? 0),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Database unreachable." },
      { status: 503 },
    );
  }
}
