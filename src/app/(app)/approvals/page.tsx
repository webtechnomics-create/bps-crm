import Link from "next/link";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { PageHeader, Empty, SourceBadge, CardHeader } from "@/components/ui";
import { Avatar } from "@/components/shell";
import { fmtDateTime, timeAgo } from "@/lib/utils";
import { ApprovalButtons } from "./approval-buttons";

export default async function ApprovalsPage() {
  await requirePermission("lead:approve");
  const [pending, recent] = await Promise.all([
    prisma.lead.findMany({
      where: { deletedAt: null, status: "ADMISSION_CONFIRMED", approvalStatus: "PENDING" },
      orderBy: { approvalRequestedAt: "asc" },
      include: {
        assignedTo: { select: { name: true } },
        activities: { orderBy: { createdAt: "desc" }, take: 3, include: { user: { select: { name: true } } } },
      },
    }),
    prisma.lead.findMany({
      where: { deletedAt: null, approvalStatus: { in: ["APPROVED", "REJECTED"] } },
      orderBy: { approvedAt: "desc" },
      take: 15,
      include: { assignedTo: { select: { name: true } } },
    }),
  ]);
  const approverIds = [...new Set(recent.map((r) => r.approvedById).filter(Boolean))] as string[];
  const approvers = Object.fromEntries((await prisma.user.findMany({ where: { id: { in: approverIds } }, select: { id: true, name: true } })).map((x) => [x.id, x.name]));

  return (
    <div className="space-y-6">
      <PageHeader title="Admission approvals" subtitle="Every admission the team confirms waits here for the Principal's sign-off." />

      <div className="card">
        <CardHeader title={`Waiting for sign-off (${pending.length})`} subtitle="Oldest first. Approving signs the admission with your name and time." />
        {pending.length === 0 ? (
          <Empty>Nothing waiting. All confirmed admissions are signed.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {pending.map((l) => (
              <li key={l.id} className="grid gap-4 px-5 py-4 lg:grid-cols-[1fr_1fr_auto]">
                <div className="flex min-w-0 gap-3">
                  <Avatar name={l.parentName} />
                  <div className="min-w-0">
                    <Link href={`/leads/${l.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
                      {l.parentName}
                    </Link>
                    <div className="text-sm text-slate-600">
                      {l.childName ?? "Child"} · <b>{l.classApplying ?? "Class not set"}</b>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <SourceBadge source={l.source} />
                      <span>Counselor: {l.assignedTo?.name ?? "—"}</span>
                      <span>· {l.callAttempts} calls</span>
                      {l.area && <span>· {l.area}</span>}
                    </div>
                  </div>
                </div>
                <div className="min-w-0 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <div className="mb-1 font-semibold text-slate-500">Recent history</div>
                  {l.activities.map((a) => (
                    <div key={a.id} className="truncate">
                      {a.content} <span className="text-slate-400">· {a.user?.name ?? "System"}</span>
                    </div>
                  ))}
                  <div className="mt-1 text-slate-400">Sent for approval {l.approvalRequestedAt ? timeAgo(l.approvalRequestedAt) : ""}</div>
                </div>
                <ApprovalButtons leadId={l.id} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <CardHeader title="Recently signed" subtitle="Last 15 decisions" />
        {recent.length === 0 ? (
          <Empty>No decisions yet.</Empty>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="min-w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Student</th>
                  <th className="th">Class</th>
                  <th className="th">Decision</th>
                  <th className="th">Signed by</th>
                  <th className="th">When</th>
                  <th className="th">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((l) => (
                  <tr key={l.id}>
                    <td className="td">
                      <Link href={`/leads/${l.id}`} className="font-medium text-brand-700 hover:underline">
                        {l.childName ?? l.parentName}
                      </Link>
                      <div className="text-xs text-slate-500">{l.parentName}</div>
                    </td>
                    <td className="td">{l.classApplying ?? "—"}</td>
                    <td className="td">
                      {l.approvalStatus === "APPROVED" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">✓ Approved</span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">Returned</span>
                      )}
                    </td>
                    <td className="td">{approvers[l.approvedById ?? ""] ?? "—"}</td>
                    <td className="td whitespace-nowrap text-xs text-slate-500">{fmtDateTime(l.approvedAt)}</td>
                    <td className="td max-w-xs truncate text-sm text-slate-600">{l.approvalNote ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
