"use server";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { syncMetaLeads } from "@/lib/meta";

export async function saveSettingsAction(_: unknown, fd: FormData) {
  const u = await requirePermission("settings:manage");
  const mode = fd.get("assignmentMode") === "MANUAL" ? "MANUAL" : "ROUND_ROBIN";
  const a = await getSetting("assignment");
  await setSetting("assignment", { ...a, mode });
  const stages = fd.getAll("capiStages").map(String);
  await setSetting("capi", { enabled: fd.get("capiEnabled") === "on", stages });
  await audit(u.id, "settings.update", "settings", null, { mode, stages });
  revalidatePath("/settings");
  return { ok: "Settings saved" };
}

export async function saveGeneralAction(_: unknown, fd: FormData) {
  const u = await requirePermission("settings:manage");
  const names = fd.getAll("tplName").map((x) => String(x).trim());
  const texts = fd.getAll("tplText").map((x) => String(x).trim());
  const whatsappTemplates = names.map((name, i) => ({ name, text: texts[i] ?? "" })).filter((t) => t.name && t.text);
  const schoolName = String(fd.get("schoolName") ?? "").trim() || "Our School";
  await setSetting("general", { schoolName, requireApproval: fd.get("requireApproval") === "on", whatsappTemplates });
  await audit(u.id, "settings.general", "settings", null, { schoolName, templates: whatsappTemplates.length });
  revalidatePath("/settings");
  return { ok: "Saved" };
}

export async function syncMetaNowAction() {
  const u = await requirePermission("settings:manage");
  try {
    const r = await syncMetaLeads(7);
    await audit(u.id, "meta.sync", "lead", null, { result: r.result });
    revalidatePath("/settings");
    revalidatePath("/leads");
    return { ok: `Synced: ${r.result}` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Sync failed" };
  }
}
