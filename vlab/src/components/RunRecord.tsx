import { useState, type ReactNode } from "react";
import { AlertTriangle, Download, FlaskConical, Lock, Printer, Trash2 } from "lucide-react";
import { Rich, ScoreTable } from "../framework/parts";
import type { RunSchema, RunSection } from "../content/recordSchemas";
import { printExperiment } from "../utils/printRecord";
import { experimentNumber, experimentTitle, figuresOf, formatDate, formulaeOf, observations, resultsOf, type Figure } from "../utils/record";
import { plotSvg } from "../utils/savedPlot";
import { deleteRun, isRecordSaved, removePlot, setExcluded, setInIndex, setNote, useRunBook, type LabRun } from "../utils/runStore";
import { download, loadStudent, seriesSvg, toCsv, toMarkdown, toSeriesCsv } from "../utils/runReport";

const CARD = "fw-panel";
const INPUT = "fw-field";
const BUTTON = "fw-button inline-flex items-center gap-1.5";
const HEADING = "text-sm font-medium text-[var(--text-secondary)] mb-2";
const SCREEN = { w: 800, h: 440 };

export interface RunRecordProps {
  labId: string;
  schema: RunSchema;
  onGoToSimulation: () => void;
}

/** One experiment of the student's record, in the order it is printed. The simulation fills in the readings and graphs, the student the rest. */
export default function RunRecord({ labId, schema, onGoToSimulation }: RunRecordProps) {
  const { runs } = useRunBook(labId);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const lastActive = (r: LabRun) => r.readings.at(-1)?.t ?? r.startedAt;
  const run = runs.find((r) => r.id === pickedId) ?? [...runs].sort((a, b) => lastActive(a).localeCompare(lastActive(b))).at(-1);

  if (!run) {
    return (
      <div className={`${CARD} text-center py-12`} data-testid="empty-record">
        <FlaskConical size={26} className="mx-auto text-[var(--accent)]" />
        <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">No readings recorded yet</p>
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">Take a reading in the simulation and press Record. It appears here by itself.</p>
        <button onClick={onGoToSimulation} className="mt-4 text-xs font-medium px-3 py-1.5 rounded-md bg-[var(--accent)] text-[var(--text-on-accent)]">
          Go to the simulation
        </button>
      </div>
    );
  }

  const fileBase = `${labId}_run${run.number}`;
  const number = experimentNumber(labId, run.id);
  const before = schema.sections.filter((x) => x.before);
  const after = schema.sections.filter((x) => !x.before);
  const figures = figuresOf(schema, run);
  const results = resultsOf(run, figures);
  const write = (section: RunSection) => <Written key={section.key} labId={labId} run={run} section={section} />;

  return (
    <div className="space-y-4">
      {!isRecordSaved() && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-[var(--warn)] bg-[var(--warn-soft)] px-4 py-2.5 text-xs text-[var(--warn)]">
          <AlertTriangle size={15} /> This browser is not saving your record. Download it before you close the page.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
          Run
          <select aria-label="Run" value={run.id} onChange={(e) => setPickedId(e.target.value)} className={`${INPUT} w-auto`}>
            {[...runs].reverse().map((r) => (
              <option key={r.id} value={r.id}>
                {r.number}. {r.label}{r.code ? "" : `, ${r.readings.length} readings`}{r.score ? `, scored ${r.score.points}/${r.score.max}` : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={BUTTON} onClick={() => printExperiment(labId, run.id, loadStudent())}><Printer size={13} /> Print / PDF</button>
          <button className={BUTTON} onClick={() => download(`${fileBase}.md`, toMarkdown(schema, run, number), "text/markdown")}><Download size={13} /> Report (.md)</button>
          {run.code
            ? <button className={BUTTON} onClick={() => download(`${fileBase}.py`, run.code ?? "", "text/x-python")}><Download size={13} /> Program (.py)</button>
            : <button className={BUTTON} onClick={() => download(`${fileBase}.csv`, toCsv(schema, run), "text/csv")}><Download size={13} /> Data (.csv)</button>}
          {schema.series && <button className={BUTTON} onClick={() => schema.series && download(`${fileBase}_spectra.csv`, toSeriesCsv(schema.series, run), "text/csv")}><Download size={13} /> Spectra (.csv)</button>}
          <button
            className={`${BUTTON} hover:text-[var(--danger)]`}
            onClick={() => {
              if (confirm(`Delete run ${run.number}${run.code ? "" : ` and its ${run.readings.length} readings`}? This can't be undone.`)) deleteRun(labId, run.id);
            }}
          >
            <Trash2 size={13} /> Delete run
          </button>
        </div>
      </div>

      <header className={CARD} data-testid="record-head">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-secondary)]">
          <label className="flex items-center gap-2">
            Expt. No.
            <input className={`${INPUT} fw-field-short`} value={run.exptNo ?? ""} placeholder={number || "—"} onChange={(e) => setInIndex(labId, run.id, { exptNo: e.target.value })} />
          </label>
          <span>Date: {formatDate(run.startedAt)}</span>
        </div>
        <h2 className="mt-4 text-center text-xl font-semibold text-balance text-[var(--text-primary)]"><Rich text={experimentTitle(schema, run)} /></h2>
        {!run.code && <p className="mt-1 text-center text-xs text-[var(--text-tertiary)]">{run.label}</p>}
      </header>

      {before.slice(0, 1).map(write)}
      <section className={CARD}>
        <h3 className={HEADING}>Apparatus</h3>
        <ul className="list-disc pl-5 text-sm text-[var(--text-primary)]">{schema.apparatus.map((a) => <li key={a}><Rich text={a} /></li>)}</ul>
      </section>
      {before.slice(1, 2).map((section) => (
        <Written key={section.key} labId={labId} run={run} section={section}>
          <p className="mt-3 mb-1 text-xs text-[var(--text-tertiary)]">Working formulae</p>
          {formulaeOf(schema, run).map((f) => <p key={f} className="text-sm text-[var(--text-primary)]"><Rich text={f} /></p>)}
        </Written>
      ))}
      {before.slice(2).map(write)}

      {run.code ? (
        <section className={CARD}>
          <h3 className={HEADING}>Program</h3>
          <pre className="fw-output" data-testid="record-code">{run.code}</pre>
        </section>
      ) : <Observations labId={labId} schema={schema} run={run} />}

      {!run.code && (
        <section className={CARD} data-testid="record-graphs">
          <h3 className={HEADING}>Graphs</h3>
          <p className="mb-3 text-xs text-[var(--text-tertiary)]">{figures.length ? "Kept by themselves as you work. In print each one fills a left-hand page." : "No graph yet. Draw one in the simulation and it appears here."}</p>
          <div className="space-y-6">
            {figures.map((f) => <FigureView key={f.number} figure={f} svg={f.plot ? plotSvg(f.plot, SCREEN) : schema.series ? seriesSvg(schema.series, run.readings) : ""} onRemove={f.loose && f.plot ? () => removePlot(labId, run.id, f.plot!.key) : undefined} />)}
          </div>
        </section>
      )}

      {results.length > 0 && (
        <section className={CARD}>
          <h3 className={HEADING}>Results from the graphs</h3>
          {results.map((r, i) => (
            <div key={i} className="mt-3">
              <p className="text-sm text-[var(--text-primary)]"><Rich text={r.title} /></p>
              <dl className="grid sm:grid-cols-2 gap-x-6 text-xs">
                {r.items.map((f) => (
                  <div key={f.label} className="flex justify-between gap-3 py-1">
                    <dt className="text-[var(--text-tertiary)]">{f.label}</dt>
                    <dd className="text-[var(--text-primary)] text-right tabular-nums">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>
      )}

      {after.slice(0, -1).map(write)}
      {run.score && <ScoreCard run={run} />}
      {after.slice(-1).map(write)}
    </div>
  );
}

function Written({ labId, run, section, children }: { labId: string; run: LabRun; section: RunSection; children?: ReactNode }) {
  return (
    <section className={CARD}>
      <label className="block">
        <span className={`${HEADING} block`}>{section.label}</span>
        <textarea rows={Math.max(3, Math.min(8, section.lines ?? 3))} className={`${INPUT} resize-y`} placeholder={section.placeholder} value={run.notes[section.key] ?? ""} onChange={(e) => setNote(labId, run.id, section.key, e.target.value)} />
      </label>
      {children}
    </section>
  );
}

function FigureView({ figure, svg, onRemove }: { figure: Figure; svg: string; onRemove?: () => void }) {
  return (
    <figure>
      {/* Built only from stored numbers and escaped labels */}
      <div className="text-[var(--text-tertiary)]" data-testid={figure.plot ? "record-figure" : "record-spectra"} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="mt-1 flex justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <span><strong>Fig. {figure.number}</strong> <Rich text={figure.title} />{figure.note && <span className="text-[var(--text-tertiary)]">. {figure.note}</span>}</span>
        {onRemove && <button className="fw-link self-start" aria-label={`Remove graph: ${figure.title}`} onClick={() => confirm("Remove this graph from the record?") && onRemove()}>Remove</button>}
      </figcaption>
    </figure>
  );
}

function Observations({ labId, schema, run }: { labId: string; schema: RunSchema; run: LabRun }) {
  const locked = Boolean(run.submittedAt);
  const used = run.readings.filter((r) => !r.excluded).length;
  const { fixed, columns, cells } = observations(schema, run.readings);
  const given = [...run.conditions, ...fixed].filter((f) => f.value !== run.label);
  return (
    <div className={CARD}>
      <div className="flex flex-wrap justify-between gap-2 mb-1">
        <h3 className="text-sm font-medium text-[var(--text-secondary)]">Observations</h3>
        <span className="text-xs text-[var(--text-tertiary)]">{used} used of {run.readings.length}</span>
      </div>
      <p className="text-xs text-[var(--text-tertiary)] mb-3 flex items-center gap-1.5">
        {locked && <Lock size={12} />}
        {locked ? "Submitted, so the readings are locked." : "Readings can't be edited. Exclude a bad one and say why; it stays in the record."}
      </p>
      {given.length > 0 && <p className="mb-3 text-xs text-[var(--text-secondary)]">{given.map((f, i) => <span key={f.label}>{i > 0 && "; "}<Rich text={f.label} />: <Rich text={f.value} /></span>)}.</p>}
      <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
        <table className="w-full text-xs tabular-nums" data-testid="record-readings">
          <thead>
            <tr className="text-left text-[var(--text-tertiary)] border-b border-[var(--border)]">
              <th className="py-1.5 pr-3 font-medium">#</th>
              {columns.map((c) => <th key={c.key} className={`py-1.5 pr-3 font-medium whitespace-nowrap ${c.digits === undefined ? "" : "text-right"}`}><Rich text={c.label} /></th>)}
              <th className="py-1.5 pl-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {run.readings.map((r) => (
              <tr key={r.id} className={`border-b border-[var(--border-soft)] ${r.excluded ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]"}`}>
                <td className="py-1.5 pr-3">{r.id}</td>
                {cells(r).map((value, i) => (
                  <td key={columns[i].key} className={`py-1.5 pr-3 whitespace-nowrap ${columns[i].digits === undefined ? "" : "text-right"} ${r.excluded ? "line-through" : ""}`}>{value}</td>
                ))}
                <td className="py-1 pl-3">
                  <div className="flex items-center gap-2">
                    {locked ? (
                      <span className="text-[var(--text-tertiary)]">{r.excluded ? "Excluded" : "Used"}</span>
                    ) : (
                      <button onClick={() => setExcluded(labId, run.id, r.id, !r.excluded)} className="text-[var(--accent)] whitespace-nowrap">
                        {r.excluded ? "Use again" : "Exclude"}
                      </button>
                    )}
                    {r.excluded && (
                      <input
                        aria-label={`Reason for excluding reading ${r.id}`}
                        disabled={locked}
                        placeholder="Reason"
                        value={r.reason ?? ""}
                        onChange={(e) => setExcluded(labId, run.id, r.id, true, e.target.value)}
                        className={`${INPUT} py-1 text-xs min-w-32`}
                      />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ScoreCard({ run }: { run: LabRun }) {
  if (!run.score) return null;
  return (
    <div className={CARD} data-testid="record-score">
      <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-2">{run.code ? "Checks passed" : "Submitted answers"}: {run.score.points} / {run.score.max}</h3>
      <ScoreTable score={run.score} id="record-score-table" />
    </div>
  );
}
