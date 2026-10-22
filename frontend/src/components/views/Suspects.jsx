import { Meter, StepNav, Tag } from "../ui";
import { KIND } from "../../lib/fmt";

export default function Suspects({ report, nav }) {
  const { causes, symptoms } = report;
  return (
    <>
      <p className="step-k">3 of 6 · Why it happens</p>
      <h1 className="h1">What you notice vs. what's actually wrong</h1>
      <p className="lede lede-l">Symptoms are what the team complains about. Causes are what produce them. Fixing a symptom just moves the pain somewhere else, so go after the causes.</p>

      <div className="twocol">
        <section>
          <h3 className="col-t"><span className="dot-y" /> Symptoms <em>what you see</em></h3>
          <ul className="sym">
            {symptoms.map((s) => (
              <li key={s.id}>
                <span>{s.text}</span>
                <span className="sym-links">{s.linked.map((l) => <i key={l}>cause {causes.findIndex((c) => c.id === l) + 1}</i>)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="col-t"><span className="dot-r" /> Probable causes <em>why it happens</em></h3>
          <div className="causes">
            {causes.map((c, i) => {
              const k = KIND[c.kind] || { label: c.kind, tone: "neutral" };
              return (
                <article key={c.id} className={`cause ${i === 0 ? "top" : ""}`}>
                  <div className="cause-h">
                    <span className="cause-n">{i + 1}</span>
                    <Tag tone={k.tone} dot>{k.label}</Tag>
                    <span className="cause-conf">{Math.round(c.confidence * 100)}% sure <Meter value={c.confidence} /></span>
                  </div>
                  <h4>{c.title}</h4>
                  <ul>{c.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
                </article>
              );
            })}
          </div>
        </section>
      </div>
      <StepNav {...nav} />
    </>
  );
}
