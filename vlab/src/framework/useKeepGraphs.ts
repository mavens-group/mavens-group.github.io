// Puts the graphs of a lab into the student's record by itself, for every lab.
import { useCallback, useEffect, useRef } from "react";
import { attachPlot, getRunBook, keepPlots } from "../utils/runStore";
import { analysisPlot, plotsOf } from "../utils/savedPlot";
import type { Action, LabView } from "./types";

const SETTLE_MS = 400; // one save when a slider comes to rest, not one for each step

/** Returns a function that saves at once, for use just before the record is locked. */
export function useKeepGraphs(view: LabView, busy: boolean): () => void {
  const waiting = useRef<{ what: string; save: () => void } | null>(null);
  const flush = useCallback(() => {
    waiting.current?.save();
    waiting.current = null;
  }, []);
  useEffect(() => {
    const { record } = view.samples;
    const { visual, trace } = view.stage;
    const what = !record || busy || view.score ? "" : [record.runId, visual.kind === "plot" ? visual.plot.description : "", trace?.description, view.analysis.plot?.description, view.analysis.controls?.map((c) => ("value" in c ? c.value : ""))].join("|");
    if (waiting.current && waiting.current.what !== what) flush(); // the student moved on to something else
    if (!record || !what) return;
    waiting.current = { what, save: () => keepPlots(record.lab, record.runId, plotsOf(view)) };
    const timer = setTimeout(flush, SETTLE_MS);
    return () => clearTimeout(timer);
  });
  useEffect(() => flush, [flush]); // leaving the lab
  return flush;
}

/** A saved fit takes its graph with it. */
export function withGraph(view: LabView, save: Action): Action {
  return {
    ...save,
    onPress: () => {
      const { record } = view.samples;
      const count = () => getRunBook(record!.lab).runs.find((r) => r.id === record!.runId)?.analyses.length ?? 0;
      const before = record ? count() : 0;
      save.onPress();
      const plot = analysisPlot(view);
      if (record && plot && count() > before) attachPlot(record.lab, record.runId, plot);
    },
  };
}
