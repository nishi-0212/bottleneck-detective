import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Loader2, Upload } from "lucide-react";
import { analyzeFile, compare } from "../../lib/api";
import { demo } from "../../lib/demo";
import { inspectFile } from "../../lib/csv";
import { EASE, Help, StepNav, Tag } from "../ui";

const fmtV = (v, u) => (u === "d" ? `${v.toFixed(1)}d` : u === "%" ? `${v.toFixed(1)}%` : u === "/wk" ? `${v.toFixed(1)}/wk` : v.toFixed(1));

function Result({ c }) {
  const max = Math.max(...c.stage_waits.map((s) => Math.max(s.before, s.after)), 0.1);
  return (
    <>
      <section className={`verdict-box ${c.worked ? "ok" : "meh"}`}>
        <b>{c.worked ? `It worked. Cases finish ${c.lead_drop_pct}% faster.` : "No clear improvement yet."}</b>
        <span>
          {c.worked ? `That's about ${c.days_saved} days saved per case. ` : ""}
          {c.moved ? `The bottleneck moved from ${c.old_bottleneck} to ${c.new_bottleneck}, which is what a fixed bottleneck looks like. Now go after that one.` : c.worked ? `${c.old_bottleneck} is still the slowest step, but it's far less painful.` : `${c.old_bottleneck} is still where work waits.`}
        </span>
      </section>

      <section className="card">
        <div className="card-h"><h3>Before vs after</h3></div>
        <div className="cmp">
          {c.metrics.map((m) => (
            <div key={m.label} className="cmp-row">
              <span>{m.label}</span>
              <span className="cmp-v"><s>{fmtV(m.before, m.unit)}</s><ArrowRight size={12} /><b>{fmtV(m.after, m.unit)}</b></span>
              <span className={`delta ${m.better ? "good" : "bad"}`}>{m.delta_pct > 0 ? "+" : ""}{m.delta_pct}%</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-h"><h3>Waiting before each step</h3><p>Average days a case waits before the step starts.</p></div>
        <div className="sw-rows">
          {c.stage_waits.map((s, i) => (
            <div key={s.name} className="sw-row">
              <span>{s.name}</span>
              <span className="sw-bars">
                <motion.i className="was" initial={{ width: 0 }} animate={{ width: `${(s.before / max) * 100}%` }} transition={{ duration: 0.8, ease: EASE, delay: i * 0.05 }} />
                <motion.i className="now" initial={{ width: 0 }} animate={{ width: `${(s.after / max) * 100}%` }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 + i * 0.05 }} />
              </span>
              <b>{s.before.toFixed(1)}d → {s.after.toFixed(1)}d</b>
            </div>
          ))}
        </div>
        <div className="legend"><span><i className="sw sw-grey" /> Before</span><span><i className="sw sw-blue" /> After</span></div>
      </section>
    </>
  );
}

export default function Proof({ report, nav }) {
  const isDemo = !!report.meta.demo;
  const [cmp, setCmp] = useState(isDemo ? demo.compare : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef(null);

  const run = async (file) => {
    if (!file) return;
    setErr(""); setBusy(true);
    try {
      let mapping = report.meta.mapping;
      if (mapping) {
        const i = await inspectFile(file);
        const ok = Object.values(mapping).every((h) => i.headers.includes(h));
        if (!ok) mapping = i.mapping;
      }
      const after = await analyzeFile(file, mapping);
      setCmp(await compare(report, after));
    } catch (e) {
      setErr(e.message || "Couldn't compare those files.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      <p className="step-k">6 of 6 · Did it work?</p>
      <h1 className="h1">Fix it, then check the numbers</h1>
      {!cmp && (
        <p className="lede lede-l">Come back a few weeks after the change, export the same log again, and upload it here. We'll line it up against this one.</p>
      )}
      {isDemo && cmp && <p className="lede lede-l">Here's the sample company a few weeks after applying the fixes: a delegate approver and daily review windows.</p>}

      {!cmp && (
        <section className="card upload-after">
          <Upload size={20} />
          <h3>Upload the "after" log</h3>
          <p>Same columns as before. Newer dates.</p>
          <button className="btn btn-primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <><Loader2 size={14} className="spin" /> Comparing…</> : "Choose the new CSV"}
          </button>
          <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={(e) => run(e.target.files?.[0])} />
          {err && <p className="err" role="alert">{err}</p>}
        </section>
      )}

      {cmp && <Result c={cmp} />}
      {cmp && !isDemo && (
        <button className="link" onClick={() => setCmp(null)}>Compare a different file</button>
      )}
      <StepNav {...nav} />
    </>
  );
}
