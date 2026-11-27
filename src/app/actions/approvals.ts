"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission, requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { sendMetaConversion } from "@/lib/meta";

type Result = { error?: string; ok?: string } | null;

/** Principal signs off (or returns) a confirmed admission. The decision and note go into the lead history. */
export async function decideApprovalAction(leadId: string, decision: "APPROVED" | "REJECTED", note: string): Promise<Result> {
  const u = await requirePermission("lead:approve");
  const lead = await prisma.lead.findFirst({ where: { id: leadId, deletedAt: null } });
  if (!lead) return { error: "Lead not found" };
  if (lead.status !== "ADMISSION_CONFIRMED") return { error: "Only confirmed admissions can be signed off." };
  const text = note.trim();
  if (decision === "REJECTED" && !text) return { error: "Write a short reason so the team knows what to fix." };
  const updated = await prisma.lead.update({
    where: { id: leadId },
    data: {
      approvalStatus: decision,
      approvalNote: text || null,
      approvedById: u.id,
      approvedAt: new Date(),
      activities: {
        create: {
          type: "APPROVAL",
          userId: u.id,
          content: decision === "APPROVED" ? `Admission approved and signed by ${u.name}${text ? `: ${text}` : ""}` : `Returned by ${u.name}: ${text}`,
        },
      },
    },
  });
  await audit(u.id, decision === "APPROVED" ? "approval.approve" : "approval.return", "lead", leadId, { note: text });
  if (decision === "APPROVED") sendMetaConversion(updated, "ADMISSION_CONFIRMED").catch(() => {});
  revalidatePath("/approvals");
  revalidatePath(`/leads/${leadId}`);
  return { ok: decision === "APPROVED" ? "Approved and signed" : "Returned to the team" };
}

/** Staff re-send a returned admission after fixing what the Principal asked for. */
export async function resendApprovalAction(leadId: string): Promise<Result> {
  const u = await requireUser();
  if (!can(u.role, "lead:edit")) return { error: "Not allowed" };
  const lead = await prisma.lead.findFirst({ where: { id: leadId, deletedAt: null } });
  if (!lead || lead.status !== "ADMISSION_CONFIRMED") return { error: "Lead is not a confirmed admission." };
  if (!can(u.role, "lead:view_all") && lead.assignedToId !== u.id) return { error: "This lead is not assigned to you." };
  await prisma.lead.update({
    where: { id: leadId },
    data: {
      approvalStatus: "PENDING",
      approvalRequestedAt: new Date(),
      activities: { create: { type: "APPROVAL", userId: u.id, content: `Sent again to the Principal by ${u.name}` } },
    },
  });
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/approvals");
  return { ok: "Sent to the Principal" };
}
