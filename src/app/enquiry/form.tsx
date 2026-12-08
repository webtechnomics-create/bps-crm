"use client";
import { useActionState } from "react";
import { submitEnquiryAction } from "@/app/actions/enquiry";

export function EnquiryForm({ classes, states, src }: { classes: string[]; states: string[]; src: string }) {
  const [state, action, pending] = useActionState(submitEnquiryAction, null);
  if (state?.ok)
    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600">✓</div>
        <p className="font-semibold text-slate-800">{state.ok}</p>
      </div>
    );
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="src" value={src} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div>
        <label className="label" htmlFor="parentName">Parent&apos;s name *</label>
        <input id="parentName" name="parentName" className="input h-11" required />
      </div>
      <div>
        <label className="label" htmlFor="phone">Mobile number *</label>
        <input id="phone" name="phone" className="input h-11" inputMode="tel" required placeholder="10-digit mobile" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="childName">Child&apos;s name</label>
          <input id="childName" name="childName" className="input h-11" />
        </div>
        <div>
          <label className="label" htmlFor="classApplying">Admission for class</label>
          <select id="classApplying" name="classApplying" className="input h-11" defaultValue="">
            <option value="">Select</option>
            {classes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="city">City / town *</label>
          <input id="city" name="city" className="input h-11" required placeholder="e.g. Kishangarh" />
        </div>
        <div>
          <label className="label" htmlFor="state">State</label>
          <select id="state" name="state" className="input h-11" defaultValue="Rajasthan">
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="area">Area / colony / village</label>
          <input id="area" name="area" className="input h-11" />
        </div>
        <div>
          <label className="label" htmlFor="transport">School bus needed?</label>
          <select id="transport" name="transport" className="input h-11" defaultValue="">
            <option value="">Not sure</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="message">Anything you&apos;d like to ask?</label>
        <textarea id="message" name="message" className="input" rows={3} />
      </div>
      {state?.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>}
      <button className="btn-primary h-12 w-full text-base" disabled={pending}>
        {pending ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
