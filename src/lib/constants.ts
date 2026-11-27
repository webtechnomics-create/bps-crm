import type { LeadSource, LeadStatus, Role, CallOutcome, Priority, ApprovalStatus } from "@prisma/client";

export const SCHOOL_NAME = "Birla Public School, Kishangarh";

export const STATUS_ORDER: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "INTERESTED",
  "VISIT_SCHEDULED",
  "VISIT_DONE",
  "FORM_FILLED",
  "INTERACTION_DONE",
  "ADMISSION_CONFIRMED",
  "LOST",
];

export const STATUS_LABEL: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  INTERESTED: "Interested",
  VISIT_SCHEDULED: "Visit Scheduled",
  VISIT_DONE: "Visit Done",
  FORM_FILLED: "Form Filled",
  INTERACTION_DONE: "Interaction / Test Done",
  ADMISSION_CONFIRMED: "Admission Confirmed",
  LOST: "Lost",
};

export const STATUS_COLOR: Record<LeadStatus, string> = {
  NEW: "bg-sky-100 text-sky-800 ring-sky-200",
  CONTACTED: "bg-indigo-100 text-indigo-800 ring-indigo-200",
  INTERESTED: "bg-violet-100 text-violet-800 ring-violet-200",
  VISIT_SCHEDULED: "bg-amber-100 text-amber-800 ring-amber-200",
  VISIT_DONE: "bg-orange-100 text-orange-800 ring-orange-200",
  FORM_FILLED: "bg-teal-100 text-teal-800 ring-teal-200",
  INTERACTION_DONE: "bg-cyan-100 text-cyan-800 ring-cyan-200",
  ADMISSION_CONFIRMED: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  LOST: "bg-rose-100 text-rose-800 ring-rose-200",
};

export const SOURCES: LeadSource[] = [
  "FACEBOOK",
  "INSTAGRAM",
  "GOOGLE_ADS",
  "WEBSITE",
  "WALK_IN",
  "PHONE",
  "REFERRAL",
  "OTHER",
];

export const SOURCE_LABEL: Record<LeadSource, string> = {
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
  GOOGLE_ADS: "Google Ads",
  WEBSITE: "Website",
  WALK_IN: "Walk-in",
  PHONE: "Phone Enquiry",
  REFERRAL: "Referral",
  OTHER: "Other",
};

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  PRINCIPAL: "Principal",
  ADMIN: "Admin",
  COUNSELOR: "Counselor / Teacher",
  VIEWER: "Viewer (Management)",
};

export const CALL_OUTCOME_LABEL: Record<CallOutcome, string> = {
  CONNECTED: "Connected - talked",
  NOT_ANSWERED: "Not answered",
  BUSY: "Busy",
  SWITCHED_OFF: "Switched off / Not reachable",
  WRONG_NUMBER: "Wrong number",
  CALL_BACK_LATER: "Asked to call back later",
};

export const CLASSES = [
  "Pre-Nursery",
  "Nursery",
  "LKG",
  "UKG",
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11 - Science",
  "Class 11 - Commerce",
  "Class 11 - Arts",
  "Class 12",
];

export const LOST_REASONS = [
  "Fees too high",
  "Distance / location",
  "Chose another school",
  "Not reachable",
  "Not interested",
  "Fake / junk lead",
  "Seat not available",
  "Will apply next year",
  "Other",
];

export function currentSession(d = new Date()) {
  // Admissions for the next academic session start around October.
  const y = d.getFullYear();
  const start = d.getMonth() >= 8 ? y + 1 : y;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export const PRIORITY_LABEL: Record<Priority, string> = { HOT: "Hot", WARM: "Warm", COLD: "Cold" };
export const PRIORITY_COLOR: Record<Priority, string> = {
  HOT: "bg-rose-50 text-rose-700 ring-rose-200",
  WARM: "bg-amber-50 text-amber-800 ring-amber-200",
  COLD: "bg-sky-50 text-sky-700 ring-sky-200",
};
export const APPROVAL_LABEL: Record<ApprovalStatus, string> = {
  NONE: "Not sent",
  PENDING: "Waiting for Principal",
  APPROVED: "Approved by Principal",
  REJECTED: "Returned by Principal",
};

/** Turns free text from old registers / Excel ("Visit done", "admission", "not interested") into a pipeline status. */
export function matchStatus(raw?: string | null): { status: LeadStatus; lostReason?: string } | null {
  if (!raw) return null;
  const s = raw.toLowerCase().trim();
  if (!s) return null;
  const exact = STATUS_ORDER.find((k) => k.toLowerCase() === s.replace(/[\s/-]+/g, "_") || STATUS_LABEL[k].toLowerCase() === s);
  if (exact) return { status: exact };
  if (/(admi|confirm|enrol|joined|fee paid|paid)/.test(s)) return { status: "ADMISSION_CONFIRMED" };
  if (/(not interest|lost|reject|other school|another school|no need|junk|fake|wrong|cancel|drop)/.test(s))
    return { status: "LOST", lostReason: /(other|another) school/.test(s) ? "Chose another school" : /(junk|fake|wrong)/.test(s) ? "Fake / junk lead" : /fee/.test(s) ? "Fees too high" : "Not interested" };
  if (/(test|interaction|exam|assessment)/.test(s)) return { status: "INTERACTION_DONE" };
  if (/(form|registr)/.test(s)) return { status: "FORM_FILLED" };
  if (/(visit(ed)? done|visited|came|campus done)/.test(s)) return { status: "VISIT_DONE" };
  if (/(visit|schedul|appointment|will come)/.test(s)) return { status: "VISIT_SCHEDULED" };
  if (/(interest|hot|positive|warm)/.test(s)) return { status: "INTERESTED" };
  if (/(contact|call|spoke|talk|busy|not answer|no answer|follow)/.test(s)) return { status: "CONTACTED" };
  if (/(new|fresh|pending)/.test(s)) return { status: "NEW" };
  return null;
}

export const DEFAULT_WHATSAPP_TEMPLATES = [
  {
    name: "Welcome",
    text: "Namaste {parent} ji, thank you for your admission enquiry for {child} ({class}) at {school}. I am {counselor} from the admission office. When is a good time to talk?",
  },
  {
    name: "Campus visit invite",
    text: "Namaste {parent} ji, we would be happy to show you our campus. You can visit any day between 9 am and 1 pm. Shall I book a visit for {child}? – {counselor}, {school}",
  },
  {
    name: "Visit reminder",
    text: "Namaste {parent} ji, a reminder of your campus visit at {school} on {visit}. Please bring {child} along. See you soon! – {counselor}",
  },
  {
    name: "Follow-up",
    text: "Namaste {parent} ji, just following up on {child}'s admission at {school}. Do you have any questions about fees, transport or the admission process? – {counselor}",
  },
  {
    name: "Documents needed",
    text: "Namaste {parent} ji, for {child}'s admission please keep these ready: birth certificate, previous report card, transfer certificate, Aadhaar of child and parents, and 4 passport photos. – {school}",
  },
];
