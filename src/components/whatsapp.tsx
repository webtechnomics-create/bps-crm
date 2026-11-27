"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { logWhatsAppAction } from "@/app/actions/whatsapp";

type Tpl = { name: string; text: string };

export function fillTemplate(text: string, v: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
}

/** Pick a ready message, edit it, and open WhatsApp (app or web) with the parent's number and the text filled in. */
export function WhatsAppPanel({ leadId, phone, templates, vars, canLog }: { leadId: string; phone: string; templates: Tpl[]; vars: Record<string, string>; canLog: boolean }) {
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState(() => fillTemplate(templates[0]?.text ?? "", vars));
  const [sent, setSent] = useState(false);
  const router = useRouter();
  const url = useMemo(() => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`, [phone, text]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {templates.map((t, i) => (
          <button
            key={t.name}
            type="button"
            onClick={() => {
              setIdx(i);
              setText(fillTemplate(t.text, vars));
              setSent(false);
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${i === idx ? "bg-emerald-50 text-emerald-800 ring-emerald-300" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
          >
            {t.name}
          </button>
        ))}
      </div>
      <textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label="WhatsApp message" />
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          onClick={async () => {
            setSent(true);
            if (canLog) {
              await logWhatsAppAction(leadId, templates[idx]?.name ?? "Custom", text);
              router.refresh();
            }
          }}
          className="btn bg-[#1faa53] text-white hover:bg-[#178a43]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2m0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2m4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3" />
          </svg>
          Open WhatsApp
        </a>
        {sent && <span className="text-xs text-emerald-700">Saved in history. Press send inside WhatsApp.</span>}
      </div>
    </div>
  );
}
