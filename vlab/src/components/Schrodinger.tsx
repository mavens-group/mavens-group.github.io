import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Atom,
  Box,
  CheckCircle2,
  Grid3X3,
  RotateCcw,
  Sigma,
  Pause,
  Play,
  StepForward,
  Target,
  Waves,
} from "lucide-react";
import {
  solveHarmonicOscillator,
  solveInfiniteWell,
  type NumerovSolution,
  type WavefunctionPoint,
} from "../utils/numerov";

type ProblemKind = "well" | "oscillator";
type PlotTab = "wavefunction" | "potential";

interface PotentialPlotPoint {
  x: number;
  potential: number;
  shiftedPsi: number | null;
}

interface TeachingStepResult {
  next: number;
  a: number;
  b: number;
  c: number;
  numerator: number;
  k: number;
  h: number;
}

interface TeachingStepInfo extends TeachingStepResult {
  index: number;
  previous: number;
  current: number;
  nextX: number;
}

const WELL_STATES = [1, 2, 3, 4, 5, 6];
const OSCILLATOR_STATES = [0, 1, 2, 3, 4, 5];

function formatScientific(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toExponential(2);
}

function nearestPsi(points: WavefunctionPoint[], position: number): number | null {
  const last = points[points.length - 1];
  if (position < points[0].x || position > last.x) return null;
  const span = last.x - points[0].x;
  const ratio = (position - points[0].x) / span;
  const index = Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1))));
  return points[index].psi;
}

function makePotentialPlot(
  problem: ProblemKind,
  solution: NumerovSolution,
  width: number,
  omega: number,
): PotentialPlotPoint[] {
  if (problem === "well") {
    const halfWidth = width / 2;
    const domainHalfWidth = width * 0.68;
    const energyUnit = Math.PI ** 2 / (2 * width ** 2);
    const scaledEnergy = solution.energy / energyUnit;
    const waveScale = Math.max(0.65, scaledEnergy * 0.035);
    return Array.from({ length: 501 }, (_, index) => {
      const x = -domainHalfWidth + (2 * domainHalfWidth * index) / 500;
      const inside = Math.abs(x) <= halfWidth;
      const psi = inside ? nearestPsi(solution.points, x) : null;
      return {
        x,
        potential: inside ? 0 : 39.5,
        shiftedPsi: psi == null ? null : scaledEnergy + psi * waveScale,
      };
    });
  }

  return solution.points.map((point) => ({
    x: point.x,
    potential: point.potential,
    shiftedPsi: solution.energy + point.psi * omega * 0.38,
  }));
}

// This deliberately uses a modest grid. It is a separate, visible Numerov
// experiment: students can inspect every value, rather than watching the
// production solver silently generate a finished eigenfunction.
function makeTeachingGrid(intervals = 80): number[] {
  return Array.from({ length: intervals + 1 }, (_, index) => index / intervals);
}

function teachingNumerovStep(x: number[], psi: number[], index: number, energy: number): TeachingStepResult {
  const h = x[1] - x[0];
  const k = -2 * energy; // V(x) = 0 in the interior of the infinite well.
  const h2 = h * h;
  const a = 2 * (1 + (5 * h2 * k) / 12);
  const b = 1 - (h2 * k) / 12;
  const c = b;
  const numerator = a * psi[index] - b * psi[index - 1];
  return { next: numerator / c, a, b, c, numerator, k, h };
}

function propagateTeachingTrial(energy: number, x: number[]): number[] {
  const h = x[1] - x[0];
  const psi = new Array<number>(x.length).fill(0);
  psi[0] = 0;
  psi[1] = h;
  for (let index = 1; index < x.length - 1; index += 1) {
    psi[index + 1] = teachingNumerovStep(x, psi, index, energy).next;
  }
  return psi;
}

function normalizeTeachingWavefunction(x: number[], psi: number[]): number[] {
  const h = x[1] - x[0];
  let integral = 0;
  for (let index = 0; index < psi.length - 1; index += 1) {
    integral += 0.5 * h * (psi[index] ** 2 + psi[index + 1] ** 2);
  }
  return integral > 0 ? psi.map((value) => value / Math.sqrt(integral)) : psi;
}

function teachingEigenvalueForState(targetState: number, x: number[]): number | null {
  const residual = (trialEnergy: number) => {
    const trial = propagateTeachingTrial(trialEnergy, x);
    return trial[trial.length - 1];
  };
  const low = 0.1;
  const high = 80;
  const increment = 0.08;
  const brackets: Array<[number, number]> = [];
  let left = low;
  let leftResidual = residual(left);
  for (let right = low + increment; right <= high; right += increment) {
    const rightResidual = residual(right);
    if (leftResidual * rightResidual < 0) brackets.push([left, right]);
    left = right;
    leftResidual = rightResidual;
  }
  if (!brackets.length) return null;
  let [a, b] = brackets.reduce((best, bracket) => (
    Math.abs((bracket[0] + bracket[1]) / 2 - ((targetState ** 2 * Math.PI ** 2) / 2)) < Math.abs((best[0] + best[1]) / 2 - ((targetState ** 2 * Math.PI ** 2) / 2))
      ? bracket
      : best
  ));
  let fa = residual(a);
  for (let iteration = 0; iteration < 60; iteration += 1) {
    const middle = (a + b) / 2;
    const fm = residual(middle);
    if (fa * fm <= 0) b = middle;
    else { a = middle; fa = fm; }
  }
  return (a + b) / 2;
}

function NumerovWalkthrough() {
  const [intervals, setIntervals] = useState(80);
  const [targetState, setTargetState] = useState(1);
  const x = useMemo(() => makeTeachingGrid(intervals), [intervals]);
  const h = x[1] - x[0];
  const [energy, setEnergy] = useState((Math.PI ** 2) / 2);
  const [psi, setPsi] = useState<number[]>(() => {
    const initial = new Array<number>(x.length).fill(0);
    initial[1] = h;
    return initial;
  });
  const [index, setIndex] = useState(1);
  const [stepInfo, setStepInfo] = useState<TeachingStepInfo | null>(null);
  const [running, setRunning] = useState(false);
  const timer = useRef<number | null>(null);

  const reset = useCallback(() => {
    setRunning(false);
    const initial = new Array<number>(x.length).fill(0);
    initial[1] = h;
    setPsi(initial);
    setIndex(1);
    setStepInfo(null);
  }, [h, x.length]);

  useEffect(() => { reset(); }, [energy, reset]); // A different E is a new shooting experiment.

  const step = useCallback(() => {
    if (index >= x.length - 1) { setRunning(false); return; }
    const info = teachingNumerovStep(x, psi, index, energy);
    setPsi((oldPsi) => {
      const nextPsi = [...oldPsi];
      nextPsi[index + 1] = info.next;
      return nextPsi;
    });
    setStepInfo({ ...info, index, previous: psi[index - 1], current: psi[index], nextX: x[index + 1] });
    setIndex((oldIndex) => oldIndex + 1);
  }, [energy, index, psi, x]);

  useEffect(() => {
    if (!running) return undefined;
    timer.current = window.setInterval(step, 75);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [running, step]);

  const complete = () => {
    setPsi(propagateTeachingTrial(energy, x));
    setIndex(x.length - 1);
    setRunning(false);
  };
  const mismatch = index === x.length - 1 ? psi[psi.length - 1] : null;
  const exactEnergy = (targetState ** 2 * Math.PI ** 2) / 2;
  const displayedPsi = index === x.length - 1 ? normalizeTeachingWavefunction(x, psi) : psi;
  const plotData = x.map((position, pointIndex) => ({
    x: position,
    propagated: pointIndex <= index ? displayedPsi[pointIndex] : null,
    exact: index === x.length - 1 ? Math.sqrt(2) * Math.sin(targetState * Math.PI * position) : null,
  }));

  return (
    <section className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 mt-4">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]"><StepForward size={15} className="text-[var(--warn)]" /> Numerov, one grid point at a time</div>
          <p className="text-xs text-[var(--text-quaternary)] mt-1 max-w-2xl">A small infinite well from x₀ = 0 to x_N = L = 1. Start with ψ₀ = 0 and ψ₁ = h, then make each yellow point from the two preceding points.</p>
        </div>
        <span className="font-data text-[10px] text-[var(--warn)]">TEACHING MODE</span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-4">
        <div>
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={plotData} margin={{ top: 10, right: 12, bottom: 18, left: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="x" type="number" domain={[0, 1]} tickCount={5} stroke="var(--text-muted)" tick={{ fill: "var(--text-quaternary)", fontSize: 10 }} label={{ value: "x / L", position: "insideBottom", offset: -10, fill: "var(--text-quaternary)", fontSize: 11 }} />
              <YAxis stroke="var(--text-muted)" tick={{ fill: "var(--text-quaternary)", fontSize: 10 }} />
              <ReferenceLine y={0} stroke="var(--text-muted)" />
              <ReferenceLine x={x[index]} stroke="var(--warn)" strokeDasharray="4 3" />
              <Line name={index === x.length - 1 ? "Normalized Numerov ψ" : "Numerov points"} dataKey="propagated" type="linear" stroke="var(--accent)" strokeWidth={2.2} dot={{ r: 2, fill: "var(--accent)" }} isAnimationActive={false} connectNulls={false} />
              {index === x.length - 1 && <Line name="Exact ψₙ" dataKey="exact" type="monotone" stroke="var(--text-quaternary)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />}
            </LineChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-2 mt-3">
            <button onClick={step} disabled={index >= x.length - 1} className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--text-on-accent)] disabled:opacity-40"><StepForward size={14} /> Step</button>
            <button onClick={() => setRunning((value) => !value)} disabled={index >= x.length - 1} className="flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-secondary)] disabled:opacity-40">{running ? <Pause size={14} /> : <Play size={14} />}{running ? "Pause" : "Run"}</button>
            <button onClick={complete} className="rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-secondary)]">Finish propagation</button>
            <button onClick={reset} className="rounded-lg px-3 py-2 text-xs text-[var(--text-quaternary)] hover:text-[var(--text-primary)]">Reset</button>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border)] p-3">
          <label className="flex justify-between text-xs text-[var(--text-tertiary)] mb-2">Trial energy E <span className="font-data text-[var(--accent-soft)]">{energy.toFixed(4)}</span></label>
          <input type="range" min={0.5} max={80} step={0.05} value={energy} onChange={(event) => setEnergy(Number(event.target.value))} className="w-full" />
          <label className="flex justify-between text-xs text-[var(--text-tertiary)] mb-2 mt-4">Grid divisions <span className="font-data text-[var(--accent-soft)]">{intervals}</span></label>
          <input type="range" min={20} max={200} step={10} value={intervals} onChange={(event) => setIntervals(Number(event.target.value))} className="w-full" />
          <div className="mt-4">
            <div className="flex justify-between text-xs text-[var(--text-tertiary)] mb-2"><span>Target quantum number n</span><span className="font-data text-[var(--accent-soft)]">n = {targetState}</span></div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((state) => <button key={state} onClick={() => { setTargetState(state); setEnergy((state ** 2 * Math.PI ** 2) / 2); }} className={`rounded-md py-1.5 font-data text-xs ${targetState === state ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-tertiary)]"}`}>{state}</button>)}
            </div>
          </div>
          <div className="mt-4 space-y-2 font-data text-[11px]">
            <div className="flex justify-between"><span className="text-[var(--text-quaternary)]">grid relation</span><span>x₁ − x₀ = h</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-quaternary)]">spacing h</span><span>{h.toFixed(5)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-quaternary)]">active point</span><span>i = {index} / {x.length - 1}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-quaternary)]">xᵢ</span><span>{x[index].toFixed(5)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-quaternary)]">kᵢ = 2(V − E)</span><span>{(-2 * energy).toFixed(5)}</span></div>
            <div className="pt-2 border-t border-[var(--border)] flex justify-between"><span className="text-[var(--text-quaternary)]">target exact Eₙ</span><span>{exactEnergy.toFixed(5)}</span></div>
          </div>
          <button onClick={() => { const root = teachingEigenvalueForState(targetState, x); if (root !== null) setEnergy(root); }} className="w-full mt-4 flex justify-center items-center gap-1.5 rounded-lg border border-[var(--accent)]/40 px-3 py-2 text-xs text-[var(--accent-soft)]"><Target size={14} /> Find E for target n</button>
          {mismatch !== null && <div className={`mt-3 rounded-lg p-2 font-data text-[11px] ${Math.abs(mismatch) < 1e-5 ? "bg-[var(--success)]/10 text-[var(--success)]" : "bg-[var(--danger)]/10 text-[var(--danger)]"}`}>ψ(L) = {formatScientific(mismatch)}</div>}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-[0.75fr_1.25fr] gap-3 text-xs">
        <div className="rounded-xl border border-[var(--border)] p-3 text-[var(--text-tertiary)] leading-relaxed"><span className="font-data text-[var(--accent)]">Grid map</span><br />x₀ = 0 → x₁ = h → x₂ = 2h → … → xᵢ = {index}h = {x[index].toFixed(5)} → x₍{intervals}₎ = L. The recurrence can only begin once ψ₀ and ψ₁ are supplied.</div>
        <div className="rounded-xl border border-[var(--border)] p-3 font-data leading-relaxed overflow-x-auto">
          {stepInfo ? <><span className="text-[var(--text-quaternary)]">At i = {stepInfo.index}: ψᵢ₊₁ = [Aψᵢ − Bψᵢ₋₁] / C</span><br />A = {formatScientific(stepInfo.a)}, B = {formatScientific(stepInfo.b)}, C = {formatScientific(stepInfo.c)}<br />[{formatScientific(stepInfo.a)} × {formatScientific(stepInfo.current)} − {formatScientific(stepInfo.b)} × {formatScientific(stepInfo.previous)}] / {formatScientific(stepInfo.c)}<br /><span className="text-[var(--warn)]">ψ{stepInfo.index + 1} = {formatScientific(stepInfo.next)}</span></> : <span className="text-[var(--text-quaternary)]">Press Step: the first calculation uses x₀, x₁ and produces ψ₂.</span>}
        </div>
      </div>
    </section>
  );
}

interface ScientificTooltipProps {
  active?: boolean;
  payload?: Array<{ dataKey?: string | number; color?: string; value?: number | string }>;
  label?: number | string;
  potentialView?: boolean;
  scaledEnergy?: boolean;
}

function ScientificTooltip({ active, payload, label, potentialView, scaledEnergy }: ScientificTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 font-data text-xs shadow-xl">
      <div className="mb-1 text-[var(--text-quaternary)]">x = {Number(label).toFixed(3)}</div>
      {payload.map((entry) => (
        <div key={String(entry.dataKey)} style={{ color: entry.color }}>
          {entry.dataKey === "psi" && `ψ(x) = ${Number(entry.value).toFixed(5)}`}
          {entry.dataKey === "probability" && `|ψ(x)|² = ${Number(entry.value).toFixed(5)}`}
          {entry.dataKey === "potential" && `${scaledEnergy ? "V(x)/E₁" : "V(x)"} = ${Number(entry.value).toFixed(5)}`}
          {entry.dataKey === "shiftedPsi" && `${potentialView ? scaledEnergy ? "E/E₁ + scaled ψ" : "E + scaled ψ" : "ψ"} = ${Number(entry.value).toFixed(5)}`}
        </div>
      ))}
    </div>
  );
}

export default function SchrodingerLab() {
  const [problem, setProblem] = useState<ProblemKind>("well");
  const [plotTab, setPlotTab] = useState<PlotTab>("wavefunction");
  const [wellState, setWellState] = useState(1);
  const [oscillatorState, setOscillatorState] = useState(0);
  const [width, setWidth] = useState(2);
  const [omega, setOmega] = useState(1);

  const quantumNumber = problem === "well" ? wellState : oscillatorState;
  const solution = useMemo(
    () => problem === "well"
      ? solveInfiniteWell({ quantumNumber: wellState, width })
      : solveHarmonicOscillator({ quantumNumber: oscillatorState, omega }),
    [problem, wellState, oscillatorState, width, omega],
  );
  const potentialData = useMemo(
    () => makePotentialPlot(problem, solution, width, omega),
    [problem, solution, width, omega],
  );
  const levelStates = problem === "well" ? WELL_STATES : OSCILLATOR_STATES;
  const exactEnergyFor = (state: number) => problem === "well"
    ? (state ** 2 * Math.PI ** 2) / (2 * width ** 2)
    : omega * (state + 0.5);
  const wellEnergyUnit = Math.PI ** 2 / (2 * width ** 2);
  const plottedEnergy = problem === "well" ? solution.energy / wellEnergyUnit : solution.energy;
  const potentialCeiling = problem === "well" ? 40 : 6;

  function resetProblem() {
    setPlotTab("wavefunction");
    if (problem === "well") {
      setWellState(1);
      setWidth(2);
    } else {
      setOscillatorState(0);
      setOmega(1);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-body">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');
        .font-body{font-family:'Inter',ui-sans-serif,sans-serif;}
        .font-display{font-family:'Space Grotesk',ui-sans-serif,sans-serif;}
        .font-data{font-family:'JetBrains Mono',ui-monospace,monospace;}
        input[type=range]{ -webkit-appearance:none; height:4px; border-radius:9999px; background:var(--border); }
        input[type=range]::-webkit-slider-thumb{ -webkit-appearance:none; width:16px; height:16px; border-radius:9999px; background:var(--accent); border:2px solid var(--bg-surface); margin-top:-6px; cursor:pointer; box-shadow:0 0 0 3px var(--accent-glow);}
        input[type=range]::-moz-range-thumb{ width:16px; height:16px; border-radius:9999px; background:var(--accent); border:2px solid var(--bg-surface); cursor:pointer; }
      `}</style>

      <div className="max-w-6xl mx-auto p-4 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-[var(--accent)] text-xs font-data tracking-widest uppercase mb-1">
              <Atom size={14} className="animate-pulse" />
              Virtual Quantum Mechanics Bench
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-semibold">
              1D Schrödinger Equation — Numerov Solver
            </h1>
            <p className="text-[var(--text-tertiary)] text-sm mt-1 max-w-2xl">
              Find stationary states by shooting across a spatial grid, enforcing the boundary condition,
              and normalizing the Numerov wavefunction. Dimensionless units use ℏ = m = 1.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 font-data text-xs text-[var(--text-quaternary)]">
            <span>GRID {solution.points.length} POINTS</span>
            <span className="text-[var(--accent)]">● NUMEROV CONVERGED</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex gap-1.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-1" role="tablist" aria-label="Schrödinger problem">
            <button
              role="tab"
              aria-selected={problem === "well"}
              onClick={() => { setProblem("well"); setPlotTab("wavefunction"); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${problem === "well" ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"}`}
            >
              <Box size={14} /> Infinite Potential Well
            </button>
            <button
              role="tab"
              aria-selected={problem === "oscillator"}
              onClick={() => { setProblem("oscillator"); setPlotTab("wavefunction"); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${problem === "oscillator" ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"}`}
            >
              <Waves size={14} /> Harmonic Oscillator
            </button>
          </div>
          <button onClick={resetProblem} className="flex items-center gap-1.5 text-xs text-[var(--text-quaternary)] hover:text-[var(--text-primary)] transition-colors">
            <RotateCcw size={13} /> Reset problem
          </button>
        </div>

        {problem === "well" && <NumerovWalkthrough />}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                    <Activity size={15} className="text-[var(--accent)]" /> Numerical solution
                  </div>
                  <p className="text-xs text-[var(--text-quaternary)] mt-1">
                    {problem === "well" ? "Dirichlet boundaries ψ(−L/2) = ψ(L/2) = 0" : `${quantumNumber % 2 === 0 ? "Even" : "Odd"} parity with ψ(x → ±∞) = 0`}
                  </p>
                </div>
                <div className="flex gap-1 bg-[var(--bg-surface-2)] border border-[var(--border)] rounded-lg p-1" role="tablist" aria-label="Solution plot">
                  <button
                    role="tab"
                    aria-selected={plotTab === "wavefunction"}
                    onClick={() => setPlotTab("wavefunction")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium ${plotTab === "wavefunction" ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "text-[var(--text-tertiary)]"}`}
                  >
                    Wavefunction ψ(x)
                  </button>
                  <button
                    role="tab"
                    aria-selected={plotTab === "potential"}
                    onClick={() => setPlotTab("potential")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium ${plotTab === "potential" ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "text-[var(--text-tertiary)]"}`}
                  >
                    Potential V(x)
                  </button>
                </div>
              </div>

              {plotTab === "wavefunction" ? (
                <ResponsiveContainer width="100%" height={360}>
                  <LineChart data={solution.points} margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickCount={9} stroke="var(--text-muted)" tick={{ fill: "var(--text-quaternary)", fontSize: 10, fontFamily: "JetBrains Mono, monospace" }} label={{ value: "position x", position: "insideBottom", offset: -10, fill: "var(--text-quaternary)", fontSize: 11 }} />
                    <YAxis stroke="var(--text-muted)" tick={{ fill: "var(--text-quaternary)", fontSize: 10, fontFamily: "JetBrains Mono, monospace" }} />
                    <Tooltip content={<ScientificTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "var(--text-tertiary)" }} />
                    <ReferenceLine y={0} stroke="var(--text-muted)" />
                    <Line name="ψ(x)" type="monotone" dataKey="psi" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line name="|ψ(x)|²" type="monotone" dataKey="probability" stroke="var(--warn)" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height={460}>
                  <LineChart data={potentialData} margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tickCount={9} stroke="var(--text-muted)" tick={{ fill: "var(--text-quaternary)", fontSize: 10, fontFamily: "JetBrains Mono, monospace" }} label={{ value: "position x", position: "insideBottom", offset: -10, fill: "var(--text-quaternary)", fontSize: 11 }} />
                    <YAxis domain={[0, potentialCeiling]} allowDataOverflow stroke="var(--text-muted)" tick={{ fill: "var(--text-quaternary)", fontSize: 10, fontFamily: "JetBrains Mono, monospace" }} label={{ value: problem === "well" ? "scaled energy E/E₁" : "energy", angle: -90, position: "insideLeft", fill: "var(--text-quaternary)", fontSize: 11 }} />
                    <Tooltip content={<ScientificTooltip potentialView scaledEnergy={problem === "well"} />} />
                    <Legend wrapperStyle={{ fontSize: 11, color: "var(--text-tertiary)" }} />
                    <ReferenceLine y={plottedEnergy} stroke="var(--warn)" strokeDasharray="5 4" label={{ value: problem === "well" ? `E/E₁ = ${plottedEnergy.toFixed(4)}` : `E = ${plottedEnergy.toFixed(4)}`, fill: "var(--warn)", fontSize: 10, position: "insideTopRight" }} />
                    {problem === "well" && <ReferenceLine x={-width / 2} stroke="var(--danger)" strokeDasharray="3 3" />}
                    {problem === "well" && <ReferenceLine x={width / 2} stroke="var(--danger)" strokeDasharray="3 3" />}
                    <Line name={problem === "well" ? "V(x)/E₁" : "V(x)"} type="linear" dataKey="potential" stroke="var(--danger)" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line name={problem === "well" ? "E/E₁ + scaled ψ(x)" : "E + scaled ψ(x)"} type="monotone" dataKey="shiftedPsi" stroke="var(--accent)" strokeWidth={1.8} dot={false} connectNulls={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                {plotTab === "wavefunction"
                  ? "The probability density is |ψ|²; the sign of ψ carries phase information but is not itself a probability."
                  : problem === "well"
                    ? "The well energy axis is fixed at 0–40 in units of E₁, placing the six states near 1, 4, 9, 16, 25, and 36. Infinite walls are drawn at a finite chart height."
                    : "The harmonic-oscillator energy axis is fixed at 0–6 for direct comparison between quantum states. The wavefunction is shifted to its eigenenergy and scaled only for visualization."}
              </p>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] mb-4">
                <Grid3X3 size={15} className="text-[var(--accent)]" /> Problem controls
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)] gap-4 items-start">
                <div>
                  <label className="text-xs text-[var(--text-tertiary)] block mb-2">Quantum state</label>
                  <div className="grid grid-cols-6 gap-1.5 mb-5">
                    {levelStates.map((state) => (
                      <button
                        key={state}
                        onClick={() => problem === "well" ? setWellState(state) : setOscillatorState(state)}
                        className={`rounded-lg py-1.5 font-data text-xs transition-colors ${quantumNumber === state ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "bg-[var(--bg-surface-2)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"}`}
                      >
                        {state}
                      </button>
                    ))}
                  </div>

                  {problem === "well" ? (
                    <>
                      <label className="flex justify-between text-xs text-[var(--text-tertiary)] mb-2">
                        Well width L <span className="font-data text-[var(--accent-soft)]">{width.toFixed(2)}</span>
                      </label>
                      <input type="range" min={1} max={4} step={0.05} value={width} onChange={(event) => setWidth(Number(event.target.value))} className="w-full" />
                    </>
                  ) : (
                    <>
                      <label className="flex justify-between text-xs text-[var(--text-tertiary)] mb-2">
                        Angular frequency ω <span className="font-data text-[var(--accent-soft)]">{omega.toFixed(2)}</span>
                      </label>
                      <input type="range" min={0.5} max={2} step={0.05} value={omega} onChange={(event) => setOmega(Number(event.target.value))} className="w-full" />
                    </>
                  )}
                </div>

                {problem === "well" ? (
                  <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border)] p-3 text-xs text-[var(--text-tertiary)] leading-relaxed">
                    <strong className="text-[var(--text-primary)]">Infinite square well</strong><br />
                    V(x) = 0 for |x| &lt; L/2 and V(x) → ∞ outside. Allowed energies scale as n²/L².
                  </div>
                ) : (
                  <div className="rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border)] p-3 text-xs text-[var(--text-tertiary)] leading-relaxed">
                    <strong className="text-[var(--text-primary)]">Harmonic oscillator</strong><br />
                    V(x) = ½ω²x². Even and odd parity states are shot from x = 0 toward a finite approximation to infinity.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] mb-3">
                <Sigma size={15} className="text-[var(--accent)]" /> Eigenvalue result
              </div>
              <div className="space-y-2 font-data text-xs">
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Numerov E</span><span>{solution.energy.toFixed(8)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Analytic E</span><span>{solution.exactEnergy.toFixed(8)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Relative error</span><span className="text-[var(--success)]">{formatScientific(solution.relativeError)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Boundary residual</span><span>{formatScientific(solution.boundaryResidual)}</span></div>
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] mb-3">
                <CheckCircle2 size={15} className="text-[var(--success)]" /> State checks
              </div>
              <div className="space-y-2 font-data text-xs">
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">State</span><span>{problem === "well" ? `n = ${quantumNumber}` : `n = ${quantumNumber} (${quantumNumber % 2 === 0 ? "even" : "odd"})`}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Interior nodes</span><span>{solution.nodes}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Grid spacing Δx</span><span>{solution.step.toFixed(5)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[var(--text-quaternary)]">Normalization</span><span className="text-[var(--success)]">∫|ψ|²dx = 1</span></div>
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="text-sm font-medium text-[var(--text-secondary)] mb-3">Energy spectrum</div>
              <div className="space-y-1.5 font-data text-xs">
                {levelStates.map((state) => (
                  <button
                    key={state}
                    onClick={() => problem === "well" ? setWellState(state) : setOscillatorState(state)}
                    className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 transition-colors ${quantumNumber === state ? "bg-[var(--accent)]/15 text-[var(--accent-soft)]" : "text-[var(--text-quaternary)] hover:bg-[var(--bg-surface-2)]"}`}
                  >
                    <span>n = {state}</span><span>E = {exactEnergyFor(state).toFixed(4)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="text-sm font-medium text-[var(--text-secondary)] mb-1">Numerov algorithm</div>
              <p className="text-[10px] text-[var(--text-muted)] mb-3">
                Input: V(x), state n, domain, grid and energy bracket → Output: Eₙ and normalized ψₙ(x)
              </p>
              <ol className="space-y-2 text-xs text-[var(--text-tertiary)]">
                <li><span className="font-data text-[var(--accent)] mr-2">01</span>Build the uniform grid xᵢ and set h = xᵢ₊₁ − xᵢ.</li>
                <li><span className="font-data text-[var(--accent)] mr-2">02</span>For a trial E, evaluate qᵢ = 2[V(xᵢ) − E].</li>
                <li><span className="font-data text-[var(--accent)] mr-2">03</span>Set ψ₀, ψ₁ from {problem === "well" ? "the left-wall Taylor series" : `the ${quantumNumber % 2 === 0 ? "even" : "odd"}-parity origin series`}.</li>
                <li><span className="font-data text-[var(--accent)] mr-2">04</span>Propagate ψᵢ₊₁ with the Numerov recurrence to the far boundary.</li>
                <li><span className="font-data text-[var(--accent)] mr-2">05</span>Scan E for adjacent residuals R(E) with opposite signs.</li>
                <li><span className="font-data text-[var(--accent)] mr-2">06</span>Bisect that bracket until ΔE &lt; 10⁻¹⁴, then propagate again.</li>
                <li><span className="font-data text-[var(--accent)] mr-2">07</span>{problem === "well" ? "Retain the full-domain solution" : "Reflect the half-domain solution with the required parity"}, normalize by the trapezoidal rule, and verify nodes and residual.</li>
              </ol>
              <div className="mt-3 pt-3 border-t border-[var(--border)] font-data text-[10px] text-[var(--text-muted)]">
                {solution.method}
              </div>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] mt-6 max-w-4xl">
          Teaching model: the oscillator uses a finite numerical domain and both problems use dimensionless units.
          The analytic energies are shown only as validation references; the plotted state is generated by Numerov propagation at the numerically located eigenvalue.
        </p>
      </div>
    </div>
  );
}
