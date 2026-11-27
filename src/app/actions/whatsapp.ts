"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";

/** Records that a WhatsApp message was opened for this parent (the message itself is sent from the user's own WhatsApp). */
export async function logWhatsAppAction(leadId: string, templateName: string, text: string) {
  const u = await requireUser();
  const lead = await prisma.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: { assignedToId: true } });
  if (!lead) return;
  if (!can(u.role, "lead:view_all") && lead.assignedToId !== u.id) return;
  if (!can(u.role, "lead:edit")) return;
  await prisma.activity.create({
    data: { leadId, userId: u.id, type: "WHATSAPP", content: `WhatsApp “${templateName}”: ${text.slice(0, 500)}` },
  });
  await prisma.lead.update({ where: { id: leadId }, data: { lastContactedAt: new Date() } });
  revalidatePath(`/leads/${leadId}`);
}
