// The student's actual experimental record. The simulation writes to it when the
// student clicks "Record", and the Record Book displays it. Readings can be excluded
// (with a reason) but never edited, as in a real laboratory notebook.
import { useCallback, useSyncExternalStore } from "react";
import type { SavedPlot } from "./savedPlot";
import type { EvaluatedRow } from "./score";

export type RunValues = Record<string, number | string>;

export interface RunReading {
  id: number;
  t: string;
  values: RunValues;
  series?: number[]; // a whole spectrum, on the grid given in the lab's RunSchema
  excluded?: boolean;
  reason?: string;
}

export interface RunFact {
  label: string;
  value: string;
}

export interface RunAnalysis {
  t: string;
  title: string;
  items: RunFact[];
  plot?: SavedPlot; // the graph the result was read from
}

export interface RunScore {
  points: number;
  max: number;
  rows: EvaluatedRow[];
}

export interface LabRun {
  id: string;
  number: number;
  startedAt: string;
  label: string;
  mode: string;
  conditions: RunFact[];
  config: Record<string, string | number>; // what the simulation needs to resume this run
  readings: RunReading[];
  analyses: RunAnalysis[];
  plots?: SavedPlot[]; // kept by the page, newest version of each graph
  notes: Record<string, string>;
  submittedAt?: string;
  score?: RunScore;
  inRecord?: boolean; // the student's own choice for the index page
  exptNo?: string; // likewise; otherwise experiments are numbered by date
  code?: string; // a program the student wrote, instead of readings
}

export interface RunBook {
  runs: LabRun[];
}

const EMPTY: RunBook = { runs: [] };
const cache = new Map<string, RunBook>();
const listeners = new Map<string, Set<() => void>>();
let storageOk = true;

const keyFor = (lab: string) => `vlab:runs:${lab}`;

function load(lab: string): RunBook {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(keyFor(lab)) ?? "null");
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as RunBook).runs)) return parsed as RunBook;
  } catch {
    /* unreadable storage: start with an empty book */
  }
  return EMPTY;
}

export function getRunBook(lab: string): RunBook {
  let book = cache.get(lab);
  if (!book) {
    book = load(lab);
    cache.set(lab, book);
  }
  return book;
}

function commit(lab: string, book: RunBook): void {
  cache.set(lab, book);
  try {
    localStorage.setItem(keyFor(lab), JSON.stringify(book));
    storageOk = true;
  } catch {
    storageOk = false; // the record still works until the page is closed
  }
  listeners.get(lab)?.forEach((fn) => fn());
}

/** False when the browser refused to save, so the page can warn the student. */
export const isRecordSaved = (): boolean => storageOk;

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    for (const [lab, set] of listeners) {
      if (event.key === keyFor(lab) || event.key === null) {
        cache.delete(lab);
        set.forEach((fn) => fn());
      }
    }
  });
}

export function useRunBook(lab: string): RunBook {
  const subscribe = useCallback(
    (fn: () => void) => {
      const set = listeners.get(lab) ?? new Set<() => void>();
      set.add(fn);
      listeners.set(lab, set);
      return () => {
        set.delete(fn);
      };
    },
    [lab],
  );
  return useSyncExternalStore(subscribe, () => getRunBook(lab));
}

function update(lab: string, runId: string, change: (run: LabRun) => LabRun): void {
  const book = getRunBook(lab);
  commit(lab, { runs: book.runs.map((run) => (run.id === runId ? change(run) : run)) });
}

/** Readings and fits are frozen once the answers have been submitted. */
function updateOpen(lab: string, runId: string, change: (run: LabRun) => LabRun): void {
  update(lab, runId, (run) => (run.submittedAt ? run : change(run)));
}

export function startRun(lab: string, init: Pick<LabRun, "label" | "mode" | "conditions" | "config">): string {
  const book = getRunBook(lab);
  const number = book.runs.reduce((max, run) => Math.max(max, run.number), 0) + 1;
  const now = new Date();
  const id = `${now.getTime().toString(36)}-${number}`;
  commit(lab, {
    runs: [...book.runs, { ...init, id, number, startedAt: now.toISOString(), readings: [], analyses: [], notes: {} }],
  });
  return id;
}

/** Put a tested program into the record, with what each test found. It is locked from the start, like any submitted run. */
export function recordProgram(lab: string, label: string, code: string, score: RunScore): void {
  const id = startRun(lab, { label, mode: "code", conditions: [{ label: "Language", value: "Python, run in the browser" }], config: {} });
  update(lab, id, (run) => ({ ...run, code, score, submittedAt: run.startedAt }));
}

/** Returns the numbers given to the new readings (none if the run is already submitted). */
export function addReadings(lab: string, runId: string, values: RunValues[], series?: number[][]): number[] {
  const t = new Date().toISOString();
  const ids: number[] = [];
  updateOpen(lab, runId, (run) => {
    const first = run.readings.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    const added = values.map((v, i) => ({ id: first + i, t, values: v, ...(series?.[i] ? { series: series[i] } : {}) }));
    ids.push(...added.map((r) => r.id));
    return { ...run, readings: [...run.readings, ...added] };
  });
  return ids;
}

/** Change the student's interpretation of a reading (such as a peak's hkl), never a measured value. */
export function annotateReading(lab: string, runId: string, readingId: number, key: string, value: string): void {
  updateOpen(lab, runId, (run) => ({
    ...run,
    readings: run.readings.map((r) => (r.id === readingId ? { ...r, values: { ...r.values, [key]: value } } : r)),
  }));
}

export function setExcluded(lab: string, runId: string, readingId: number, excluded: boolean, reason?: string): void {
  updateOpen(lab, runId, (run) => ({
    ...run,
    readings: run.readings.map((r) => (r.id === readingId ? { ...r, excluded, reason: excluded ? (reason ?? r.reason ?? "") : undefined } : r)),
  }));
}

export function addAnalysis(lab: string, runId: string, title: string, items: RunFact[]): void {
  updateOpen(lab, runId, (run) => ({ ...run, analyses: [...run.analyses, { t: new Date().toISOString(), title, items }] }));
}

const INSTRUMENT_PLOTS = 6; // only the latest few, as every run of the instrument makes one

/** Keep the graphs now on the screen. A graph with the same key is replaced by its newer version. */
export function keepPlots(lab: string, runId: string, plots: SavedPlot[]): void {
  const old = getRunBook(lab).runs.find((r) => r.id === runId)?.plots ?? [];
  const changed = plots.filter((p) => {
    const before = old.find((o) => o.key === p.key);
    if (!before) return true;
    if (before.removed) return false;
    if (before.fit && !p.fit && JSON.stringify([before.x, before.y]) === JSON.stringify([p.x, p.y])) return false; // the fit was only cleared from the screen
    return JSON.stringify(before) !== JSON.stringify(p);
  });
  if (!changed.length) return;
  updateOpen(lab, runId, (run) => {
    const all = [...old.map((o) => changed.find((c) => c.key === o.key) ?? o), ...changed.filter((c) => !old.some((o) => o.key === c.key))];
    const extra = all.filter((p) => p.source === "instrument").slice(0, -INSTRUMENT_PLOTS);
    return { ...run, plots: all.filter((p) => !extra.includes(p)) };
  });
}

export function removePlot(lab: string, runId: string, key: string): void {
  update(lab, runId, (run) => ({ ...run, plots: run.plots?.map((p) => (p.key === key ? { ...p, x: [], y: [], layers: undefined, fit: undefined, removed: true as const } : p)) }));
}

/** Give the analysis saved last the graph it came from. */
export function attachPlot(lab: string, runId: string, plot: SavedPlot): void {
  updateOpen(lab, runId, (run) => ({ ...run, analyses: run.analyses.map((a, i) => (i === run.analyses.length - 1 ? { ...a, plot } : a)) }));
}

export function submitRun(lab: string, runId: string, score: RunScore): void {
  updateOpen(lab, runId, (run) => ({ ...run, score, submittedAt: new Date().toISOString() }));
}

export function setInIndex(lab: string, runId: string, choice: Pick<LabRun, "inRecord" | "exptNo">): void {
  update(lab, runId, (run) => ({ ...run, ...choice }));
}

export function setNote(lab: string, runId: string, key: string, value: string): void {
  update(lab, runId, (run) => ({ ...run, notes: { ...run.notes, [key]: value } }));
}

export function deleteRun(lab: string, runId: string): void {
  commit(lab, { runs: getRunBook(lab).runs.filter((run) => run.id !== runId) });
}
