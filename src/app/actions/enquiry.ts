"use server";
import { headers } from "next/headers";
import { ingestLead } from "@/lib/leads";
import { normalizePhone } from "@/lib/utils";

const hits = new Map<string, number[]>();

/** Public admission enquiry form (no login). Basic bot and flood protection. */
export async function submitEnquiryAction(_: unknown, fd: FormData): Promise<{ ok?: string; error?: string } | null> {
  if (String(fd.get("website") ?? "")) return { ok: "Thank you!" }; // honeypot
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 5) return { error: "Too many enquiries from this device. Please call the school office." };
  hits.set(ip, [...recent, now]);

  const parentName = String(fd.get("parentName") ?? "").trim();
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  if (parentName.length < 2) return { error: "Please enter the parent's name." };
  if (phone.length !== 10) return { error: "Please enter a valid 10-digit mobile number." };
  const src = String(fd.get("src") ?? "").trim().slice(0, 60);
  await ingestLead({
    parentName,
    phone,
    childName: String(fd.get("childName") ?? "").trim() || null,
    classApplying: String(fd.get("classApplying") ?? "").trim() || null,
    area: String(fd.get("area") ?? "").trim() || null,
    city: String(fd.get("city") ?? "").trim() || null,
    state: String(fd.get("state") ?? "").trim() || null,
    transportNeeded: fd.get("transport") === "yes" ? true : fd.get("transport") === "no" ? false : null,
    notes: String(fd.get("message") ?? "").trim().slice(0, 1000) || null,
    source: /qr|gate|walk/i.test(src) ? "WALK_IN" : "WEBSITE",
    campaignName: src ? `Enquiry link · ${src}` : "Enquiry link",
    utmSource: src || null,
  });
  return { ok: "Thank you! Our admission team will call you shortly." };
}
