"use client";
import { useState, useTransition } from "react";
import Papa from "papaparse";
import type { LeadSource } from "@prisma/client";
import { SOURCES, SOURCE_LABEL } from "@/lib/constants";
import { importLeadsAction } from "@/app/actions/import";

const FIELDS: { key: string; label: string; guess: RegExp }[] = [
  { key: "parentName", label: "Parent name *", guess: /parent|father|mother|full.?name|^name$/i },
  { key: "phone", label: "Mobile *", guess: /phone|mobile|contact|whatsapp/i },
  { key: "altPhone", label: "Alternate mobile", guess: /alt|second/i },
  { key: "email", label: "Email", guess: /mail/i },
  { key: "childName", label: "Child name", guess: /child|student|ward/i },
  { key: "classApplying", label: "Class", guess: /class|grade|standard/i },
  { key: "currentSchool", label: "Current school", guess: /school/i },
  { key: "city", label: "City / town", guess: /city|town|district/i },
  { key: "state", label: "State", guess: /^state$|state|province/i },
  { key: "area", label: "Area / village", guess: /area|village|address|location|locality|colony/i },
  { key: "transportNeeded", label: "Transport (yes/no)", guess: /transport|bus/i },
  { key: "source", label: "Source", guess: /source|platform/i },
  { key: "campaignName", label: "Campaign", guess: /campaign.?name|^campaign$/i },
  { key: "adsetName", label: "Ad set (Meta)", guess: /ad.?set.?name/i },
  { key: "adName", label: "Ad name (Meta)", guess: /^ad.?name$/i },
  { key: "formName", label: "Lead form (Meta)", guess: /form.?name/i },
  { key: "externalId", label: "Meta lead ID", guess: /^id$|^lead.?id$/i },
  { key: "status", label: "Status", guess: /status|stage/i },
  { key: "remarks", label: "Remarks / call notes", guess: /remark|comment|feedback|discussion|call note/i },
  { key: "notes", label: "Other notes", guess: /^notes?$|message/i },
  { key: "calls", label: "No. of calls", guess: /no.? ?of calls|calls|attempt/i },
  { key: "lastCall", label: "Last call date", guess: /last.?(call|contact)|called on/i },
  { key: "nextFollowUp", label: "Next follow-up date", guess: /follow|next.?call|call.?back/i },
  { key: "visitDate", label: "Campus visit date", guess: /visit/i },
  { key: "assignedTo", label: "Assigned to (teacher name / email)", guess: /assign|counsel|teacher|owner|handled|staff/i },
  { key: "priority", label: "Priority (hot / warm / cold)", guess: /priority|hot|temperature/i },
  { key: "lostReason", label: "Lost reason", guess: /lost|reason/i },
  { key: "createdAt", label: "Enquiry date", guess: /enquiry.?date|created|^date$|received/i },
];

// Meta lead exports put form questions in columns ending with "?". They must not be mistaken for
// fields like "child" or "school"; only the class question is used, the rest go into the notes.
const isQuestion = (h: string) => h.trim().endsWith("?");
const humanize = (v: string) => v.replace(/_/g, " ").replace(/\?$/, "").replace(/\s+/g, " ").trim();

function guessMap(h: string[]) {
  const m: Record<string, string> = {};
  for (const fl of FIELDS) {
    const pool = fl.key === "classApplying" ? h : h.filter((x) => !isQuestion(x));
    const hit = pool.find((x) => fl.guess.test(x) && !Object.values(m).includes(x));
    if (hit) m[fl.key] = hit;
  }
  return m;
}

/** Finds the heading row (it is not always row 1 in Meta sheets) and turns every other row into an object. */
function toRecords(raw: string[][]) {
  // The heading row is the one whose "phone" heading comes earliest. (Some Meta sheets have a lead row
  // with a copy of the headings pasted after it, so "has a phone heading" alone is not enough.)
  const headingLike = /^[^\d@+:]*\b(phone|mobile|contact)[^\d@+:]*$/i;
  let hi = -1,
    best = Infinity;
  raw.forEach((r, i) => {
    const at = r.findIndex((c) => headingLike.test((c ?? "").trim()));
    if (at >= 0 && at < best && r.some((c) => /name/i.test(c ?? ""))) {
      best = at;
      hi = i;
    }
  });
  if (hi < 0) return { headers: [] as string[], rows: [] as Record<string, string>[] };
  const seen: Record<string, number> = {};
  const headers = raw[hi].map((c) => {
    const k = (c ?? "").trim() || "column";
    seen[k] = (seen[k] ?? 0) + 1;
    return seen[k] > 1 ? `${k} (${seen[k]})` : k;
  });
  const rows = raw
    .filter((r, i) => i !== hi && r.join("").trim() && r.join("|") !== raw[hi].join("|"))
    .map((r) => {
      // A data row with a copy of the headings pasted after it: ignore everything from the copy on.
      const cut = r.findIndex((c, i) => i > 0 && c === raw[hi][0] && r[i + 1] === raw[hi][1]);
      const cells = cut > 0 ? r.slice(0, cut) : r;
      return Object.fromEntries(headers.map((h, i) => [h, (cells[i] ?? "").toString()]));
    });
  return { headers, rows };
}

export function Importer() {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [map, setMap] = useState<Record<string, string>>({});
  const [source, setSource] = useState<LeadSource>("OTHER");
  const [autoAssign, setAutoAssign] = useState(true);
  const [result, setResult] = useState<{ created?: number; duplicates?: number; withStatus?: number; errors?: string[]; error?: string } | null>(null);
  const [pending, start] = useTransition();

  const onFile = (f: File) => {
    setResult(null);
    Papa.parse<string[]>(f, {
      header: false,
      skipEmptyLines: true,
      complete: (res) => {
        const { headers: h, rows: r } = toRecords(res.data);
        setHeaders(h);
        setRows(r);
        setMap(guessMap(h));
      },
    });
  };

  const used = new Set(Object.values(map));
  const questionCols = headers.filter((h) => isQuestion(h) && !used.has(h));
  const mapped = rows.map((r) => {
    const o: Record<string, string> = Object.fromEntries(FIELDS.filter((f) => map[f.key]).map((f) => [f.key, (r[map[f.key]] ?? "").toString().trim()]));
    const extras = questionCols.map((q) => (r[q]?.trim() ? `${humanize(q)}: ${humanize(r[q])}` : "")).filter(Boolean);
    if (extras.length) o.extras = extras.join("\n");
    return o;
  });
  const ready = map.parentName && map.phone && rows.length > 0;

  return (
    <div className="space-y-5">
      <div className="card p-5">
        <label className="label">1. Choose CSV file</label>
        <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} className="text-sm" />
        <p className="mt-2 text-xs text-slate-500">
          Excel: File → Save As → “CSV UTF-8”. Google Sheets / Meta lead sheet: File → Download → CSV (one tab at a time). Meta lead exports are understood as they are.{" "}
          <a
            className="text-brand-700 underline"
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent(
                "Enquiry Date,Parent Name,Mobile,Child Name,Class,City,State,Area,Source,Status,Remarks,No of Calls,Last Call Date,Next Follow-up,Assigned To,Priority\n" +
                  "02/10/2026,Ramesh Sharma,9876543210,Aarav,Class 3,Kishangarh,Rajasthan,Madanganj,Walk-in,Visit done,Liked the campus; father will confirm after Diwali,3,20/10/2026,28/11/2026,Neha Sharma,Hot\n" +
                  "05/10/2026,Sunita Jain,9812345678,Diya,UKG,Ajmer,Rajasthan,Vaishali Nagar,Facebook,Not interested,Fees too high for them,2,12/10/2026,,Rakesh Jain,Cold\n" +
                  "08/10/2026,Mahesh Gupta,9822334455,Kabir,Class 6,Roopangarh,Rajasthan,,Referral,Admission done,Fee paid on 15 Oct,4,15/10/2026,,Neha Sharma,\n",
              )
            }
            download="lead-import-sample.csv"
          >
            Download sample
          </a>
        </p>
      </div>

      {headers.length > 0 && (
        <div className="card p-5">
          <label className="label">2. Match columns ({rows.length} rows found)</label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <span className="text-xs text-slate-600">{f.label}</span>
                <select className="input" value={map[f.key] ?? ""} onChange={(e) => setMap({ ...map, [f.key]: e.target.value })}>
                  <option value="">— skip —</option>
                  {headers.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <span className="text-xs text-slate-600">Source to use when the sheet has none</span>
              <select className="input" value={source} onChange={(e) => setSource(e.target.value as LeadSource)}>
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 pt-5 text-sm">
              <input type="checkbox" checked={autoAssign} onChange={(e) => setAutoAssign(e.target.checked)} />
              Leads without a teacher name: share them out automatically (round robin)
            </label>
          </div>
        </div>
      )}

      {ready && (
        <div className="card overflow-x-auto">
          <div className="border-b border-slate-200 px-4 py-3 text-sm font-medium">3. Preview (first 5 rows)</div>
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                {FIELDS.filter((f) => map[f.key]).map((f) => (
                  <th key={f.key} className="th whitespace-nowrap">
                    {f.label.replace(" *", "")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mapped.slice(0, 5).map((r, i) => (
                <tr key={i}>
                  {FIELDS.filter((f) => map[f.key]).map((f) => (
                    <td key={f.key} className="td max-w-[220px] truncate whitespace-nowrap" title={r[f.key]}>
                      {r[f.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-4">
            <button
              className="btn-primary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setResult(await importLeadsAction(mapped, source, autoAssign));
                })
              }
            >
              {pending ? `Importing ${rows.length} rows…` : `Import ${rows.length} leads`}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className={`card p-5 ${result.error ? "border-rose-200" : "border-emerald-200"}`}>
          {result.error ? (
            <p className="text-rose-700">{result.error}</p>
          ) : (
            <>
              <p className="font-medium text-emerald-700">
                Done: {result.created} leads imported ({result.withStatus ?? 0} with their old status), {result.duplicates} duplicates skipped.
              </p>
              {!!result.errors?.length && (
                <ul className="mt-2 list-inside list-disc text-sm text-rose-600">
                  {result.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
