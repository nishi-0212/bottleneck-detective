// What-if model. Runs in the browser so sliders respond instantly.
// Inputs come from report.model (per-stage visits, wait per visit, work per visit).
export function simulate(model, { stage, waitCut, reworkCut, cold }) {
  const w = waitCut / 100;
  const rc = reworkCut / 100;
  const rows = model.stages.map((s) => {
    const sel = s.name === stage;
    const visits = sel ? 1 + Math.max(0, s.visits - 1) * (1 - rc) : s.visits;
    const wait = sel ? s.wait_event * (1 - w) : s.wait_event;
    return {
      name: s.name,
      base_delay: s.visits * s.wait_event,
      delay: visits * wait,
      base_total: s.visits * (s.wait_event + s.work_event),
      total: visits * (wait + s.work_event),
    };
  });
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const base = sum("base_total");
  const lead = sum("total");
  const saved = base - lead;
  const next = [...rows].sort((a, b) => b.delay - a.delay)[0];
  const queueBase = model.completions_per_day * sum("base_delay");
  const queueNew = model.completions_per_day * sum("delay");
  return {
    rows,
    base,
    lead,
    saved,
    savedPct: base ? saved / base : 0,
    next,
    waitBefore: sum("base_delay"),
    waitAfter: sum("delay"),
    cashPulled: (queueBase - queueNew) * model.avg_value,
    casesFreed: queueBase - queueNew,
    extraPerMonth:
      model.throughput_per_week * 4.33 * model.avg_value * Math.min(0.5, (saved * cold) / 100),
  };
}
