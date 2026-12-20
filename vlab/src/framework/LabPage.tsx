import type { LabView, StageView } from "./types";
import { Answers, Button, ControlView, DataTable, Diagram, Facts, Rich, ScoreTable } from "./parts";
import Plot from "./Plot";

function Visual({ visual }: { visual: StageView["visual"] }) {
  if (visual.kind === "diagram") return <Diagram diagram={visual.diagram} />;
  if (visual.kind === "plot") return <Plot plot={visual.plot} />;
  return <p className="fw-empty">{visual.text}</p>;
}

/** Draws any lab from its description. Every lab page looks the way this file says. */
export default function LabPage({ useLab }: { useLab: () => LabView }) {
  const view = useLab();
  const { samples, stage, readings, analysis } = view;
  return (
    <div className="fw-page">
      <header className="fw-head">
        <h1>{view.title}</h1>
        <p>{view.summary}</p>
        <div className="fw-samples">
          <ControlView
            control={{
              kind: "switch",
              label: "Sample",
              value: samples.unknown ? "unknown" : "known",
              options: [{ value: "known", label: "Known sample" }, { value: "unknown", label: "Unknown sample" }],
              onChange: (v) => samples.onMode(v === "unknown"),
            }}
          />
          {samples.unknown ? (
            <Button action={{ label: "New unknown", onPress: samples.onNew }} />
          ) : (
            <select aria-label={samples.known.label} className="fw-field" value={samples.known.value} onChange={(e) => samples.known.onChange(e.target.value)}>
              {samples.known.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
        </div>
      </header>

      <section className="fw-stage" aria-label={stage.name}>
        <p className="fw-stage-name">{stage.name}</p>
        <div className={stage.meters?.length ? "fw-stage-top" : undefined}>
          <Visual visual={stage.visual} />
          {stage.meters && stage.meters.length > 0 && (
            <dl className="fw-meters">
              {stage.meters.map((m) => (
                <div key={m.id}>
                  <dt><Rich text={m.label} /></dt>
                  <dd><span data-testid={m.id}>{m.value}</span> <small>{m.unit}</small></dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="fw-controls">{stage.controls.map((c) => <ControlView key={c.label} control={c} />)}</div>
        <div className="fw-actions">{stage.actions.map((a) => <Button key={a.label} action={a} />)}</div>
        {stage.message && <p role={stage.message.tone === "warning" ? "status" : undefined} className={stage.message.tone === "warning" ? "fw-warning" : "fw-small"}><Rich text={stage.message.text} /></p>}
      </section>

      {view.score && (
        <section className="fw-score" data-testid="score">
          <h2 className="fw-heading">Score: {view.score.points} / {view.score.max}</h2>
          <ScoreTable score={view.score} id="score-table" />
          <Button action={{ label: "Start a new unknown", main: true, onPress: samples.onNew }} />
        </section>
      )}

      <div className="fw-columns">
        <div className="fw-main">
          <section>
            <div className="fw-heading-row"><h2 className="fw-heading">{readings.title}</h2>{readings.note && <span className="fw-small">{readings.note}</span>}</div>
            {readings.table.rows.length ? <DataTable table={readings.table} /> : <p className="fw-small">{readings.empty}</p>}
          </section>
          <section>
            <div className="fw-heading-row"><h2 className="fw-heading">Analysis</h2>{analysis.note && <span className="fw-small">{analysis.note}</span>}</div>
            {analysis.empty ? (
              <p className="fw-small"><Rich text={analysis.empty} /></p>
            ) : (
              <>
                {analysis.table && <DataTable table={analysis.table} />}
                {(analysis.views || analysis.controls) && (
                  <div className="fw-toolbar">
                    {analysis.views && <ControlView control={analysis.views} />}
                    {analysis.controls?.map((c) => <ControlView key={c.label} control={c} />)}
                  </div>
                )}
                {analysis.hint && <p className="fw-small"><Rich text={analysis.hint} /></p>}
                {analysis.plot && <Plot plot={analysis.plot} />}
                {(analysis.result || analysis.save) && (
                  <div className="fw-result">
                    {analysis.result && ("missing" in analysis.result ? (
                      <p className="fw-small">{analysis.result.missing}</p>
                    ) : (
                      <p data-testid="fit"><span>{analysis.result.lead}</span> <strong>{analysis.result.value}</strong> <span>{analysis.result.rest}</span></p>
                    ))}
                    {analysis.save && <Button action={analysis.save} />}
                  </div>
                )}
                {analysis.footnote && <p className="fw-small"><Rich text={analysis.footnote} /></p>}
              </>
            )}
          </section>
        </div>
        <aside className="fw-side">
          {view.facts.map((g) => <Facts key={g.title} group={g} />)}
          {view.answers && <Answers view={view.answers} />}
        </aside>
      </div>
    </div>
  );
}
