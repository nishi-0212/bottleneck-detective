import { Fragment } from "react";
import { motion } from "framer-motion";
import { Undo2 } from "lucide-react";
import { EASE, Help, RoleTag } from "./ui";

// One row per step. The bar shows how long a typical case spends there:
// rose = waiting in line, grey = actually being worked on.
export default function StageFlow({ stages, edges = [], model, selected, onSelect }) {
  const m = Object.fromEntries((model?.stages || []).map((s) => [s.name, s]));
  const rows = stages.map((s) => {
    const mm = m[s.name];
    const wait = mm ? mm.visits * mm.wait_event : s.avg_wait_d;
    const work = mm ? mm.visits * mm.work_event : s.avg_work_d;
    return { ...s, wait, work };
  });
  const max = Math.max(...rows.map((r) => r.wait + r.work), 0.1);
  const loops = {};
  edges.filter((e) => e.back && e.count >= 5).forEach((e) => { (loops[e.from] ||= []).push(e); });
  const fmt = (v) => (v < 0.05 ? "–" : `${v.toFixed(1)}d`);

  return (
    <div className="sf" role="list">
      <div className="sf-head">
        <span />
        <span>Step</span>
        <span>Time a typical case spends here</span>
        <span className="r">Waiting<Help text="Total time a typical case sits in line at this step, counting repeat rounds. This is the usual culprit." /></span>
        <span className="r hide-s">Working<Help text="Time the step actually takes once someone starts it." /></span>
        <span className="r hide-s">Busy<Help text="How much of the time the people at this step are actively working (team busy). Low busy + long wait means work isn't being picked up." /></span>
      </div>
      {rows.map((r, i) => (
        <Fragment key={r.name}>
          <button role="listitem" className={`sf-row r-${r.role} ${selected === r.name ? "sel" : ""}`} onClick={() => onSelect && onSelect(r.name)}>
            <span className="sf-rail" style={{ "--d": `${i * 0.45}s` }}><i /></span>
            <span className="sf-name">
              <b>{r.name}</b>
              {r.role !== "healthy" && <RoleTag role={r.role} />}
            </span>
            <span className="sf-bar">
              <span className="sf-track">
                <motion.i className="w" initial={{ width: 0 }} animate={{ width: `${(r.wait / max) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.06 }} />
                <motion.i className="k" initial={{ width: 0 }} animate={{ width: `${(r.work / max) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.25 + i * 0.06 }} />
              </span>
            </span>
            <span className={`sf-n ${r.role === "bottleneck" ? "strong" : ""}`}>{fmt(r.wait)}</span>
            <span className="sf-n m hide-s">{fmt(r.work)}</span>
            <span className="sf-n m hide-s">{Math.round(r.utilization * 100)}%</span>
          </button>
          {(loops[r.name] || []).map((e) => (
            <div className="sf-loop" key={e.to}>
              <span className="sf-rail" />
              <span className="sf-loop-t"><Undo2 size={13} /> {e.count} times, work was sent back from <b>{r.name}</b> to <b>{e.to}</b> for another round</span>
            </div>
          ))}
        </Fragment>
      ))}
      <div className="legend">
        <span><i className="sw sw-rose" /> Waiting in line</span>
        <span><i className="sw sw-grey" /> Being worked on</span>
      </div>
    </div>
  );
}
