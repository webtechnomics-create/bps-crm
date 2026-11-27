"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decideApprovalAction, resendApprovalAction } from "@/app/actions/approvals";

export function ApprovalButtons({ leadId, compact = false }: { leadId: string; compact?: boolean }) {
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const go = (d: "APPROVED" | "REJECTED") =>
    start(async () => {
      const r = await decideApprovalAction(leadId, d, note);
      setMsg(r);
      if (r?.ok) router.refresh();
    });
  return (
    <div className={compact ? "space-y-2" : "flex w-full flex-col gap-2 lg:w-64"}>
      <input
        className="input"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (needed when returning)"
        aria-label="Approval note"
      />
      <div className="flex gap-2">
        <button className="btn flex-1 bg-emerald-600 text-white hover:bg-emerald-700" disabled={pending} onClick={() => go("APPROVED")}>
          ✓ Approve & sign
        </button>
        <button className="btn-secondary" disabled={pending} onClick={() => go("REJECTED")}>
          Return
        </button>
      </div>
      {msg && <p className={`text-xs ${msg.error ? "text-rose-600" : "text-emerald-600"}`}>{msg.error ?? msg.ok}</p>}
    </div>
  );
}

export function ResendApproval({ leadId }: { leadId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      className="btn-secondary w-full"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await resendApprovalAction(leadId);
          router.refresh();
        })
      }
    >
      Send again to Principal
    </button>
  );
}
