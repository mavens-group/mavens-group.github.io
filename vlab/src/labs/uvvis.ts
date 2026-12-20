import { useMemo, useRef, useState } from "react";
import type { Control, LabView, PlotView } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import { gaussian, makeRng } from "../utils/rng";
import { addAnalysis, setExcluded } from "../utils/runStore";
import { parseNumber, type ScoreRow } from "../utils/score";
import { linearFit } from "../utils/stats";
import { FILMS, K0, LAMBDA_MAX, LAMBDA_MIN, UV_PRESETS, correct, crossing, sweep, taucPoints, toAbsorbance, trueGap, unknownUvSample, type PresetKey, type ScanSettings, type Specimen, type UvSample } from "../utils/uvvis";

const LAB = "uvvis";
const PRESETS = (Object.keys(UV_PRESETS) as PresetKey[]).map((value) => ({ value, label: UV_PRESETS[value].label }));
const BLANK = "Blank substrate";
const SPECIMENS: Array<{ value: Specimen; label: string }> = [
  { value: "blank", label: BLANK },
  { value: "thin", label: FILMS.thin.label },
  { value: "medium", label: FILMS.medium.label },
  { value: "thick", label: FILMS.thick.label },
];
const COUNT = LAMBDA_MAX - LAMBDA_MIN + 1;
const labelOf = (s: Specimen) => SPECIMENS.find((x) => x.value === s)?.label ?? s;
const TAUC: [number, number] = [1.6, 4.9]; // eV

export function useUvvisLab(): LabView {
  const session = useLabSession(LAB, PRESETS, { R: 3 });
  const { run, locked, answers } = session;
  const [settings, setSettings] = useState<ScanSettings>({ specimen: "blank", slitNm: 1, averages: 4 });
  const [live, setLive] = useState<{ owner: string; settings: ScanSettings; data: Array<number | null>; sweeps: number; recorded: boolean } | null>(null);
  const [filmPick, setFilmPick] = useState("");
  const [blankPick, setBlankPick] = useState("");
  const [zeroText, setZeroText] = useState("");
  const [power, setPower] = useState("direct");
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  const [saved, setSaved] = useState("");
  const rng = useRef(makeRng(Date.now() % 1e9));

  const sample: UvSample = useMemo(
    () => (session.unknown ? unknownUvSample(makeRng(session.seed)) : { ...UV_PRESETS[session.preset as PresetKey], R: session.params.R }),
    [session.unknown, session.seed, session.preset, session.params.R],
  );
  const name = session.unknown ? `Unknown oxide ${session.seed}` : `${sample.label}, R = ${sample.R.toFixed(1)} nm (known sample)`;

  // ---- scans. A scan belongs to the sample it was taken from.
  const owner = `${session.unknown}|${session.seed}|${session.preset}|${session.params.R}`;
  const shown = live?.owner === owner ? live : null;
  const readings = run?.readings ?? [];
  const usable = readings.filter((r) => !r.excluded && r.series);
  const blanks = usable.filter((r) => r.values.specimen === BLANK);
  const films = usable.filter((r) => r.values.specimen !== BLANK);

  // The light sweeps from long to short wavelength, again and again, and the detector keeps a running average
  const beam = useRef({ sum: [] as number[], hits: [] as number[], current: [] as number[], measured: 0 });
  const showBeam = (sweeps: number) =>
    setLive({ owner, settings, data: beam.current.sum.map((s, i) => (beam.current.hits[i] ? toAbsorbance(s / beam.current.hits[i]) : null)), sweeps, recorded: false });
  const instrument = useRun({
    onProgress: (done) => {
      const b = beam.current;
      for (const target = Math.floor(done * settings.averages * COUNT); b.measured < target; b.measured += 1) {
        const step = b.measured % COUNT;
        if (step === 0) b.current = sweep(sample, { ...settings, averages: 1 }, () => gaussian(rng.current));
        const i = COUNT - 1 - step;
        b.sum[i] += b.current[i];
        b.hits[i] += 1;
      }
      showBeam(Math.floor(b.measured / COUNT));
    },
    onEnd: () => {
      // Only whole sweeps count, so that every wavelength has been averaged equally
      const b = beam.current;
      const whole = Math.floor(b.measured / COUNT);
      if (whole > 0) b.sum.forEach((_, i) => { if (b.hits[i] > whole) { b.sum[i] -= b.current[i]; b.hits[i] -= 1; } });
      showBeam(whole);
    },
  });
  function startScan() {
    beam.current = { sum: new Array<number>(COUNT).fill(0), hits: new Array<number>(COUNT).fill(0), current: [], measured: 0 };
    setLive(null);
    instrument.start(1.6 + 0.4 * (settings.averages - 1));
  }
  const full = shown && shown.sweeps > 0 && !instrument.busy ? shown.data.map((v) => v ?? 0) : null;
  function recordScan() {
    if (!shown || !full || shown.recorded || locked) return;
    session.record(
      name,
      [
        { label: "Sample", value: name },
        { label: "Bulk band gap", value: `${sample.bulkGap.toFixed(2)} eV` },
        { label: "Effective masses", value: `electron ${sample.me}, hole ${sample.mh}` },
        { label: "Range", value: `${LAMBDA_MIN} to ${LAMBDA_MAX} nm, 1 nm steps` },
      ],
      [{ specimen: labelOf(shown.settings.specimen), slit: shown.settings.slitNm, averages: shown.sweeps, max: Math.max(...full) }],
      [full],
    );
    setLive({ ...shown, recorded: true });
  }

  // ---- Tauc analysis of recorded scans
  const film = films.find((r) => String(r.id) === filmPick) ?? films.at(-1);
  const blank = blankPick === "none" ? undefined : (blanks.find((r) => String(r.id) === blankPick) ?? blanks.at(-1));
  const zero = parseNumber(zeroText);
  const zeroAt = zero !== null && zero >= LAMBDA_MIN && zero <= LAMBDA_MAX ? zero : null;
  const n = power === "direct" ? 2 : 0.5;
  const points = useMemo(
    () => (film?.series ? taucPoints(correct(film.series, blank?.series ?? null, zeroAt), n).filter((p) => p.x >= TAUC[0] && p.x <= TAUC[1]) : []),
    [film, blank, zeroAt, n],
  );
  const from = parseNumber(fromText);
  const to = parseNumber(toText);
  const window: [number, number] | undefined = from !== null && to !== null ? [Math.min(from, to), Math.max(from, to)] : undefined;
  const used = window ? points.filter((p) => p.x >= window[0] && p.x <= window[1]) : [];
  const line = used.length >= 5 ? linearFit(used) : null;
  const fit = line && line.slope > 0 ? { ...line, ...crossing(used, line) } : null;
  const signature = fit ? `${run?.id}|${film?.id}|${blank?.id}|${zeroAt}|${power}|${fit.gap}` : "";

  /** First click starts the window, second click ends it. */
  function pick(x: number) {
    const value = x.toFixed(2);
    if (from === null || to !== null) {
      setFromText(value);
      setToText("");
    } else setToText(value);
  }
  function saveFit() {
    if (!fit || !run || !film || !window) return;
    addAnalysis(LAB, run.id, `Tauc fit, ${power} (n = ${n === 2 ? "2" : "1/2"})`, [
      { label: "Scans used", value: `film #${film.id} (${film.values.specimen}), ${blank ? `blank #${blank.id}` : "no blank"}` },
      { label: "Zeroed at", value: zeroAt === null ? "not zeroed" : `${zeroAt} nm` },
      { label: "Window", value: `${window[0].toFixed(2)} to ${window[1].toFixed(2)} eV, ${used.length} points` },
      { label: "Slope and intercept", value: `${fit.slope.toPrecision(5)}, ${fit.intercept.toPrecision(5)}` },
      { label: "Meets the energy axis at", value: `${fit.gap.toFixed(4)} ± ${Math.max(fit.err, 0.0001).toFixed(4)} eV (fit error only)` },
      { label: "R²", value: fit.r2.toFixed(5) },
    ]);
    setSaved(signature);
  }
  const tauc: PlotView = {
    mode: "line",
    description: "Tauc plot",
    xLabel: "Photon energy hν (eV)",
    yLabel: n === 2 ? "(A·hν)²" : "(A·hν)^½",
    xRange: TAUC,
    points,
    fit: fit && window ? { at: (x) => fit.slope * x + fit.intercept, from: fit.gap, to: window[1] + 0.12 } : undefined,
    window,
    marks: from !== null && to === null ? [from] : undefined,
    onPick: pick,
  };

  const number = (key: string) => ({ student: parseNumber(answers[key]), studentErr: parseNumber(answers[`${key}Err`]) });
  const rows: ScoreRow[] = [
    { label: "Transition", unit: "", truth: sample.transition, student: answers.type || null },
    { label: "Band gap", unit: "eV", truth: trueGap(sample), ...number("Eg"), tolerancePct: 0, toleranceAbs: 0.035 },
    { label: "Mean radius", unit: "nm", truth: sample.R, ...number("R"), tolerancePct: 10 },
  ];

  return {
    summary: "Scan a nanoparticle film, decide whether its gap is direct or indirect, and find the particle size from the shift of the gap.",
    samples: session.samples,
    stage: {
      name,
      visual: shown
        ? {
            kind: "plot",
            plot: {
              mode: "line",
              description: `Absorbance of ${labelOf(shown.settings.specimen)}`,
              xLabel: "Wavelength (nm)",
              yLabel: "Absorbance",
              xRange: [LAMBDA_MIN, LAMBDA_MAX],
              points: shown.data.map((y, i) => ({ x: LAMBDA_MIN + i, y })),
            },
          }
        : { kind: "empty", text: "Start with the blank substrate, and press Run. Every film is measured against it." },
      run: instrument.view({ onRun: startScan, measured: Boolean(shown), note: instrument.busy ? `Sweep ${Math.min((shown?.sweeps ?? 0) + 1, settings.averages)} of ${settings.averages}` : shown ? `${shown.sweeps} ${shown.sweeps === 1 ? "sweep" : "sweeps"} measured` : undefined }),
      controls: [
        { kind: "menu", label: "In the beam", value: settings.specimen, options: SPECIMENS, onChange: (v) => setSettings({ ...settings, specimen: v as Specimen }) },
        { kind: "menu", label: "Slit width", value: String(settings.slitNm), options: [0.5, 1, 2, 5].map((v) => ({ value: String(v), label: `${v} nm` })), onChange: (v) => setSettings({ ...settings, slitNm: Number(v) }) },
        { kind: "menu", label: "Scans to average", value: String(settings.averages), options: ["1", "4", "16"].map((v) => ({ value: v, label: v })), onChange: (v) => setSettings({ ...settings, averages: Number(v) }) },
        ...(session.unknown ? [] : [{ kind: "slider", label: "Particle radius", unit: "nm", min: 1.5, max: 8, step: 0.1, digits: 1, value: session.params.R, onChange: (v: number) => session.setParam("R", v) } as Control]),
      ],
      actions: [
        { label: shown?.recorded ? "Scan recorded" : "Record scan", onPress: recordScan, main: Boolean(full && !shown?.recorded), disabled: !full || shown?.recorded || locked, why: "Run at least one whole sweep first" },
      ],
      message: locked ? { tone: "warning", text: "This run is submitted. Start a new sample to keep recording." } : undefined,
    },
    readings: {
      title: "Scans",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Each scan you record also goes to your Record Book.",
      table: {
        id: "sim-readings",
        columns: ["#", "Specimen", "Slit (nm)", "Averaged", "Highest absorbance"],
        rows: readings.map((r) => ({
          id: r.id,
          excluded: r.excluded,
          cells: [String(r.id), String(r.values.specimen), String(r.values.slit), String(r.values.averages), Number(r.values.max).toFixed(3)],
          action: { label: r.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, r.id, !r.excluded) },
        })),
      },
    },
    analysis: {
      empty: film ? undefined : "Record a scan of the blank and of at least one film. The analysis uses recorded scans only.",
      views: { kind: "switch", label: "Tauc power", value: power, options: [{ value: "direct", label: "Direct: (A·hν)²" }, { value: "indirect", label: "Indirect: (A·hν)^½" }], onChange: setPower },
      controls: [
        { kind: "menu", label: "Film scan", value: String(film?.id ?? ""), options: films.map((r) => ({ value: String(r.id), label: `#${r.id} ${r.values.specimen}` })), onChange: setFilmPick },
        { kind: "menu", label: "Subtract blank", value: String(blank?.id ?? "none"), options: [{ value: "none", label: "None" }, ...blanks.map((r) => ({ value: String(r.id), label: `#${r.id}` }))], onChange: setBlankPick },
        { kind: "entry", label: "Set to zero at", unit: "nm", value: zeroText, onChange: setZeroText },
        { kind: "entry", label: "Fit from", unit: "eV", value: fromText, onChange: setFromText },
        { kind: "entry", label: "Fit to", unit: "eV", value: toText, onChange: setToText },
      ],
      hint: "Set the spectrum to zero where the film is clear. Then click the plot twice to mark the straight part of the rise, or type the two energies.",
      plot: tauc,
      result: fit
        ? { lead: "Meets the energy axis at", value: `${fit.gap.toFixed(4)} ± ${Math.max(fit.err, 0.0001).toFixed(4)} eV`, rest: `R² = ${fit.r2.toFixed(5)}, ${used.length} points` }
        : { missing: "A fit needs at least five points on a rising part of the plot." },
      save: { label: fit && saved === signature ? "Saved to record" : "Save fit to record", onPress: saveFit, disabled: !fit || locked || saved === signature },
      footnote: `The ± is the fit error only: move the window and compare films to find the real uncertainty. Then R = √[${K0.toFixed(3)} (1/${sample.me} + 1/${sample.mh}) / (E_g − ${sample.bulkGap.toFixed(2)})] nm.`,
    },
    facts: [
      { title: "Sample", facts: [["Bulk band gap", `${sample.bulkGap.toFixed(2)} eV`], ["Electron mass", `${sample.me} m₀`], ["Hole mass", `${sample.mh} m₀`], ["Films", "100, 200 and 400 nm"]] },
      ...(session.unknown
        ? []
        : [
            {
              title: "Show true values",
              folded: true,
              facts: [
                ["Transition", sample.transition],
                ["Gap of the film", `${trueGap(sample).toFixed(3)} eV`],
                ["Shift from bulk", `${(trueGap(sample) - sample.bulkGap).toFixed(3)} eV`],
                ["Left after the blank", `${sample.offset} absorbance`],
              ] as Array<[string, string]>,
              note: "Practise here, then switch to an unknown sample, where these stay hidden.",
            },
          ]),
    ],
    answers:
      session.unknown && !locked
        ? {
            fields: [
              { key: "type", label: "Transition", options: ["direct", "indirect"] },
              { key: "Eg", label: "Band gap of the film (eV)", hint: "e.g. 3.1" },
              { key: "R", label: "Mean particle radius (nm)", hint: "e.g. 2.4" },
            ],
            values: answers,
            onChange: session.setAnswers,
            blocked: film ? undefined : "Record at least one film scan first.",
            onSubmit: () => session.submit(rows),
          }
        : undefined,
    score: session.unknown ? run?.score : undefined,
  };
}
