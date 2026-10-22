import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { simulate } from "../../lib/sim";
import { days, money } from "../../lib/fmt";
import { CountUp, EASE, Help, StepNav } from "../ui";

function Slider({ label, tip, value, onChange, max = 100, suffix = "%" }) {
  return (
    <label className="slider">
      <span className="slider-t">{label}<Help text={tip} /><b>{value}{suffix}</b></span>
      <input type="range" min="0" max={max} value={value} onChange={(e) => onChange(+e.target.value)} style={{ "--p": `${(value / max) * 100}%` }} />
    </label>
  );
}

export default function Lab({ report, nav }) {
  const [stage, setStage] = useState(report.overall.bottleneck);
  const [waitCut, setWaitCut] = useState(70);
  const [reworkCut, setReworkCut] = useState(0);
  const [cold, setCold] = useState(40);
  const sim = useMemo(() => simulate(report.model, { stage, waitCut, reworkCut, cold }), [report, stage, waitCut, reworkCut, cold]);
  const max = Math.max(...sim.rows.map((r) => r.base_total), 0.1);
  const isDefault = stage === report.overall.bottleneck && waitCut === 70 && reworkCut === 0;

  return (
    <>
      <p className="step-k">4 of 6 · What if we fix it?</p>
      <h1 className="h1">Pick a step. Drag a slider. See what it saves.</h1>
      <p className="lede lede-l">This is a quick estimate, not a promise. It assumes the other steps stay as they are. We pre-set it to the bottleneck.</p>

      <div className="lab">
        <section className="card lab-controls">
          <label className="field">
            <span>1 · Which step do you fix?</span>
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              {report.model.stages.map((s) => <option key={s.name} value={s.name}>{s.name}{s.name === report.overall.bottleneck ? "  (bottleneck)" : ""}</option>)}
            </select>
          </label>
          <Slider label="2 · Cut the waiting by" tip="For example: reviewing daily instead of twice a week, or adding a second person." value={waitCut} onChange={setWaitCut} />
          <Slider label="3 · Cut the redo rounds by" tip="How much of the send-backs you could remove, e.g. with a clearer brief up front." value={reworkCut} onChange={setReworkCut} />
          {report.model.has_value && <Slider label="Extra deals from faster turnaround" tip="Optional guess: the share of the time saved that turns into extra deals closed." value={cold} onChange={setCold} />}
          {!isDefault && <button className="link" onClick={() => { setStage(report.overall.bottleneck); setWaitCut(70); setReworkCut(0); setCold(40); }}>Reset</button>}
        </section>

        <section className="card lab-out">
          <div className="lab-big">
            <span>Time to finish a case</span>
            <div><s>{days(sim.base)}</s><b><CountUp value={sim.lead} decimals={1} suffix="d" duration={0.5} /></b></div>
            <em className={sim.saved > 0.05 ? "good" : ""}>{sim.saved > 0.05 ? `${days(sim.saved)} faster (${Math.round(sim.savedPct * 100)}%)` : "Move a slider to see the effect"}</em>
          </div>

          <div className="lab-rows">
            {sim.rows.map((r) => (
              <div key={r.name} className={`lab-row ${r.name === stage ? "on" : ""}`}>
                <span>{r.name}</span>
                <span className="lab-track">
                  <motion.i className="was" animate={{ width: `${(r.base_total / max) * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
                  <motion.i className="now" animate={{ width: `${(r.total / max) * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
                </span>
                <b>{days(r.total)}</b>
              </div>
            ))}
          </div>

          <div className="lab-foot">
            {report.model.has_value && sim.cashPulled > 0 && <p><b>{money(sim.cashPulled)}</b> of work stops sitting in queues.</p>}
            {report.model.has_value && sim.extraPerMonth > 0 && <p>Roughly <b>{money(sim.extraPerMonth)}/month</b> in extra revenue if some of the faster turnaround converts.</p>}
            {sim.next && sim.saved > 0.05 && (sim.next.name === stage
              ? <p><b>{sim.next.name}</b> is still the slowest step. Push the slider further, or fix its causes (step 3).</p>
              : <p>After this, work will pile up at <b>{sim.next.name}</b>. Fix one thing at a time.</p>)}
          </div>
        </section>
      </div>
      <StepNav {...nav} />
    </>
  );
}
