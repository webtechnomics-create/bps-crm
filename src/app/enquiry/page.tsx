import type { Metadata } from "next";
import { getSetting } from "@/lib/settings";
import { CLASSES, currentSession } from "@/lib/constants";
import { EnquiryForm } from "./form";
import { INDIAN_STATES } from "@/lib/geo";

export const metadata: Metadata = { title: "Admission Enquiry" };
export const dynamic = "force-dynamic";

export default async function EnquiryPage({ searchParams }: { searchParams: Promise<{ src?: string }> }) {
  const sp = await searchParams;
  const g = await getSetting("general");
  return (
    <main className="min-h-screen bg-gradient-to-br from-brand-800 via-brand-700 to-indigo-600 px-4 py-10">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-sm font-bold text-brand-800 shadow-lg">BPS</div>
          <h1 className="text-2xl font-semibold tracking-tight">{g.schoolName}</h1>
          <p className="mt-1 text-brand-100">Admissions open for session {currentSession()}</p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-2xl">
          <h2 className="text-lg font-semibold">Admission enquiry</h2>
          <p className="mb-5 text-sm text-slate-500">Fill in your details and our admission team will call you.</p>
          <EnquiryForm classes={CLASSES} states={INDIAN_STATES} src={sp.src ?? ""} />
        </div>
        <p className="mt-4 text-center text-xs text-brand-100">Your details are used only to contact you about admission.</p>
      </div>
    </main>
  );
}
