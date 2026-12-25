// What a lab may say. A lab describes its content with these types and nothing else:
// layout, colour, type and spacing belong to the framework. In any text, an underscore
// makes a subscript, as in "V_H", and a caret a superscript, as in "x^2".
import type { RunScore } from "../utils/runStore";

export type Control =
  | { kind: "slider"; label: string; unit: string; min: number; max: number; step: number; digits: number; value: number; onChange: (value: number) => void }
  | { kind: "menu"; aside?: boolean /* about the result, not a setting of the graph */; label: string; options: Array<{ value: string; label: string }>; value: string; onChange: (value: string) => void }
  | { kind: "switch"; label: string; options: Array<{ value: string; label: string }>; value: string; onChange: (value: string) => void }
  | { kind: "entry"; label: string; unit?: string; placeholder?: string; value: string; onChange: (value: string) => void }
  | { kind: "fixed"; label: string; value: string } // an input the student can see but not change
  | { kind: "file"; label: string; accept: string; onText: (name: string, text: string) => void }; // read in the browser, never uploaded

export interface Action {
  label: string;
  onPress: () => void;
  main?: boolean; // the one thing to do next
  disabled?: boolean;
  why?: string; // shown on hover when disabled
}

export interface Meter {
  id: string;
  label: string;
  value: string;
  unit: string;
}

export type Shape =
  | { shape: "body"; x: number; y: number; w: number; h: number }
  | { shape: "wire"; points: Array<[number, number]>; tone?: "faint" | "bond" }
  | { shape: "atom"; x: number; y: number; r: number; element: "H" | "C" | "N" | "Si" | "Fe" }
  | { shape: "arrow"; from: [number, number]; to: [number, number] }
  | { shape: "fieldOut" | "fieldIn"; x: number; y: number; strength: number }
  | { shape: "bob"; x: number; y: number; r: number; tone?: "data" | "fit" }
  | { shape: "trace"; points: Array<[number, number]>; tone: "data" | "fit" }
  | { shape: "label"; x: number; y: number; text: string; align?: "start" | "middle" | "end"; strong?: boolean };

export interface DiagramView {
  width: number;
  height: number;
  description: string;
  shapes: Shape[];
  look?: Control[]; // how the picture is seen (rotation and the like); never an input of the experiment
}

export interface PlotView {
  mode: "points" | "line";
  description: string;
  xLabel: string;
  yLabel: string;
  points: Array<{ x: number; y: number | null }>; // null: not measured yet
  xRange?: [number, number]; // otherwise taken from the data
  xWhole?: boolean; // only whole numbers make sense on this axis
  xReversed?: boolean; // large values on the left, as for wavenumbers
  yRange?: [number, number]; // otherwise taken from the data in view
  fit?: { at: (x: number) => number; from: number; to: number };
  /** More curves on the same x values as `points`. "under" is a broad line beneath the main one, for comparing two. */
  layers?: Array<{ tone: "fit" | "soft" | "faint" | "under"; name?: string; values: Array<number | null> }>;
  names?: { data: string; fit: string }; // when the two lines are not "Data" and "Fit"
  window?: [number, number];
  marks?: number[]; // places picked but not yet used
  sticks?: { label: string; items: Array<{ x: number; height: number; name: string }> }; // a reference pattern, heights from 0 to 1
  onPick?: (x: number) => void;
}

export interface Table {
  id: string;
  columns: string[];
  rows: Array<{ id: string | number; cells: string[]; excluded?: boolean; action?: Action; choice?: { column: number; label: string; options: Array<{ value: string; label: string }>; value: string; onChange: (value: string) => void } }>;
}

export type Result = { lead: string; value: string; rest: string } | { missing: string };

/** The instrument at work. Built by useRun. */
export interface RunView {
  label: string;
  status: "ready" | "running" | "paused" | "done";
  progress: number;
  note?: string;
  main?: boolean;
  disabled?: boolean;
  why?: string;
  onRun: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export interface StageView {
  name: string;
  visual: { kind: "diagram"; diagram: DiagramView } | { kind: "plot"; plot: PlotView } | { kind: "empty"; text: string };
  trace?: PlotView; // a second live graph under the instrument
  meters?: Meter[];
  run: RunView;
  result?: Result; // what was just read off the plot; the actions then sit beside it
  controls: Control[];
  actions: Action[];
  message?: { tone: "hint" | "warning"; text: string };
}

export interface AnalysisView {
  note?: string;
  empty?: string; // shown instead of everything below
  table?: Table;
  views?: Extract<Control, { kind: "switch" }>;
  controls?: Control[];
  hint?: string;
  plot?: PlotView;
  result?: Result;
  save?: Action;
  footnote?: string;
}

export interface FactGroup {
  title: string;
  facts: Array<[string, string]>;
  note?: string;
  folded?: boolean; // hidden until asked for
}

export interface AnswerField {
  key: string; // the uncertainty is stored under `${key}Err`
  label: string;
  hint?: string;
  options?: string[]; // a choice instead of a number with an uncertainty
}

export interface AnswersView {
  fields: AnswerField[];
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  blocked?: string; // why the answers can't be submitted yet
  onSubmit: () => void;
}

export interface SamplesView {
  noun?: string; // what this lab calls a sample
  unknown: boolean;
  onMode: (unknown: boolean) => void;
  known: { options: Array<{ value: string; label: string }>; value: string; onChange: (value: string) => void };
  onNew: () => void;
  record?: { lab: string; runId: string }; // where this experiment is being recorded
  names?: { known: string; unknown: string; again: string }; // when "Known sample", "Unknown sample" and "New unknown" do not fit
}

/** A program for the student to write. `checks` is Python that yields (what, found, expected, passed). */
export interface CodeTask {
  id: string;
  title: string;
  goal: string[]; // paragraphs
  entry: string; // the function the student must define
  template: string;
  checks: string;
  seconds: number; // stopped after this long
}

export interface LabView {
  summary: string;
  samples: SamplesView;
  stage: StageView;
  readings: { title: string; note?: string; empty: string; table: Table };
  analysis: AnalysisView;
  facts: FactGroup[];
  /** Taking the experiment outside this page: files to download and to bring back. */
  own?: { title: string; note: string; actions: Action[]; control: Control; result?: { name: string; facts: Array<[string, string]> } };
  answers?: AnswersView;
  score?: RunScore;
}
