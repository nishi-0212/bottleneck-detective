import { useState } from "react";
import { Check, User } from "lucide-react";
import { StepNav, Tag } from "../ui";
import { KIND, days } from "../../lib/fmt";

const EFFORT = { S: "Small: this week", M: "Medium: this month", L: "Large: this quarter" };

export default function Fixes({ report, nav }) {
  const [done, setDone] = useState({});
  const toggle = (k) => setDone((d) => ({ ...d, [k]: !d[k] }));
  return (
    <>
      <p className="step-k">5 of 6 · What to change</p>
      <h1 className="h1">{report.fixes.length === 1 ? "One change" : `${report.fixes.length} changes`}, in the order to do them</h1>
      <p className="lede lede-l">Each fix has an owner, a size and a few concrete steps. Tick them off as you go.</p>

      <div className="fixes">
        {report.fixes.map((f, i) => {
          const k = KIND[f.kind];
          const n = f.steps.filter((_, j) => done[`${f.id}-${j}`]).length;
          return (
            <article key={f.id} className={`fix ${i === 0 ? "top" : ""}`}>
              <div className="fix-h">
                <span className="fix-id">{f.id}</span>
                {k && <Tag tone={k.tone} dot>{k.label}</Tag>}
                {i === 0 && <Tag tone="lav">Do this first</Tag>}
              </div>
              <h3>{f.title}</h3>
              <p>{f.detail}</p>
              <ul className="todo">
                {f.steps.map((s, j) => {
                  const key = `${f.id}-${j}`;
                  return (
                    <li key={key}>
                      <button className={`chk ${done[key] ? "on" : ""}`} onClick={() => toggle(key)} role="checkbox" aria-checked={!!done[key]} aria-label={s}>
                        {done[key] && <Check size={12} strokeWidth={3.2} />}
                      </button>
                      <span className={done[key] ? "struck" : ""}>{s}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="fix-f">
                <span><User size={13} /> Owner: <b>{f.owner}</b></span>
                <span>{EFFORT[f.effort] || f.effort}</span>
                <span className="good">Saves about <b>{days(f.impact_days)}</b> per case</span>
                <span className="fix-p">{n}/{f.steps.length} done</span>
              </div>
            </article>
          );
        })}
      </div>
      <StepNav {...nav} />
    </>
  );
}
