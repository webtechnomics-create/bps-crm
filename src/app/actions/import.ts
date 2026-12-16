"use server";
import type { LeadSource, Priority } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { ingestLead } from "@/lib/leads";
import { audit } from "@/lib/audit";
import { normalizePhone } from "@/lib/utils";
import { CLASSES, SOURCES, matchStatus } from "@/lib/constants";
import type { LeadStatus } from "@prisma/client";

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

/** "ix", "IX", "9", "9th", "class 9", "nursery", "lkg" -> the CRM's class names. */
const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 };
function normalizeClass(raw?: string): string | null {
  const s = (raw ?? "").toLowerCase().replace(/_/g, " ").replace(/\b(class|std|standard|grade)\b\.?/g, "").trim();
  if (!s) return null;
  if (/pre.?nur|playgroup|play group/.test(s)) return "Pre-Nursery";
  if (/nur/.test(s)) return "Nursery";
  if (/lkg|lower kg|kg ?1|kg-?i\b/.test(s)) return "LKG";
  if (/ukg|upper kg|kg ?2|kg-?ii\b/.test(s)) return "UKG";
  const n = ROMAN[s.split(/[\s-]/)[0]] ?? Number((s.match(/\d{1,2}/) ?? [])[0]);
  if (n >= 1 && n <= 12) {
    if (n === 11) return /comm/.test(s) ? "Class 11 - Commerce" : /arts|human/.test(s) ? "Class 11 - Arts" : /sci|pcm|pcb|bio|math/.test(s) ? "Class 11 - Science" : "Class 11 - Science";
    return CLASSES.find((c) => c === `Class ${n}`) ?? `Class ${n}`;
  }
  return raw!.trim();
}

/**
 * Reads a counselor's free-text remark ("call not received 27/11", "visited school", "budget issue")
 * and works out the stage, whether a call was made, and a lost reason.
 */
function readRemark(raw?: string): { status: LeadStatus; called: boolean; lostReason?: string } | null {
  const s = (raw ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/(admission (done|confirm|taken|ho gaya)|admitted|enrolled|fee(s)? (paid|deposit))/.test(s)) return { status: "ADMISSION_CONFIRMED", called: true };
  if (/(didn.?t|did not|not) (rais|fill|enquir|inquir|apply)|no (enquiry|inquiry)|by mistake|wrong number|invalid|fake|junk|not (a )?parent/.test(s))
    return { status: "LOST", called: true, lostReason: "Fake / junk lead" };
  if (/budget|fee(s)? (high|issue|problem|too|zyada|jyada)|costly|expensive|afford/.test(s)) return { status: "LOST", called: true, lostReason: "Fees too high" };
  if (/(other|another|different) school|already (admitted|taken|joined|enrolled)|took admission/.test(s)) return { status: "LOST", called: true, lostReason: "Chose another school" };
  if (/distance|too far|far away|location/.test(s)) return { status: "LOST", called: true, lostReason: "Distance / location" };
  if (/next year|next session/.test(s)) return { status: "LOST", called: true, lostReason: "Will apply next year" };
  if (/not interest|no interest|no need|don.?t want|do not want|not required|cancel/.test(s)) return { status: "LOST", called: true, lostReason: "Not interested" };
  if (/visited|visit done|came (to )?(school|campus)|campus (tour|visit) done/.test(s)) return { status: "VISIT_DONE", called: true };
  if (/(will|plan|planning to|going to) visit|visit (on|plan|schedul|fix)|schedul|appointment/.test(s)) return { status: "VISIT_SCHEDULED", called: true };
  if (/form (fill|submit)|registration/.test(s)) return { status: "FORM_FILLED", called: true };
  if (/interest|positive|keen|hot/.test(s)) return { status: "INTERESTED", called: true };
  if (/not (rec|receiv|pick|answer|reachable|respond)|no (answer|response)|n.?t received|reject|cut|switch(ed)? ?off|busy|out of (coverage|service)|ring/.test(s))
    return { status: "NEW", called: true };
  // Any other note means the team spoke to the parent (fee info, call back later, details shared...)
  return { status: "CONTACTED", called: true };
}

/** A dd/mm date inside a remark ("visited school on 27/11") as the last call date. */
function dateInRemark(raw: string | undefined, base: Date | null): Date | null {
  const m = (raw ?? "").match(/\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/);
  if (!m) return null;
  const d = Number(m[1]),
    mo = Number(m[2]);
  if (d < 1 || d > 31 || mo < 1 || mo > 12) return null;
  let y = m[3] ? Number(m[3].length === 2 ? "20" + m[3] : m[3]) : (base ?? new Date()).getFullYear();
  if (!m[3] && base && mo < base.getMonth() + 1 - 6) y += 1;
  const dt = new Date(`${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}T11:00:00+05:30`);
  return isNaN(dt.getTime()) ? null : dt;
}

const clean = (v?: string) => {
  const s = (v ?? "").trim();
  return !s || /enough permissions|help page/i.test(s) ? null : s;
};

function matchSource(raw: string | undefined, fallback: LeadSource): LeadSource {
  const s = (raw ?? "").toLowerCase();
  if (!s) return fallback;
  if (s === "an" || s === "msg" || s === "wa") return "FACEBOOK"; // Meta Audience Network / Messenger / WhatsApp placements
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

export async function importLeadsAction(rows: ImportRow[], defaultSource: LeadSource, autoAssign: boolean, offset = 0) {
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
      errors.push(`Row ${offset + i + 2}: invalid mobile "${r.phone ?? ""}"`);
      continue;
    }
    const fromStatus = r.status && !/^(created|new lead|lead)$/i.test(r.status.trim()) ? matchStatus(r.status) : null;
    const fromRemark = fromStatus ? null : readRemark(r.remarks);
    const st = fromStatus ?? (fromRemark ? { status: fromRemark.status, lostReason: fromRemark.lostReason } : null);
    const enquiredEarly = parseDate(r.createdAt);
    const lastCall = parseDate(r.lastCall) ?? dateInRemark(r.remarks, enquiredEarly);
    const nextFollowUp = parseDate(r.nextFollowUp);
    const visitAt = parseDate(r.visitDate);
    const enquired = parseDate(r.createdAt);
    const calls = Math.max(Number(r.calls) || 0, lastCall ? 1 : 0, st && st.status !== "NEW" ? 1 : 0, fromRemark?.called ? 1 : 0);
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
          classApplying: normalizeClass(r.classApplying),
          currentSchool: r.currentSchool || null,
          area: r.area || null,
          city: r.city || null,
          state: r.state || null,
          transportNeeded: t ? /^(y|yes|true|1|haan)/.test(t) : null,
          notes: [r.notes, r.extras].filter((x) => x && x.trim()).join("\n") || null,
          campaignName: clean(r.campaignName),
          adsetName: clean(r.adsetName),
          adName: clean(r.adName),
          formName: clean(r.formName),
          externalId: r.externalId?.trim() ? `meta:${r.externalId.trim().replace(/^l:/, "")}` : null,
          source: matchSource(r.source, defaultSource),
          createdById: u.id,
          createdAt: enquired ?? undefined,
          assignedToId: owner?.id ?? null,
          status: st?.status,
          lostReason: st?.status === "LOST" ? r.lostReason || st.lostReason || "Imported as lost" : null,
          priority: matchPriority(r.priority) ?? (st && ["INTERESTED", "VISIT_SCHEDULED", "VISIT_DONE", "FORM_FILLED"].includes(st.status) ? "HOT" : null),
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
      if (fromStatus && st && st.status !== "NEW") extra.push(`Imported with status: ${r.status}`);
      if (r.remarks?.trim()) extra.push(`Old remarks: ${r.remarks.trim()}`);
      if (extra.length) await prisma.activity.create({ data: { leadId: id, userId: u.id, type: "NOTE", content: extra.join("\n"), createdAt: lastCall ?? undefined } });
      if (st?.status === "ADMISSION_CONFIRMED")
        await prisma.lead.update({ where: { id }, data: { approvalStatus: "APPROVED", approvalNote: "Imported from old records", approvedAt: new Date() } });
      if (nextFollowUp && st?.status !== "ADMISSION_CONFIRMED" && st?.status !== "LOST") {
        const fresh = await prisma.lead.findUnique({ where: { id }, select: { assignedToId: true } });
        await prisma.followUp.create({ data: { leadId: id, userId: fresh?.assignedToId ?? u.id, dueAt: nextFollowUp, note: r.remarks?.slice(0, 200) || "Imported follow-up" } });
      }
    } catch (e) {
      errors.push(`Row ${offset + i + 2}: ${String(e).slice(0, 120)}`);
    }
  }
  await audit(u.id, "lead.import", "lead", null, { created, duplicates, withStatus, errors: errors.length });
  return { created, duplicates, withStatus, errors: errors.slice(0, 50) };
}
