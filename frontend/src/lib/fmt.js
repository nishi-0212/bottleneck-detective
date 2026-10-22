export const days = (v, nd = 1) => `${Number(v).toFixed(nd)}d`;
export const pct = (v, nd = 0) => `${(Number(v) * 100).toFixed(nd)}%`;
export const money = (v) => {
  v = Number(v) || 0;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e4) return `$${Math.round(v / 1e3)}k`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}k`;
  return `$${Math.round(v)}`;
};
export const initials = (name = "") =>
  name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";

// colour language used everywhere: rose = the problem, yellow = rework/suspect, blue = idle/neutral-good, lav = brand
export const ROLE = {
  bottleneck: { label: "Bottleneck", tone: "rose" },
  suspect: { label: "Suspect", tone: "yellow" },
  starved: { label: "Under-used", tone: "blue" },
  healthy: { label: "Healthy", tone: "neutral" },
};

export const KIND = {
  batching: { label: "Runs on a timetable", tone: "rose" },
  capacity: { label: "Out of capacity", tone: "rose" },
  pickup: { label: "Nobody picks it up", tone: "yellow" },
  rework: { label: "Work keeps coming back", tone: "yellow" },
  starved: { label: "Waiting on upstream", tone: "blue" },
};
