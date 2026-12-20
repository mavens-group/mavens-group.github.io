import { useEffect, useMemo, useRef, useState } from "react";
import type { LabView, PlotView, Shape } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import { gaussian, makeRng } from "../utils/rng";
import { addAnalysis, setExcluded } from "../utils/runStore";
import { parseNumber, type ScoreRow } from "../utils/score";
import { linearFit } from "../utils/stats";
import { COMPLIANCE_V, HALL_MATERIALS, HALL_PRESETS, T_MAX, T_MIN, UNKNOWN_MATERIALS, majorityMobility, measure, polaritySets, unknownSample, type PresetKey, type SignedReading } from "../utils/hall";

const LAB = "hall-effect";
const PRESETS = (Object.keys(HALL_PRESETS) as PresetKey[]).map((value) => ({ value, label: value }));
const POLARITIES = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
const signed = (v: number, digits: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(digits)}`;

type PlotKind = "field" | "gap" | "sign";
const PLOTS: Record<PlotKind, { label: string; x: string; y: string; hint: string; unit: string }> = {
  field: { label: "Hall voltage", x: "I·B (mA·T)", y: "V_H (mV)", hint: "At one temperature, change the field or the current. The slope is R_H / t.", unit: "V/(A·T)" },
  gap: { label: "Resistance", x: "1000 / T (1/K)", y: "ln(V_L / I in Ω)", hint: "Choose the temperatures where conduction is intrinsic. There the slope equals E_g / (2000 k).", unit: "K (per 1000/T)" },
  sign: { label: "Temperature", x: "T (K)", y: "V_H / (I·B) (V/(A·T))", hint: "A flat region means a fixed carrier density. Look for where it ends, and for a change of sign.", unit: "" },
};

function bench(iSign: number, bSign: number, field: number): Shape[] {
  const right = iSign > 0;
  const arrow = (from: number, to: number): Shape => ({ shape: "arrow", from: [right ? from : to, 84], to: [right ? to : from, 84] });
  return [
    { shape: "body", x: 50, y: 52, w: 280, h: 64 },
    ...(field > 0 ? [70, 130, 190, 250, 310].map((x): Shape => ({ shape: bSign > 0 ? "fieldOut" : "fieldIn", x, y: 84, strength: field / 0.5 })) : []),
    arrow(12, 46),
    arrow(334, 368),
    { shape: "wire", points: [[186, 52], [186, 28]] },
    ...[100, 194, 280].map((x): Shape => ({ shape: "wire", points: [[x, 116], [x, 142]] })),
    { shape: "label", x: 26, y: 70, text: "I", strong: true },
    { shape: "label", x: 186, y: 20, text: "V_H −" },
    { shape: "label", x: 194, y: 157, text: "V_H +" },
    { shape: "label", x: 100, y: 157, text: "V_L +" },
    { shape: "label", x: 280, y: 157, text: "V_L −" },
    { shape: "label", x: 330, y: 42, text: field === 0 ? "Field off" : bSign > 0 ? "Field towards you" : "Field away from you", align: "end" },
  ];
}

export function useHallLab(): LabView {
  const session = useLabSession(LAB, PRESETS);
  const { run, locked, answers } = session;
  const [T, setT] = useState(300);
  const [current, setCurrent] = useState(1);
  const [field, setField] = useState(0.2);
  const [iSign, setISign] = useState(1);
  const [bSign, setBSign] = useState(1);
  const [plot, setPlot] = useState<PlotKind>("field");
  const [fitT, setFitT] = useState("");
  const [fromT, setFromT] = useState("400");
  const [saved, setSaved] = useState("");

  const rng = useRef(makeRng(Date.now() % 1e9));
  const [noise, setNoise] = useState<[number, number]>(() => {
    const first = makeRng((Date.now() + 1) % 1e9);
    return [gaussian(first), gaussian(first)];
  });
  const draw = (): [number, number] => [gaussian(rng.current), gaussian(rng.current)];
  // The stage follows the set temperature, and the sample follows the stage more slowly
  const [heat, setHeat] = useState({ stage: 300, sample: 300 });
  const settled = Math.abs(heat.stage - T) < 0.25 && Math.abs(heat.sample - T) < 0.25;
  useEffect(() => {
    if (settled) return;
    const timer = setInterval(
      () =>
        setHeat((h) => {
          const stage = h.stage + (T - h.stage) * 0.3;
          return { stage, sample: h.sample + (stage - h.sample) * 0.2 };
        }),
      100,
    );
    return () => clearInterval(timer);
  }, [T, settled]);
  const thermometer = settled ? T : Math.round(heat.stage);
  const sampleT = settled ? T : heat.sample;
  useEffect(() => {
    const timer = setInterval(() => setNoise([gaussian(rng.current), gaussian(rng.current)]), 800);
    return () => clearInterval(timer);
  }, []);

  const sample = useMemo(
    () => (session.unknown ? unknownSample(makeRng(session.seed), gaussian) : HALL_PRESETS[session.preset as PresetKey]),
    [session.unknown, session.seed, session.preset],
  );
  const name = session.unknown ? `Unknown sample ${session.seed}` : `${session.preset} (known sample)`;
  const geometry: Array<[string, string]> = [
    ["Thickness t", `${sample.tMm.toFixed(2)} mm ± 1%`],
    ["Width w", `${sample.wMm.toFixed(1)} mm`],
    ["Probe spacing L", `${sample.Lmm.toFixed(1)} mm`],
    ["Field calibration", "± 1%"],
  ];
  const live = measure(sample, { T: sampleT, currentMa: iSign * current, fieldT: bSign * field }, noise);

  const readings = (run?.readings ?? []).map((r) => ({ ...r, values: r.values as unknown as SignedReading }));
  const sets = polaritySets(readings.filter((r) => !r.excluded).map((r) => r.values));

  const record = (rows: SignedReading[]) =>
    session.record(name, [{ label: "Sample", value: name }, ...geometry.map(([label, value]) => ({ label, value }))], rows.map((r) => ({ ...r })));
  function recordOne() {
    record([{ T: thermometer, I: iSign * current, B: bSign * field, VH: live.vhMv, VL: live.vlMv }]);
    setNoise(draw()); // a repeat reading must be independent of this one
  }
  // One run: switch to each polarity in turn, let the voltage settle, and take the reading
  const taken = useRef(0);
  const polarity = (k: number) => {
    setISign(POLARITIES[k][0]);
    setBSign(POLARITIES[k][1]);
  };
  const instrument = useRun({
    onProgress: (done) => {
      for (const target = Math.floor(done * 4 + 1e-9); taken.current < target; taken.current += 1) {
        const [si, sb] = POLARITIES[taken.current];
        const m = measure(sample, { T, currentMa: si * current, fieldT: sb * field }, draw());
        record([{ T, I: si * current, B: sb * field, VH: m.vhMv, VL: m.vlMv }]);
      }
      if (taken.current < 4) polarity(taken.current);
    },
    onEnd: () => polarity(0),
  });
  function runAll() {
    taken.current = 0;
    polarity(0);
    instrument.start(3);
  }

  const blocked = live.overCompliance
    ? `The sample needs more than ${COMPLIANCE_V} V at this current. Reduce the current.`
    : locked
      ? "This run is submitted. Start a new sample to keep measuring."
      : "";

  // ---- analysis
  const temperatures = [...new Set(sets.map((s) => s.T))];
  const atT = temperatures.find((t) => String(t) === fitT) ?? temperatures[0];
  const start = parseNumber(fromT) ?? T_MIN;
  const points = sets
    .filter((s) => plot !== "field" || s.T === atT)
    .map((s) =>
      plot === "field" ? { x: s.I * s.B, y: s.vh } : plot === "gap" ? { x: 1000 / s.T, y: Math.log(Math.abs(s.vl / s.I)) } : { x: s.T, y: s.vh / (s.I * s.B) },
    )
    .sort((a, b) => a.x - b.x);
  const used = plot === "gap" ? points.filter((p) => p.x <= 1000 / start + 1e-9) : points;
  const fit = plot !== "sign" && new Set(used.map((p) => p.x.toFixed(6))).size >= 3 ? linearFit(used) : null;
  const spec = PLOTS[plot];
  const signature = fit ? `${run?.id}|${plot}|${fit.slope}|${used.length}` : "";
  const plotView: PlotView = {
    mode: "points",
    description: `${spec.y} against ${spec.x}`,
    xLabel: spec.x,
    yLabel: spec.y,
    points,
    fit: fit ? { at: (x) => fit.slope * x + fit.intercept, from: used[0].x, to: used[used.length - 1].x } : undefined,
  };
  function saveFit() {
    if (!fit || !run) return;
    addAnalysis(LAB, run.id, plot === "field" ? `Hall voltage against I·B at ${atT} K` : `ln resistance against 1/T from ${start} K upwards`, [
      { label: "Slope", value: `${fit.slope.toPrecision(5)} ± ${fit.slopeErr.toPrecision(2)} ${spec.unit}` },
      { label: "Intercept", value: `${fit.intercept.toPrecision(4)} ± ${fit.interceptErr.toPrecision(2)}` },
      { label: "Points", value: String(used.length) },
      { label: "R²", value: fit.r2.toFixed(5) },
    ]);
    setSaved(signature);
  }

  // ---- answers
  const material = HALL_MATERIALS[sample.material];
  const number = (key: string) => ({ student: parseNumber(answers[key]), studentErr: parseNumber(answers[`${key}Err`]) });
  const rows: ScoreRow[] = [
    { label: "Material", unit: "", truth: material.label, student: answers.material || null },
    { label: "Doping type", unit: "", truth: `${sample.type}-type`, student: answers.type || null },
    { label: "Doping N", unit: "m⁻³", truth: sample.N, ...number("N"), tolerancePct: 5 },
    { label: "Mobility at 80 K", unit: "m²/V·s", truth: majorityMobility(sample, 80), ...number("mu"), tolerancePct: 8 },
    { label: "Band gap", unit: "eV", truth: material.Eg, ...number("Eg"), tolerancePct: 6 },
  ];

  return {
    summary: `Find the doping, mobility and band gap of a semiconductor from its Hall voltage and resistance between ${T_MIN} and ${T_MAX} K.`,
    samples: session.samples,
    stage: {
      name,
      visual: {
        kind: "diagram",
        diagram: {
          width: 380,
          height: 168,
          description: `Sample with current ${iSign > 0 ? "left to right" : "right to left"} and the field ${field === 0 ? "off" : bSign > 0 ? "out of the page" : "into the page"}`,
          shapes: bench(iSign, bSign, field),
        },
      },
      run: instrument.view({
        onRun: runAll,
        measured: false,
        label: "Run all 4 polarities",
        note: instrument.busy ? `Polarity ${Math.min(taken.current + 1, 4)} of 4` : undefined,
        disabled: Boolean(blocked) || field === 0 || !settled,
        why: blocked || (field === 0 ? "Switch the field on first" : "Wait until the temperature has settled"),
      }),
      meters: [
        { id: "meter-t", label: "Stage thermometer", value: String(thermometer), unit: "K" },
        { id: "meter-vh", label: "Hall voltage V_H", value: live.overCompliance ? "Overload" : signed(live.vhMv, 4), unit: "mV" },
        { id: "meter-vl", label: "Longitudinal voltage V_L", value: live.overCompliance ? "Overload" : signed(live.vlMv, 4), unit: "mV" },
      ],
      controls: [
        { kind: "slider", label: "Stage temperature", unit: "K", min: T_MIN, max: T_MAX, step: 5, digits: 0, value: T, onChange: setT },
        { kind: "slider", label: "Current", unit: "mA", min: 0.1, max: 10, step: 0.1, digits: 1, value: current, onChange: setCurrent },
        { kind: "slider", label: "Magnetic field", unit: "T", min: 0, max: 0.5, step: 0.01, digits: 2, value: field, onChange: setField },
      ],
      actions: [
        { label: "Reverse current", onPress: () => setISign((s) => -s) },
        { label: "Reverse field", onPress: () => setBSign((s) => -s) },
        { label: "Record reading", onPress: recordOne, disabled: Boolean(blocked) },
      ],
      message: blocked
        ? { tone: "warning", text: blocked }
        : !settled
          ? { tone: "warning", text: "The temperature is still changing. The thermometer is on the stage, and the sample lags behind it." }
          : sets.length
            ? undefined
            : { tone: "hint", text: "One run takes a reading with each combination of current and field direction. You can also set the directions and record single readings by hand." },
    },
    readings: {
      title: "Readings",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Each reading also goes to your Record Book.",
      table: {
        id: "sim-readings",
        columns: ["#", "T (K)", "I (mA)", "B (T)", "V_H (mV)", "V_L (mV)"],
        rows: [...readings].reverse().map((r) => ({
          id: r.id,
          excluded: r.excluded,
          cells: [String(r.id), String(r.values.T), signed(r.values.I, 1), signed(r.values.B, 2), signed(r.values.VH, 4), signed(r.values.VL, 4)],
          action: { label: r.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, r.id, !r.excluded) },
        })),
      },
    },
    analysis: {
      note: sets.length ? `${sets.length} complete ${sets.length === 1 ? "set" : "sets"}` : undefined,
      empty: sets.length ? undefined : "A set is complete when all four polarities are recorded. The offsets then cancel: V_H = [V(+I,+B) − V(+I,−B) − V(−I,+B) + V(−I,−B)] / 4.",
      table: {
        id: "sets",
        columns: ["T (K)", "I (mA)", "B (T)", "V_H corrected (mV)", "V_L corrected (mV)"],
        rows: sets.map((s) => ({ id: s.key, cells: [String(s.T), s.I.toFixed(1), s.B.toFixed(2), signed(s.vh, 4), signed(s.vl, 4)] })),
      },
      views: {
        kind: "switch",
        label: "Plot",
        value: plot,
        options: (Object.keys(PLOTS) as PlotKind[]).map((value) => ({ value, label: PLOTS[value].label })),
        onChange: (v) => setPlot(v as PlotKind),
      },
      controls:
        plot === "field"
          ? [{ kind: "menu", label: "Temperature", value: String(atT), options: temperatures.map((t) => ({ value: String(t), label: `${t} K` })), onChange: setFitT }]
          : plot === "gap"
            ? [{ kind: "entry", label: "Fit from", unit: "K upwards", value: fromT, onChange: setFromT }]
            : undefined,
      hint: spec.hint,
      plot: plotView,
      result:
        plot === "sign"
          ? undefined
          : fit
            ? { lead: "Slope", value: `${fit.slope.toPrecision(5)} ± ${fit.slopeErr.toPrecision(2)}`, rest: `${spec.unit}, R² = ${fit.r2.toFixed(4)}, ${used.length} points` }
            : { missing: `A fit needs at least three different ${plot === "field" ? "values of I·B at this temperature" : "temperatures in the range"}.` },
      save: plot === "sign" ? undefined : { label: fit && saved === signature ? "Saved to record" : "Save fit to record", onPress: saveFit, disabled: !fit || locked || saved === signature },
      footnote: `Then R_H = slope × t, N = 1/(e|R_H|), ρ = (V_L / I)(wt / L) and μ = |R_H| / ρ, with t = ${sample.tMm.toFixed(2)} mm.`,
    },
    facts: [
      { title: "Sample", facts: geometry },
      ...(session.unknown
        ? []
        : [
            {
              title: "Show true values",
              folded: true,
              facts: [
                ["Material", material.label],
                ["Doping", `${sample.type}-type, ${sample.N.toExponential(2)} m⁻³`],
                ["Mobility at 80 K", `${majorityMobility(sample, 80).toPrecision(3)} m²/V·s`],
                ["Band gap", `${material.Eg} eV`],
                ["Probe misalignment", `${(sample.misFrac * 100).toFixed(0)}% of V_L`],
                ["Thermal offset in V_H", `${sample.thermalHallMv} mV`],
                ["Heating by the current", `${live.heatingK.toFixed(2)} K`],
              ] as Array<[string, string]>,
              note: "Practise here, then switch to an unknown sample, where these stay hidden.",
            },
          ]),
    ],
    answers:
      session.unknown && !locked
        ? {
            fields: [
              { key: "material", label: "Material", options: UNKNOWN_MATERIALS.map((m) => HALL_MATERIALS[m].label) },
              { key: "type", label: "Doping type", options: ["n-type", "p-type"] },
              { key: "N", label: "Doping N (m⁻³)", hint: "e.g. 4.2e20" },
              { key: "mu", label: "Mobility at 80 K (m²/V·s)", hint: "e.g. 1.8" },
              { key: "Eg", label: "Band gap (eV)", hint: "e.g. 0.5" },
            ],
            values: answers,
            onChange: session.setAnswers,
            blocked: sets.length ? undefined : "Record at least one full set of readings first.",
            onSubmit: () => session.submit(rows),
          }
        : undefined,
    score: session.unknown ? run?.score : undefined,
  };
}
