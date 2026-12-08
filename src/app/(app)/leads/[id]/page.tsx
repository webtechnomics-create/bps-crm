import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getSetting } from "@/lib/settings";
import { APPROVAL_LABEL, CALL_OUTCOME_LABEL, ROLE_LABEL, SOURCE_LABEL, STATUS_ORDER, STATUS_LABEL } from "@/lib/constants";
import { SourceBadge, StatusBadge, CardHeader } from "@/components/ui";
import { Avatar, Icon } from "@/components/shell";
import { WhatsAppPanel } from "@/components/whatsapp";
import { fmtDate, fmtDateTime, timeAgo } from "@/lib/utils";
import { LeadForm } from "../lead-form";
import { updateLeadAction, deleteLeadAction } from "@/app/actions/leads";
import { CallPanel, StatusPanel, NotePanel, FollowUpPanel, AssignPanel, FollowUpDone, PriorityPanel, VisitPanel } from "./panels";
import { ApprovalButtons, ResendApproval } from "../../approvals/approval-buttons";

const ACT: Record<string, { icon: string; tone: string }> = {
  CALL: { icon: "phone", tone: "bg-emerald-50 text-emerald-600" },
  STATUS_CHANGE: { icon: "arrowRight", tone: "bg-violet-50 text-violet-600" },
  NOTE: { icon: "list", tone: "bg-slate-100 text-slate-600" },
  ASSIGNMENT: { icon: "users", tone: "bg-sky-50 text-sky-600" },
  FOLLOW_UP: { icon: "clock", tone: "bg-amber-50 text-amber-600" },
  SYSTEM: { icon: "inbox", tone: "bg-brand-50 text-brand-600" },
  WHATSAPP: { icon: "whatsapp", tone: "bg-green-50 text-green-700" },
  APPROVAL: { icon: "check", tone: "bg-emerald-50 text-emerald-700" },
  VISIT: { icon: "calendar", tone: "bg-orange-50 text-orange-600" },
};

export default async function LeadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dup?: string; edit?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const u = await requireUser();
  const lead = await prisma.lead.findFirst({
    where: { id, deletedAt: null },
    include: {
      assignedTo: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
      activities: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, role: true } } } },
      followUps: { orderBy: { dueAt: "asc" }, where: { done: false }, include: { user: { select: { name: true } } } },
      conversionEvents: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
  if (!lead) notFound();
  if (!can(u.role, "lead:view_all") && lead.assignedToId !== u.id) notFound();
  const canEdit = can(u.role, "lead:edit");
  const canApprove = can(u.role, "lead:approve");
  const [users, general, approver] = await Promise.all([
    can(u.role, "lead:assign")
      ? prisma.user.findMany({ where: { active: true, role: { in: ["COUNSELOR", "ADMIN", "SUPER_ADMIN", "PRINCIPAL"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } })
      : Promise.resolve([]),
    getSetting("general"),
    lead.approvedById ? prisma.user.findUnique({ where: { id: lead.approvedById }, select: { name: true } }) : Promise.resolve(null),
  ]);

  const vars = {
    parent: lead.parentName.split(" ")[0],
    child: lead.childName ?? "your child",
    class: lead.classApplying ?? "the new session",
    school: general.schoolName,
    counselor: lead.assignedTo?.name ?? u.name,
    visit: lead.visitAt ? fmtDateTime(lead.visitAt) : "the booked date",
  };
  const stageIdx = lead.status === "LOST" ? -1 : STATUS_ORDER.indexOf(lead.status);
  const stages = STATUS_ORDER.filter((s) => s !== "LOST");

  const info: [string, React.ReactNode][] = [
    ["Mobile", <span key="p" className="select-all font-semibold tabular-nums">{lead.phone}</span>],
    ["Alt. mobile", lead.altPhone],
    ["Email", lead.email],
    ["Child", lead.childName],
    ["Class", lead.classApplying],
    ["Current school", lead.currentSchool],
    ["City", lead.city],
    ["State", lead.state],
    ["Area / village", lead.area],
    ["School bus", lead.transportNeeded == null ? null : lead.transportNeeded ? "Needed" : "Not needed"],
    ["Sibling in school", lead.siblingInSchool ? "Yes" : "No"],
    ["Session", lead.session],
    ["Enquiry received", fmtDateTime(lead.createdAt)],
    ["Added by", lead.createdBy?.name ?? "Automatic"],
    ["Calls made", lead.callAttempts],
    ["First call", lead.firstContactedAt ? `${fmtDateTime(lead.firstContactedAt)}` : null],
    ["Lost reason", lead.lostReason],
  ];
  const attribution: [string, string | null][] = [
    ["Source", SOURCE_LABEL[lead.source]],
    ["Campaign", lead.campaignName],
    ["Ad set", lead.adsetName],
    ["Ad", lead.adName],
    ["Lead form", lead.formName],
    ["UTM", [lead.utmSource, lead.utmMedium].filter(Boolean).join(" / ") || null],
    ["GCLID", lead.gclid],
  ];

  return (
    <div className="space-y-5">
      <Link href="/leads" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-700">
        ← All leads
      </Link>
      {sp.dup && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This mobile number was already in the CRM, so no new lead was created. The new enquiry is added to this lead&apos;s history.
        </div>
      )}

      {/* Header */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-start gap-4 p-5">
          <Avatar name={lead.parentName} size="h-14 w-14 text-base" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{lead.parentName}</h1>
            <p className="text-sm text-slate-500">
              {lead.childName ? `Parent of ${lead.childName}` : "Parent"} · {lead.classApplying ?? "Class not set"} · {[lead.city, lead.state].filter(Boolean).join(", ") || lead.area || "Location not set"}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <StatusBadge status={lead.status} />
              <SourceBadge source={lead.source} />
              {lead.priority && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${lead.priority === "HOT" ? "bg-rose-50 text-rose-700 ring-rose-200" : lead.priority === "WARM" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-sky-50 text-sky-700 ring-sky-200"}`}>
                  {lead.priority === "HOT" ? "🔥 Hot" : lead.priority === "WARM" ? "Warm" : "Cold"}
                </span>
              )}
              {lead.duplicateCount > 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Enquired {lead.duplicateCount + 1} times</span>}
              <span className="text-slate-500">· Assigned to {lead.assignedTo?.name ?? "nobody"}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`tel:+91${lead.phone}`} className="btn-primary">
              <Icon name="phone" className="h-4 w-4" /> Call
            </a>
            <a href="#whatsapp" className="btn bg-[#1faa53] text-white hover:bg-[#178a43]">
              WhatsApp
            </a>
            {canEdit && (
              <Link href={sp.edit ? `/leads/${id}` : `/leads/${id}?edit=1`} className="btn-secondary">
                {sp.edit ? "Close edit" : "Edit details"}
              </Link>
            )}
            {can(u.role, "lead:delete") && (
              <form action={deleteLeadAction.bind(null, id)}>
                <button className="btn-ghost text-rose-600">Delete</button>
              </form>
            )}
          </div>
        </div>
        {/* Stage tracker */}
        <div className="overflow-x-auto border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <ol className="flex min-w-[720px] items-center gap-1">
            {stages.map((s, i) => {
              const done = stageIdx >= i;
              return (
                <li key={s} className="flex flex-1 items-center gap-1">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done ? (s === "ADMISSION_CONFIRMED" ? "bg-emerald-500 text-white" : "bg-brand-600 text-white") : "bg-white text-slate-400 ring-1 ring-slate-200"}`}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span className={`truncate text-[11px] font-medium ${done ? "text-slate-800" : "text-slate-400"}`}>{STATUS_LABEL[s]}</span>
                  {i < stages.length - 1 && <span className={`mx-1 h-px flex-1 ${stageIdx > i ? "bg-brand-400" : "bg-slate-200"}`} />}
                </li>
              );
            })}
          </ol>
          {lead.status === "LOST" && <p className="mt-2 text-xs font-medium text-rose-600">Marked as lost{lead.lostReason ? `: ${lead.lostReason}` : ""}</p>}
        </div>
      </div>

      {/* Principal sign-off */}
      {lead.status === "ADMISSION_CONFIRMED" && lead.approvalStatus !== "NONE" && (
        <div
          className={`card flex flex-wrap items-center gap-4 p-5 ${lead.approvalStatus === "APPROVED" ? "border-emerald-200 bg-emerald-50/50" : lead.approvalStatus === "REJECTED" ? "border-amber-200 bg-amber-50/60" : "border-brand-200 bg-brand-50/50"}`}
        >
          <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${lead.approvalStatus === "APPROVED" ? "bg-emerald-100 text-emerald-700" : "bg-white text-brand-700"}`}>
            <Icon name="check" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-slate-900">{APPROVAL_LABEL[lead.approvalStatus]}</div>
            <div className="text-sm text-slate-600">
              {lead.approvalStatus === "APPROVED" && `Signed by ${approver?.name ?? "Principal"} on ${fmtDateTime(lead.approvedAt)}`}
              {lead.approvalStatus === "PENDING" && `Sent ${lead.approvalRequestedAt ? timeAgo(lead.approvalRequestedAt) : ""}. The Principal will approve it from the Approvals page.`}
              {lead.approvalStatus === "REJECTED" && `Returned by ${approver?.name ?? "Principal"} on ${fmtDate(lead.approvedAt)}`}
              {lead.approvalNote && <span className="block italic">“{lead.approvalNote}”</span>}
            </div>
          </div>
          {lead.approvalStatus === "PENDING" && canApprove && (
            <div className="w-full sm:w-72">
              <ApprovalButtons leadId={lead.id} compact />
            </div>
          )}
          {lead.approvalStatus === "REJECTED" && canEdit && (
            <div className="w-full sm:w-60">
              <ResendApproval leadId={lead.id} />
            </div>
          )}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          {sp.edit && canEdit ? (
            <div className="card p-5">
              <LeadForm action={updateLeadAction.bind(null, id)} lead={lead} submitLabel="Save changes" />
            </div>
          ) : (
            canEdit && (
              <div className="card">
                <CardHeader title="Log a call" subtitle="Record what happened, update the stage and set the next call-back in one go." />
                <div className="px-5 pb-5">
                  <CallPanel leadId={id} status={lead.status} />
                </div>
              </div>
            )
          )}

          <div className="card" id="whatsapp">
            <CardHeader title="WhatsApp" subtitle="Pick a message, edit if needed, then open WhatsApp. It is saved in the history." />
            <div className="px-5 pb-5">
              <WhatsAppPanel leadId={id} phone={lead.phone} templates={general.whatsappTemplates} vars={vars} canLog={canEdit} />
            </div>
          </div>

          <div className="card">
            <CardHeader title="History" subtitle={`${lead.activities.length} entries · newest first`} />
            {canEdit && (
              <div className="border-t border-slate-100 px-5 py-3">
                <NotePanel leadId={id} />
              </div>
            )}
            <ol className="relative border-t border-slate-100 px-5 py-2">
              {lead.activities.map((a, i) => {
                const m = ACT[a.type] ?? ACT.SYSTEM;
                return (
                  <li key={a.id} className="relative flex gap-3 py-3">
                    {i < lead.activities.length - 1 && <span className="absolute left-[15px] top-11 bottom-0 w-px bg-slate-200" />}
                    <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${m.tone}`}>
                      <Icon name={m.icon} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-slate-800">
                        {a.type === "CALL" && <b className="font-semibold">{a.callOutcome ? CALL_OUTCOME_LABEL[a.callOutcome] : "Call"}</b>}
                        {a.type === "CALL" && a.content && " · "}
                        <span className="whitespace-pre-wrap">{a.content}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {a.user ? `${a.user.name} (${ROLE_LABEL[a.user.role]})` : "System"} · {fmtDateTime(a.createdAt)}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          {canEdit && (
            <div className="card p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Stage & priority</h3>
              <StatusPanel leadId={id} status={lead.status} lostReason={lead.lostReason} />
              <div className="mt-4">
                <div className="label">How keen is the family?</div>
                <PriorityPanel leadId={id} value={lead.priority} />
              </div>
            </div>
          )}
          {can(u.role, "lead:assign") && (
            <div className="card p-5">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Assigned teacher</h3>
              <AssignPanel leadId={id} current={lead.assignedToId} users={users} />
            </div>
          )}
          <div className="card p-5">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Campus visit</h3>
            {lead.visitAt ? (
              <div className="mb-3 rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
                Booked for <b>{fmtDateTime(lead.visitAt)}</b>
              </div>
            ) : (
              <p className="mb-3 text-sm text-slate-400">No visit booked.</p>
            )}
            {canEdit && <VisitPanel leadId={id} />}
          </div>
          <div className="card p-5">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Follow-ups</h3>
            {lead.followUps.length === 0 && <p className="text-sm text-slate-400">None scheduled.</p>}
            <ul className="mb-3 space-y-2">
              {lead.followUps.map((f) => (
                <li key={f.id} className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-sm ${f.dueAt < new Date() ? "border-rose-200 bg-rose-50" : "border-slate-200"}`}>
                  <div>
                    <div className="font-medium">{fmtDateTime(f.dueAt)}</div>
                    {f.note && <div className="text-xs text-slate-500">{f.note}</div>}
                    <div className="text-xs text-slate-400">{f.user?.name}</div>
                  </div>
                  {canEdit && <FollowUpDone id={f.id} />}
                </li>
              ))}
            </ul>
            {canEdit && <FollowUpPanel leadId={id} />}
          </div>
          <div className="card p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Family details</h3>
            <dl className="space-y-2 text-sm">
              {info.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="text-right font-medium text-slate-800">{v ?? <span className="font-normal text-slate-300">—</span>}</dd>
                </div>
              ))}
            </dl>
            {lead.notes && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{lead.notes}</p>}
          </div>
          <div className="card p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Where this lead came from</h3>
            <dl className="space-y-2 text-sm">
              {attribution.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="shrink-0 text-slate-500">{k}</dt>
                  <dd className="truncate text-right text-slate-800" title={v ?? ""}>
                    {v ?? <span className="text-slate-300">—</span>}
                  </dd>
                </div>
              ))}
            </dl>
            {lead.conversionEvents.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-2">
                <div className="mb-1 text-xs font-medium text-slate-500">Reported back to Meta</div>
                {lead.conversionEvents.map((e) => (
                  <div key={e.id} className="flex justify-between text-xs">
                    <span>{e.eventName}</span>
                    <span className={e.status === "SENT" ? "text-emerald-600" : e.status === "FAILED" ? "text-rose-600" : "text-slate-400"}>
                      {e.status} · {fmtDate(e.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
