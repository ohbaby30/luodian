import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export function GET() {
  try {
    getDb().prepare("SELECT 1 AS ok").get();
    return NextResponse.json({ ok: true, service: "luodian" });
  } catch {
    return NextResponse.json({ ok: false, error: "数据库不可用。" }, { status: 503 });
  }
}

