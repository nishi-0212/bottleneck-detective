import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Download, FileSpreadsheet, Play, Upload, X } from "lucide-react";
import FlowCanvas from "./FlowCanvas";
import ProcessFlow from "./ProcessFlow";
import ColumnMapper, { mappingValid } from "./ColumnMapper";
import { EASE, Logo, ThemeToggle } from "./ui";
import { FIELDS, inspectFile, templateCsv } from "../lib/csv";

const fade = (i = 0) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, ease: EASE, delay: 0.08 * i } });
const reveal = { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.7, ease: EASE } };

const STEPS = [
  { n: "1", tone: "blue", t: "Export a log", s: "From your CRM, task tool or helpdesk: one row per step a case went through, with start and end times." },
  { n: "2", tone: "yellow", t: "Upload the CSV", s: "We guess which column is which. You just confirm. Nothing is stored." },
  { n: "3", tone: "rose", t: "Read the verdict", s: "The slowest step, the proof, what to change, who owns it, and what it would save." },
];

export default function Landing({ mode, setMode, onSample, onAnalyze, notice }) {
  const [file, setFile] = useState(null);
  const [info, setInfo] = useState(null);
  const [mapping, setMapping] = useState({});
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  const uploadRef = useRef(null);

  const pick = useCallback(async (f) => {
    setErr(""); setInfo(null); setFile(null);
    if (!f) return;
    try {
      const i = await inspectFile(f);
      setFile(f); setInfo(i); setMapping(i.mapping);
    } catch (e) {
      setErr(e.message || "Couldn't read that file.");
    }
  }, []);

  const clear = () => { setFile(null); setInfo(null); setErr(""); setMapping({}); if (input.current) input.current.value = ""; };
  const toUpload = () => uploadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const downloadTemplate = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(templateCsv());
    a.download = "bottleneck-log-template.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="landing">
      <header className="nav">
        <Logo />
        <nav>
          <a href="#how">How it works</a>
          <a href="#start">Upload</a>
        </nav>
        <div className="nav-r">
          <ThemeToggle mode={mode} setMode={setMode} />
          <button className="btn btn-sm" onClick={onSample}>Try sample</button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-canvas"><FlowCanvas /></div>
        <div className="hero-copy">
          <motion.span className="eyebrow" {...fade(0)}><i /> For ops-heavy teams that feel slow but can't say why</motion.span>
          <motion.h1 {...fade(1)}>
            Your business isn't slow.<br />
            <span className="hl">One step is.</span>
          </motion.h1>
          <motion.p className="lede" {...fade(2)}>
            Upload a log of who did what, and when. We rebuild the workflow, find the step where work sits and waits, and tell you what to change, who should change it, and what it's worth.
          </motion.p>
          <motion.div className="cta" {...fade(3)}>
            <button className="btn btn-primary btn-lg" onClick={onSample}><Play size={15} /> Try sample data <span className="kbd">no upload</span></button>
            <button className="btn btn-lg" onClick={toUpload}><Upload size={15} /> Use my own CSV</button>
          </motion.div>
          <motion.p className="fine" {...fade(4)}>Takes about a minute. The sample is a 6-person agency whose proposals take forever to get approved.</motion.p>
        </div>
      </section>

      {notice && <div className="notice" role="status">{notice}</div>}

      <section className="section" id="how">
        <motion.div className="section-head" {...reveal}>
          <span className="kicker">Start here</span>
          <h2>Three steps. No setup, no login.</h2>
        </motion.div>
        <div className="steps3">
          {STEPS.map((s, i) => (
            <motion.div key={s.n} className="step3" {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }}>
              <span className={`step3-n c-${s.tone}`}>{s.n}</span>
              <h3>{s.t}</h3>
              <p>{s.s}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="section">
        <motion.div className="section-head" {...reveal}>
          <span className="kicker">Under the hood</span>
          <h2>What happens after you hit go</h2>
          <p>Four checks run side by side on your log, then the biggest delay is ranked on top, with the evidence.</p>
        </motion.div>
        <motion.div {...reveal}><ProcessFlow /></motion.div>
      </section>

      <section className="section" id="start" ref={uploadRef}>
        <motion.div className="section-head" {...reveal}>
          <span className="kicker">Your data</span>
          <h2>Upload your CSV</h2>
          <p>One row per step a case went through. These columns are needed:</p>
        </motion.div>

        <motion.div className="upload" {...reveal}>
          <div className="cols">
            {FIELDS.map((f) => (
              <div key={f.key} className={`colchip ${f.req ? "req" : ""}`}>
                <b>{f.label}</b><span>{f.hint}</span>
              </div>
            ))}
          </div>

          {!info ? (
            <div
              className={`drop ${drag ? "drag" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <FileSpreadsheet size={22} />
              <p><b>Drop your CSV here</b> or</p>
              <button className="btn btn-primary" onClick={() => input.current?.click()}>Choose a file</button>
              <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={(e) => pick(e.target.files?.[0])} />
              <small>Excel? Save it as CSV first (File → Save As → CSV).</small>
            </div>
          ) : (
            <div className="picked">
              <div className="picked-head">
                <span><FileSpreadsheet size={15} /> <b>{file.name}</b> <em>{(file.size / 1024).toFixed(0)} KB</em></span>
                <button className="icon-btn" onClick={clear} aria-label="Remove file"><X size={15} /></button>
              </div>
              <ColumnMapper info={info} mapping={mapping} setMapping={setMapping} />
              <div className="picked-foot">
                <button className="btn btn-primary btn-lg" disabled={!mappingValid(mapping)} onClick={() => onAnalyze(file, mapping)}>
                  Run the investigation <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}
          {err && <p className="err" role="alert">{err}</p>}
          <div className="upload-foot">
            <button className="link" onClick={downloadTemplate}><Download size={13} /> Download a template</button>
            <span>·</span>
            <button className="link" onClick={onSample}>or just look at the sample</button>
          </div>
        </motion.div>
      </section>

      <footer className="foot">
        <Logo />
        <span>Your file is analysed in memory and never saved.</span>
      </footer>
    </div>
  );
}
