import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { RolePill, StageDetail, WeeklyChart } from "../ui";
import { days, pct } from "../../lib/fmt";

const EASE = [0.16, 1, 0.3, 1];
const SORTS = [
  ["order", "Workflow order"],
  ["delay", "Most delay"],
  ["util", "Least busy"],
];

export default function Ledger({ report }) {
  const [sort, setSort] = useState("order");
  const [open, setOpen] = useState(report.overall.bottleneck);
  const rows = useMemo(() => {
    const a = [...report.stages];
    if (sort === "delay") a.sort((x, y) => y.delay_share - x.delay_share);
    if (sort === "util") a.sort((x, y) => x.utilization - y.utilization);
    return a;
  }, [report, sort]);
  const maxV = Math.max(...report.stages.map((s) => Math.max(s.avg_wait_d, s.avg_work_d)), 0.1);
  const evidence = (name) => report.causes.filter((c) => c.stage === name);

  return (
    <div className="view">
      <header className="view-head">
        <h2>Stage ledger</h2>
        <p>Where each case waits, where it works, and who's actually busy. Sort it however you like; the pink bar tells the truth.</p>
      </header>

      <div className="seg">
        {SORTS.map(([k, l]) => (
          <button key={k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>
            {sort === k && <motion.span layoutId="seg-pill" className="seg-pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span>{l}</span>
          </button>
        ))}
      </div>

      <div className="ledger card">
        <div className="ledger-head">
          <span>Stage</span><span>Waiting vs working</span><span>Worst 10%</span><span>Busy</span><span>Loops</span><span />
        </div>
        {rows.map((s, i) => (
          <motion.div layout key={s.name} className={`lrow ${s.role}`} transition={{ layout: { duration: 0.5, ease: EASE } }}>
            <button className="lrow-main" onClick={() => setOpen(open === s.name ? null : s.name)} aria-expanded={open === s.name}>
              <span className="lname"><i className={`sdot sdot-${s.role}`} />{s.name}</span>
              <span className="lbars">
                <span className="bar-track"><motion.i className="b-wait" initial={{ width: 0 }} animate={{ width: `${(s.avg_wait_d / maxV) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 + i * 0.05 }} /><em>{days(s.avg_wait_d)}</em></span>
                <span className="bar-track"><motion.i className="b-work" initial={{ width: 0 }} animate={{ width: `${(s.avg_work_d / maxV) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.05 }} /><em>{days(s.avg_work_d)}</em></span>
              </span>
              <span className="lnum">{days(s.p90_wait_d)}</span>
              <span className="lnum lnum-x">{pct(s.utilization)}</span>
              <span className="lnum lnum-x">{pct(Math.max(s.rework_rate, s.sends_back_rate))}</span>
              <span className="lend"><RolePill role={s.role} /><ChevronRight size={15} className={`chev ${open === s.name ? "open" : ""}`} /></span>
            </button>
            <AnimatePresence initial={false}>
              {open === s.name && (
                <motion.div className="lrow-open" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}>
                  <div className="lrow-pad">
                    <StageDetail stage={s} />
                    {evidence(s.name).map((c) => (
                      <div className="ev" key={c.id}>
                        <b>{c.title}</b>
                        <ul>{c.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h3>Pulse check, week by week</h3>
            <p>If cases keep arriving but finishing stays flat, the queue is eating the difference.</p>
          </div>
        </div>
        <WeeklyChart data={report.weekly} bottleneck={report.overall.bottleneck} />
      </section>
    </div>
  );
}
