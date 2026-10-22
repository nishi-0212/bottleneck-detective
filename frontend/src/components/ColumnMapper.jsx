import { AlertCircle, Check } from "lucide-react";
import { FIELDS } from "../lib/csv";

// Shows what we found in the file and lets the user fix the guess. Required fields must be filled.
export default function ColumnMapper({ info, mapping, setMapping }) {
  const missing = FIELDS.filter((f) => f.req && !mapping[f.key]);
  const dupes = Object.values(mapping).filter(Boolean).filter((v, i, a) => a.indexOf(v) !== i);
  return (
    <div className="mapper">
      <div className="mapper-top">
        {missing.length === 0 && dupes.length === 0 ? (
          <p className="ok"><Check size={14} /> We matched your columns. Quick check below, then run it.</p>
        ) : (
          <p className="warn"><AlertCircle size={14} /> {missing.length ? `Pick a column for: ${missing.map((m) => m.label).join(", ")}.` : "One column is used twice. Give each field its own column."}</p>
        )}
      </div>
      <div className="mapper-grid">
        {FIELDS.map((f) => {
          const bad = (f.req && !mapping[f.key]) || (mapping[f.key] && dupes.includes(mapping[f.key]));
          return (
            <label key={f.key} className={`mfield ${bad ? "bad" : ""}`}>
              <span className="mlabel">{f.label}{f.req ? <em>required</em> : <em className="opt">optional</em>}</span>
              <select value={mapping[f.key] || ""} onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value || undefined })}>
                <option value="">{f.req ? "Choose a column…" : "None"}</option>
                {info.headers.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
              <span className="mhint">{f.hint}</span>
            </label>
          );
        })}
      </div>
      <div className="mapper-preview" aria-label="First rows of your file">
        <table>
          <thead><tr>{info.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {info.rows.slice(0, 3).map((r, i) => <tr key={i}>{info.headers.map((_, j) => <td key={j}>{r[j]}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function mappingValid(mapping) {
  const need = FIELDS.filter((f) => f.req).every((f) => mapping[f.key]);
  const vals = Object.values(mapping).filter(Boolean);
  return need && new Set(vals).size === vals.length;
}
