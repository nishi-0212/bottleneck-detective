// Reads just the header + a few rows of a CSV in the browser, and guesses which column is which.
export const FIELDS = [
  { key: "case_id", label: "Case ID", hint: "Deal, ticket or order number", req: true },
  { key: "stage", label: "Step name", hint: "e.g. Proposal, Approval, Delivery", req: true },
  { key: "start", label: "Started at", hint: "When this step began", req: true },
  { key: "end", label: "Ended at", hint: "When this step finished", req: true },
  { key: "owner", label: "Owner", hint: "Person or team (optional)" },
  { key: "value", label: "Value", hint: "Deal amount (optional, enables revenue numbers)" },
  { key: "rework", label: "Rework flag", hint: "yes/no if the step was a redo (optional)" },
];

const EXACT = {
  case_id: ["case_id", "case", "caseid", "id", "deal_id", "ticket_id", "order_id", "project_id", "lead_id", "job_id"],
  stage: ["stage", "activity", "step", "status", "task", "phase"],
  start: ["start", "start_time", "started_at", "start_date", "entered_at", "begin", "begin_time"],
  end: ["end", "end_time", "ended_at", "end_date", "exited_at", "completed_at", "finish", "finished_at"],
  owner: ["owner", "assignee", "resource", "user", "team", "handler", "person"],
  value: ["value", "amount", "deal_value", "revenue", "price"],
  rework: ["rework", "is_rework", "reopened", "returned"],
};
const FUZZY = {
  case_id: ["case", "deal", "ticket", "order", "job", "lead", "project", "id"],
  stage: ["stage", "step", "status", "phase", "activity", "task"],
  start: ["start", "enter", "begin", "open"],
  end: ["end", "finish", "complet", "exit", "close", "left"],
  owner: ["owner", "assign", "rep", "user", "team", "handler", "person", "agent"],
  value: ["value", "amount", "price", "revenue", "size"],
  rework: ["rework", "reopen", "return"],
};
const norm = (c) => c.trim().toLowerCase().replace(/[\s-]+/g, "_");

export function parseLine(line, d) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (ch === d && !q) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

export async function inspectFile(file) {
  if (/\.xlsx?$/i.test(file.name)) {
    throw new Error("That's an Excel file. Open it and use File > Save As > CSV, then upload the .csv.");
  }
  const text = (await file.slice(0, 300000).text()).replace(/^﻿/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 7);
  if (lines.length < 2) throw new Error("That file looks empty. It needs a header row and at least a few rows of data.");
  const first = lines[0];
  const delim = [",", ";", "\t", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const headers = parseLine(first, delim);
  const rows = lines.slice(1).map((l) => parseLine(l, delim));
  const mapping = {};
  const used = new Set();
  for (const f of FIELDS) {
    let pick = headers.find((h) => !used.has(h) && EXACT[f.key].includes(norm(h)));
    if (!pick) pick = headers.find((h) => !used.has(h) && FUZZY[f.key].some((k) => norm(h).includes(k)));
    if (pick) { mapping[f.key] = pick; used.add(pick); }
  }
  return { headers, rows, mapping };
}

export function templateCsv() {
  const rows = [
    "case_id,stage,start,end,owner,value",
    "D-1001,Lead Intake,2026-07-01 09:00,2026-07-01 09:30,Aarav,9000",
    "D-1001,Proposal Draft,2026-07-01 11:00,2026-07-01 17:00,Isha,9000",
    "D-1001,Proposal Approval,2026-07-07 11:00,2026-07-07 11:15,Mr. Sharma,9000",
    "D-1001,Delivery,2026-07-08 09:00,2026-07-14 17:00,Team A,9000",
    "D-1002,Lead Intake,2026-07-02 10:00,2026-07-02 10:20,Aarav,15000",
    "D-1002,Proposal Draft,2026-07-02 12:00,2026-07-02 18:00,Rohan,15000",
  ];
  return new Blob([rows.join("\n")], { type: "text/csv" });
}
