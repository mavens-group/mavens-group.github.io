// What one experiment's record contains, and in which order: the same on the page, on paper
// and in the report file. Also the index of the whole record book.
import { RUN_SCHEMAS, type RunColumn, type RunSchema } from "../content/recordSchemas";
import { getRunBook, type LabRun, type RunFact, type RunReading } from "./runStore";
import { sameGraph, type SavedPlot } from "./savedPlot";

export function formatValue(column: RunColumn, value: number | string | undefined): string {
  if (value === undefined) return "—";
  return typeof value === "number" && column.digits !== undefined ? value.toFixed(column.digits).replace("-", "−") : String(value);
}

export const formatDate = (iso: string): string => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export const experimentTitle = (schema: RunSchema, run: LabRun): string => (typeof schema.experiment === "function" ? schema.experiment(run) : schema.experiment);
export const formulaeOf = (schema: RunSchema, run: LabRun): string[] => (typeof schema.formulae === "function" ? schema.formulae(run) : schema.formulae);

/** The observations, without empty columns, with every ± beside its value, and with settings that never changed taken out. */
export function observations(schema: RunSchema, readings: RunReading[]): { fixed: RunFact[]; columns: RunColumn[]; cells: (r: RunReading) => string[] } {
  const keys = new Set(schema.columns.map((c) => c.key));
  const isError = (c: RunColumn) => c.key.endsWith("Err") && keys.has(c.key.slice(0, -3));
  const filled = schema.columns.filter((c) => !isError(c) && readings.some((r) => r.values[c.key] !== undefined));
  const constant = readings.length < 3 ? [] : filled.filter((c) => readings.every((r) => r.values[c.key] !== undefined && r.values[c.key] === readings[0].values[c.key]));
  const fixed = constant.length < filled.length ? constant : [];
  const columns = filled.filter((c) => !fixed.includes(c));
  return {
    fixed: fixed.map((c) => ({ label: c.label, value: formatValue(c, readings[0].values[c.key]) })),
    columns,
    cells: (r) =>
      columns.map((c) => {
        const error = schema.columns.find((e) => e.key === `${c.key}Err`);
        const value = formatValue(c, r.values[c.key]);
        return error && r.values[error.key] !== undefined ? `${value} ± ${formatValue(error, r.values[error.key])}` : value;
      }),
  };
}

/** Graphs for the record, without those already kept with a saved analysis or among the recorded spectra. */
export const graphsOf = (schema: RunSchema, run: LabRun): SavedPlot[] =>
  (run.plots ?? []).filter((p) => !p.removed && !(schema.series && p.source === "instrument") && !run.analyses.some((a) => a.plot && sameGraph(a.plot, p)));

export interface Figure {
  number: number;
  title: string;
  note: string;
  plot?: SavedPlot; // none for the recorded spectra
  loose: boolean; // the student may take it out
  small: boolean; // one more run of the instrument: two of them share a printed page
}

export function figuresOf(schema: RunSchema, run: LabRun): Figure[] {
  const found: Array<Omit<Figure, "number">> = [];
  if (schema.series && run.readings.some((r) => r.series?.length)) found.push({ title: "Recorded spectra", note: "", loose: false, small: false });
  // The first measurement, then what was made of it, then the other measurements
  const kept = graphsOf(schema, run).map((plot) => ({ title: plot.title, note: plot.note, plot, loose: true, small: false }));
  const measured = kept.filter((f) => f.plot.source === "instrument");
  found.push(...measured.slice(0, 1), ...kept.filter((f) => f.plot.source === "analysis"));
  for (const a of run.analyses) if (a.plot) found.push({ title: a.title, note: a.plot.note, plot: a.plot, loose: false, small: false });
  found.push(...measured.slice(1).map((f) => ({ ...f, small: true })));
  return found.map((f, i) => ({ ...f, number: i + 1 }));
}

/** Saved results, each naming the figure it was read from. */
export const resultsOf = (run: LabRun, figures: Figure[]): Array<{ title: string; items: RunFact[] }> =>
  run.analyses.map((a) => {
    const figure = figures.find((f) => f.plot && f.plot === a.plot);
    return { title: figure ? `${a.title} (Fig. ${figure.number})` : a.title, items: a.items };
  });

// ---- the index of the record book, across all labs

export interface IndexEntry {
  lab: string;
  run: LabRun;
  title: string;
  included: boolean;
  number: string; // empty when it is not in the record
}

const workedOn = (run: LabRun) => Boolean(run.code || run.score || Object.values(run.notes).some((n) => n.trim()));

/** Every run of every lab, oldest first. A lab's practice runs stay out: only runs the student wrote about or submitted count, or else the latest one. */
export function recordIndex(): IndexEntry[] {
  const entries = Object.entries(RUN_SCHEMAS).flatMap(([lab, schema]) => {
    const runs = getRunBook(lab).runs.filter((r) => r.code || r.readings.length);
    const latest = runs.some(workedOn) ? undefined : runs.at(-1);
    return runs.map((run) => ({ lab, run, title: experimentTitle(schema, run), included: run.inRecord ?? (workedOn(run) || run === latest) }));
  });
  entries.sort((a, b) => a.run.startedAt.localeCompare(b.run.startedAt));
  let count = 0;
  return entries.map((e) => {
    if (e.included) count += 1;
    return { ...e, number: e.included ? e.run.exptNo?.trim() || String(count) : "" };
  });
}

export const experimentNumber = (lab: string, runId: string): string => recordIndex().find((e) => e.lab === lab && e.run.id === runId)?.number ?? "";
