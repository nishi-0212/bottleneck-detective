import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Info, Monitor, Moon, Search, Sun } from "lucide-react";
import { ROLE, days, pct } from "../lib/fmt";

export const EASE = [0.16, 1, 0.3, 1];

export function Logo() {
  return (
    <div className="logo">
      <span className="logo-mark"><Search size={14} strokeWidth={2.6} /></span>
      <b>Bottleneck Detective</b>
    </div>
  );
}

export function CountUp({ value, decimals = 0, prefix = "", suffix = "", duration = 1.1 }) {
  const fmt = (v) => `${prefix}${Number(v).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  const [txt, setTxt] = useState(fmt(0));
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setTxt(fmt(value)); return; }
    let raf, from = null, start = null;
    const tick = (t) => {
      if (start === null) start = t;
      const k = Math.min(1, (t - start) / (duration * 1000));
      const e = 1 - Math.pow(1 - k, 4);
      setTxt(fmt(value * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line
  }, [value, decimals, prefix, suffix]);
  return <span className="num">{txt}</span>;
}

export function Tag({ tone = "neutral", dot = false, children }) {
  return (
    <span className={`tag tag-${tone}`}>
      {dot && <i className="tg-dot" />}
      {children}
    </span>
  );
}

export function RoleTag({ role }) {
  const r = ROLE[role] || ROLE.healthy;
  return <Tag tone={r.tone} dot>{r.label}</Tag>;
}

// small "?" that explains a term in plain words
export function Help({ text }) {
  return (
    <span className="help" tabIndex={0} aria-label={text}>
      <Info size={13} />
      <span className="help-pop" role="tooltip">{text}</span>
    </span>
  );
}

export function Meter({ value }) {
  return (
    <span className="meter" role="img" aria-label={`${Math.round(value * 100)} percent`}>
      <motion.i initial={{ width: 0 }} animate={{ width: `${value * 100}%` }} transition={{ duration: 1.2, ease: EASE, delay: 0.3 }} />
    </span>
  );
}

export function ThemeToggle({ mode, setMode }) {
  const opts = [["light", Sun], ["system", Monitor], ["dark", Moon]];
  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Theme">
      {opts.map(([k, Icon]) => (
        <button key={k} role="radio" aria-checked={mode === k} title={`${k[0].toUpperCase()}${k.slice(1)} theme`} onClick={() => setMode(k)} className={mode === k ? "on" : ""}>
          {mode === k && <motion.span layoutId="theme-pill" className="theme-pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <Icon size={14} />
        </button>
      ))}
    </div>
  );
}

export function StepNav({ prev, next, go }) {
  return (
    <div className="stepnav">
      {prev ? <button className="btn" onClick={() => go(prev.id)}><ArrowLeft size={14} /> {prev.label}</button> : <span />}
      {next && <button className="btn btn-primary" onClick={() => go(next.id)}>Next: {next.label} <ArrowRight size={14} /></button>}
    </div>
  );
}

// ---------------------------------------------------------------- stage detail
export function StageDetail({ stage }) {
  if (!stage) return null;
  const items = [
    ["Average wait", days(stage.avg_wait_d), stage.avg_wait_d > 1, "How long a case sits before this step starts."],
    ["Longest 10% of waits", days(stage.p90_wait_d), false, "The slowest one in ten cases waited at least this long."],
    ["Average work time", days(stage.avg_work_d), false, "How long the step itself takes once someone starts."],
    ["Times through this step", `${stage.visits}×`, stage.visits > 1.2, "Above 1× means work comes back for another round."],
    ["Team busy", pct(stage.utilization), false, "Share of the time people here are actively working. Low busy + long wait = work isn't being picked up."],
    ["Sent back", pct(stage.sends_back_rate), stage.sends_back_rate > 0.15, "Share of this step's reviews that ended with work returned."],
    ["Handed to someone else", pct(stage.handoff_rate), false, "Share of arrivals that changed owner on the way in."],
    ["Share of all delay", pct(stage.delay_share), stage.delay_share > 0.3, "How much of all waiting in your process happens here."],
  ];
  return (
    <motion.div className="detail" key={stage.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
      <div className="detail-head">
        <h4>{stage.name}</h4>
        <RoleTag role={stage.role} />
      </div>
      <div className="detail-grid">
        {items.map(([k, v, hot, tip]) => (
          <div key={k} className={`metric ${hot ? "hot" : ""}`}>
            <span>{k}<Help text={tip} /></span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {(stage.owners?.length > 0 || stage.batching) && (
        <div className="detail-foot">
          {stage.owners?.length > 0 && <span>Handled by {stage.owners.map((o) => `${o.name} (${o.events})`).join(", ")}</span>}
          {stage.batching && <span className="hl-text">Starts bunch up on {stage.batch_days.join(" & ")} around {stage.batch_hour || "the same hour"}</span>}
        </div>
      )}
    </motion.div>
  );
}

// ---------------------------------------------------------------- weekly chart
function smooth(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function WeeklyChart({ data, bottleneck }) {
  const rows = data.length > 6 ? data.slice(1, -1) : data;
  const W = 720, H = 240, L = 34, R = 22, T = 14, B = 28;
  const maxY = Math.max(...rows.map((r) => Math.max(r.arrivals, r.completed)), 1) * 1.15;
  const maxW = Math.max(...rows.map((r) => r.bottleneck_wait), 0.1) * 1.1;
  const x = (i) => L + (i * (W - L - R)) / Math.max(1, rows.length - 1);
  const y = (v) => H - B - (v / maxY) * (H - B - T);
  const arr = useMemo(() => rows.map((r, i) => [x(i), y(r.arrivals)]), [data]);
  const comp = useMemo(() => rows.map((r, i) => [x(i), y(r.completed)]), [data]);
  const bw = Math.min(22, (W - L - R) / rows.length - 8);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weekly new cases, finished cases and wait at the bottleneck">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={T + t * (H - B - T)} y2={T + t * (H - B - T)} className="grid" />
            <text x={L - 8} y={T + t * (H - B - T) + 4} textAnchor="end" className="axis">{Math.round(maxY * (1 - t))}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const h = (r.bottleneck_wait / maxW) * 64;
          return (
            <motion.rect key={r.week} x={x(i) - bw / 2} width={bw} rx="1.5" className="wk-bar"
              initial={{ height: 0, y: H - B }} animate={{ height: h, y: H - B - h }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.2 + i * 0.03 }} />
          );
        })}
        <motion.path d={smooth(arr)} className="ln ln-a" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: EASE }} />
        <motion.path d={smooth(comp)} className="ln ln-b" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: EASE, delay: 0.12 }} />
        {rows.map((r, i) => (i % Math.ceil(rows.length / 8) === 0 ? <text key={r.week} x={x(i)} y={H - 8} textAnchor="middle" className="axis">{r.week}</text> : null))}
      </svg>
      <div className="legend">
        <span><i className="sw sw-line-a" /> New cases per week</span>
        <span><i className="sw sw-line-b" /> Finished per week</span>
        <span><i className="sw sw-rose" /> Average wait before {bottleneck}</span>
      </div>
    </div>
  );
}
