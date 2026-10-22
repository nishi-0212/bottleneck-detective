import { useState } from "react";
import StageFlow from "../StageFlow";
import { StageDetail, StepNav } from "../ui";

export default function Stages({ report, nav }) {
  const [sel, setSel] = useState(report.overall.bottleneck);
  const stage = report.stages.find((s) => s.name === sel);
  return (
    <>
      <p className="step-k">2 of 6 · Where time goes</p>
      <h1 className="h1">Every step, in the order work flows through it</h1>
      <p className="lede lede-l">Each bar is how long a typical case spends at that step. <b className="c-rose-t">Rose</b> is waiting in line, grey is actual work. Long rose bar = that's where it stalls. <b>Click any row</b> for the details.</p>

      <section className="card flush">
        <StageFlow stages={report.stages} edges={report.edges} model={report.model} selected={sel} onSelect={setSel} />
      </section>

      <StageDetail stage={stage} />
      <StepNav {...nav} />
    </>
  );
}
