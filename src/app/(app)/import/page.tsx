import { requirePermission } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { Importer } from "./importer";

export default async function ImportPage() {
  await requirePermission("lead:import");
  return (
    <div className="max-w-5xl">
      <PageHeader title="Import Leads" subtitle="Bring in your old enquiry register with each lead's status, call count, remarks, follow-up date and teacher. Numbers already in the CRM are skipped." />
      <Importer />
    </div>
  );
}
