"use server";
import type { LeadSource, Priority } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { ingestLead } from "@/lib/leads";
import { audit } from "@/lib/audit";
import { normalizePhone } from "@/lib/utils";
import { SOURCES, matchStatus } from "@/lib/constants";

export type ImportRow = Record<string, string>;

/** Indian registers write dates as dd/mm/yyyy; also accepts yyyy-mm-dd, "5 Nov 2026" and Excel serial numbers. */
function parseDate(raw?: string): Date | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Math.round((Number(s) - 25569) * 86400_000)); // Excel serial
  const dmy = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?:\s*([ap]m))?)?$/i);
  if (dmy) {
    const [, d, m, yy, hh, mm, ap] = dmy;
    const y = yy.length === 2 ? "20" + yy : yy;
    let h = Number(hh ?? 10);
    if (ap?.toLowerCase() === "pm" && h < 12) h += 12;
    if (ap?.toLowerCase() === "am" && h === 12) h = 0;
    const dt = new Date(`${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}T${String(h).padStart(2, "0")}:${mm ?? "00"}:00+05:30`);
    return isNaN(dt.getTime()) ? null : dt;
  }
  const t = Date.parse(s);
  return isNaN(t) ? null : new Date(t);
}

function matchSource(raw: string | undefined, fallback: LeadSource): LeadSource {
  const s = (raw ?? "").toLowerCase();
  if (!s) return fallback;
  if (/insta|\big\b/.test(s)) return "INSTAGRAM";
  if (/face|\bfb\b|meta/.test(s)) return "FACEBOOK";
  if (/google|adwords|gclid/.test(s)) return "GOOGLE_ADS";
  if (/web|site|online/.test(s)) return "WEBSITE";
  if (/walk|visit|gate/.test(s)) return "WALK_IN";
  if (/phone|call|tele/.test(s)) return "PHONE";
  if (/refer|friend|parent|sibling/.test(s)) return "REFERRAL";
  const exact = s.toUpperCase().replace(/[^A-Z]+/g, "_") as LeadSource;
  return SOURCES.includes(exact) ? exact : "OTHER";
}

function matchPriority(raw?: string): Priority | null {
  const s = (raw ?? "").toLowerCase();
  if (/hot|high|urgent/.test(s)) return "HOT";
  if (/warm|medium|mid/.test(s)) return "WARM";
  if (/cold|low/.test(s)) return "COLD";
  return null;
}

export async function importLeadsAction(rows: ImportRow[], defaultSource: LeadSource, autoAssign: boolean) {
  const u = await requirePermission("lead:import");
  if (rows.length > 5000) return { error: "Max 5000 rows per import." };
  const users = await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true, email: true } });
  const findUser = (v?: string) => {
    const s = (v ?? "").trim().toLowerCase();
    if (!s) return null;
    return users.find((x) => x.email === s || x.name.toLowerCase() === s) ?? users.find((x) => x.name.toLowerCase().split(" ")[0] === s.split(" ")[0]) ?? null;
  };
  let created = 0,
    duplicates = 0,
    withStatus = 0;
  const errors: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const phone = normalizePhone(r.phone);
    if (phone.length !== 10) {
      errors.push(`Row ${i + 2}: invalid mobile "${r.phone ?? ""}"`);
      continue;
    }
    const st = matchStatus(r.status);
    const lastCall = parseDate(r.lastCall);
    const nextFollowUp = parseDate(r.nextFollowUp);
    const visitAt = parseDate(r.visitDate);
    const enquired = parseDate(r.createdAt);
    const calls = Math.max(Number(r.calls) || 0, lastCall ? 1 : 0, st && st.status !== "NEW" ? 1 : 0);
    const owner = findUser(r.assignedTo);
    const t = r.transportNeeded?.toLowerCase();
    try {
      const res = await ingestLead(
        {
          parentName: r.parentName?.trim() || "Unknown",
          phone,
          altPhone: r.altPhone || null,
          email: r.email || null,
          childName: r.childName || null,
          classApplying: r.classApplying || null,
          currentSchool: r.currentSchool || null,
          area: r.area || null,
          city: r.city || null,
          state: r.state || null,
          transportNeeded: t ? /^(y|yes|true|1|haan)/.test(t) : null,
          notes: r.notes || null,
          campaignName: r.campaignName || null,
          source: matchSource(r.source, defaultSource),
          createdById: u.id,
          createdAt: enquired ?? undefined,
          assignedToId: owner?.id ?? null,
          status: st?.status,
          lostReason: st?.status === "LOST" ? r.lostReason || st.lostReason || "Imported as lost" : null,
          priority: matchPriority(r.priority),
          callAttempts: calls,
          firstContactedAt: calls ? lastCall ?? enquired ?? null : null,
          lastContactedAt: calls ? lastCall ?? enquired ?? null : null,
          nextFollowUpAt: nextFollowUp && st?.status !== "ADMISSION_CONFIRMED" && st?.status !== "LOST" ? nextFollowUp : null,
          convertedAt: st?.status === "ADMISSION_CONFIRMED" ? lastCall ?? enquired ?? new Date() : null,
          visitAt,
        },
        { autoAssign: autoAssign && !owner },
      );
      if (res.duplicate) {
        duplicates++;
        continue;
      }
      created++;
      if (st) withStatus++;
      const id = res.lead.id;
      const extra = [];
      if (st && st.status !== "NEW") extra.push(`Imported with status: ${r.status}`);
      if (r.remarks?.trim()) extra.push(`Old remarks: ${r.remarks.trim()}`);
      if (extra.length) await prisma.activity.create({ data: { leadId: id, userId: u.id, type: "NOTE", content: extra.join("\n"), createdAt: lastCall ?? undefined } });
      if (st?.status === "ADMISSION_CONFIRMED")
        await prisma.lead.update({ where: { id }, data: { approvalStatus: "APPROVED", approvalNote: "Imported from old records", approvedAt: new Date() } });
      if (nextFollowUp && st?.status !== "ADMISSION_CONFIRMED" && st?.status !== "LOST") {
        const fresh = await prisma.lead.findUnique({ where: { id }, select: { assignedToId: true } });
        await prisma.followUp.create({ data: { leadId: id, userId: fresh?.assignedToId ?? u.id, dueAt: nextFollowUp, note: r.remarks?.slice(0, 200) || "Imported follow-up" } });
      }
    } catch (e) {
      errors.push(`Row ${i + 2}: ${String(e).slice(0, 120)}`);
    }
  }
  await audit(u.id, "lead.import", "lead", null, { created, duplicates, withStatus, errors: errors.length });
  return { created, duplicates, withStatus, errors: errors.slice(0, 50) };
}
