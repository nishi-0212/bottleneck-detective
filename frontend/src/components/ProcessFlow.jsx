import { motion } from "framer-motion";

// "How an investigation flows": one input, four checks in parallel, one ranking, one report.
const SRC = { x: 20, y: 168, w: 220, h: 64, tone: "lav", t: "Your log", s: "A CSV of who did what, when" };
const MID = [
  { y: 36, tone: "blue", t: "Rebuild each case's path", s: "Stitch rows into real workflows" },
  { y: 124, tone: "rose", t: "Time every wait", s: "Gap between one step and the next" },
  { y: 212, tone: "yellow", t: "Spot rework & handoffs", s: "Work sent back or passed around" },
  { y: 300, tone: "pink", t: "Check who is busy", s: "Is the team maxed out or idle?" },
];
const MX = 310, MW = 270, MH = 64;
const MERGE = { x: 670, y: 168, w: 230, h: 64, tone: "lav", t: "Rank the suspects", s: "Biggest delay wins, with proof" };
const OUT = { x: 930, y: 168, w: 170, h: 64, tone: "blue", t: "Verdict + fixes", s: "Plain-English report" };

const curve = (x1, y1, x2, y2) => `M${x1},${y1} C${x1 + 55},${y1} ${x2 - 55},${y2} ${x2},${y2}`;

function Node({ x, y, w, h, tone, t, s, delay = 0 }) {
  return (
    <motion.g initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.6, delay }}>
      <rect x={x} y={y} width={w} height={h} rx="5" className={`pf-node pf-${tone}`} />
      <circle cx={x + 18} cy={y + h / 2} r="5" className={`pf-dot pf-dot-${tone}`} />
      <text x={x + 34} y={y + h / 2 - 3} className="pf-t">{t}</text>
      <text x={x + 34} y={y + h / 2 + 15} className="pf-s">{s}</text>
    </motion.g>
  );
}

export default function ProcessFlow() {
  const sy = SRC.y + SRC.h / 2, gy = MERGE.y + MERGE.h / 2;
  return (
    <div className="pf-window">
      <div className="pf-bar"><i /><i /><i /><span>How an investigation flows</span></div>
      <div className="pf-body">
        <svg viewBox="0 0 1110 400" className="pf-svg" role="img" aria-label="Your CSV goes through four parallel checks, then a ranking, then a report">
          {[["INPUT", SRC.x], ["4 CHECKS, RUN IN PARALLEL", MX], ["RANKING", MERGE.x], ["OUTPUT", OUT.x]].map(([l, x]) => (
            <text key={l} x={x} y="18" className="pf-col">{l}</text>
          ))}
          {MID.map((m, i) => {
            const d1 = curve(SRC.x + SRC.w, sy, MX, m.y + MH / 2);
            const d2 = curve(MX + MW, m.y + MH / 2, MERGE.x, gy);
            return (
              <g key={i}>
                <path d={d1} className={`pf-edge pf-edge-${m.tone}`} />
                <path d={d2} className={`pf-edge pf-edge-${m.tone}`} />
                {[d1, d2].map((d, k) => (
                  <circle key={k} r="3" className={`pf-bead pf-bead-${m.tone}`}>
                    <animateMotion dur={`${3.4 + i * 0.35}s`} begin={`${-(i * 0.9 + k * 1.3)}s`} repeatCount="indefinite" path={d} />
                  </circle>
                ))}
              </g>
            );
          })}
          <path d={`M${MERGE.x + MERGE.w},${gy} L${OUT.x},${gy}`} className="pf-edge pf-edge-lav" />
          <circle r="3" className="pf-bead pf-bead-lav">
            <animateMotion dur="1.8s" repeatCount="indefinite" path={`M${MERGE.x + MERGE.w},${gy} L${OUT.x},${gy}`} />
          </circle>
          <Node {...SRC} />
          {MID.map((m, i) => <Node key={i} x={MX} w={MW} h={MH} {...m} delay={0.1 + i * 0.08} />)}
          <Node {...MERGE} delay={0.5} />
          <Node {...OUT} delay={0.6} />
        </svg>
        <ol className="pf-list">
          <li><b>Your log</b><span>A CSV of who did what, when</span></li>
          <li><b>Four checks</b><span>Rebuild each path, time every wait, spot rework, check who is busy</span></li>
          <li><b>Rank the suspects</b><span>Biggest delay wins, with proof</span></li>
          <li><b>Verdict + fixes</b><span>A plain-English report</span></li>
        </ol>
      </div>
    </div>
  );
}
