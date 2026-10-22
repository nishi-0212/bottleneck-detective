import { useCallback, useEffect, useRef, useState } from "react";
import Landing from "./components/Landing";
import Investigating from "./components/Investigating";
import Report from "./components/Report";
import ErrorBoundary from "./components/ErrorBoundary";
import { useTheme } from "./lib/theme";
import { analyzeFile, narrate } from "./lib/api";
import { demo } from "./lib/demo";

const MIN_MS = 2800; // so the "investigating" screen is readable even when the answer is instant

export default function App() {
  const [mode, setMode] = useTheme();
  const [screen, setScreen] = useState("landing"); // landing | busy | report
  const [report, setReport] = useState(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const run = useRef(0);

  const reset = useCallback(() => {
    run.current++;
    setScreen("landing"); setReport(null); setError("");
    window.scrollTo(0, 0);
  }, []);

  const finish = useCallback((r, id) => {
    if (id !== run.current) return;
    setReport(r); setScreen("report");
    // upgrade the written summary in the background; the report is already usable
    if (!r.meta.demo) {
      narrate(r).then((n) => { if (id === run.current && n?.headline) setReport((cur) => (cur ? { ...cur, narrative: n } : cur)); }).catch(() => {});
    }
  }, []);

  const sample = useCallback(() => {
    const id = ++run.current;
    setLabel("the sample company"); setError(""); setNotice(""); setScreen("busy");
    window.scrollTo(0, 0);
    setTimeout(() => finish(demo.before, id), MIN_MS);
  }, [finish]);

  const analyze = useCallback(async (file, mapping) => {
    const id = ++run.current;
    setLabel(file.name); setError(""); setNotice(""); setScreen("busy");
    window.scrollTo(0, 0);
    const started = Date.now();
    try {
      const r = await analyzeFile(file, mapping);
      r.meta = { ...r.meta, mapping };
      const wait = Math.max(0, MIN_MS - (Date.now() - started));
      setTimeout(() => finish(r, id), wait);
    } catch (e) {
      if (id === run.current) setError(e.message || "Something went wrong.");
    }
  }, [finish]);

  // browser back button returns to the landing page instead of leaving the site
  useEffect(() => {
    if (screen !== "landing") window.history.pushState({ bd: screen }, "");
  }, [screen]);
  useEffect(() => {
    const onPop = () => { if (screen !== "landing") reset(); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [screen, reset]);

  return (
    <ErrorBoundary onReset={reset}>
      {screen === "landing" && <Landing mode={mode} setMode={setMode} onSample={sample} onAnalyze={analyze} notice={notice} />}
      {screen === "busy" && <Investigating label={label} error={error} onBack={reset} onSample={sample} />}
      {screen === "report" && report && <Report report={report} mode={mode} setMode={setMode} onNew={reset} />}
    </ErrorBoundary>
  );
}
