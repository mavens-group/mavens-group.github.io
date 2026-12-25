import { useMemo, useRef, useState } from "react";
import type { Control, LabView, PlotView, Result, StageView } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import { gaussian, makeRng } from "../utils/rng";
import { addAnalysis, setExcluded, type RunValues } from "../utils/runStore";
import { BOX_UNIT, RYDBERG, SYSTEMS, exactEnergy, lowestN, potentialAt, solve, span, unknownProblem, type Problem, type State, type System } from "../utils/schrodinger";
import { parseNumber, type ScoreRow } from "../utils/score";
import { linearFit } from "../utils/stats";
import { useTunnelling } from "./tunnelling";

const LAB = "schrodinger";
const PRESETS = (Object.keys(SYSTEMS) as System[]).map((value) => ({ value, label: SYSTEMS[value].label }));
const TOP_N: Record<System, number> = { box: 10, oscillator: 10, hydrogen: 8 };
const FORMULA: Record<System, string> = {
  box: `E_n = ${BOX_UNIT.toFixed(3)} n^2 / L^2 eV, with L in nm`,
  oscillator: "E_n = ħω (n + ½)",
  hydrogen: `E_n = −${RYDBERG.toFixed(2)} Z^2 / n^2 eV`,
};
const SCATTER = 0.004; // relative error of one measured level of an unknown system
const DRAW = 600; // points across a picture

const ev = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(Math.abs(v) < 1 ? 5 : 4)}`;

type Against = "n" | "n2" | "inv";
const AGAINST: Record<Against, { label: string; of: (n: number) => number }> = {
  n: { label: "n", of: (n) => n },
  n2: { label: "n^2", of: (n) => n * n },
  inv: { label: "1/n^2", of: (n) => 1 / (n * n) },
};

const EXPERIMENTS = ["Energy levels", "Tunnelling"];

export function useSchrodingerLab(): LabView {
  const session = useLabSession(LAB, PRESETS, { experiment: 0, L: 1, hw: 0.5, Z: 1, a: 0.36 });
  const { experiment } = session.params;
  const choice: Control = { kind: "switch", label: "Experiment", value: String(experiment), options: EXPERIMENTS.map((label, i) => ({ value: String(i), label })), onChange: (v) => session.setParam("experiment", Number(v)) };
  const levels = useLevels(session, choice);
  const tunnelling = useTunnelling(session, choice);
  return experiment === 1 ? tunnelling : levels;
}

function useLevels(session: ReturnType<typeof useLabSession>, choice: Control): LabView {
  const { run, locked, answers, params } = session;
  const [wanted, setWanted] = useState(4);
  const [l, setL] = useState(0);
  const [picture, setPicture] = useState("levels");
  const [chosen, setChosen] = useState("");
  const [against, setAgainst] = useState<Against>("n");
  const [saved, setSaved] = useState("");
  const rng = useRef(makeRng(Date.now() % 1e9));

  const system = session.preset as System;
  const problem: Problem = useMemo(() => {
    if (session.unknown) return unknownProblem(makeRng(session.seed));
    return { system, l: system === "hydrogen" ? l : 0, value: system === "box" ? params.L : system === "oscillator" ? params.hw : params.Z };
  }, [session.unknown, session.seed, system, l, params.L, params.hw, params.Z]);
  const first = lowestN(problem);
  const top = session.unknown ? 8 : TOP_N[system];
  const least = session.unknown ? 3 : first;
  const highest = Math.min(top, Math.max(least, wanted));
  const { symbol, unit } = SYSTEMS[problem.system];
  const name = session.unknown ? `Unknown system ${session.seed}` : `${SYSTEMS[system].label}, ${symbol} = ${problem.value}${unit ? ` ${unit}` : ""}${system === "hydrogen" ? `, l = ${l}` : ""}`;

  // ---- one run solves (or, for an unknown system, measures) the levels one after another
  const id = session.unknown ? `unknown ${session.seed}` : `${system} ${problem.value} ${problem.l}`;
  const [found, setFound] = useState<{ id: string; states: State[]; energies: number[]; part: number; recorded: boolean }>({ id: "", states: [], energies: [], part: 0, recorded: false });
  const mine = found.id === id ? found : null;
  const work = useRef<{ states: State[]; energies: number[] }>({ states: [], energies: [] });
  const total = session.unknown ? highest : highest - first + 1;
  const instrument = useRun({
    onProgress: (done) => {
      const at = done * total;
      const w = work.current;
      // Each level is solved when its turn comes, and then drawn from left to right
      while (w.states.length < Math.min(total, Math.floor(at) + 1)) {
        const state = solve(problem, first + w.states.length);
        w.states.push(state);
        w.energies.push(session.unknown ? state.energy * (1 + SCATTER * gaussian(rng.current)) : state.energy);
      }
      setFound({ id, states: [...w.states], energies: [...w.energies], part: done >= 1 ? 1 : at % 1, recorded: false });
    },
    onEnd: () => undefined,
  });
  function start() {
    work.current = { states: [], energies: [] };
    setFound({ id, states: [], energies: [], part: 0, recorded: false });
    setChosen("");
    instrument.start(Math.min(8, 0.6 + 0.8 * total));
  }
  // A level still being worked on, or cut off by Stop, does not count
  const count = mine ? (mine.part >= 1 ? mine.states.length : Math.max(0, mine.states.length - 1)) : 0;
  const ready = mine ? mine.states.slice(0, count) : [];
  const selected = ready.find((s) => String(s.n) === chosen) ?? ready.at(-1);

  function record() {
    if (!mine || !count || locked) return;
    session.record(
      session.unknown ? name : SYSTEMS[system].label,
      [{ label: "System", value: name }, { label: "Particle", value: "one electron" }, { label: "Method", value: session.unknown ? "Measured energy levels" : "Schrödinger equation solved by Numerov's method" }],
      ready.map((s, i): RunValues => (session.unknown ? { level: i + 1, energy: mine.energies[i] } : { level: s.n, l: problem.l, energy: s.energy, exact: s.exact, nodes: s.nodes })),
    );
    setFound({ ...mine, recorded: true });
  }

  // ---- pictures
  const hydrogen = problem.system === "hydrogen";
  const xLabel = hydrogen ? "Distance from the nucleus r (a_0)" : "Position x (nm)";
  const across = (from: number, to: number) => Array.from({ length: DRAW + 1 }, (_, i) => from + ((to - from) * i) / DRAW);

  function levelDiagram(): PlotView {
    const [a, b] = span(problem, highest);
    const margin = problem.system === "box" ? 0.1 * (b - a) : 0;
    const xs = across(a - margin, b + margin);
    const energyAt = (n: number) => exactEnergy(problem, n);
    const gapAt = (n: number) => Math.min(energyAt(n + 1) - energyAt(n), n > first ? energyAt(n) - energyAt(n - 1) : Infinity);
    const yRange: [number, number] = hydrogen
      ? [1.12 * energyAt(first), -0.12 * energyAt(first)]
      : [-0.04 * energyAt(highest), energyAt(highest) + 0.55 * gapAt(highest)];
    // The walls of the well are infinitely high, so they stop at the top of the picture. Other potentials simply leave it.
    const potential = (x: number) => {
      const v = potentialAt(problem, x);
      return problem.system === "box" ? Math.min(v, yRange[1]) : Number.isFinite(v) ? v : null;
    };
    const inside = (x: number) => problem.system !== "box" || (x >= 0 && x <= problem.value);
    const waveOf = (s: State, index: number) => {
      const raw = xs.map((x) => (inside(x) ? s.psi(x) : null));
      const peak = Math.max(...raw.map((v) => Math.abs(v ?? 0)));
      const limit = index < count ? DRAW : (mine?.part ?? 0) * DRAW;
      return raw.map((v, i) => (v === null || i > limit ? null : s.energy + (0.42 * gapAt(s.n) * v) / peak));
    };
    const states = mine?.states ?? [];
    const main = states.findIndex((s) => s.n === (instrument.busy ? states.at(-1)?.n : selected?.n));
    const waves = states.map(waveOf);
    return {
      mode: "line",
      description: "Energy levels with their wavefunctions",
      xLabel,
      yLabel: "Energy (eV)",
      xRange: [xs[0], xs[DRAW]],
      yRange,
      names: { data: "Wavefunction, drawn at its energy", fit: "" },
      points: xs.map((x, i) => ({ x, y: waves[main]?.[i] ?? null })),
      layers: [
        { tone: "fit", name: "Potential V", values: xs.map(potential) },
        ...states.map((s) => ({ tone: "faint" as const, values: xs.map((x) => (inside(x) ? s.energy : null)) })),
        ...waves.filter((_, i) => i !== main).map((values) => ({ tone: "soft" as const, values })),
      ],
    };
  }
  function oneState(s: State): PlotView {
    const squared = picture === "density";
    const xs = across(...span(problem, s.n));
    const size = (v: number) => (squared ? v * v : v);
    const quantity = hydrogen ? (squared ? "Probability per a_0, (r R)^2" : "r R(r)") : squared ? "Probability per nm, |ψ|^2" : "ψ(x)";
    return {
      mode: "line",
      description: `${squared ? "Probability density" : "Wavefunction"} for n = ${s.n}`,
      xLabel,
      yLabel: `${quantity} for n = ${s.n}`,
      xRange: [xs[0], xs[DRAW]],
      names: { data: "Calculated", fit: "" },
      points: xs.map((x) => ({ x, y: size(s.psi(x)) })),
      layers: [{ tone: "under", name: "Exact", values: xs.map((x) => size(s.psiExact(x))) }],
    };
  }
  const measured: PlotView = {
    mode: "points",
    description: "Measured energy levels",
    xLabel: "Level number",
    yLabel: "Energy (eV)",
    xRange: [0.5, highest + 0.5],
    xWhole: true,
    points: ready.map((_, i) => ({ x: i + 1, y: mine!.energies[i] })),
  };
  const visual: StageView["visual"] = session.unknown
    ? ready.length
      ? { kind: "plot", plot: measured }
      : { kind: "empty", text: "An electron is bound in one of the three systems. Press Run to measure its energy levels." }
    : picture === "levels"
      ? { kind: "plot", plot: levelDiagram() }
      : selected
        ? { kind: "plot", plot: oneState(selected) }
        : { kind: "empty", text: "Press Run to solve the Schrödinger equation." };

  // ---- analysis of recorded levels
  const readings = (run?.readings ?? []).filter((r) => r.values.level !== undefined);
  const used = readings.filter((r) => !r.excluded).map((r) => ({ n: Number(r.values.level), energy: Number(r.values.energy) }));
  const points = used.filter((p) => against !== "inv" || p.n > 0).map((p) => ({ x: AGAINST[against].of(p.n), y: p.energy })).sort((a, b) => a.x - b.x);
  const fit = new Set(points.map((p) => p.x)).size >= 3 ? linearFit(points) : null;
  const counter = session.unknown ? "level number n" : "n";
  const xName = against === "n" ? counter : AGAINST[against].label;
  const signature = fit ? `${run?.id}|${against}|${fit.slope}|${points.length}` : "";
  const result: Result = fit
    ? { lead: "Slope", value: `${fit.slope.toPrecision(5).replace("-", "−")} ± ${fit.slopeErr.toPrecision(2)} eV`, rest: `intercept ${fit.intercept.toPrecision(4).replace("-", "−")} ± ${fit.interceptErr.toPrecision(2)} eV, R² = ${fit.r2.toFixed(5)}` }
    : { missing: "A line needs at least three different levels." };
  function save() {
    if (!fit || !run) return;
    addAnalysis(LAB, run.id, `Energy against ${AGAINST[against].label.replace("^2", "²")}`, [
      { label: "Slope", value: `${fit.slope.toPrecision(5)} ± ${fit.slopeErr.toPrecision(2)} eV` },
      { label: "Intercept", value: `${fit.intercept.toPrecision(5)} ± ${fit.interceptErr.toPrecision(2)} eV` },
      { label: "Points", value: String(points.length) },
      { label: "R²", value: fit.r2.toFixed(6) },
    ]);
    setSaved(signature);
  }

  const rows: ScoreRow[] = [
    { label: "System", unit: "", truth: SYSTEMS[problem.system].label, student: answers.system || null },
    { label: `${symbol}`, unit, truth: problem.value, student: parseNumber(answers.value), studentErr: parseNumber(answers.valueErr), tolerancePct: 2 },
  ];

  const size: Control =
    system === "box"
      ? { kind: "slider", label: "Width of the well L", unit: "nm", min: 0.2, max: 3, step: 0.1, digits: 1, value: params.L, onChange: (v) => session.setParam("L", v) }
      : system === "oscillator"
        ? { kind: "slider", label: "Quantum ħω", unit: "eV", min: 0.1, max: 2, step: 0.1, digits: 1, value: params.hw, onChange: (v) => session.setParam("hw", v) }
        : { kind: "slider", label: "Nuclear charge Z", unit: "", min: 1, max: 4, step: 1, digits: 0, value: params.Z, onChange: (v) => session.setParam("Z", v) };

  return {
    summary: "Solve the Schrödinger equation for an electron in an infinite well, a harmonic oscillator or a hydrogen atom, and compare every energy and wavefunction with the exact result.",
    samples: { ...session.samples, noun: "system" },
    stage: {
      name,
      visual,
      run: instrument.view({
        onRun: start,
        measured: count > 0,
        note: instrument.busy ? (session.unknown ? `Measuring level ${count + 1} of ${total}` : `Solving n = ${first + count}`) : count ? `${count} ${count === 1 ? "level" : "levels"} ${session.unknown ? "measured" : "solved"}` : undefined,
      }),
      meters: session.unknown
        ? undefined
        : [
            { id: "meter-energy", label: selected ? `Calculated energy E_${selected.n}` : "Calculated energy", value: selected ? ev(selected.energy) : "—", unit: "eV" },
            { id: "meter-exact", label: selected ? `Exact energy E_${selected.n}` : "Exact energy", value: selected ? ev(selected.exact) : "—", unit: "eV" },
            { id: "meter-nodes", label: "Nodes", value: selected ? String(selected.nodes) : "—", unit: "" },
          ],
      controls: [
        choice,
        ...(session.unknown ? [] : [size]),
        { kind: "slider", label: session.unknown ? "Number of levels" : "Highest n", unit: "", min: least, max: top, step: 1, digits: 0, value: highest, onChange: setWanted },
        ...(!session.unknown && system === "hydrogen" ? [{ kind: "menu", label: "Angular momentum l", value: String(l), options: ["s", "p", "d", "f"].map((s, i) => ({ value: String(i), label: `${i} (${s})` })), onChange: (v: string) => setL(Number(v)) } as Control] : []),
        ...(session.unknown
          ? []
          : ([
              { kind: "menu", label: "Show", value: picture, options: [{ value: "levels", label: "All energy levels" }, { value: "wave", label: "Wavefunction ψ" }, { value: "density", label: "Probability |ψ|²" }], onChange: setPicture },
              { kind: "menu", label: "State", value: String(selected?.n ?? ""), options: ready.length ? ready.map((s) => ({ value: String(s.n), label: `n = ${s.n}` })) : [{ value: "", label: "Run first" }], onChange: setChosen },
            ] as Control[])),
      ],
      actions: [{ label: mine?.recorded ? "Levels recorded" : "Record levels", main: count > 0 && !mine?.recorded, onPress: record, disabled: !count || instrument.busy || Boolean(mine?.recorded) || locked, why: "Run first" }],
      message: locked ? { tone: "warning", text: "This run is submitted. Start a new system to keep recording." } : session.unknown ? { tone: "hint", text: "Each measured level is uncertain by about 0.4%. Run and record again to average." } : { tone: "hint", text: `Exact result: ${FORMULA[system]}.` },
    },
    readings: {
      title: "Recorded levels",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Levels you record also go to your Record Book.",
      table: {
        id: "sim-readings",
        columns: session.unknown ? ["#", "Level", "Energy (eV)"] : ["#", "n", "l", "Calculated (eV)", "Exact (eV)", "Nodes"],
        rows: readings.map((r) => ({
          id: r.id,
          excluded: r.excluded,
          cells: session.unknown ? [String(r.id), String(r.values.level), ev(Number(r.values.energy))] : [String(r.id), String(r.values.level), String(r.values.l), ev(Number(r.values.energy)), ev(Number(r.values.exact)), String(r.values.nodes)],
          action: { label: r.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, r.id, !r.excluded) },
        })),
      },
    },
    analysis: {
      empty: used.length ? undefined : "Record some levels first. Then find out how the energy depends on n.",
      views: { kind: "switch", label: "Plot energy against", value: against, options: (Object.keys(AGAINST) as Against[]).map((value) => ({ value, label: `E against ${AGAINST[value].label}` })), onChange: (v) => setAgainst(v as Against) },
      hint: "Only one of these gives a straight line through every point, and which one it is tells you the kind of system.",
      plot: points.length ? { mode: "points", description: `Energy against ${AGAINST[against].label}`, xLabel: xName, yLabel: "Energy (eV)", points, fit: fit ? { at: (x) => fit.slope * x + fit.intercept, from: points[0].x, to: points[points.length - 1].x } : undefined } : undefined,
      result,
      save: { label: fit && saved === signature ? "Saved to record" : "Save fit to record", onPress: save, disabled: !fit || locked || saved === signature },
      footnote: `Slopes: infinite well ${BOX_UNIT.toFixed(4)} / L^2 against n^2. Oscillator ħω against n. Hydrogen-like atom −${RYDBERG.toFixed(3)} Z^2 against 1/n^2.`,
    },
    facts: [
      { title: "Exact results", facts: (Object.keys(FORMULA) as System[]).filter((k) => session.unknown || k === system).map((k) => [SYSTEMS[k].label.replace(" (particle in a box)", ""), FORMULA[k].replace("E_n = ", "")]) },
      ...(session.unknown ? [] : [{ title: "Quantum number", facts: [["Lowest n", String(first)], ["Nodes of state n", system === "box" ? "n − 1" : system === "oscillator" ? "n" : "n − l − 1"]] as Array<[string, string]> }]),
    ],
    answers:
      session.unknown && !locked
        ? {
            fields: [
              { key: "system", label: "System", options: PRESETS.map((p) => p.label) },
              { key: "value", label: "Its L (nm), ħω (eV) or Z", hint: "e.g. 1.25" },
            ],
            values: answers,
            onChange: session.setAnswers,
            blocked: new Set(used.map((p) => p.n)).size >= 3 ? undefined : "Record at least three levels first.",
            onSubmit: () => session.submit(rows),
          }
        : undefined,
    score: session.unknown ? run?.score : undefined,
  };
}
