// The life of an experiment, the same for every lab: choose a sample, record, answer, submit.
import { useRef, useState } from "react";
import { evaluateRow, type ScoreRow } from "../utils/score";
import { addReadings, getRunBook, startRun, submitRun, useRunBook, type LabRun, type RunFact, type RunValues } from "../utils/runStore";
import type { SamplesView } from "./types";

interface State {
  unknown: boolean;
  preset: string;
  params: Record<string, number>;
  seed: number;
  runId: string | null;
}

const stateOf = (run: LabRun, fallback: State): State => ({
  unknown: run.mode === "unknown",
  preset: String(run.config.preset ?? fallback.preset),
  params: Object.fromEntries(Object.keys(fallback.params).map((k) => [k, Number(run.config[k] ?? fallback.params[k])])),
  seed: Number(run.config.seed) || 0,
  runId: run.id,
});

export function useLabSession(lab: string, presets: Array<{ value: string; label: string }>, params: Record<string, number> = {}) {
  const book = useRunBook(lab);
  const blank: State = { unknown: false, preset: presets[0].value, params, seed: 0, runId: null };
  const [state, setState] = useState<State>(() => {
    const last = getRunBook(lab).runs.findLast((r) => !r.code);
    return last && !last.submittedAt ? stateOf(last, blank) : blank; // an unfinished run survives a reload
  });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const run = book.runs.find((r) => r.id === state.runId);
  const current = useRef(state.runId); // up to date even between two redraws

  function open(next: Partial<State>) {
    const opened = { ...state, runId: null, ...next };
    current.current = opened.runId;
    setState(opened);
    setAnswers({});
  }
  const openNew = () => open({ unknown: true, seed: 1 + Math.floor(Math.random() * 99999) });

  const samples: SamplesView = {
    unknown: state.unknown,
    onMode: (unknown) => {
      if (unknown === state.unknown) return;
      if (!unknown) return open({ unknown });
      const unfinished = book.runs.findLast((r) => r.mode === "unknown" && !r.submittedAt);
      if (unfinished) open(stateOf(unfinished, blank));
      else openNew();
    },
    known: { options: presets, value: state.preset, onChange: (preset) => open({ unknown: false, preset }) },
    onNew: openNew,
    record: run ? { lab, runId: run.id } : undefined,
  };

  return {
    ...state,
    run,
    locked: Boolean(run?.submittedAt),
    answers,
    setAnswers,
    samples,
    setParam: (key: string, value: number) => open({ params: { ...state.params, [key]: value } }),
    record(label: string, conditions: RunFact[], values: RunValues[], series?: number[][]) {
      const runId =
        getRunBook(lab).runs.find((r) => r.id === current.current)?.id ?? startRun(lab, { label, conditions, mode: state.unknown ? "unknown" : "explore", config: { preset: state.preset, seed: state.seed, ...state.params } });
      const ids = addReadings(lab, runId, values, series);
      current.current = runId;
      if (runId !== state.runId) setState((s) => ({ ...s, runId }));
      return { runId, ids };
    },
    submit(rows: ScoreRow[]) {
      if (!run || !confirm("Submit your answers? Your readings will be locked and the true values shown.")) return;
      const marked = rows.map(evaluateRow);
      submitRun(lab, run.id, { rows: marked, points: marked.reduce((a, r) => a + r.points, 0), max: marked.reduce((a, r) => a + r.maxPoints, 0) });
    },
  };
}
