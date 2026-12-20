// The student's actual experimental record. The simulation writes to it when the
// student clicks "Record", and the Record Book displays it. Readings can be excluded
// (with a reason) but never edited, as in a real laboratory notebook.
import { useCallback, useSyncExternalStore } from "react";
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
  notes: Record<string, string>;
  submittedAt?: string;
  score?: RunScore;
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

export function submitRun(lab: string, runId: string, score: RunScore): void {
  updateOpen(lab, runId, (run) => ({ ...run, score, submittedAt: new Date().toISOString() }));
}

export function setNote(lab: string, runId: string, key: string, value: string): void {
  update(lab, runId, (run) => ({ ...run, notes: { ...run.notes, [key]: value } }));
}

export function deleteRun(lab: string, runId: string): void {
  commit(lab, { runs: getRunBook(lab).runs.filter((run) => run.id !== runId) });
}
