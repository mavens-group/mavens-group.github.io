import type { LabView, StageView } from "./types";
import { Answers, Button, ControlView, DataTable, Diagram, Facts, ResultLine, Rich, RunBar, ScoreTable } from "./parts";
import Plot from "./Plot";
import { useKeepGraphs, withGraph } from "./useKeepGraphs";

function Visual({ visual }: { visual: StageView["visual"] }) {
  if (visual.kind === "diagram") {
    const { look } = visual.diagram;
    if (!look) return <Diagram diagram={visual.diagram} />;
    return (
      <div className="fw-scene">
        <Diagram diagram={visual.diagram} />
        <div role="group" aria-label="View" className="fw-look">{look.map((c) => <ControlView key={c.label} control={c} />)}</div>
      </div>
    );
  }
  if (visual.kind === "plot") return <Plot plot={visual.plot} />;
  return <p className="fw-empty">{visual.text}</p>;
}

/** Draws any lab from its description. Every lab page looks the way this file says. */
export default function LabPage({ useLab }: { useLab: () => LabView }) {
  const view = useLab();
  const { samples, stage, readings, analysis } = view;
  const noun = samples.noun ?? "sample";
  const names = samples.names ?? { known: `Known ${noun}`, unknown: `Unknown ${noun}`, again: "New unknown" };
  const busy = stage.run.status === "running" || stage.run.status === "paused"; // the instrument is locked while it works
  const keepGraphsNow = useKeepGraphs(view, busy);
  return (
    <div className="fw-page">
      <header className="fw-head">
        <p>{view.summary}</p>
        <fieldset className="fw-samples" disabled={busy}>
          <ControlView
            control={{
              kind: "switch",
              label: "Sample",
              value: samples.unknown ? "unknown" : "known",
              options: [{ value: "known", label: names.known }, { value: "unknown", label: names.unknown }],
              onChange: (v) => samples.onMode(v === "unknown"),
            }}
          />
          {samples.unknown ? (
            <Button action={{ label: names.again, onPress: samples.onNew }} />
          ) : samples.known.options.length < 2 ? null : (
            <select aria-label={`Known ${noun}`} className="fw-field" value={samples.known.value} onChange={(e) => samples.known.onChange(e.target.value)}>
              {samples.known.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
        </fieldset>
      </header>

      <section className="fw-stage" aria-label={stage.name}>
        <p className="fw-stage-name">{stage.name}</p>
        {/* A choice between experiments comes first, so it is never hidden below the graphs */}
        <fieldset className="fw-lock" disabled={busy}>
          <div className="fw-controls">{stage.controls.filter((c) => c.kind === "switch").map((c) => <ControlView key={c.label} control={c} />)}</div>
        </fieldset>
        <RunBar run={stage.run} />
        <div className={stage.meters?.length ? "fw-stage-top" : undefined}>
          <Visual visual={stage.visual} />
          {stage.meters && stage.meters.length > 0 && (
            <dl className="fw-meters">
              {stage.meters.map((m) => (
                <div key={m.id}>
                  <dt><Rich text={m.label} /></dt>
                  <dd><span data-testid={m.id}><Rich text={m.value} /></span> <small>{m.unit}</small></dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {stage.trace && <Plot plot={stage.trace} />}
        <fieldset className="fw-lock" disabled={busy}>
        {stage.result && <ResultLine result={stage.result} actions={stage.actions} />}
        <div className={`fw-controls ${stage.controls.some((c) => c.kind === "fixed") ? "fw-controls-inputs" : ""}`}>{stage.controls.filter((c) => c.kind !== "switch").map((c) => <ControlView key={c.label} control={c} />)}</div>
        {!stage.result && <div className="fw-actions">{stage.actions.map((a) => <Button key={a.label} action={a} />)}</div>}
        </fieldset>
        {stage.message && <p role={stage.message.tone === "warning" ? "status" : undefined} className={stage.message.tone === "warning" ? "fw-warning" : "fw-small"}><Rich text={stage.message.text} /></p>}
      </section>

      {view.score && (
        <section className="fw-score" data-testid="score">
          <h2 className="fw-heading">Score: {view.score.points} / {view.score.max}</h2>
          <ScoreTable score={view.score} id="score-table" />
          <Button action={{ label: names.again, main: true, onPress: samples.onNew }} />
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
                <ResultLine result={analysis.result} actions={analysis.save ? [withGraph(view, analysis.save)] : []} />
                {analysis.footnote && <p className="fw-small"><Rich text={analysis.footnote} /></p>}
              </>
            )}
          </section>
          {view.own && (
            <section>
              <h2 className="fw-heading">{view.own.title}</h2>
              <p className="fw-small">{view.own.note}</p>
              <div className="fw-toolbar">
                {view.own.actions.map((a) => <Button key={a.label} action={a} />)}
                <ControlView control={view.own.control} />
              </div>
              {view.own.result && <Facts group={{ title: view.own.result.name, facts: view.own.result.facts }} />}
            </section>
          )}
        </div>
        <aside className="fw-side">
          {view.facts.map((g) => <Facts key={g.title} group={g} />)}
          {view.answers && <Answers view={{ ...view.answers, onSubmit: () => { keepGraphsNow(); view.answers?.onSubmit(); } }} />}
        </aside>
      </div>
    </div>
  );
}
