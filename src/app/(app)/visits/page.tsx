import Link from "next/link";
import { prisma } from "@/lib/db";
import { leadScope, requireUser } from "@/lib/auth";
import { PageHeader, Empty, StatusBadge, CardHeader } from "@/components/ui";
import { Avatar } from "@/components/shell";
import { fmtDateTime, startOfTodayIST } from "@/lib/utils";
import { VisitButtons } from "./visit-buttons";

export default async function VisitsPage() {
  const u = await requireUser();
  const today = startOfTodayIST();
  const tomorrow = new Date(today.getTime() + 86400_000);
  const rows = await prisma.lead.findMany({
    where: { deletedAt: null, ...leadScope(u), visitAt: { not: null }, status: { in: ["NEW", "CONTACTED", "INTERESTED", "VISIT_SCHEDULED"] } },
    orderBy: { visitAt: "asc" },
    include: { assignedTo: { select: { name: true } } },
  });
  const groups = [
    { title: "Missed / not updated", sub: "Visit time has passed. Mark whether the family came.", items: rows.filter((r) => r.visitAt! < today), tone: "text-rose-600" },
    { title: "Today", sub: "Families expected on campus today", items: rows.filter((r) => r.visitAt! >= today && r.visitAt! < tomorrow), tone: "text-brand-700" },
    { title: "Upcoming", sub: "Booked for later dates", items: rows.filter((r) => r.visitAt! >= tomorrow), tone: "text-slate-800" },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Campus visits" subtitle="Book visits from a lead's page. After the visit, mark whether the family came." />
      {groups.map((g) => (
        <div key={g.title} className="card">
          <CardHeader title={`${g.title} (${g.items.length})`} subtitle={g.sub} />
          {g.items.length === 0 ? (
            <Empty>Nothing here.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {g.items.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Avatar name={l.parentName} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/leads/${l.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                      {l.parentName}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {l.childName ?? "Child"} · {l.classApplying ?? "—"} · {l.assignedTo?.name ?? "Unassigned"}
                    </div>
                  </div>
                  <span className={`text-sm font-semibold ${g.tone}`}>{fmtDateTime(l.visitAt)}</span>
                  <StatusBadge status={l.status} />
                  <VisitButtons id={l.id} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
