// Hard-coded sample used to draw the preview crime scene on the landing page.
const S = (name, order, w, k, util, role, extra = {}) => ({
  name, order, avg_wait_d: w, avg_work_d: k, utilization: util, role,
  p90_wait_d: w * 1.8, visits: 1, delay_share: 0, cases: 200, rework_rate: 0, sends_back_rate: 0,
  handoff_rate: 0.3, owners: [], batching: false, batch_days: [], servers: 2, ...extra,
});

export const PREVIEW = {
  stages: [
    S("Lead Intake", 0, 0.0, 0.1, 0.07, "healthy"),
    S("Qualification", 1, 0.1, 0.35, 0.15, "healthy"),
    S("Proposal Draft", 2, 0.2, 0.8, 0.39, "healthy"),
    S("Proposal Approval", 3, 4.8, 0.01, 0.02, "bottleneck", { batching: true, batch_days: ["Tue", "Thu"], sends_back_rate: 0.3 }),
    S("Contract & Kickoff", 4, 0.7, 0.7, 0.44, "healthy"),
    S("Delivery", 5, 0.1, 6.2, 0.5, "starved"),
    S("Invoicing", 6, 0.1, 0.25, 0.33, "healthy"),
  ],
  edges: [
    { from: "Lead Intake", to: "Qualification", count: 210, back: false },
    { from: "Qualification", to: "Proposal Draft", count: 164, back: false },
    { from: "Proposal Draft", to: "Proposal Approval", count: 214, back: false },
    { from: "Proposal Approval", to: "Proposal Draft", count: 50, back: true },
    { from: "Proposal Approval", to: "Contract & Kickoff", count: 164, back: false },
    { from: "Contract & Kickoff", to: "Delivery", count: 164, back: false },
    { from: "Delivery", to: "Invoicing", count: 164, back: false },
  ],
};
