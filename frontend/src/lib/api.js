const BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

async function handle(res) {
  if (!res.ok) {
    let msg = "Something went wrong on the server. Please try again.";
    try {
      const d = await res.json();
      if (typeof d.detail === "string") msg = d.detail;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

async function request(url, opts = {}, timeoutMs = 90000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await handle(await fetch(url, { ...opts, signal: ctl.signal }));
  } catch (e) {
    if (e.name === "AbortError") throw new Error("The server took too long to answer. If it was asleep, wait a few seconds and try again.");
    if (e instanceof TypeError) {
      throw new Error("Can't reach the analysis server. If you're running locally, start the backend (python -m uvicorn main:app --port 8000). The sample data works without it.");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const analyzeFile = (file, mapping) => {
  const f = new FormData();
  f.append("file", file);
  if (mapping) f.append("mapping", JSON.stringify(mapping));
  return request(`${BASE}/api/analyze`, { method: "POST", body: f });
};

const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const narrate = (report) => request(`${BASE}/api/narrate`, json(report), 12000);
export const compare = (before, after) => request(`${BASE}/api/compare`, json({ before, after }));
export const analyzeFileForProof = analyzeFile;
