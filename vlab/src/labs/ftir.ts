import { useMemo, useRef, useState } from "react";
import type { Control, LabView, PlotView } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import { AGENTS, NU_MAX, NU_MIN, NU_STEP, OXIDES, absorbance, bandStrength, fitBands, loadCrystal, oxidePosition, singleBeam, unknownFtirSample, type Agent, type FtirSample, type FtirSettings, type Loaded, type Oxide } from "../utils/ftir";
import { gaussian, makeRng } from "../utils/rng";
import { addAnalysis, setExcluded, type RunReading } from "../utils/runStore";
import { parseNumber, type ScoreRow } from "../utils/score";

const LAB = "ftir";
const KNOWN: Array<[Agent, Oxide]> = [["PVP", "ZnO"], ["PEG", "Fe3O4"], ["Oleate", "CeO2"], ["CTAB", "TiO2"], ["Chitosan", "Fe3O4"]];
const PRESETS = KNOWN.map(([a, o]) => ({ value: `${a}|${o}`, label: `${AGENTS[a].label} on ${OXIDES[o].label}` }));
const LOADED: Array<{ value: Loaded; label: string }> = [
  { value: "clean", label: "Clean crystal" },
  { value: "received", label: "Sample as received" },
  { value: "dried", label: "Sample, dried" },
];
const CLEAN = LOADED[0].label;
const REGIONS: Record<string, { label: string; range: [number, number] }> = {
  all: { label: "All", range: [NU_MIN, NU_MAX] },
  high: { label: "3700–2500", range: [2500, 3700] },
  middle: { label: "1900–850", range: [850, 1900] },
  low: { label: "850–400", range: [NU_MIN, 850] },
};
const GROUPS = ["Not assigned", "O–H or N–H stretch", "C–H stretch", "C=O stretch (amide I)", "N–H bend (amide II)", "COO⁻ stretch", "C–H bend", "C–O stretch", "C–N stretch", "Metal–oxide lattice"];
const plain = (values: string[]) => values.map((value) => ({ value, label: value }));
const describe = (s: FtirSettings) => `${LOADED.find((l) => l.value === s.loaded)?.label}, ${s.resolution} cm⁻¹, ${s.scans} ${s.scans === 1 ? "scan" : "scans"}`;
const isClean = (r: RunReading) => String(r.values.what).startsWith(CLEAN);

export function useFtirLab(): LabView {
  const session = useLabSession(LAB, PRESETS, { coverage: 0.7 });
  const { run, locked, answers } = session;
  const [settings, setSettings] = useState<FtirSettings>({ loaded: "clean", resolution: 4, scans: 16 });
  const [live, setLive] = useState<{ owner: string; settings: FtirSettings; data: number[]; recorded: boolean } | null>(null);
  const [scanPick, setScanPick] = useState("");
  const [backgroundPick, setBackgroundPick] = useState("");
  const [region, setRegion] = useState("all");
  const [together, setTogether] = useState("one");
  const [marks, setMarks] = useState<number[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const rng = useRef(makeRng(Date.now() % 1e9));

  const sample: FtirSample = useMemo(() => {
    if (session.unknown) return unknownFtirSample(makeRng(session.seed));
    const [agent, oxide] = session.preset.split("|") as [Agent, Oxide];
    return { agent, oxide, coverage: session.params.coverage, oxideShift: 0, agentShift: 0, moisture: 1 };
  }, [session.unknown, session.seed, session.preset, session.params.coverage]);
  const name = session.unknown ? `Unknown sample ${session.seed}` : `${PRESETS.find((p) => p.value === session.preset)?.label} (known sample)`;

  // ---- scans. A scan belongs to the sample it was taken from.
  const owner = `${session.unknown}|${session.seed}|${session.preset}|${session.params.coverage}`;
  const shown = live?.owner === owner ? live : null;
  const readings = run?.readings ?? [];
  const usable = readings.filter((r) => !r.excluded && r.series);
  const backgrounds = usable.filter(isClean);
  const spectra = usable.filter((r) => !isClean(r));

  // Every scan gives the whole spectrum at once; adding scans up lets the noise average out
  const normal = () => gaussian(rng.current);
  const detector = useRef({ sum: [] as number[], scans: 0, loading: { contact: 1, air: 1 } });
  const instrument = useRun({
    onProgress: (done) => {
      const d = detector.current;
      const before = d.scans;
      for (const target = Math.floor(done * settings.scans + 1e-9); d.scans < target; d.scans += 1) {
        const one = singleBeam(sample, { ...settings, scans: 1 }, normal, rng.current, d.loading);
        d.sum = d.scans ? d.sum.map((v, i) => v + one[i]) : one;
      }
      if (d.scans > before) setLive({ owner, settings: { ...settings, scans: d.scans }, data: d.sum.map((v) => Math.round((v / d.scans) * 1e5) / 1e5), recorded: false });
    },
    onEnd: () => undefined,
  });
  function scan() {
    detector.current = { sum: [], scans: 0, loading: loadCrystal(normal, rng.current) };
    setLive(null);
    instrument.start(0.8 + (0.28 * settings.scans) / Math.sqrt(settings.resolution));
  }
  const conditions = [
    { label: "Sample", value: name },
    { label: "Accessory", value: "Single-reflection diamond ATR" },
    { label: "Range", value: `${NU_MIN} to ${NU_MAX} cm⁻¹, every ${NU_STEP} cm⁻¹` },
  ];
  function recordScan() {
    if (!shown || instrument.busy || shown.recorded || locked) return;
    session.record(name, conditions, [{ what: describe(shown.settings) }], [shown.data]);
    setLive({ ...shown, recorded: true });
  }

  const raw = (data: number[], description: string): PlotView => ({
    mode: "line",
    description,
    xLabel: "Wavenumber (cm⁻¹)",
    yLabel: "Detector signal",
    xRange: [NU_MIN, NU_MAX],
    xReversed: true,
    points: data.map((y, i) => ({ x: NU_MIN + i * NU_STEP, y })),
  });
  const lastBackground = backgrounds.at(-1)?.series;
  const ratioed = shown && shown.settings.loaded !== "clean" && lastBackground;
  const stagePlot = shown && (ratioed ? { ...raw(shown.data.map((v, i) => (100 * v) / Math.max(lastBackground[i], 1e-5)), "Transmittance spectrum"), yLabel: "Transmittance (%)" } : raw(shown.data, "Detector signal"));

  // ---- analysis of recorded scans
  const spectrum = spectra.find((r) => String(r.id) === scanPick) ?? spectra.at(-1);
  const background = backgroundPick === "none" ? undefined : (backgrounds.find((r) => String(r.id) === backgroundPick) ?? backgrounds.at(-1));
  const points = useMemo(() => (spectrum?.series ? absorbance(spectrum.series, background?.series ?? null) : []), [spectrum, background]);
  const wanted = together === "two" ? 2 : 1;
  const fit = useMemo(() => (marks.length === wanted && points.length ? fitBands(points, marks) : null), [marks, wanted, points]);
  const pick = (x: number) => {
    setMarks(marks.length >= wanted ? [x] : [...marks, x]);
    setGroups([]);
  };
  const reset = <V,>(set: (value: V) => void) => (value: V) => {
    set(value);
    setMarks([]);
    setGroups([]);
  };
  function recordBands() {
    if (!fit || !spectrum || !run) return;
    const bands = fit.bands.map((b, i) => ({
      what: `Band in scan #${spectrum.id}`,
      centre: b.centre,
      centreErr: b.centreErr,
      width: b.width,
      area: b.area,
      areaErr: b.areaErr,
      assignment: groups[i] ?? GROUPS[0],
    }));
    session.record(name, conditions, bands);
    addAnalysis(LAB, run.id, `Band fit in scan #${spectrum.id}`, [
      { label: "Background", value: background ? `scan #${background.id}` : "none" },
      ...fit.bands.map((b) => ({ label: `${b.centre.toFixed(1)} cm⁻¹`, value: `height ${b.height.toFixed(4)}, area ${b.area.toFixed(3)} ± ${b.areaErr.toFixed(3)} cm⁻¹` })),
    ]);
    setMarks([]);
    setGroups([]);
  }

  const bandCount = readings.filter((r) => !r.excluded && !r.series).length;
  const number = (key: string) => ({ student: parseNumber(answers[key]), studentErr: parseNumber(answers[`${key}Err`]) });
  const rows: ScoreRow[] = [
    { label: "Oxide", unit: "", truth: OXIDES[sample.oxide].label, student: answers.oxide || null },
    { label: "Surface molecule", unit: "", truth: AGENTS[sample.agent].label, student: answers.agent || null },
    { label: "Oxide band position", unit: "cm⁻¹", truth: oxidePosition(sample), ...number("position"), tolerancePct: 0, toleranceAbs: 3 },
    { label: "Coverage", unit: "of a layer", truth: sample.coverage, ...number("coverage"), tolerancePct: 12 },
  ];

  const setting = <K extends keyof FtirSettings>(key: K, label: string, options: Array<{ value: string; label: string }>, read: (v: string) => FtirSettings[K]): Control => ({
    kind: "menu",
    label,
    options,
    value: String(settings[key]),
    onChange: (v) => setSettings({ ...settings, [key]: read(v) }),
  });

  return {
    summary: "Identify an oxide nanoparticle and the molecule on its surface, then measure how much of the surface is covered.",
    samples: session.samples,
    stage: {
      name,
      visual: stagePlot ? { kind: "plot", plot: stagePlot } : { kind: "empty", text: instrument.busy ? "Collecting the first scan." : "Start with the clean crystal, and press Run. Every spectrum is measured against it." },
      run: instrument.view({ onRun: scan, measured: Boolean(shown), note: shown ? `${shown.settings.scans}${instrument.busy ? ` of ${settings.scans}` : ""} ${shown.settings.scans === 1 && !instrument.busy ? "scan" : "scans"} added up` : undefined }),
      controls: [
        setting("loaded", "On the crystal", LOADED, (v) => v as Loaded),
        setting("resolution", "Resolution", [1, 2, 4, 8, 16].map((v) => ({ value: String(v), label: `${v} cm⁻¹` })), Number),
        setting("scans", "Scans to average", plain(["1", "4", "16", "64"]), Number),
        ...(session.unknown ? [] : [{ kind: "slider", label: "Coverage", unit: "", min: 0.35, max: 1, step: 0.05, digits: 2, value: session.params.coverage, onChange: (v: number) => session.setParam("coverage", v) } as Control]),
      ],
      actions: [
        { label: shown?.recorded ? "Scan recorded" : "Record scan", onPress: recordScan, main: Boolean(shown && !shown.recorded), disabled: !shown || shown.recorded || locked, why: "Run a scan first" },
      ],
      message: locked
        ? { tone: "warning", text: "This run is submitted. Start a new sample to keep recording." }
        : shown && shown.settings.loaded !== "clean" && !lastBackground
          ? { tone: "warning", text: "This is the raw detector signal, with the source, the diamond and the air in it. Record a scan of the clean crystal to turn it into a spectrum." }
          : { tone: "hint", text: "More scans and a coarser resolution lower the noise. Every run loads the sample afresh, and it presses onto the crystal differently each time." },
    },
    readings: {
      title: "Scans and bands",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Scans and bands you record also go to your Record Book.",
      table: {
        id: "sim-readings",
        columns: ["#", "Recorded", "Centre (cm⁻¹)", "Width (cm⁻¹)", "Area (cm⁻¹)", "Assignment"],
        rows: [...readings].reverse().map((r) => ({
          id: r.id,
          excluded: r.excluded,
          cells: [
            String(r.id),
            String(r.values.what),
            ...(r.series ? ["", "", "", ""] : [Number(r.values.centre).toFixed(1), Number(r.values.width).toFixed(1), Number(r.values.area).toFixed(3), String(r.values.assignment)]),
          ],
          action: { label: r.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, r.id, !r.excluded) },
        })),
      },
    },
    analysis: {
      empty: spectrum ? undefined : "Record a scan of the clean crystal and one of the sample. The analysis uses recorded scans only.",
      views: { kind: "switch", label: "Region", value: region, options: Object.entries(REGIONS).map(([value, r]) => ({ value, label: r.label })), onChange: reset(setRegion) },
      controls: [
        { kind: "menu", label: "Scan", value: String(spectrum?.id ?? ""), options: spectra.map((r) => ({ value: String(r.id), label: `#${r.id} ${String(r.values.what).split(",")[0]}${String(r.values.what).includes("dried") ? ", dried" : ""}` })), onChange: reset(setScanPick) },
        { kind: "menu", label: "Background", value: String(background?.id ?? "none"), options: [{ value: "none", label: "None" }, ...backgrounds.map((r) => ({ value: String(r.id), label: `#${r.id}` }))], onChange: reset(setBackgroundPick) },
        { kind: "switch", label: "Bands to fit", value: together, options: [{ value: "one", label: "One band" }, { value: "two", label: "Two overlapping" }], onChange: reset(setTogether) },
        ...(fit?.bands ?? []).map((b, i): Control => ({
          kind: "menu",
          aside: true,
          label: `Band at ${b.centre.toFixed(0)}`,
          value: groups[i] ?? GROUPS[0],
          options: plain(GROUPS),
          onChange: (v) => setGroups((g) => fit!.bands.map((_, k) => (k === i ? v : (g[k] ?? GROUPS[0])))),
        })),
      ],
      hint: wanted === 1 ? "Choose a region and click the top of a band to fit it." : "Click the tops of two neighbouring bands to fit them together.",
      plot: {
        mode: "line",
        description: `Absorbance spectrum${region === "all" ? "" : `, ${REGIONS[region].label} cm⁻¹`}`,
        xLabel: "Wavenumber (cm⁻¹)",
        yLabel: "Absorbance",
        xRange: REGIONS[region].range,
        xReversed: true,
        points,
        fit: fit ? { at: fit.at, from: fit.window[0], to: fit.window[1] } : undefined,
        marks: fit ? undefined : marks,
        onPick: pick,
      },
      result: fit
        ? {
            lead: fit.bands.length > 1 ? "Bands at" : "Band at",
            value: `${fit.bands.map((b) => `${b.centre.toFixed(1)} ± ${Math.max(b.centreErr, 0.1).toFixed(1)}`).join(" and ")} cm⁻¹`,
            rest: `width ${fit.bands.map((b) => b.width.toFixed(1)).join(" and ")}, area ${fit.bands.map((b) => `${b.area.toFixed(3)} ± ${b.areaErr.toFixed(3)}`).join(" and ")} cm⁻¹`,
          }
        : { missing: marks.length === wanted ? "No sound fit there. Click closer to the top of a band, or fit two overlapping bands together." : "No band fitted yet." },
      save: { label: fit && fit.bands.length > 1 ? "Record bands" : "Record band", onPress: recordBands, disabled: !fit || locked },
      footnote: "Coverage = (A_s ν_s / S_s) / (A_o ν_o / S_o): the area A, position ν in thousands of cm⁻¹ and strength S of one surface band (s) and the oxide band (o), both from the same scan.",
    },
    facts: [
      { title: "Oxide bands", facts: (Object.keys(OXIDES) as Oxide[]).map((k) => [OXIDES[k].label, `${OXIDES[k].band.centre} ± 12 cm⁻¹, S_o = ${bandStrength(OXIDES[k].band).toFixed(2)}`]) },
      {
        title: "Surface molecules",
        facts: (Object.keys(AGENTS) as Agent[]).map((k) => [AGENTS[k].label, `${AGENTS[k].bands[0].centre} cm⁻¹, S_s = ${bandStrength(AGENTS[k].bands[0]).toFixed(2)}`]),
        note: "Strongest band of each, and its strength for a full layer. The other bands are listed under Theory.",
      },
      ...(session.unknown
        ? []
        : [
            {
              title: "Show true values",
              folded: true,
              facts: [
                ["Oxide", OXIDES[sample.oxide].label],
                ["Surface molecule", AGENTS[sample.agent].label],
                ["Oxide band", `${oxidePosition(sample)} cm⁻¹`],
                ["Coverage", `${sample.coverage.toFixed(2)} of a layer`],
              ] as Array<[string, string]>,
              note: "Practise here, then switch to an unknown sample, where these stay hidden.",
            },
          ]),
    ],
    answers:
      session.unknown && !locked
        ? {
            fields: [
              { key: "oxide", label: "Oxide", options: Object.values(OXIDES).map((o) => o.label) },
              { key: "agent", label: "Surface molecule", options: Object.values(AGENTS).map((a) => a.label) },
              { key: "position", label: "Oxide band position (cm⁻¹)", hint: "e.g. 512" },
              { key: "coverage", label: "Coverage (of a layer)", hint: "e.g. 0.6" },
            ],
            values: answers,
            onChange: session.setAnswers,
            blocked: bandCount >= 2 ? undefined : "Record at least two bands first.",
            onSubmit: () => session.submit(rows),
          }
        : undefined,
    score: session.unknown ? run?.score : undefined,
  };
}
