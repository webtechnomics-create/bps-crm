import { NextResponse, type NextRequest } from "next/server";
import { syncMetaLeads } from "@/lib/meta";
import { audit } from "@/lib/audit";

/**
 * Daily safety-net sync of Facebook / Instagram leads.
 * cPanel > Cron Jobs (e.g. every hour):  curl -s "https://crm.yourschool.in/api/cron/meta-sync?key=CRON_SECRET"
 */
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") ?? req.headers.get("x-cron-key");
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return NextResponse.json({ error: "Invalid key" }, { status: 401 });
  try {
    const r = await syncMetaLeads(Number(req.nextUrl.searchParams.get("days")) || 2);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    await audit(null, "webhook.error", "meta-sync", null, { error: String(e) });
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
