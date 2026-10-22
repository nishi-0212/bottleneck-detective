import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowLeft, Check, Loader2, Play } from "lucide-react";
import { EASE, Logo } from "./ui";

const STEPS = [
  ["blue", "Rebuilding each case's path", "Stitching rows into real workflows"],
  ["rose", "Timing every wait", "Gap between one step ending and the next starting"],
  ["yellow", "Spotting rework and handoffs", "Work sent back or passed between people"],
  ["pink", "Checking who is busy", "Maxed out, or sitting idle?"],
  ["lav", "Ranking the suspects", "Biggest delay goes on top, with proof"],
];

export default function Investigating({ label, error, onBack, onSample }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (error) return;
    const t = setInterval(() => setI((v) => Math.min(v + 1, STEPS.length - 1)), 520);
    return () => clearInterval(t);
  }, [error]);

  return (
    <div className="center-screen">
      <div className="invest">
        <Logo />
        {error ? (
          <motion.div className="fail" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
            <span className="fail-ic"><AlertCircle size={18} /></span>
            <h2>That didn't work</h2>
            <p role="alert">{error}</p>
            <div className="cta">
              <button className="btn" onClick={onBack}><ArrowLeft size={14} /> Go back</button>
              <button className="btn btn-primary" onClick={onSample}><Play size={14} /> Try the sample instead</button>
            </div>
          </motion.div>
        ) : (
          <>
            <h2>Investigating <span className="hl">{label}</span></h2>
            <p className="muted">Hang tight, this takes a few seconds.</p>
            <ol className="invest-list">
              {STEPS.map(([tone, t, s], k) => (
                <motion.li key={t} className={k < i ? "done" : k === i ? "now" : ""} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * k, duration: 0.4, ease: EASE }}>
                  <span className={`inv-ic c-${tone}`}>{k < i ? <Check size={13} strokeWidth={3} /> : k === i ? <Loader2 size={13} className="spin" /> : null}</span>
                  <span><b>{t}</b><em>{s}</em></span>
                </motion.li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
