"use client";
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkMetaAction, connectMetaPageAction, saveGeneralAction, syncMetaNowAction } from "@/app/actions/settings";

type Tpl = { name: string; text: string };

export function GeneralForm({ schoolName, requireApproval, templates }: { schoolName: string; requireApproval: boolean; templates: Tpl[] }) {
  const [state, action, pending] = useActionState(saveGeneralAction, null);
  const [list, setList] = useState<Tpl[]>(templates);
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="schoolName">
            School name (used in WhatsApp messages)
          </label>
          <input id="schoolName" name="schoolName" className="input" defaultValue={schoolName} />
        </div>
        <label className="flex items-start gap-2 pt-6 text-sm">
          <input type="checkbox" name="requireApproval" defaultChecked={requireApproval} className="mt-0.5" />
          <span>
            <b>Principal signs off every admission.</b>
            <span className="block text-xs text-slate-500">When a teacher or admin marks “Admission Confirmed”, it waits in the Principal&apos;s Approvals list.</span>
          </span>
        </label>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">WhatsApp message templates</span>
          <button type="button" className="text-xs font-semibold text-brand-700" onClick={() => setList([...list, { name: "New template", text: "Namaste {parent} ji, " }])}>
            + Add template
          </button>
        </div>
        <p className="mb-3 text-xs text-slate-500">
          Fill-ins: <code>{"{parent}"}</code> <code>{"{child}"}</code> <code>{"{class}"}</code> <code>{"{school}"}</code> <code>{"{counselor}"}</code> <code>{"{visit}"}</code>
        </p>
        <div className="space-y-3">
          {list.map((t, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex gap-2">
                <input name="tplName" className="input" defaultValue={t.name} aria-label="Template name" />
                <button type="button" className="btn-ghost text-rose-600" onClick={() => setList(list.filter((_, j) => j !== i))}>
                  Remove
                </button>
              </div>
              <textarea name="tplText" className="input" rows={3} defaultValue={t.text} aria-label="Template text" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>
          Save
        </button>
        {state?.ok && <span className="text-sm text-emerald-600">{state.ok}</span>}
      </div>
    </form>
  );
}

export function MetaSyncNow() {
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        className="btn-primary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMsg(await syncMetaNowAction());
            router.refresh();
          })
        }
      >
        {pending ? "Syncing…" : "Sync leads from Meta now"}
      </button>
      {msg && <span className={`text-sm ${msg.error ? "text-rose-600" : "text-emerald-600"}`}>{msg.error ?? msg.ok}</span>}
    </div>
  );
}

export function MetaConnectButtons() {
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok?: string; error?: string }>) =>
    start(async () => {
      setMsg(null);
      setMsg(await fn());
    });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary" disabled={pending} onClick={() => run(checkMetaAction)}>
          {pending ? "Checking…" : "Check Facebook connection"}
        </button>
        <button className="btn-primary" disabled={pending} onClick={() => run(connectMetaPageAction)}>
          Connect Facebook Page
        </button>
      </div>
      {msg && <p className={`rounded-lg px-3 py-2 text-sm ${msg.error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{msg.error ?? msg.ok}</p>}
    </div>
  );
}
