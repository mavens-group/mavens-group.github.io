import { useMemo, useRef, useState } from "react";
import type { Control, LabView, PlotView, Result, StageView } from "../framework/types";
import type { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import { gaussian, makeRng } from "../utils/rng";
import { addAnalysis, setExcluded, type RunValues } from "../utils/runStore";
import { HBAR_FS, WELL_CONSTANT, doubleWellAt, solveDoubleWell, unknownDoubleWell, type DoubleWell } from "../utils/schrodinger";
import { parseNumber, type ScoreRow } from "../utils/score";
import { linearFit } from "../utils/stats";

// The second experiment of the Schrödinger lab: an electron between two wells.
const LAB = "schrodinger";
const SCATTER = 0.04; // relative error of one measured splitting of an unknown sample
const FORMULA_ERROR = 3; // %, on a, from the terms the tunnelling formula leaves out
const SWINGS = 3; // periods followed in one run
const DRAW = 400;

type Scale = "plain" | "scaled";
const SCALES: Record<Scale, { label: string; of: (splitting: number, barrier: number) => number }> = {
  plain: { label: "ln ΔE", of: (d) => Math.log(d) },
  scaled: { label: "ln(ΔE / V_0^¾)", of: (d, v) => Math.log(d / v ** 0.75) },
};
const milli = (eV: number) => (1000 * eV).toPrecision(4);
const minus = (s: string) => s.replace("-", "−");
const across = (from: number, to: number) => Array.from({ length: DRAW + 1 }, (_, i) => from + ((to - from) * i) / DRAW);

interface Live {
  id: string;
  well: DoubleWell;
  splitting: number; // eV, as measured
  part: number;
  recorded: boolean;
}

export function useTunnelling(session: ReturnType<typeof useLabSession>, experiment: Control): LabView {
  const { run, locked, answers, params, unknown, seed } = session;
  const [barrier, setBarrier] = useState(12);
  const [live, setLive] = useState<Live | null>(null);
  const [scale, setScale] = useState<Scale>("plain");
  const [saved, setSaved] = useState("");
  const rng = useRef(makeRng(Date.now() % 1e9));

  const a = useMemo(() => (unknown ? unknownDoubleWell(makeRng(seed)) : params.a), [unknown, seed, params.a]);
  const id = `${unknown ? seed : "known"}|${a}|${barrier}`;
  const mine = live?.id === id ? live : null;
  const complete = mine?.part === 1;
  const name = unknown ? `Unknown double well ${seed}` : `Double well, a = ${a.toFixed(2)} nm`;

  const work = useRef<Live | null>(null);
  const instrument = useRun({
    onProgress: (done) => work.current && setLive({ ...work.current, part: done }),
    onEnd: (finished) => {
      if (!finished) setLive(null); // the period is read from the whole graph
    },
  });
  function start() {
    const well = solveDoubleWell(barrier, a);
    const exact = well.energies[1] - well.energies[0];
    work.current = { id, well, splitting: unknown ? exact * (1 + SCATTER * gaussian(rng.current)) : exact, part: 0, recorded: false };
    setLive(work.current);
    instrument.start(4);
  }
  function record() {
    if (!mine || !complete || locked) return;
    const values: RunValues = { barrier, splitting: 1000 * mine.splitting, swing: (2 * Math.PI * HBAR_FS) / mine.splitting };
    session.record(
      unknown ? name : "Double well",
      [{ label: "System", value: name }, { label: "Particle", value: "one electron" }, { label: "Method", value: unknown ? "Splitting read from the swing between the wells" : "Schrödinger equation solved by Numerov's method" }],
      [unknown ? values : { ...values, halfDistance: a }],
    );
    setLive({ ...mine, recorded: true });
  }

  // ---- pictures
  const period = mine ? (2 * Math.PI * HBAR_FS) / mine.splitting : 100; // fs
  const [unit, per] = SWINGS * period < 1000 ? ["fs", 1] : ["ps", 1000];
  const times = across(0, (SWINGS * period) / per);
  const swinging: PlotView = {
    mode: "line",
    description: `Electron released in the left well, barrier ${barrier} eV`,
    xLabel: `Time (${unit})`,
    yLabel: "Probability of finding it in the left well",
    xRange: [0, times[DRAW]],
    yRange: [0, 1],
    points: times.map((t, i) => ({ x: t, y: mine && i <= mine.part * DRAW ? 0.5 + mine.well.swing * Math.cos((2 * Math.PI * t * per) / period) : null })),
  };
  const levels = (): PlotView => {
    const xs = across(-1.55 * a, 1.55 * a);
    const at = (k: 0 | 1) => {
      const wave = mine!.well.waves[k];
      const peak = Math.max(...xs.map((x) => Math.abs(wave(x))));
      return xs.map((x) => mine!.well.energies[k] + (0.16 * barrier * wave(x)) / peak);
    };
    return {
      mode: "line",
      description: `The two lowest states, barrier ${barrier} eV`,
      xLabel: "Position x (nm)",
      yLabel: "Energy (eV)",
      xRange: [xs[0], xs[DRAW]],
      yRange: [0, 1.3 * barrier],
      names: { data: "Lower state, drawn at its energy", fit: "" },
      points: at(0).map((y, i) => ({ x: xs[i], y })),
      layers: [
        { tone: "fit", name: "Potential V", values: xs.map((x) => doubleWellAt(barrier, a, x)) },
        { tone: "faint", values: xs.map(() => mine!.well.energies[0]) },
        { tone: "soft", values: at(1) },
      ],
    };
  };
  const visual: StageView["visual"] = !mine
    ? { kind: "empty", text: unknown ? "An electron sits in one of two wells, an unknown distance apart. Press Run to release it." : "Press Run to find the two lowest states and release an electron in the left well." }
    : { kind: "plot", plot: unknown ? swinging : levels() };

  const result: Result = complete
    ? { lead: "Splitting ΔE = h / period", value: `${milli(mine.splitting)} meV`, rest: `one swing takes ${(period / per).toPrecision(4)} ${unit}` }
    : { missing: instrument.busy ? "Following the electron." : "Press Run." };

  // ---- analysis of the recorded splittings
  const readings = (run?.readings ?? []).filter((r) => r.values.barrier !== undefined);
  const used = readings.filter((r) => !r.excluded).map((r) => ({ v: Number(r.values.barrier), d: Number(r.values.splitting) / 1000 }));
  const points = used.map(({ v, d }) => ({ x: Math.sqrt(v), y: SCALES[scale].of(d, v) })).sort((p, q) => p.x - q.x);
  const barriers = new Set(used.map((u) => u.v)).size;
  const fit = barriers >= 3 ? linearFit(points) : null;
  const signature = fit ? `${run?.id}|${scale}|${fit.slope}|${points.length}` : "";
  function save() {
    if (!fit || !run) return;
    addAnalysis(LAB, run.id, `${scale === "plain" ? "ln ΔE" : "ln(ΔE / V₀^¾)"} against √V₀`, [
      { label: "Slope", value: `${minus(fit.slope.toFixed(4))} ± ${fit.slopeErr.toFixed(4)} per √eV` },
      { label: "Points", value: String(points.length) },
      { label: "R²", value: fit.r2.toFixed(6) },
    ]);
    setSaved(signature);
  }
  const rows: ScoreRow[] = [{ label: "Half-distance a", unit: "nm", truth: a, student: parseNumber(answers.a), studentErr: parseNumber(answers.aErr), tolerancePct: 5 }];

  return {
    summary: "Watch an electron tunnel between two wells, and measure how the barrier controls it.",
    samples: { ...session.samples, noun: "double well", known: { ...session.samples.known, options: session.samples.known.options.slice(0, 1) } },
    stage: {
      name,
      visual,
      trace: unknown ? undefined : swinging,
      meters: unknown || !mine
        ? undefined
        : [
            { id: "meter-lower", label: "Lower energy E_0", value: mine.well.energies[0].toFixed(5), unit: "eV" },
            { id: "meter-upper", label: "Upper energy E_1", value: mine.well.energies[1].toFixed(5), unit: "eV" },
          ],
      run: instrument.view({ onRun: start, measured: Boolean(complete) }),
      result,
      controls: [
        experiment,
        { kind: "slider", label: "Barrier height V_0", unit: "eV", min: 8, max: 24, step: 1, digits: 0, value: barrier, onChange: setBarrier },
        ...(unknown ? [] : [{ kind: "slider", label: "Half-distance between the wells a", unit: "nm", min: 0.3, max: 0.42, step: 0.01, digits: 2, value: a, onChange: (v: number) => session.setParam("a", v) } as Control]),
      ],
      actions: [{ label: mine?.recorded ? "Recorded" : "Record", main: Boolean(complete && !mine?.recorded), onPress: record, disabled: !complete || Boolean(mine?.recorded) || locked, why: "Run first" }],
      message: locked ? { tone: "warning", text: "This run is submitted. Start a new double well to keep recording." } : unknown ? { tone: "hint", text: "Each measured splitting is uncertain by about 4%. Cover the whole range of barriers." } : undefined,
    },
    readings: {
      title: "Recorded splittings",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Splittings you record also go to your Record Book.",
      table: {
        id: "sim-readings",
        columns: ["#", "V_0 (eV)", "ΔE (meV)", "Swing (fs)"],
        rows: readings.map((r) => ({
          id: r.id,
          excluded: r.excluded,
          cells: [String(r.id), String(r.values.barrier), Number(r.values.splitting).toPrecision(4), Number(r.values.swing).toPrecision(4)],
          action: { label: r.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, r.id, !r.excluded) },
        })),
      },
    },
    analysis: {
      empty: used.length ? undefined : "Record the splitting at several barrier heights first.",
      views: { kind: "switch", label: "Plot against √V_0", value: scale, options: (Object.keys(SCALES) as Scale[]).map((value) => ({ value, label: SCALES[value].label })), onChange: (v) => setScale(v as Scale) },
      hint: "Both graphs look straight. Decide from the formula below which slope gives the right a.",
      plot: points.length ? { mode: "points", description: `${SCALES[scale].label} against √V_0`, xLabel: "√V_0 (√eV)", yLabel: `${SCALES[scale].label}, ΔE in eV`, points, fit: fit ? { at: (x) => fit.slope * x + fit.intercept, from: points[0].x, to: points[points.length - 1].x } : undefined } : undefined,
      result: fit ? { lead: "Slope", value: `${minus(fit.slope.toFixed(3))} ± ${fit.slopeErr.toFixed(3)} per √eV`, rest: `R² = ${fit.r2.toFixed(5)}` } : { missing: "A line needs at least three different barriers." },
      save: { label: fit && saved === signature ? "Saved to record" : "Save fit to record", onPress: save, disabled: !fit || locked || saved === signature },
      footnote: `Tunnelling formula: ΔE = C V_0^¾ exp(−${WELL_CONSTANT.toFixed(2)} a √V_0), with a in nm and V_0 in eV. C does not depend on V_0. The formula itself gives a to about ${FORMULA_ERROR}%.`,
    },
    facts: [
      { title: "Double well", facts: [["Potential", "V_0 (x^2/a^2 − 1)^2"], ["Wells at", "x = ± a"], ["Barrier at x = 0", "V_0"], ["Time for one swing", "h / ΔE"]] },
    ],
    answers:
      unknown && !locked
        ? { fields: [{ key: "a", label: "Half-distance a (nm)", hint: "e.g. 0.36" }], values: answers, onChange: session.setAnswers, blocked: barriers >= 3 ? undefined : "Record at least three barriers first.", onSubmit: () => session.submit(rows) }
        : undefined,
    score: unknown ? run?.score : undefined,
  };
}
