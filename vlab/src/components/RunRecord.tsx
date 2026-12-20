import { useEffect, useState } from "react";
import { AlertTriangle, Download, FlaskConical, Lock, Printer, Trash2 } from "lucide-react";
import { Rich, ScoreTable } from "../framework/parts";
import type { RunSchema } from "../content/recordSchemas";
import { plotSvg, type SavedPlot } from "../utils/savedPlot";
import { deleteRun, isRecordSaved, removePlot, setExcluded, setNote, useRunBook, type LabRun } from "../utils/runStore";
import { download, formatTime, graphsOf, formatValue, loadStudent, printHtml, saveStudent, seriesSvg, toCsv, toSeriesCsv, toHtml, toMarkdown, type StudentInfo } from "../utils/runReport";

const CARD = "fw-panel";
const INPUT = "fw-field";
const BUTTON = "fw-button inline-flex items-center gap-1.5";

export interface RunRecordProps {
  labId: string;
  schema: RunSchema;
  onGoToSimulation: () => void;
}

/** The student's own record: filled by the simulation, annotated by the student. */
export default function RunRecord({ labId, schema, onGoToSimulation }: RunRecordProps) {
  const { runs } = useRunBook(labId);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentInfo>(loadStudent);
  const lastActive = (r: LabRun) => r.readings.at(-1)?.t ?? r.startedAt;
  const run = runs.find((r) => r.id === pickedId) ?? [...runs].sort((a, b) => lastActive(a).localeCompare(lastActive(b))).at(-1);

  useEffect(() => saveStudent(student), [student]);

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

  const fileBase = `${labId}_run${run.number}${student.regNo ? `_${student.regNo.replace(/[^\w-]+/g, "_")}` : ""}`;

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
                {r.number}. {r.label}, {r.readings.length} readings{r.score ? `, scored ${r.score.points}/${r.score.max}` : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={BUTTON} onClick={() => printHtml(toHtml(schema, run, student))}><Printer size={13} /> Print / PDF</button>
          <button className={BUTTON} onClick={() => download(`${fileBase}.md`, toMarkdown(schema, run, student), "text/markdown")}><Download size={13} /> Report (.md)</button>
          <button className={BUTTON} onClick={() => download(`${fileBase}.csv`, toCsv(schema, run), "text/csv")}><Download size={13} /> Data (.csv)</button>
          {schema.series && <button className={BUTTON} onClick={() => schema.series && download(`${fileBase}_spectra.csv`, toSeriesCsv(schema.series, run), "text/csv")}><Download size={13} /> Spectra (.csv)</button>}
          <button
            className={`${BUTTON} hover:text-[var(--danger)]`}
            onClick={() => {
              if (confirm(`Delete run ${run.number} and its ${run.readings.length} readings? This can't be undone.`)) deleteRun(labId, run.id);
            }}
          >
            <Trash2 size={13} /> Delete run
          </button>
        </div>
      </div>

      <div className={`${CARD} grid sm:grid-cols-3 gap-3`}>
        {([["name", "Name"], ["regNo", "Registration no."], ["course", "Course / batch"]] as const).map(([key, label]) => (
          <label key={key} className="text-xs text-[var(--text-tertiary)]">
            <span className="block mb-1">{label}</span>
            <input className={INPUT} value={student[key]} onChange={(e) => setStudent((s) => ({ ...s, [key]: e.target.value }))} />
          </label>
        ))}
      </div>

      <div className={CARD}>
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Conditions</h3>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
          {[{ label: "Started", value: formatTime(run.startedAt) }, ...run.conditions].map((f) => (
            <div key={f.label} className="flex justify-between gap-3 border-b border-[var(--border-soft)] py-1">
              <dt className="text-[var(--text-tertiary)]">{f.label}</dt>
              <dd className="text-[var(--text-primary)] text-right">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <ReadingsTable labId={labId} schema={schema} run={run} />

      {schema.series && run.readings.length > 0 && (
        <div className={CARD}>
          <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-3">Recorded spectra</h3>
          {/* Built only from stored numbers and this lab's fixed labels */}
          <div className="text-[var(--text-tertiary)]" data-testid="record-spectra" dangerouslySetInnerHTML={{ __html: seriesSvg(schema.series, run.readings) }} />
        </div>
      )}

      {run.readings.length > 0 && (
        <div className={CARD} data-testid="record-graphs">
          <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-1">Graphs</h3>
          <p className="text-xs text-[var(--text-tertiary)] mb-3">
            {graphsOf(schema, run).length ? "Kept by themselves as you work. They are printed with the report." : run.analyses.some((a) => a.plot) ? "All graphs are shown with the saved analyses below." : "No graph yet. Draw one in the simulation and it appears here."}
          </p>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">{graphsOf(schema, run).map((p) => <Graph key={p.key} plot={p} onRemove={() => removePlot(labId, run.id, p.key)} />)}</div>
        </div>
      )}

      {run.analyses.map((a) => (
        <div key={a.t} className={CARD}>
          <div className="flex flex-wrap justify-between gap-2 mb-2">
            <h3 className="text-sm font-medium text-[var(--text-secondary)]">{a.title}</h3>
            <span className="text-[11px] text-[var(--text-tertiary)]">{formatTime(a.t)}</span>
          </div>
          <dl className="grid sm:grid-cols-2 gap-x-6 text-xs">
            {a.items.map((f) => (
              <div key={f.label} className="flex justify-between gap-3 py-1">
                <dt className="text-[var(--text-tertiary)]">{f.label}</dt>
                <dd className="text-[var(--text-primary)] text-right tabular-nums">{f.value}</dd>
              </div>
            ))}
          </dl>
          {a.plot && <div className="mt-3 max-w-[480px]"><Graph plot={a.plot} /></div>}
        </div>
      ))}

      {run.score && <ScoreCard run={run} />}

      {schema.sections.map((s) => (
        <label key={s.key} className={`${CARD} block`}>
          <span className="text-sm font-medium text-[var(--text-secondary)] block mb-2">{s.label}</span>
          <textarea
            rows={3}
            className={`${INPUT} resize-y`}
            placeholder={s.placeholder}
            value={run.notes[s.key] ?? ""}
            onChange={(e) => setNote(labId, run.id, s.key, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

function Graph({ plot, onRemove }: { plot: SavedPlot; onRemove?: () => void }) {
  return (
    <figure>
      {/* Built only from stored numbers and escaped labels */}
      <div className="text-[var(--text-tertiary)]" dangerouslySetInnerHTML={{ __html: plotSvg(plot) }} />
      {onRemove && (
        <figcaption className="mt-1 flex justify-between gap-3 text-xs text-[var(--text-secondary)]">
          <span><Rich text={plot.title} />{plot.note && <span className="text-[var(--text-tertiary)]"> · {plot.note}</span>}</span>
          <button className="fw-link self-start" aria-label={`Remove graph: ${plot.title}`} onClick={() => confirm("Remove this graph from the record?") && onRemove()}>Remove</button>
        </figcaption>
      )}
    </figure>
  );
}

function ReadingsTable({ labId, schema, run }: { labId: string; schema: RunSchema; run: LabRun }) {
  const locked = Boolean(run.submittedAt);
  const used = run.readings.filter((r) => !r.excluded).length;
  return (
    <div className={CARD}>
      <div className="flex flex-wrap justify-between gap-2 mb-1">
        <h3 className="text-sm font-medium text-[var(--text-secondary)]">Recorded readings</h3>
        <span className="text-xs text-[var(--text-tertiary)]">{used} used of {run.readings.length}</span>
      </div>
      <p className="text-xs text-[var(--text-tertiary)] mb-3 flex items-center gap-1.5">
        {locked && <Lock size={12} />}
        {locked ? "Submitted, so the readings are locked." : "Readings can't be edited. Exclude a bad one and say why; it stays in the record."}
      </p>
      <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
        <table className="w-full text-xs tabular-nums" data-testid="record-readings">
          <thead>
            <tr className="text-left text-[var(--text-tertiary)] border-b border-[var(--border)]">
              <th className="py-1.5 pr-3 font-medium">#</th>
              <th className="py-1.5 pr-3 font-medium">Time</th>
              {schema.columns.map((c) => <th key={c.key} className={`py-1.5 pr-3 font-medium whitespace-nowrap ${c.digits === undefined ? "" : "text-right"}`}><Rich text={c.label} /></th>)}
              <th className="py-1.5 pl-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {run.readings.map((r) => (
              <tr key={r.id} className={`border-b border-[var(--border-soft)] ${r.excluded ? "text-[var(--text-muted)]" : "text-[var(--text-primary)]"}`}>
                <td className="py-1.5 pr-3">{r.id}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">{new Date(r.t).toLocaleTimeString()}</td>
                {schema.columns.map((c) => (
                  <td key={c.key} className={`py-1.5 pr-3 ${c.digits === undefined ? "" : "text-right"} ${r.excluded ? "line-through" : ""}`}>{formatValue(c, r.values[c.key])}</td>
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
      <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-2">Submitted answers: {run.score.points} / {run.score.max}</h3>
      <ScoreTable score={run.score} id="record-score-table" />
    </div>
  );
}
