import { useState } from "react";
import { motion } from "framer-motion";
import { days } from "../lib/fmt";

const EASE = [0.16, 1, 0.3, 1];
const wrap = (name) => {
  if (name.length <= 13) return [name];
  const words = name.split(" ");
  let best = 1, diff = 1e9;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (d < diff) { diff = d; best = i; }
  }
  return words.length === 1 ? [name] : [words.slice(0, best).join(" "), words.slice(best).join(" ")];
};

export default function FlowMap({ stages, edges = [], selected, onSelect, interactive = true }) {
  const [hover, setHover] = useState(null);
  const n = stages.length;
  const W = 1000, H = 372, padX = 72;
  const step = n > 1 ? (W - padX * 2) / (n - 1) : 0;
  const boxW = Math.min(122, step - 14), boxH = 50, boxY = 262;
  const xs = stages.map((_, i) => padX + i * step);
  const idx = Object.fromEntries(stages.map((s, i) => [s.name, i]));
  const maxV = Math.max(...stages.map((s) => Math.max(s.avg_wait_d, s.avg_work_d)), 0.1);
  const barMax = 150, bw = Math.min(22, boxW / 3.2), baseY = boxY - 14;
  const hBar = (v) => (v <= 0 ? 0 : Math.max(4, (v / maxV) * barMax));
  const forward = edges.filter((e) => !e.back && idx[e.to] === idx[e.from] + 1);
  const backs = edges.filter((e) => e.back && e.count >= 5).sort((a, b) => b.count - a.count).slice(0, 2);
  const maxCount = Math.max(...edges.map((e) => e.count), 1);
  const hovered = hover != null ? stages[hover] : null;

  return (
    <div className="flowmap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Flow map of every stage with wait and work time">
        {selected != null && idx[selected] != null && (
          <rect x={xs[idx[selected]] - step / 2 + 4} y={10} width={step - 8} height={H - 20} rx="14" className="col-hl" />
        )}

        {forward.map((e, k) => {
          const i = idx[e.from], j = idx[e.to];
          const x1 = xs[i] + boxW / 2, x2 = xs[j] - boxW / 2, y = boxY + boxH / 2;
          const hot = stages[j].role === "bottleneck";
          const dots = hot ? 5 : 2;
          const dur = Math.min(7, 1.3 + stages[j].avg_wait_d * (hot ? 0.75 : 1.2));
          return (
            <g key={`${e.from}-${e.to}`}>
              <line x1={x1} x2={x2} y1={y} y2={y} className={`edge ${hot ? "edge-hot" : ""}`} strokeWidth={1.5 + 2.5 * (e.count / maxCount)} />
              {Array.from({ length: dots }).map((_, d) => (
                <circle key={d} r={hot ? 3.2 : 2.6} className={hot ? "dot-hot" : "dot"}>
                  <animateMotion dur={`${dur}s`} begin={`${-(d * dur) / dots}s`} repeatCount="indefinite" path={`M${x1},${y} L${x2 - (hot ? 4 : 0)},${y}`} />
                </circle>
              ))}
            </g>
          );
        })}

        {backs.map((e, k) => {
          const i = idx[e.from], j = idx[e.to];
          const x1 = xs[i], x2 = xs[j], y = boxY + boxH;
          const mid = (x1 + x2) / 2;
          return (
            <g key={`b-${k}`}>
              <motion.path d={`M${x1},${y} Q${mid},${y + 78} ${x2},${y}`} className="edge-back" fill="none"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: EASE, delay: 0.6 }} />
              <text x={mid} y={y + 52} textAnchor="middle" className="back-label">{e.count} sent back</text>
            </g>
          );
        })}

        {stages.map((s, i) => {
          const x = xs[i];
          const hw = hBar(s.avg_wait_d), hk = hBar(s.avg_work_d);
          const hot = s.role === "bottleneck";
          const sel = selected === s.name;
          const top = baseY - Math.max(hw, hk);
          const lines = wrap(s.name);
          return (
            <g key={s.name} className={`node ${interactive ? "node-i" : ""} ${hot ? "node-hot" : ""}`}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              onClick={() => interactive && onSelect && onSelect(s.name)} tabIndex={interactive ? 0 : -1}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && interactive && onSelect && onSelect(s.name)}>
              <rect x={x - step / 2} y={0} width={step} height={H} fill="transparent" />
              <g className={hot ? "bar-glow" : ""}>
                <motion.rect x={x - bw - 2} width={bw} rx="5" className="bar-wait"
                  initial={{ height: 0, y: baseY }} animate={{ height: hw, y: baseY - hw }}
                  transition={{ duration: 1, ease: EASE, delay: 0.25 + i * 0.07 }} />
                <motion.rect x={x + 2} width={bw} rx="5" className="bar-work"
                  initial={{ height: 0, y: baseY }} animate={{ height: hk, y: baseY - hk }}
                  transition={{ duration: 1, ease: EASE, delay: 0.35 + i * 0.07 }} />
              </g>
              <motion.text x={x - bw / 2 - 2} y={baseY - hw - 7} textAnchor="middle" className={`bar-val ${hot ? "bar-val-hot" : ""}`}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 + i * 0.07 }}>
                {s.avg_wait_d >= 0.05 ? days(s.avg_wait_d) : ""}
              </motion.text>
              <motion.text x={x + bw / 2 + 2} y={baseY - hk - 7} textAnchor="middle" className="bar-val bar-val-work"
                initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 1 + i * 0.07 }}>
                {s.avg_work_d >= 0.25 ? days(s.avg_work_d) : ""}
              </motion.text>
              {s.role !== "healthy" && (
                <motion.g initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 + i * 0.05 }}>
                  <rect x={x - 38} y={Math.max(4, top - 36)} width="76" height="18" rx="9" className={`tag tag-${s.role}`} />
                  <text x={x} y={Math.max(4, top - 36) + 12.5} textAnchor="middle" className={`tag-txt tag-txt-${s.role}`}>
                    {s.role === "bottleneck" ? "BOTTLENECK" : s.role === "suspect" ? "SUSPECT" : "UNDER-USED"}
                  </text>
                </motion.g>
              )}
              <rect x={x - boxW / 2} y={boxY} width={boxW} height={boxH} rx="11" className={`box ${sel ? "box-sel" : ""} ${hot ? "box-hot" : ""}`} />
              {lines.map((ln, k) => (
                <text key={k} x={x} y={boxY + boxH / 2 + (lines.length === 1 ? 4 : k === 0 ? -3 : 11)} textAnchor="middle" className="box-txt">{ln}</text>
              ))}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="tip" style={{ left: `${(xs[hover] / W) * 100}%` }}>
          <b>{hovered.name}</b>
          <span>waits <em>{days(hovered.avg_wait_d)}</em> · works {days(hovered.avg_work_d)}</span>
          <span>team busy {Math.round(hovered.utilization * 100)}%</span>
        </div>
      )}
      <div className="legend map-legend">
        <span><i style={{ background: "var(--c-rose-ink)" }} /> Waiting in line</span>
        <span><i style={{ background: "var(--c-blue-ink)" }} /> Actually being worked on</span>
        <span><i className="dash" /> Sent back for another round</span>
      </div>
    </div>
  );
}
