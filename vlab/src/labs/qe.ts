import { useState } from "react";
import data from "../data/qe/runs.json";
import type { Control, LabView, PlotView, Shape } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import type { RunValues } from "../utils/runStore";
import { parseQuantumEspressoOutput, type ParsedQeOutput } from "../utils/qeParser";
import { RUNS_ALLOWED, TARGET, TASK_SYSTEMS, runKey, truthOf, type QeRun, type QeRuns } from "../utils/qeTask";
import { makeRng } from "../utils/rng";
import { parseNumber, type ScoreRow } from "../utils/score";

// Each run below was really done with pw.x (scripts/generate-qe-data.py) and is played back
// here. Students explore them, converge one system in a limited number of runs, and run
// their own in Google Colab.
const LAB = "qe";
// Works once the notebook is on the main branch of the public repository
const COLAB = "https://colab.research.google.com/github/mavens-group/mavens-group.github.io/blob/main/vlab/public/qe/qe-lab.ipynb";

type Element = "H" | "C" | "N" | "Si" | "Fe";
type Atom = [Element, number, number, number];
interface System extends QeRuns {
  name: string; formula: string; electrons: number; fixed: [number, number];
  picture?: Atom[]; dos: { mesh?: number; x: number[]; up: number[]; down?: number[] }; levels?: number[];
}
const SYSTEMS = data as unknown as Record<string, System>;
const ORDER = ["si", "fe", "benzene", "ammonia", "ammonium"];
const taskSystem = (seed: number): string => {
  const rng = makeRng(seed);
  rng(); // the first draw is strongly tied to the seed
  return TASK_SYSTEMS[Math.floor(rng() * TASK_SYSTEMS.length)];
};

const RADIUS: Record<Element, number> = { H: 0.31, C: 0.76, N: 0.71, Si: 1.11, Fe: 1.32 }; // covalent radii, Å
const corners = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => [x, y, z])));
const faces = [0, 1].flatMap((s) => [[s, 0.5, 0.5], [0.5, s, 0.5], [0.5, 0.5, s]]);
const inner = [[0.25, 0.25, 0.25], [0.75, 0.75, 0.25], [0.75, 0.25, 0.75], [0.25, 0.75, 0.75]];
const crystal = (element: Element, a: number, sites: number[][]) => ({ a, atoms: sites.map(([x, y, z]) => [element, a * (x - 0.5), a * (y - 0.5), a * (z - 0.5)] as Atom) });
const CRYSTALS: Record<string, { a: number; atoms: Atom[] }> = {
  si: crystal("Si", 5.469, [...corners, ...faces, ...inner]),
  fe: crystal("Fe", 2.832, [...corners, [0.5, 0.5, 0.5]]),
};

const minus = (s: string) => s.replace("-", "−");
export const qeDos = (key: string): Array<[number, number]> => SYSTEMS[key].dos.x.map((x, i) => [x, SYSTEMS[key].dos.up[i]]);

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

export function useQeLab(): LabView {
  const session = useLabSession(LAB, ORDER.map((value) => ({ value, label: SYSTEMS[value].name })));
  const { unknown: task, locked, answers } = session;
  const key = task ? taskSystem(session.seed) : session.preset in SYSTEMS ? session.preset : ORDER[0];
  const system = SYSTEMS[key];
  const isCrystal = system.kind === "crystal";
  const [test, setTest] = useState("cutoff"); // what the convergence graph is drawn against
  const [picked, setPicked] = useState<{ key: string; cutoff: number; size: number; mt: boolean } | null>(null);
  const [turn, setTurn] = useState(25);
  const [tilt, setTilt] = useState(20);
  const [view, setView] = useState("energy");
  const [own, setOwn] = useState<{ name: string; out: ParsedQeOutput; metal: boolean; moment?: string } | null>(null);

  const choice = picked?.key === key ? picked : { key, cutoff: system.fixed[0], size: system.fixed[1], mt: false };
  const { cutoff, size, mt } = choice;
  const byCutoff = test === "cutoff";
  const sizeText = (n: number) => (isCrystal ? `${n} × ${n} × ${n}` : `${n} Å`);
  const sizeName = isCrystal ? "k-point mesh" : "Box size";
  const stored = system.runs[runKey(cutoff, size, mt)];
  const extra = key === "fe" ? { label: "Magnetic moment", unit: "μB per atom", field: "moment", digits: 2, of: (r: QeRun) => r.moment ?? 0 } : { label: isCrystal ? "Band gap" : "HOMO–LUMO gap", unit: "eV", field: "gap", digits: 3, of: (r: QeRun) => r.gap ?? 0 };

  const id = `${key}|${cutoff}|${size}|${mt}`;
  const readings = session.run?.readings ?? [];
  const isRun = (v: RunValues, c: number, n: number) => v.cutoff === c && v.size === sizeText(n) && (v.mt === "on") === mt;
  const have = readings.some((r) => isRun(r.values, cutoff, size));
  const spent = task && !have && readings.length >= RUNS_ALLOWED;

  // ---- the run: the stored SCF cycle is played back, one iteration after another
  const [shown, setShown] = useState<{ id: string; steps: number } | null>(null);
  const steps = shown?.id === id ? shown.steps : have ? stored.t.length : 0;
  const instrument = useRun({
    onProgress: (done) => setShown({ id, steps: Math.floor(done * stored.t.length) }),
    onEnd: (complete) => {
      if (!complete) return setShown(null); // a stopped job leaves no result
      if (have) return;
      session.record(
        task ? `Convergence task: ${system.name}` : system.name,
        [{ label: "System", value: `${system.name}, ${system.formula}` }, { label: "Method", value: "PBE, PAW, Quantum ESPRESSO 7.5" }],
        [{ cutoff, size: sizeText(size), ...(isCrystal ? {} : { mt: mt ? "on" : "off" }), energy: stored.e / system.atoms, [extra.field]: extra.of(stored), iterations: stored.t.length }],
      );
    },
  });
  const complete = have && steps === stored.t.length;

  // ---- the structure
  const picture = (): Shape[] => {
    const box = isCrystal ? CRYSTALS[key].a : size;
    const px = isCrystal ? 150 / box : 11;
    const yaw = (turn * Math.PI) / 180;
    const pitch = (tilt * Math.PI) / 180;
    const project = ([x, y, z]: number[]) => {
      const depth = x * Math.sin(yaw) + z * Math.cos(yaw);
      return { x: 210 + px * (x * Math.cos(yaw) - z * Math.sin(yaw)), y: 150 - px * (y * Math.cos(pitch) - depth * Math.sin(pitch)), depth: y * Math.sin(pitch) + depth * Math.cos(pitch) };
    };
    const edge = corners.map((c) => c.map((v) => (v - 0.5) * box));
    const shapes: Shape[] = [];
    edge.forEach((a, i) => edge.slice(i + 1).forEach((b) => {
      if (a.filter((v, k) => v !== b[k]).length === 1) shapes.push({ shape: "wire", tone: "faint", points: [a, b].map((c) => [project(c).x, project(c).y]) });
    }));
    const atoms = (isCrystal ? CRYSTALS[key].atoms : system.picture!).map(([element, ...at]) => ({ element, at, on: project(at) }));
    if (key !== "fe")
      atoms.forEach((a, i) => atoms.slice(i + 1).forEach((b) => {
        if (Math.hypot(...a.at.map((v, k) => v - b.at[k])) < 1.25 * (RADIUS[a.element] + RADIUS[b.element])) shapes.push({ shape: "wire", tone: "bond", points: [[a.on.x, a.on.y], [b.on.x, b.on.y]] });
      }));
    atoms.sort((a, b) => a.on.depth - b.on.depth).forEach((a) => shapes.push({ shape: "atom", x: a.on.x, y: a.on.y, r: isCrystal ? 10 : a.element === "H" ? 4.5 : 6.5, element: a.element }));
    return [...shapes, { shape: "label", x: 8, y: 16, text: isCrystal ? `cubic cell, a = ${box} Å` : `in a ${box} Å box`, align: "start" }];
  };

  const scf: PlotView = {
    mode: "line",
    description: `SCF convergence at ${cutoff} Ry, ${sizeText(size)}${mt ? ", MT correction on" : ""}`,
    xLabel: "SCF iteration",
    yLabel: "log₁₀ error (Ry)",
    xRange: [1, stored.t.length],
    xWhole: true,
    points: stored.a.map((a, i) => ({ x: i + 1, y: i < steps ? Math.log10(a) : null })),
  };

  // ---- analysis: the student's runs of the chosen test
  const series = (byCutoff ? system.cutoffs : system.sizes)
    .map((x) => ({ x, v: readings.find((r) => !r.excluded && isRun(r.values, byCutoff ? x : cutoff, byCutoff ? size : x))?.values }))
    .flatMap(({ x, v }) => (v ? [{ x, y: Number(v[view === "energy" ? "energy" : extra.field]) }] : []));
  const lowest = Math.min(...series.map((p) => p.y));
  const points = view === "energy" ? series.map((p) => ({ x: p.x, y: 1000 * (p.y - lowest) })) : series; // a whole energy has too many digits for an axis
  const step = series.length > 1 ? Math.abs(series[series.length - 1].y - series[series.length - 2].y) : null;
  // The gap as the density of states shows it: the empty stretch just above the last filled state
  const { x: energies, up: states } = system.dos;
  const occupied = system.electrons / 2;
  const firstEmpty = system.levels ? system.levels[occupied] - system.levels[occupied - 1] : energies.find((x, i) => x > 0.1 && states[i] > 0.002);
  const dosGap = key === "fe" ? undefined : firstEmpty;
  const plot: PlotView | undefined =
    view === "dos"
      ? {
          mode: "line", description: "Density of states", xLabel: isCrystal ? (key === "fe" ? "Energy − Fermi energy (eV)" : "Energy − top of valence band (eV)") : "Energy − HOMO (eV)", yLabel: "States per eV",
          points: energies.map((x, i) => ({ x, y: states[i] })),
          window: dosGap ? [0, dosGap] : undefined,
          ...(system.dos.down ? { names: { data: "Spin up", fit: "" }, layers: [{ tone: "fit" as const, name: "Spin down", values: system.dos.down }] } : {}),
        }
      : series.length
        ? { mode: "points", description: `${view === "energy" ? "Energy" : extra.label} against ${byCutoff ? `cutoff at ${sizeText(size)}` : `${sizeName.replace("Box", "box")} at ${cutoff} Ry`}${mt ? ", MT correction on" : ""}`, xLabel: byCutoff ? "Cutoff (Ry)" : isCrystal ? "n in the n × n × n mesh" : "Box size (Å)", yLabel: view === "energy" ? "Energy above your lowest run (mRy per atom)" : `${extra.label} (${extra.unit})`, xWhole: true, points }
        : undefined;

  // ---- the convergence task
  const truth = truthOf(system);
  const yes = (needed: boolean) => (needed ? "needed" : "not needed");
  const rows: ScoreRow[] = [
    { label: "Lowest sufficient cutoff", unit: "", truth: `${truth.cutoff} Ry`, student: answers.cutoff || null },
    { label: isCrystal ? "Smallest sufficient mesh" : "Smallest sufficient box", unit: "", truth: sizeText(truth.size), student: answers.size || null },
    ...(isCrystal ? [] : [{ label: "Martyna–Tuckerman correction", unit: "", truth: yes(truth.correction), student: answers.mt || null }]),
    { label: "Converged energy", unit: "Ry per atom", truth: truth.energy, student: parseNumber(answers.energy), studentErr: parseNumber(answers.energyErr), tolerancePct: 0, toleranceAbs: TARGET / 2, figures: 6 },
  ];
  const mtMenu: Control = { kind: "menu", label: "MT correction", value: mt ? "on" : "off", options: [{ value: "off", label: "Off" }, { value: "on", label: "On" }], onChange: (v) => setPicked({ ...choice, mt: v === "on" }) };

  const sizeMenu: Control = { kind: "menu", label: sizeName, value: String(size), options: system.sizes.map((n) => ({ value: String(n), label: sizeText(n) })), onChange: (v) => setPicked({ ...choice, size: Number(v) }) };

  return {
    summary: "See how a density-functional calculation is run and converged, then run your own in Google Colab.",
    samples: { ...session.samples, noun: "system", names: { known: "Explore", unknown: "Convergence task", again: "New task" } },
    stage: {
      name: `${system.name}, ${system.formula}`,
      visual: { kind: "diagram", diagram: { width: 420, height: 300, description: `Structure of ${system.name}`, shapes: picture(), look: [
        { kind: "slider", label: "Rotate", unit: "°", min: 0, max: 360, step: 5, digits: 0, value: turn, onChange: setTurn },
        { kind: "slider", label: "Tilt", unit: "°", min: -90, max: 90, step: 5, digits: 0, value: tilt, onChange: setTilt },
      ] } },
      trace: scf,
      meters: [
        { id: "qe-energy", label: "Total energy", value: steps ? minus(stored.t[steps - 1].toFixed(4)) : "—", unit: "Ry" },
        { id: "qe-extra", label: extra.label, value: complete ? extra.of(stored).toFixed(extra.digits) : "—", unit: extra.unit },
      ],
      run: instrument.view({
        measured: have,
        disabled: spent || (locked && !have),
        why: locked ? "This task is submitted" : "All runs of this task are used",
        note: task ? `${readings.length} of ${RUNS_ALLOWED} runs used` : undefined,
        onRun: () => {
          setShown({ id, steps: 0 });
          instrument.start(2);
        },
      }),
      controls: [
        { kind: "menu", label: "Wavefunction cutoff", value: String(cutoff), options: system.cutoffs.map((c) => ({ value: String(c), label: `${c} Ry` })), onChange: (v) => setPicked({ ...choice, cutoff: Number(v) }) },
        isCrystal ? sizeMenu : { kind: "fixed", label: "k-points", value: "Γ only" },
        isCrystal ? { kind: "fixed", label: "Cell", value: `primitive, ${system.atoms} atom${system.atoms > 1 ? "s" : ""}` } : sizeMenu,
        ...(isCrystal ? [] : [mtMenu]),
        { kind: "fixed", label: "Density cutoff", value: `${8 * cutoff} Ry` },
        { kind: "fixed", label: "Occupations", value: key === "fe" ? "smeared, 0.02 Ry" : "fixed" },
        { kind: "fixed", label: "SCF threshold", value: "10^−6 Ry" },
      ],
      actions: [],
      message: locked
        ? { tone: "warning", text: "This task is submitted. Start a new one to continue." }
        : task
          ? { tone: "hint", text: `Converge the energy to ${1000 * TARGET} mRy per atom in at most ${RUNS_ALLOWED} runs. Change one setting at a time.` }
          : isCrystal
            ? undefined
            : { tone: "hint", text: "The Martyna–Tuckerman (MT) correction removes the electrostatic effect of the repeated copies of the molecule." },
    },
    readings: {
      title: "Finished runs",
      empty: "Press Run. Every finished calculation is listed here.",
      table: {
        id: "runs",
        columns: ["Cutoff (Ry)", sizeName, ...(isCrystal ? [] : ["MT"]), "Energy per atom (Ry)", `${extra.label} (${extra.unit})`],
        rows: readings.map((r) => ({ id: r.id, excluded: r.excluded, cells: [String(r.values.cutoff), String(r.values.size), ...(isCrystal ? [] : [String(r.values.mt ?? "off")]), minus(Number(r.values.energy).toFixed(5)), Number(r.values[extra.field]).toFixed(extra.digits)] })),
      },
    },
    analysis: {
      empty: readings.length ? undefined : "Finish a run to begin.",
      views: { kind: "switch", label: "Graph", value: view, options: [{ value: "energy", label: "Energy" }, { value: "extra", label: extra.label }, { value: "dos", label: "Density of states" }], onChange: setView },
      controls: view === "dos" ? undefined : [{ kind: "menu", aside: true, label: "Against", value: test, options: [{ value: "cutoff", label: "Cutoff" }, { value: "size", label: sizeName }], onChange: setTest }],
      hint: view === "dos"
        ? isCrystal
          ? `Calculated separately on a dense ${sizeText(system.dos.mesh!)} mesh centred on Γ, so it does not change with the settings above.${dosGap ? " The shaded part is the band gap." : " There are states at the Fermi energy, so iron is a metal."}`
          : "Each peak is a molecular level, slightly broadened to make it visible. The shaded part is the HOMO–LUMO gap."
        : `Your runs at a fixed ${byCutoff ? `${sizeName.replace("Box", "box")} of ${sizeText(size)}` : `cutoff of ${cutoff} Ry`}${isCrystal ? "" : `, with the MT correction ${mt ? "on" : "off"}`}. The result is converged when the points stop moving.`,
      plot,
      result: view === "dos" ? (dosGap ? { lead: "Gap in the density of states", value: `${dosGap.toFixed(isCrystal ? 1 : 2)} eV`, rest: "" } : undefined) : step === null ? undefined : { lead: "Change over the last step", value: view === "energy" ? `${(1000 * step).toFixed(2)} mRy per atom` : `${step.toFixed(extra.digits)} ${extra.unit}`, rest: "" },
    },
    facts: [
      {
        title: "Calculation",
        facts: [["Atoms in the cell", String(system.atoms)], ["Valence electrons", String(system.electrons)], ["Functional", "PBE"], ["Pseudopotentials", "PAW"], ["Spin", key === "fe" ? "polarised" : "not polarised"], ...(key === "ammonium" ? [["Charge", "+1"] as [string, string]] : [])],
        note: "These are real pw.x 7.5 runs, done in advance and played back here.",
      },
    ],
    answers:
      task && !locked
        ? {
            fields: [
              { key: "cutoff", label: `Lowest cutoff converged to ${1000 * TARGET} mRy per atom`, options: system.cutoffs.map((c) => `${c} Ry`) },
              { key: "size", label: `Smallest sufficient ${isCrystal ? "k-point mesh" : "box"}`, options: system.sizes.map(sizeText) },
              ...(isCrystal ? [] : [{ key: "mt", label: "MT correction at these box sizes", options: [yes(true), yes(false)] }]),
              { key: "energy", label: "Converged energy per atom (Ry)", hint: "e.g. −9.7640" },
            ],
            values: answers,
            onChange: session.setAnswers,
            blocked: readings.length >= 3 ? undefined : "Finish at least three runs first.",
            onSubmit: () => session.submit(rows),
          }
        : undefined,
    score: task ? session.run?.score : undefined,
    own: {
      title: "Run it yourself",
      note: "The notebook runs Quantum ESPRESSO on Google's computers; you need a Google account. Afterwards you can open the output file here. It stays in your browser.",
      actions: [
        { label: "Open in Google Colab", main: true, onPress: () => window.open(COLAB, "_blank", "noopener") },
        { label: "Download this input", onPress: () => download(`${key}${mt ? "_mt" : ""}.scf.in`, stored.input) },
      ],
      control: { kind: "file", label: "Open a pw.x output", accept: ".out,.log,.txt", onText: (name, text) => setOwn({ name, out: parseQuantumEspressoOutput(text), metal: text.includes("the Fermi energy is"), moment: [...text.matchAll(/total magnetization\s+=\s+(\S+)/g)].at(-1)?.[1] }) },
      result: own
        ? { name: own.name, facts: [
            ["Finished and converged", own.out.jobDone && own.out.scfConverged ? "yes" : "no"],
            ["Total energy", own.out.totalEnergyRy === null ? "not found" : minus(`${own.out.totalEnergyRy.toFixed(5)} Ry`)],
            ...(own.moment ? [["Magnetic moment", `${own.moment} μB per cell`] as [string, string]] : []),
            ...(own.metal || own.out.gap === null ? [] : [["Gap", `${own.out.gap.toFixed(3)} eV`] as [string, string]]),
            ...(own.out.errors.length ? [["Problem reported", own.out.errors.join(" ")] as [string, string]] : []),
          ] }
        : undefined,
    },
  };
}
