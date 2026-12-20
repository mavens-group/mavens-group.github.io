import { useMemo, useRef, useState } from "react";
import type { Control, LabView, PlotView, Result } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import {
  LAB6_REF_PEAKS,
  LAMBDA_NM,
  MATERIALS,
  MAT_KEYS,
  SCHERRER_K,
  SLIT_OPTIONS,
  SLIT_SPECS,
  STEP_OPTIONS,
  COUNT_TIME_OPTIONS,
  cagliotiFwhm2,
  calibrate,
  fitLattice,
  fitPattern,
  generatePattern,
  referencePeaks,
  sampleWidth,
  stripKa2Rachinger,
  unknownFromSeed,
  type CagliotiParams,
  type CountTimeSec,
  type DivergenceSlit,
  type Hkl,
  type MaterialKey,
  type StepSizeDeg,
} from "../utils/pxrd";
import { makeRng, poisson } from "../utils/rng";
import { addAnalysis, annotateReading, setExcluded, useRunBook, type RunFact, type RunReading } from "../utils/runStore";
import { parseNumber, type ScoreRow } from "../utils/score";
import { linearFit } from "../utils/stats";

const LAB = "pxrd";
const STANDARD = "LaB6"; // stored in place of a reference card
const PRESETS = MAT_KEYS.map((value) => ({ value, label: MATERIALS[value].label }));
const MIN_PEAKS = 3;
const T95 = [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];
const RANGE: [number, number] = [20, 80];

interface Settings {
  step: StepSizeDeg;
  time: CountTimeSec;
  slit: DivergenceSlit;
  ka2: "present" | "stripped";
}

interface Peak {
  id: number;
  excluded: boolean;
  card: string;
  hkl: Hkl | null;
  impurity: boolean;
  twoTheta: number;
  theta: number; // rad
  fwhm: number;
  slit: DivergenceSlit;
  ka2: string;
}

function peakOf(r: RunReading): Peak {
  const hkl = String(r.values.hkl).split(" ").map(Number);
  const twoTheta = Number(r.values.twoTheta);
  return {
    id: r.id,
    excluded: Boolean(r.excluded),
    card: String(r.values.card),
    hkl: hkl.length === 3 && hkl.every(Number.isFinite) ? (hkl as Hkl) : null,
    impurity: r.values.hkl === "impurity",
    twoTheta,
    theta: (twoTheta * Math.PI) / 360,
    fwhm: Number(r.values.fwhm),
    slit: SLIT_OPTIONS.find((s) => s === r.values.slit) ?? "1/2",
    ka2: String(r.values.ka2),
  };
}

interface Calibration {
  params: CagliotiParams;
  peaks: Peak[];
  source: string;
}

export function usePxrdLab(): LabView {
  const book = useRunBook(LAB);
  const session = useLabSession(LAB, PRESETS, { D: 30, strain: 0.15, trace: 0 });
  const { run, locked, answers, params } = session;
  const readings = run?.readings ?? [];
  const peaks = readings.map(peakOf);
  const lastScan = readings.at(-1)?.values;

  const [onStage, setOnStage] = useState<"sample" | "standard">("sample");
  const [settings, setSettings] = useState<Settings>(() => ({
    step: STEP_OPTIONS.find((v) => v === lastScan?.step) ?? 0.02,
    time: COUNT_TIME_OPTIONS.find((v) => v === lastScan?.time) ?? 1,
    slit: SLIT_OPTIONS.find((v) => v === lastScan?.slit) ?? "1/2",
    ka2: lastScan?.ka2 === "stripped" ? "stripped" : "present",
  }));
  const [grouping, setGrouping] = useState("one");
  const [picked, setPicked] = useState<{ pattern: string; marks: number[]; centres: number[] }>({ pattern: "", marks: [], centres: [] });
  const [cardPick, setCardPick] = useState<{ sample: string; card: MaterialKey } | null>(null);
  const [view, setView] = useState("wh");
  const [saved, setSaved] = useState("");

  const standard = onStage === "standard";
  const unknown = useMemo(() => unknownFromSeed(session.seed), [session.seed]);
  const known = session.preset as MaterialKey;
  const sampleId = session.unknown ? `unknown ${session.seed}` : `${known} ${params.D} ${params.strain} ${params.trace}`;
  const name = session.unknown ? `Unknown sample ${session.seed}` : `${MATERIALS[known].label} (known sample)`;
  // The reference card in use: the student's pick, or the one their last indexed peak was read from
  const lastCard = MAT_KEYS.find((k) => k === peaks.findLast((p) => p.card !== STANDARD)?.card);
  const card = !session.unknown ? known : cardPick?.sample === sampleId ? cardPick.card : (lastCard ?? "ZnO");
  const material = MATERIALS[card];
  const trace = params.trace ? MAT_KEYS.filter((k) => k !== known)[0] : null;

  // ---- what the sample scatters on average at each step, and the photons actually counted so far
  const expected = useMemo(() => {
    const { caglioti, intensityFactor } = SLIT_SPECS[settings.slit];
    return generatePattern({
      isCalibration: standard,
      materialKey: session.unknown ? unknown.phase : known,
      D: session.unknown ? unknown.D : params.D,
      strainPct: session.unknown ? unknown.strainPct : params.strain,
      noiseOn: false,
      seed: 1,
      impurityKey: session.unknown ? unknown.impurity : trace,
      step: settings.step,
      time: settings.time,
      caglioti,
      intensityFactor,
      lattice: session.unknown ? { a: unknown.a, c: unknown.c } : undefined,
    });
  }, [standard, session.unknown, unknown, known, params.D, params.strain, trace, settings.step, settings.time, settings.slit]);
  const scanId = `${sampleId}|${onStage}|${settings.step}|${settings.time}|${settings.slit}`;
  const [scans, setScans] = useState<Record<string, number[]>>({});
  const rng = useRef(makeRng(Date.now() % 1e9));
  const counter = useRef<number[]>([]);
  const instrument = useRun({
    onProgress: (done) => {
      for (const target = Math.floor(done * expected.data.length); counter.current.length < target; ) counter.current.push(poisson(expected.data[counter.current.length].y, rng.current));
      setScans((all) => ({ ...all, [scanId]: [...counter.current] }));
    },
    onEnd: () => undefined,
  });
  const minutes = ((expected.data.length - 1) * settings.time) / 60;
  function startScan() {
    counter.current = [];
    choose({});
    setScans((all) => ({ ...all, [scanId]: [] }));
    instrument.start(1.5 + 0.6 * Math.sqrt(minutes));
  }
  const counts = scans[scanId];
  const data = useMemo(() => {
    const raw = (counts ?? []).map((y, i) => ({ x: expected.data[i].x, y }));
    return settings.ka2 === "stripped" ? stripKa2Rachinger(raw, settings.step) : raw;
  }, [counts, expected, settings.ka2, settings.step]);
  const patternId = `${scanId}|${settings.ka2}`;
  const { marks, centres } = picked.pattern === patternId ? picked : { marks: [], centres: [] };
  const choose = (next: { marks?: number[]; centres?: number[] }) => setPicked({ pattern: patternId, marks: next.marks ?? [], centres: next.centres ?? [] });
  const fit = useMemo(() => (centres.length ? fitPattern(data, centres, settings.step) : null), [data, centres, settings.step]);

  const conditions: RunFact[] = [
    { label: "Sample", value: name },
    { label: "Radiation", value: "Cu Kα₁ 1.5406 Å, Kα₂ 1.54439 Å" },
    ...(session.unknown ? [] : [{ label: "True size and strain", value: `${params.D} nm, ${params.strain.toFixed(2)}%` }]),
  ];
  function record() {
    if (!fit || locked) return;
    const nearest = (x: number) => {
      const list = standard ? LAB6_REF_PEAKS.map((p) => ({ ...p, isImpurity: false })) : [...expected.primary, ...expected.impurity];
      const best = list.reduce((a, b) => (Math.abs(b.twoTheta - x) < Math.abs(a.twoTheta - x) ? b : a));
      return Math.abs(best.twoTheta - x) < 0.6 ? (best.isImpurity ? "impurity" : best.hkl.join(" ")) : "unassigned";
    };
    const { runId, ids } = session.record(
      name,
      conditions,
      fit.peaks.map((p) => ({
        card: standard ? STANDARD : card,
        hkl: session.unknown && !standard ? "unassigned" : nearest(p.x0),
        twoTheta: p.x0,
        twoThetaErr: p.x0Err,
        fwhm: p.w,
        fwhmErr: p.wErr,
        ...settings,
      })),
    );
    // Fitting a peak again under the same settings replaces the earlier reading, and says so
    fit.peaks.forEach((p, i) =>
      readings
        .filter((r) => !r.excluded && (r.values.card === STANDARD) === standard && Math.abs(Number(r.values.twoTheta) - p.x0) < 0.35 && Object.entries(settings).every(([k, v]) => r.values[k] === v))
        .forEach((r) => setExcluded(LAB, runId, r.id, true, `Refitted as reading ${ids[i]}`)),
    );
    choose({});
  }

  // ---- instrument calibration: from this run, or else the latest run that has one
  const calibrationFor = (slit: DivergenceSlit, ka2: string): Calibration | null => {
    const runs = [...(run ? [run] : []), ...book.runs.filter((r) => r.id !== run?.id).reverse()];
    for (const r of runs) {
      const list = r.readings.map(peakOf).filter((p) => p.card === STANDARD && !p.excluded && p.slit === slit && p.ka2 === ka2);
      const found = calibrate(list);
      if (found) return { params: found, peaks: list, source: r.id === run?.id ? "this run" : `run ${r.number}` };
    }
    return null;
  };
  const calibration = calibrationFor(settings.slit, settings.ka2);
  const standardCount = peaks.filter((p) => p.card === STANDARD && !p.excluded && p.slit === settings.slit && p.ka2 === settings.ka2).length;

  const corrected = peaks.map((p) => {
    const width = p.card === STANDARD ? p.fwhm : sampleWidth(p.fwhm, p.theta, calibrationFor(p.slit, p.ka2)?.params ?? null);
    const beta = (width * Math.PI) / 180;
    return { ...p, width, beta, size: (SCHERRER_K * LAMBDA_NM) / (beta * Math.cos(p.theta)) };
  });
  // An index only counts with the card it was read from
  const indexed = corrected.filter((p): p is (typeof corrected)[number] & { hkl: Hkl } => !p.excluded && p.card === card && p.hkl !== null);

  // ---- analysis
  const wh = indexed.map((p) => ({ x: 4 * Math.sin(p.theta), y: p.beta * Math.cos(p.theta) })).sort((a, b) => a.x - b.x);
  const whFit = wh.length >= MIN_PEAKS ? linearFit(wh) : null;
  const sizes = indexed.map((p) => p.size);
  const meanSize = sizes.reduce((a, v) => a + v, 0) / sizes.length;
  const lattice = fitLattice(
    material.system,
    indexed.map((p) => {
      const [h, k, l] = p.hkl;
      const Y = 1 / (LAMBDA_NM / (2 * Math.sin(p.theta))) ** 2;
      if (material.system === "cubic") return { X1: h * h + k * k + l * l, X2: 0, Y };
      return { X1: material.system === "tetragonal" ? h * h + k * k : (4 / 3) * (h * h + h * k + k * k), X2: l * l, Y };
    }),
  );
  const latticeText = lattice ? `a = ${(lattice.aNm * 10).toFixed(4)} Å${lattice.cNm ? `, c = ${(lattice.cNm * 10).toFixed(4)} Å` : ""}` : "";
  const reference = referencePeaks(card);
  const spanOf = (points: Array<{ x: number }>) => ({ from: Math.min(...points.map((p) => p.x)), to: Math.max(...points.map((p) => p.x)) });

  let plot: PlotView | undefined;
  let result: Result;
  let hint: string;
  let footnote: string;
  let facts: RunFact[] = [];
  let title = "";
  if (view === "calibration") {
    const points = (calibration?.peaks ?? []).map((p) => ({ x: Math.tan(p.theta), y: p.fwhm ** 2 })).sort((a, b) => a.x - b.x);
    title = `Instrument calibration, ${SLIT_SPECS[settings.slit].label} slit`;
    hint = "LaB₆ has large, strain-free crystals, so its peak widths come from the instrument alone.";
    footnote = "FWHM² = U tan²θ + V tan θ + W. It is removed from every sample peak taken with the same slit and Kα₂ setting.";
    if (calibration) {
      const { U, V, W, r2 } = calibration.params;
      plot = { mode: "points", description: "Width of the standard's peaks", xLabel: "tan θ", yLabel: "FWHM² (degrees²)", points, fit: { at: (x) => cagliotiFwhm2(Math.atan(x), calibration.params), ...spanOf(points) } };
      result = { lead: "U, V, W =", value: `${U.toFixed(5)}, ${V.toFixed(5)}, ${W.toFixed(5)}`, rest: `R² = ${(r2 ?? 0).toFixed(3)}, ${points.length} peaks from ${calibration.source}` };
      facts = [{ label: "U, V, W", value: `${U.toFixed(5)}, ${V.toFixed(5)}, ${W.toFixed(5)}` }, { label: "Peaks", value: `${points.length}, from ${calibration.source}` }];
    } else {
      result = {
        missing: standardCount >= 4
          ? "These peaks don't give a physical curve. Record more of them, from low to high angle, with Kα₂ stripped."
          : `${standardCount} of at least 4 peaks recorded with this slit and Kα₂ setting. Put the LaB₆ standard on the stage.`,
      };
    }
  } else if (view === "wh") {
    title = "Williamson–Hall fit";
    hint = "The intercept comes from the crystallite size, and the slope from strain.";
    footnote = `D = ${SCHERRER_K} × ${LAMBDA_NM} nm / intercept, and strain = slope (× 100 for per cent).${whFit ? ` For a 95% interval, multiply each error by ${T95[Math.min(whFit.dof, 10) - 1]} (${whFit.dof} degrees of freedom).` : ""}`;
    if (wh.length >= 2) plot = { mode: "points", description: "Williamson–Hall plot", xLabel: "4 sin θ", yLabel: "β cos θ (mrad)", points: wh.map((p) => ({ x: p.x, y: 1000 * p.y })), fit: whFit ? { at: (x) => 1000 * (whFit.slope * x + whFit.intercept), ...spanOf(wh) } : undefined };
    if (whFit) {
      const intercept = `${whFit.intercept.toFixed(6)} ± ${whFit.interceptErr.toFixed(6)} rad`;
      const slope = `${whFit.slope.toFixed(6)} ± ${whFit.slopeErr.toFixed(6)}`;
      result = { lead: "Intercept", value: intercept, rest: `and slope ${slope}, R² = ${whFit.r2.toFixed(3)}, ${wh.length} peaks` };
      facts = [
        { label: "Intercept", value: intercept },
        { label: "Slope", value: slope },
        { label: "R² and degrees of freedom", value: `${whFit.r2.toFixed(4)}, ${whFit.dof}` },
        { label: "Mean Scherrer size", value: `${meanSize.toFixed(1)} nm` },
      ];
    } else result = { missing: `${wh.length} of at least ${MIN_PEAKS} indexed peaks. Use peaks from low to high angle.` };
  } else {
    title = "Lattice fit";
    hint = `How far each peak lies from its place on the ${material.label} card.`;
    footnote = "A shift that grows steadily with angle means the lattice differs from the card. A peak far off the trend is probably indexed wrongly.";
    const points = indexed.map((p) => ({ x: p.twoTheta, y: p.twoTheta - (reference.find((r) => r.hkl.join() === p.hkl.join())?.twoTheta ?? p.twoTheta) })).sort((a, b) => a.x - b.x);
    if (points.length >= 2) plot = { mode: "points", description: "Shift of each peak from the card", xLabel: "2θ (degrees)", yLabel: "Measured − card (degrees)", points };
    const card0 = `card: a = ${material.a.toFixed(4)} Å${material.c ? `, c = ${material.c.toFixed(4)} Å` : ""}`;
    result = lattice ? { lead: "Lattice", value: latticeText, rest: `(${card0})` } : { missing: material.system === "cubic" ? "Index at least 2 peaks." : "Index at least 2 peaks with different l, such as an (00l) and an (hk0)." };
    if (lattice) facts = [{ label: "Lattice", value: latticeText }, { label: "Reference", value: card0 }];
  }
  const used = view === "calibration" ? (calibration?.source === "this run" ? calibration.peaks : []) : indexed;
  const signature = facts.length ? `${run?.id}|${view}|${card}|${facts.map((f) => f.value).join()}` : "";
  function saveAnalysis() {
    if (!run || !facts.length) return;
    const correction = calibration ? `${SLIT_SPECS[settings.slit].label} slit, from ${calibration.source}` : "none (not calibrated)";
    addAnalysis(LAB, run.id, title, [
      ...(used.length ? [{ label: "Peaks used", value: used.map((p) => `#${p.id} (${p.hkl?.join("") ?? "?"})`).join(", ") }] : []),
      ...(view === "wh" ? [{ label: "Instrument correction", value: correction }] : []),
      ...facts,
    ]);
    setSaved(signature);
  }

  // ---- answers
  const number = (key: string) => ({ student: parseNumber(answers[key]), studentErr: parseNumber(answers[`${key}Err`]) });
  const strain = number("strain");
  const rows: ScoreRow[] = [
    { label: "Main phase", unit: "", truth: MATERIALS[unknown.phase].label, student: answers.phase || null },
    { label: "Impurity", unit: "", truth: unknown.impurity ? MATERIALS[unknown.impurity].label : "none", student: answers.impurity || null },
    { label: "Size D", unit: "nm", truth: unknown.D, ...number("D"), tolerancePct: 15 },
    { label: "Strain", unit: "%", truth: unknown.strainPct, ...strain, student: strain.student === null ? null : Math.abs(strain.student), tolerancePct: 25, toleranceAbs: 0.03 },
    { label: "a", unit: "Å", truth: unknown.a, ...number("a"), tolerancePct: 0.1 },
    ...(unknown.c === undefined ? [] : [{ label: "c", unit: "Å", truth: unknown.c, ...number("c"), tolerancePct: 0.1 }]),
  ];
  const samplePeaks = peaks.filter((p) => !p.excluded && p.card !== STANDARD).length;

  const menu = <K extends keyof Settings>(key: K, label: string, options: Array<{ value: string; label: string }>, read: (v: string) => Settings[K]): Control => ({
    kind: "menu",
    label,
    options,
    value: String(settings[key]),
    onChange: (v) => setSettings({ ...settings, [key]: read(v) }),
  });
  const sticks = standard ? LAB6_REF_PEAKS : reference;
  const strongest = Math.max(...sticks.map((p) => p.I));
  const several = grouping === "many";

  return {
    summary: "Identify a powder from its diffraction pattern, then measure its crystallite size, strain and lattice.",
    samples: session.samples,
    stage: {
      name: standard ? "LaB₆ standard" : name,
      visual: {
        kind: "plot",
        plot: {
          mode: "line",
          description: `Diffraction pattern, ${standard ? "LaB₆ standard" : name}`,
          xLabel: "2θ (degrees)",
          yLabel: "Counts",
          xRange: RANGE,
          points: data,
          fit: fit ? { at: (x) => fit.b0 + fit.b1 * x + fit.peaks.reduce((a, p) => a + p.A * Math.exp(-4 * Math.LN2 * ((x - p.x0) / p.w) ** 2), 0), from: fit.window[0], to: fit.window[1] } : undefined,
          marks,
          sticks: { label: `Reference card: ${standard ? "LaB₆" : material.label}`, items: sticks.map((p) => ({ x: p.twoTheta, height: 0.3 + (0.7 * p.I) / strongest, name: `(${p.hkl.join(" ")}) ${p.twoTheta.toFixed(2)}°` })) },
          onPick: instrument.busy || !data.length ? undefined : (x) => (several ? choose({ marks: [...marks, x] }) : choose({ centres: [x] })),
        },
      },
      run: instrument.view({
        onRun: startScan,
        measured: data.length > 0,
        note: counts && instrument.busy ? `${((counts.length * settings.time) / 60).toFixed(0)} of ${minutes.toFixed(0)} min, 2θ = ${(RANGE[0] + counts.length * settings.step).toFixed(1)}°` : `${minutes.toFixed(0)} min scan`,
      }),
      result: fit
        ? {
            lead: fit.peaks.length > 1 ? "Peaks at" : "Peak at",
            value: `${fit.peaks.map((p) => `${p.x0.toFixed(3)} ± ${p.x0Err.toFixed(3)}`).join(", ")}°`,
            rest: `width ${fit.peaks.map((p) => `${p.w.toFixed(3)} ± ${p.wErr.toFixed(3)}`).join(", ")}°`,
          }
        : { missing: !data.length ? "Press Run to scan. Photons are counted step by step, so every run is a little different." : centres.length ? "No sound fit there. Click closer to the top of a peak, or fit overlapping peaks together." : several ? "Click the top of each overlapping peak, then fit them together." : "Click the top of a peak to fit it." },
      controls: [
        { kind: "menu", label: "On the stage", value: onStage, options: [{ value: "sample", label: "Sample" }, { value: "standard", label: "LaB₆ standard" }], onChange: (v) => setOnStage(v as typeof onStage) },
        menu("step", "Step", STEP_OPTIONS.map((v) => ({ value: String(v), label: `${v}°` })), (v) => Number(v) as StepSizeDeg),
        menu("time", "Time per step", COUNT_TIME_OPTIONS.map((v) => ({ value: String(v), label: `${v} s` })), (v) => Number(v) as CountTimeSec),
        menu("slit", "Divergence slit", SLIT_OPTIONS.map((v) => ({ value: v, label: SLIT_SPECS[v].label })), (v) => v as DivergenceSlit),
        menu("ka2", "Kα₂ line", [{ value: "present", label: "Left in" }, { value: "stripped", label: "Stripped" }], (v) => v as Settings["ka2"]),
        { kind: "menu", label: "Fit peaks", value: grouping, options: [{ value: "one", label: "One at a time" }, { value: "many", label: "Overlapping together" }], onChange: (v) => { setGrouping(v); choose({}); } },
        ...(session.unknown
          ? [{ kind: "menu", label: "Reference card", value: card, options: PRESETS, onChange: (v: string) => setCardPick({ sample: sampleId, card: v as MaterialKey }) } as Control]
          : ([
              { kind: "slider", label: "Crystallite size", unit: "nm", min: 5, max: 80, step: 1, digits: 0, value: params.D, onChange: (v) => session.setParam("D", v) },
              { kind: "slider", label: "Strain", unit: "%", min: 0, max: 1, step: 0.01, digits: 2, value: params.strain, onChange: (v) => session.setParam("strain", v) },
              { kind: "menu", label: "Impurity", value: String(params.trace), options: [{ value: "0", label: "None" }, { value: "1", label: "Trace of another oxide" }], onChange: (v) => session.setParam("trace", Number(v)) },
            ] as Control[])),
      ],
      actions: [
        ...(several ? [{ label: "Clear marks", onPress: () => choose({}), disabled: !marks.length }, { label: `Fit ${marks.length} marked ${marks.length === 1 ? "peak" : "peaks"}`, onPress: () => choose({ centres: marks }), disabled: !marks.length, main: marks.length > 0 }] : []),
        { label: fit && fit.peaks.length > 1 ? `Record ${fit.peaks.length} peaks` : "Record peak", onPress: record, main: data.length > 0 && !marks.length, disabled: !fit || locked, why: locked ? "This run is submitted" : "Fit a peak first" },
      ],
      message: locked
        ? { tone: "warning", text: "This run is submitted. Start a new sample to keep recording." }
        : !standard && !calibration
          ? { tone: "warning", text: "Not calibrated for this slit and Kα₂ setting, so widths still include the instrument's own. Put the LaB₆ standard on the stage and record at least four peaks." }
          : undefined,
    },
    readings: {
      title: "Peaks",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Each peak you record also goes to your Record Book.",
      table: {
        id: "sim-readings",
        columns: ["#", "From", "hkl", "2θ (°)", "Width (°)", "Corrected (°)", "Scherrer size (nm)"],
        // the sample first, each list from low to high angle
        rows: [...corrected].sort((a, b) => Number(a.card === STANDARD) - Number(b.card === STANDARD) || a.twoTheta - b.twoTheta).map((p) => {
          const own = p.card === STANDARD;
          const current = p.card === card ? (p.impurity ? "impurity" : (p.hkl?.join(" ") ?? "unassigned")) : "unassigned";
          return {
            id: p.id,
            excluded: p.excluded,
            cells: [String(p.id), own ? "LaB₆" : "Sample", own ? (p.hkl?.join(" ") ?? "—") : current, p.twoTheta.toFixed(3), p.fwhm.toFixed(3), own ? "—" : p.width.toFixed(3), own ? "—" : p.size.toFixed(1)],
            choice:
              session.unknown && !own && !locked
                ? {
                    column: 2,
                    label: `Index of reading ${p.id}`,
                    value: current,
                    options: [{ value: "unassigned", label: "Choose hkl" }, ...reference.map((r) => ({ value: r.hkl.join(" "), label: `${r.hkl.join(" ")} (${r.twoTheta.toFixed(2)}°)` })), { value: "impurity", label: "Impurity" }],
                    onChange: (v: string) => {
                      if (!run) return;
                      annotateReading(LAB, run.id, p.id, "card", card);
                      annotateReading(LAB, run.id, p.id, "hkl", v);
                    },
                  }
                : undefined,
            action: { label: p.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, p.id, !p.excluded) },
          };
        }),
      },
    },
    analysis: {
      note: indexed.length ? `${indexed.length} indexed ${indexed.length === 1 ? "peak" : "peaks"}` : undefined,
      views: { kind: "switch", label: "Analysis", value: view, options: [{ value: "calibration", label: "Calibration" }, { value: "wh", label: "Size and strain" }, { value: "lattice", label: "Lattice" }], onChange: setView },
      hint,
      plot,
      result,
      save: { label: facts.length && saved === signature ? "Saved to record" : "Save analysis to record", onPress: saveAnalysis, disabled: !facts.length || !run || locked || saved === signature },
      footnote,
    },
    facts: [
      { title: `${material.label} card`, facts: [["Crystal system", material.system], ["a", `${material.a.toFixed(4)} Å`], ...(material.c ? [["c", `${material.c.toFixed(4)} Å`] as [string, string]] : [])] },
      ...(session.unknown
        ? []
        : [
            {
              title: "Show true values",
              folded: true,
              facts: [["Size D", `${params.D} nm`], ["Strain", `${params.strain.toFixed(2)}%`], ["Impurity", trace ? MATERIALS[trace].label : "none"]] as Array<[string, string]>,
              note: "Practise here, then switch to an unknown sample, where these stay hidden.",
            },
          ]),
    ],
    answers:
      session.unknown && !locked
        ? {
            fields: [
              { key: "phase", label: "Main phase", options: PRESETS.map((p) => p.label) },
              { key: "impurity", label: "Impurity", options: ["none", ...PRESETS.map((p) => p.label)] },
              { key: "D", label: "Crystallite size D (nm)", hint: "e.g. 24" },
              { key: "strain", label: "Strain (%)", hint: "e.g. 0.25" },
              { key: "a", label: "Lattice a (Å)", hint: "e.g. 4.123" },
              { key: "c", label: "Lattice c (Å)", hint: "not for cubic" },
            ],
            values: answers,
            onChange: session.setAnswers,
            blocked: samplePeaks >= MIN_PEAKS ? undefined : `Record at least ${MIN_PEAKS} sample peaks first.`,
            onSubmit: () => session.submit(rows),
          }
        : undefined,
    score: session.unknown ? run?.score : undefined,
  };
}
