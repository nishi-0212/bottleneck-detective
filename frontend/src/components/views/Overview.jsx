import { StepNav, Tag, WeeklyChart, CountUp, Help } from "../ui";
import { KIND, money } from "../../lib/fmt";

export default function Overview({ report, nav }) {
  const { overall: o, narrative: n, stages, weekly } = report;
  const b = stages.find((s) => s.name === o.bottleneck);
  const kind = KIND[n.kind];
  return (
    <>
      <p className="step-k">1 of 6 · The short answer</p>
      <h1 className="verdict">{n.headline}</h1>
      <p className="lede lede-l">{n.summary}</p>
      <div className="chips">
        {kind && <Tag tone={kind.tone} dot>{kind.label}</Tag>}
        {n.chips.map((c) => <Tag key={c} tone="neutral">{c}</Tag>)}
      </div>

      <div className="stats">
        <div className="stat hot">
          <span>Typical time to finish<Help text="Median days from a case's first step starting to its last step ending." /></span>
          <b><CountUp value={o.median_lead_time_d} decimals={1} suffix="d" /></b>
          <em>{Math.round(o.wait_share * 100)}% of it is just waiting</em>
        </div>
        <div className="stat">
          <span>Biggest delay</span>
          <b className="stat-s">{o.bottleneck}</b>
          <em>{b ? `${Math.round(b.delay_share * 100)}% of all waiting, ${b.avg_wait_d.toFixed(1)}d each time` : ""}</em>
        </div>
        <div className="stat">
          <span>Cases finished per week<Help text="Compared with how many new cases arrive each week. If arrivals are higher, a backlog is growing." /></span>
          <b><CountUp value={o.throughput_per_week} decimals={1} /></b>
          <em>{o.arrivals_per_week.toFixed(1)} arrive per week</em>
        </div>
        <div className="stat">
          <span>{o.has_value ? "Money sitting in queues" : "Cases stuck in queues"}</span>
          <b>{o.has_value ? money(o.stuck_value) : <CountUp value={o.stuck_cases} decimals={0} />}</b>
          <em>{o.stuck_cases.toFixed(0)} cases waiting right now (avg.)</em>
        </div>
      </div>

      <section className="card">
        <div className="card-h">
          <h3>Week by week</h3>
          <p>If the lines drift apart, work is piling up. The rose bars show the wait at your bottleneck.</p>
        </div>
        <WeeklyChart data={weekly} bottleneck={o.bottleneck} />
      </section>

      <StepNav {...nav} />
    </>
  );
}
