import { useMemo, useRef, useState } from "react";
import type { AnswerField, Control, LabView, PlotView, Result, Shape } from "../framework/types";
import { useLabSession } from "../framework/useLabSession";
import { useRun } from "../framework/useRun";
import { BETA, ERROR_TIME, LORENZ_DT, METHODS, SIGMA, advance, energy, exactPeriod, lorenz, lyapunov, pendulum, solverError, unknownCase, type Method } from "../utils/nonlinear";
import { gaussian, makeRng } from "../utils/rng";
import { addAnalysis, setExcluded, type RunValues } from "../utils/runStore";
import { parseNumber, type ScoreRow } from "../utils/score";
import { linearFit } from "../utils/stats";

const LAB = "nonlinear-ode";
const EXPERIMENTS = ["Pendulum", "Numerical method", "Lorenz chaos"];
const G = 9.81;
const STEPS = ["0.2", "0.1", "0.05", "0.02", "0.01", "0.005"];
const TIMING_NOISE = 0.0015; // s, on each timed passage through the bottom
const deg = (r: number) => (r * 180) / Math.PI;
const minus = (s: string) => s.replace("-", "−");

interface Live {
  id: string;
  t: number[];
  a: number[]; // pendulum: angle (deg). Lorenz: ln of the separation
  b: number[]; // pendulum: small-angle angle (deg). solver: energy error (%)
  theta: number; // present angle, rad
  path: Array<[number, number]>; // Lorenz orbit
  twin: Array<[number, number]>;
  value: number | null; // period (s) or solver error (rad)
  done: boolean;
  recorded: boolean;
}

export function useNonlinearLab(): LabView {
  const session = useLabSession(LAB, [{ value: "all", label: "All experiments" }], { experiment: 0 });
  const { run, locked, answers } = session;
  const exp = session.params.experiment;
  const [pickedAngle, setAngle] = useState(20);
  const [pickedLength, setLength] = useState(1);
  // The solver comparison stays at 1 m and at most 90°, where these step sizes are small enough to show the order
  const angle = exp === 1 ? Math.min(pickedAngle, 90) : pickedAngle;
  const length = exp === 1 ? 1 : pickedLength;
  const [method, setMethod] = useState<Method>("euler");
  const [dt, setDt] = useState("0.02");
  const [rho, setRho] = useState(28);
  const [delta, setDelta] = useState("1e-6");
  const [windowAt, setWindow] = useState<{ id: string; marks: number[] }>({ id: "", marks: [] });
  const [saved, setSaved] = useState("");
  const rng = useRef(makeRng(Date.now() % 1e9));

  const hidden = useMemo(() => unknownCase(makeRng(session.seed)), [session.seed]);
  const g = session.unknown && exp === 0 ? hidden.g : G;
  const solver = session.unknown && exp === 1 ? hidden.method : method;
  const r = session.unknown && exp === 2 ? hidden.rho : rho;
  const theta0 = (angle * Math.PI) / 180;
  const h = Number(dt);
  const name = `${session.unknown ? `Unknown case ${session.seed}: ` : ""}${EXPERIMENTS[exp]}`;
  const id = [session.unknown, session.seed, exp, ...(exp === 0 ? [angle, length] : exp === 1 ? [angle, length, solver, dt] : [r, delta])].join("|");

  // ---- the run: the equations are integrated as the clock advances
  const [live, setLive] = useState<Live | null>(null);
  const mine = live?.id === id ? live : null;
  const work = useRef<{ live: Live; y: number[]; z: number[]; t: number; end: number; crossings: number[] } | null>(null);
  const instrument = useRun({
    onProgress: (done) => {
      const w = work.current;
      if (!w) return;
      const L = w.live;
      const target = done * w.end;
      const f = pendulum(g / length);
      while (w.t < target - 1e-9) {
        if (exp === 2) {
          for (let i = 0; i < 4; i += 1) {
            w.y = advance("rk4", lorenz(r), w.y, LORENZ_DT);
            w.z = advance("rk4", lorenz(r), w.z, LORENZ_DT);
          }
          w.t += 4 * LORENZ_DT;
          L.t.push(w.t);
          L.a.push(Math.log(Math.max(Math.hypot(w.y[0] - w.z[0], w.y[1] - w.z[1], w.y[2] - w.z[2]), 1e-14)));
          L.path.push([w.y[0], w.y[2]]);
          L.twin.push([w.z[0], w.z[2]]);
          continue;
        }
        const step = exp === 1 ? h : 0.002;
        const before = w.y[0];
        w.y = advance(exp === 1 ? solver : "rk4", f, w.y, step);
        w.t += step;
        if (exp === 0 && before > 0 && w.y[0] <= 0) w.crossings.push(w.t - (step * -w.y[0]) / (before - w.y[0]) + TIMING_NOISE * gaussian(rng.current));
        if (exp === 1 || Math.round(w.t / step) % 10 === 0) {
          L.t.push(w.t);
          L.a.push(deg(w.y[0]));
          L.b.push(exp === 1 ? 100 * (energy(g / length, w.y) / energy(g / length, [theta0, 0]) - 1) : angle * Math.cos(Math.sqrt(g / length) * w.t));
        }
      }
      L.theta = w.y[0];
      const c = w.crossings;
      if (exp === 0) L.value = c.length > 1 ? (c[c.length - 1] - c[0]) / (c.length - 1) : null;
      setLive({ ...L });
    },
    onEnd: (complete) => {
      const w = work.current;
      if (!w) return;
      if (exp === 1 && complete) w.live.value = solverError(solver, g / length, theta0, h);
      w.live.done = true;
      setLive({ ...w.live });
    },
  });
  function start() {
    let y = [theta0, 0];
    let z = [0, 0, 0];
    let end = exp === 0 ? 3.4 * exactPeriod(theta0, length, g) : 20;
    if (exp === 1) end = ERROR_TIME * 4;
    if (exp === 2) {
      // Start from a point reached after a transient, different in every run
      y = [1 + rng.current(), 1, 20];
      for (let i = 0; i < (r > 24 ? 6000 : 200); i += 1) y = advance("rk4", lorenz(r), y, LORENZ_DT);
      z = [y[0] + Number(delta), y[1], y[2]];
      end = 30;
    }
    work.current = { live: { id, t: [], a: [], b: [], theta: theta0, path: [], twin: [], value: null, done: false, recorded: false }, y, z, t: 0, end, crossings: [] };
    setLive({ ...work.current.live });
    setWindow({ id: "", marks: [] });
    instrument.start(exp === 0 ? Math.min(10, end) : exp === 1 ? 6 : 8);
  }

  // ---- what was measured
  const marks = windowAt.id === id ? windowAt.marks : [];
  const span: [number, number] | undefined = marks.length === 2 ? [Math.min(...marks), Math.max(...marks)] : undefined;
  const inside = mine && span ? mine.t.map((t, i) => ({ x: t, y: mine.a[i] })).filter((p) => p.x >= span[0] && p.x <= span[1]) : [];
  const slope = exp === 2 && inside.length > 10 ? linearFit(inside) : null;
  const measured = exp === 2 ? (slope?.slope ?? null) : (mine?.value ?? null);
  const ready = measured !== null && !instrument.busy;

  function record() {
    if (!mine || measured === null || locked) return;
    const values: RunValues =
      exp === 0
        ? { experiment: "Pendulum", angle, length, period: measured, ratio: measured / exactPeriod(1e-6, length, g) }
        : exp === 1
          ? { experiment: "Solver", angle, length, method: session.unknown ? "Solver X" : METHODS[solver].label, dt: h, error: measured }
          : { experiment: "Lorenz", rho: session.unknown ? "hidden" : String(r), from: span![0], to: span![1], lambda: measured };
    // in the unknown pendulum case g is hidden, so T/T0 would give it away
    if (exp === 0 && session.unknown) delete values.ratio;
    session.record(name, [{ label: "Experiment", value: name }, { label: "Integrator for reference", value: "Runge–Kutta 4" }], [values]);
    setLive({ ...mine, recorded: true });
  }

  const readings = run?.readings ?? [];
  const used = readings.filter((x) => !x.excluded).map((x) => ({ id: x.id, v: x.values }));

  // ---- pictures
  const drawing = (): Shape[] => {
    if (exp === 2) {
      const at = ([x, z]: [number, number]): [number, number] => [190 + 6 * x, 250 - 3.4 * z];
      const path = (mine?.path ?? []).map(at);
      const twin = (mine?.twin ?? []).map(at);
      const dots: Shape[] = path.length ? [{ shape: "bob", x: twin[twin.length - 1][0], y: twin[twin.length - 1][1], r: 4, tone: "fit" }, { shape: "bob", x: path[path.length - 1][0], y: path[path.length - 1][1], r: 4 }] : [];
      return [{ shape: "trace", points: twin, tone: "fit" }, { shape: "trace", points: path, tone: "data" }, ...dots, { shape: "label", x: 372, y: 250, text: "x", align: "end" }, { shape: "label", x: 12, y: 16, text: "z", align: "start" }];
    }
    const th = mine ? mine.theta : theta0;
    const len = 50 + 30 * length;
    const bob: [number, number] = [190 + len * Math.sin(th), 130 + len * Math.cos(th)];
    return [{ shape: "wire", points: [[150, 130], [230, 130]] }, { shape: "wire", points: [[190, 130], bob] }, { shape: "bob", x: bob[0], y: bob[1], r: 11 }, { shape: "label", x: 190, y: 120, text: "pivot" }];
  };

  const xs = mine?.t ?? [];
  const lineData = (ys: number[]) => (xs.length ? xs.map((x, i) => ({ x, y: ys[i] })) : [{ x: 0, y: null }, { x: 1, y: null }]);
  const trace: PlotView =
    exp === 0
      ? { mode: "line", description: `Swing from ${angle}°, length ${length.toFixed(1)} m`, xLabel: "Time (s)", yLabel: "Angle (degrees)", names: { data: "Pendulum", fit: "" }, points: lineData(mine?.a ?? []), layers: [{ tone: "fit", name: "Small-angle formula", values: xs.length ? mine!.b : [null, null] }] }
      : exp === 1
        ? { mode: "line", description: `Energy error of ${session.unknown ? "solver X" : METHODS[solver].label}, step ${dt} s`, xLabel: "Time (s)", yLabel: "Change in energy (%)", points: lineData(mine?.b ?? []) }
        : { mode: "line", description: `Separation of the two orbits${session.unknown ? "" : `, ρ = ${r}`}`, xLabel: "Time (s)", yLabel: "ln(separation)", points: lineData(mine?.a ?? []), marks: span ? undefined : marks, window: span, fit: slope && span ? { at: (x) => slope.slope * x + slope.intercept, from: span[0], to: span[1] } : undefined, onPick: instrument.busy || !xs.length ? undefined : (x) => setWindow({ id, marks: marks.length === 1 ? [...marks, x] : [x] }) };

  const result: Result = ready
    ? exp === 0
      ? { lead: "Measured period", value: `${measured.toFixed(4)} s`, rest: "mean of the timed swings" }
      : exp === 1
        ? { lead: `Largest error in the first ${ERROR_TIME} s`, value: `${measured.toExponential(3)} rad`, rest: "" }
        : { lead: "Growth rate λ", value: minus(`${measured.toFixed(3)} ± ${slope!.slopeErr.toFixed(3)} 1/s`), rest: "" }
    : { missing: !mine ? "Press Run." : instrument.busy ? "Running." : exp === 2 ? "Click the start and then the end of the straight part of ln(separation)." : "Stopped too early to measure. Run again." };

  // ---- analysis
  const known = (x: number) => exactPeriod((x * Math.PI) / 180, 1, G) / exactPeriod(1e-6, 1, G);
  const points =
    exp === 0
      ? used.map((u) => ({ x: Number(u.v.angle), y: Number(u.v[session.unknown ? "period" : "ratio"]) }))
      : exp === 1
        ? used.map((u) => ({ x: Math.log10(Number(u.v.dt)), y: Math.log10(Number(u.v.error)) }))
        : used.map((u) => ({ x: u.id, y: Number(u.v.lambda) }));
  points.sort((a, b) => a.x - b.x);
  const order = exp === 1 && new Set(points.map((p) => p.x)).size >= 3 ? linearFit(points) : null;
  const mean = points.reduce((s, p) => s + p.y, 0) / points.length;
  const sem = points.length > 2 ? Math.sqrt(points.reduce((s, p) => s + (p.y - mean) ** 2, 0) / (points.length - 1) / points.length) : null;
  const summary: Result | undefined =
    exp === 1
      ? order
        ? { lead: "Slope = order of the method", value: `${order.slope.toFixed(2)} ± ${order.slopeErr.toFixed(2)}`, rest: `R² = ${order.r2.toFixed(4)}` }
        : { missing: "Record the error for at least three different step sizes." }
      : exp === 2
        ? sem !== null
          ? { lead: "Mean λ", value: minus(`${mean.toFixed(3)} ± ${sem.toFixed(3)} 1/s`), rest: `from ${points.length} runs` }
          : { missing: "Record at least three runs, then take their mean." }
        : undefined;
  const facts = exp === 1 && order ? `${order.slope}|${order.slopeErr}` : exp === 2 && sem !== null ? `${mean}|${sem}` : "";
  const signature = facts ? `${run?.id}|${facts}` : "";
  function save() {
    if (!run || !facts) return;
    const [a, b] = facts.split("|").map(Number);
    addAnalysis(LAB, run.id, exp === 1 ? "Order of the method" : "Mean growth rate", [{ label: exp === 1 ? "Slope" : "λ (1/s)", value: `${a.toFixed(3)} ± ${b.toFixed(3)}` }, { label: "Points", value: String(points.length) }]);
    setSaved(signature);
  }

  // ---- answers
  const truthRate = useMemo(() => (session.unknown && exp === 2 ? lyapunov(hidden.rho) : 0), [session.unknown, exp, hidden.rho]);
  const number = (key: string) => ({ student: parseNumber(answers[key]), studentErr: parseNumber(answers[`${key}Err`]) });
  const rows: ScoreRow[] =
    exp === 0
      ? [{ label: "g", unit: "m/s²", truth: hidden.g, ...number("g"), tolerancePct: 1 }]
      : exp === 1
        ? [{ label: "Method", unit: "", truth: METHODS[hidden.method].label, student: answers.method || null }, { label: "Order", unit: "", truth: METHODS[hidden.method].order, ...number("order"), tolerancePct: 10, toleranceAbs: 0.3 }]
        : [{ label: "Behaviour", unit: "", truth: hidden.rho > 24 ? "chaotic" : "settles down", student: answers.behaviour || null }, { label: "λ", unit: "1/s", truth: truthRate, ...number("lambda"), tolerancePct: 20, toleranceAbs: 0.15 }];
  const fields: AnswerField[] =
    exp === 0
      ? [{ key: "g", label: "g on this planet (m/s²)", hint: "e.g. 3.71" }]
      : exp === 1
        ? [{ key: "method", label: "Which solver is X?", options: Object.values(METHODS).map((m) => m.label) }, { key: "order", label: "Its order", hint: "e.g. 2.0" }]
        : [{ key: "behaviour", label: "The motion", options: ["chaotic", "settles down"] }, { key: "lambda", label: "Growth rate λ (1/s)", hint: "e.g. 0.8" }];

  const controls: Control[] = [
    { kind: "switch", label: "Experiment", value: String(exp), options: EXPERIMENTS.map((label, i) => ({ value: String(i), label })), onChange: (v) => session.setParam("experiment", Number(v)) },
    ...(exp < 2
      ? ([
          { kind: "slider", label: "Release angle", unit: "°", min: 2, max: exp === 1 ? 90 : 175, step: 1, digits: 0, value: angle, onChange: setAngle },
          ...(exp === 0 ? [{ kind: "slider", label: "Length", unit: "m", min: 0.2, max: 2, step: 0.1, digits: 1, value: length, onChange: setLength }] : []),
        ] as Control[])
      : ([
          ...(session.unknown ? [] : [{ kind: "slider", label: "ρ", unit: "", min: 1, max: 40, step: 1, digits: 0, value: rho, onChange: setRho }]),
          { kind: "menu", label: "Initial separation", value: delta, options: ["1e-3", "1e-6", "1e-9"].map((v) => ({ value: v, label: v })), onChange: setDelta },
        ] as Control[])),
    ...(exp === 1
      ? ([
          ...(session.unknown ? [] : [{ kind: "menu", label: "Method", value: method, options: (Object.keys(METHODS) as Method[]).map((k) => ({ value: k, label: METHODS[k].label })), onChange: (v: string) => setMethod(v as Method) }]),
          { kind: "menu", label: "Time step", value: dt, options: STEPS.map((v) => ({ value: v, label: `${v} s` })), onChange: setDt },
        ] as Control[])
      : []),
  ];
  const column = [
    [["angle", "θ₀ (°)", 0], ["length", "L (m)", 1], ["period", "T (s)", 4], ...(session.unknown ? [] : [["ratio", "T/T₀", 4]])],
    [["method", "Method"], ["dt", "Step (s)", 3], ["angle", "θ₀ (°)", 0], ["error", "Error (rad)", -1]],
    [["rho", "ρ"], ["from", "From (s)", 2], ["to", "To (s)", 2], ["lambda", "λ (1/s)", 3]],
  ][exp] as Array<[string, string, number?]>;

  return {
    summary: "Swing a large-angle pendulum, test numerical methods against each other, and watch two nearly identical Lorenz orbits drift apart.",
    samples: { ...session.samples, noun: "case" },
    stage: {
      name,
      visual: { kind: "diagram", diagram: { width: 380, height: 260, description: exp === 2 ? "Two Lorenz orbits in the x–z plane" : "A swinging pendulum", shapes: drawing() } },
      trace,
      run: instrument.view({ onRun: start, measured: Boolean(mine?.done), note: instrument.busy && xs.length ? `t = ${xs[xs.length - 1].toFixed(1)} s` : undefined }),
      meters: [
        exp === 2
          ? { id: "meter-a", label: "Separation", value: mine?.a.length ? Math.exp(mine.a[mine.a.length - 1]).toExponential(1) : "—", unit: "" }
          : { id: "meter-a", label: "Angle", value: minus(deg(mine ? mine.theta : theta0).toFixed(1)), unit: "°" },
      ],
      result,
      controls,
      actions: [{ label: mine?.recorded ? "Recorded" : "Record", main: ready && !mine?.recorded, onPress: record, disabled: !ready || Boolean(mine?.recorded) || locked, why: exp === 2 ? "Run, then mark the fit window" : "Run first" }],
      message: locked ? { tone: "warning", text: "This run is submitted. Start a new case to keep recording." } : undefined,
    },
    readings: {
      title: "Recorded results",
      note: readings.length ? `${readings.length} in your Record Book` : undefined,
      empty: "Nothing recorded yet. Results you record also go to your Record Book.",
      table: {
        id: "sim-readings",
        columns: ["#", ...column.map((c) => c[1])],
        rows: readings.map((x) => ({
          id: x.id,
          excluded: x.excluded,
          cells: [String(x.id), ...column.map(([key, , digits]) => { const v = x.values[key]; return v === undefined ? "—" : typeof v === "string" ? v : digits === -1 ? v.toExponential(3) : v.toFixed(digits); })],
          action: { label: x.excluded ? "Use again" : "Exclude", disabled: locked, onPress: () => run && setExcluded(LAB, run.id, x.id, !x.excluded) },
        })),
      },
    },
    analysis: {
      empty: used.length ? undefined : ["Record periods at several release angles, small and large.", "Record the error of one method at several step sizes.", "Run several times, fit each one and record it."][exp],
      plot: points.length
        ? exp === 0
          ? { mode: "points", description: "Period against release angle", xLabel: "Release angle (degrees)", yLabel: session.unknown ? "T (s)" : "T / T_0", xRange: [0, 180], points, fit: session.unknown ? undefined : { at: known, from: 0, to: 175 }, names: { data: "Measured", fit: "Exact" } }
          : exp === 1
            ? { mode: "points", description: "Error against step size", xLabel: "log_10 of the step (s)", yLabel: "log_10 of the error", points, fit: order ? { at: (x) => order.slope * x + order.intercept, from: points[0].x, to: points[points.length - 1].x } : undefined }
            : { mode: "points", description: "Growth rate from each run", xLabel: "Reading number", yLabel: "λ (1/s)", xWhole: true, points }
        : undefined,
      result: summary,
      save: exp === 0 ? undefined : { label: signature && saved === signature ? "Saved to record" : "Save to record", onPress: save, disabled: !facts || locked || saved === signature },
      footnote: exp === 0 ? "T_0 = 2π√(L/g). For θ_0 in radians, T ≈ T_0 (1 + θ_0^2/16 + 11 θ_0^4/3072)." : exp === 1 ? "Use steps of 0.02 s or smaller. Larger ones are too coarse to show the order." : "A positive λ means chaos. Prediction fails after about (1/λ) ln(tolerance / initial error).",
    },
    facts: [
      {
        title: "Equations",
        facts: exp === 2 ? [["dx/dt", "σ (y − x)"], ["dy/dt", "x (ρ − z) − y"], ["dz/dt", "x y − β z"], ["σ, β", `${SIGMA}, ${BETA.toFixed(3)}`]] : [["Motion", "θ'' = −(g/L) sin θ"], ["Release", "from rest at θ_0"], ["g", session.unknown && exp === 0 ? "unknown" : `${G} m/s²`]],
      },
    ],
    answers:
      session.unknown && !locked
        ? { fields, values: answers, onChange: session.setAnswers, blocked: used.length >= 3 ? undefined : "Record at least three results first.", onSubmit: () => session.submit(rows) }
        : undefined,
    score: session.unknown ? run?.score : undefined,
  };
}
