import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo, ThemeToggle } from "./ui";
import Overview from "./views/Overview";
import Stages from "./views/Stages";
import Suspects from "./views/Suspects";
import Lab from "./views/Lab";
import Fixes from "./views/Fixes";
import Proof from "./views/Proof";

const STEPS = [
  { id: "verdict", label: "Verdict", hint: "The short answer", View: Overview },
  { id: "where", label: "Where time goes", hint: "Step by step", View: Stages },
  { id: "why", label: "Why it happens", hint: "Symptoms vs causes", View: Suspects },
  { id: "whatif", label: "What if we fix it?", hint: "Play with the numbers", View: Lab },
  { id: "fixes", label: "What to change", hint: "Actions + owners", View: Fixes },
  { id: "proof", label: "Did it work?", hint: "Before vs after", View: Proof },
];

export default function Report({ report, mode, setMode, onNew }) {
  const [step, setStep] = useState("verdict");
  const idx = STEPS.findIndex((s) => s.id === step);
  const cur = STEPS[idx];
  const go = (id) => {
    setStep(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const nav = useMemo(() => ({
    prev: STEPS[idx - 1] && { id: STEPS[idx - 1].id, label: STEPS[idx - 1].label },
    next: STEPS[idx + 1] && { id: STEPS[idx + 1].id, label: STEPS[idx + 1].label },
    go,
  }), [idx]);
  const View = cur.View;

  return (
    <div className="report">
      <header className="rbar">
        <button className="btn btn-sm btn-ghost" onClick={onNew}><ArrowLeft size={14} /> New investigation</button>
        <Logo />
        <div className="rbar-r">
          {report.meta.demo && <span className="tag tag-yellow"><i className="tg-dot" />Sample data</span>}
          <ThemeToggle mode={mode} setMode={setMode} />
        </div>
      </header>

      <div className="rbody">
        <aside className="side" aria-label="Report steps">
          <p className="side-t">Read in order</p>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <button className={`side-item ${s.id === step ? "on" : ""} ${i < idx ? "seen" : ""}`} onClick={() => go(s.id)} aria-current={s.id === step ? "step" : undefined}>
                  <span className="side-n">{i + 1}</span>
                  <span><b>{s.label}</b><em>{s.hint}</em></span>
                </button>
              </li>
            ))}
          </ol>
          <div className="side-meta">
            <span>{report.overall.cases.toLocaleString()} cases</span>
            <span>{report.meta.rows.toLocaleString()} rows</span>
            <span>{report.meta.first} → {report.meta.last}</span>
          </div>
        </aside>

        <nav className="tabs" aria-label="Report steps">
          {STEPS.map((s, i) => (
            <button key={s.id} className={s.id === step ? "on" : ""} onClick={() => go(s.id)}><i>{i + 1}</i>{s.label}</button>
          ))}
        </nav>

        <main className="main" key={step}>
          <View report={report} nav={nav} />
        </main>
      </div>
    </div>
  );
}
