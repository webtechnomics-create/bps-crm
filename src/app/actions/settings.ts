"use server";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { checkMetaConnection, subscribePageToLeads, syncMetaLeads } from "@/lib/meta";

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

export async function checkMetaAction() {
  await requirePermission("settings:manage");
  try {
    const r = await checkMetaConnection();
    return {
      ok: `Connected to Page “${r.pageName}”. ${r.forms} lead form(s) found (${r.activeForms} active). ${r.appSubscribed ? "New leads are being sent to the CRM ✓" : "The Page is NOT yet sending new leads: press “Connect Facebook Page”."}`,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Check failed" };
  }
}

export async function connectMetaPageAction() {
  const u = await requirePermission("settings:manage");
  try {
    const r = await subscribePageToLeads();
    await audit(u.id, "meta.subscribe_page", "settings", null, { success: r.success });
    return r.success ? { ok: "Done. Facebook will now send every new lead to the CRM." } : { error: "Facebook did not confirm the connection." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not connect the Page" };
  }
}
