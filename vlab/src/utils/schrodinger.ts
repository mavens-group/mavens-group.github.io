// The three standard problems of a first quantum mechanics course, solved numerically
// for an electron and compared with the exact results. Pure functions only.

export type System = "box" | "oscillator" | "hydrogen";

export interface Problem {
  system: System;
  value: number; // box: width L in nm. oscillator: quantum hw in eV. hydrogen-like atom: nuclear charge Z
  l: number; // angular momentum, hydrogen only
}

const HBAR2_M = 0.0761996; // hbar^2 / m, eV nm^2
const HARTREE = 27.211386; // eV
export const BOX_UNIT = (HBAR2_M * Math.PI ** 2) / 2; // E_1 of a box 1 nm wide, eV
export const RYDBERG = HARTREE / 2;

export const lowestN = (p: Pick<Problem, "system" | "l">): number => (p.system === "box" ? 1 : p.system === "oscillator" ? 0 : p.l + 1);

export function exactEnergy(p: Problem, n: number): number {
  if (p.system === "box") return (BOX_UNIT * n * n) / p.value ** 2;
  if (p.system === "oscillator") return p.value * (n + 0.5);
  return (-RYDBERG * p.value ** 2) / (n * n);
}

/** The potential in eV at a position in nm (box, oscillator) or Bohr radii (hydrogen). */
export function potentialAt(p: Problem, x: number): number {
  if (p.system === "box") return x > 0 && x < p.value ? 0 : Infinity;
  if (p.system === "oscillator") return (p.value ** 2 * x * x) / (2 * HBAR2_M);
  return x > 0 ? (-HARTREE * p.value) / x : -Infinity;
}

/** The part of space worth drawing for states up to n. */
export function span(p: Problem, n: number): [number, number] {
  if (p.system === "box") return [0, p.value];
  if (p.system === "oscillator") {
    const edge = Math.sqrt(HBAR2_M / p.value) * (Math.sqrt(2 * n + 1) + 2.2);
    return [-edge, edge];
  }
  return [0, (2 * n * n + 5 * n + 3) / p.value];
}

// ---- Numerov's method for y'' = g(t) y, in units where hbar = m = 1

interface Grid {
  h: number;
  t: number[];
  g: (energy: number) => number[];
  range: [number, number]; // energies that surely hold the level
}

const POINTS = 2400;

function build(from: number, to: number, range: [number, number], g: (t: number, energy: number) => number): Grid {
  const h = (to - from) / POINTS;
  const t = Array.from({ length: POINTS + 1 }, (_, i) => from + i * h);
  return { h, t, range, g: (energy) => t.map((v) => g(v, energy)) };
}

function gridFor(p: Problem, n: number): Grid {
  if (p.system === "box") return build(0, 1, [0, 5 * (n + 1) ** 2], (_, e) => -2 * e);
  if (p.system === "oscillator") {
    const edge = Math.sqrt(2 * n + 1) + 4.5;
    return build(-edge, edge, [0, n + 2], (x, e) => x * x - 2 * e);
  }
  // Hydrogen on a logarithmic mesh, r = exp(t) and u = sqrt(r) y, which is smooth at the nucleus
  return build(Math.log(1e-5), Math.log(3 * n * n + 25 * n + 10), [-0.51, -1e-5], (t, e) => {
    const r = Math.exp(t);
    return (p.l + 0.5) ** 2 + 2 * r * r * (-1 / r - e);
  });
}

function march(g: number[], h: number, backwards: boolean, until: number): number[] {
  const last = g.length - 1;
  const at = (i: number) => (backwards ? last - i : i);
  const y = new Array<number>(g.length).fill(0);
  const c = (h * h) / 12;
  y[at(1)] = 1e-30;
  for (let i = 1; at(i) !== until; i += 1) {
    const [a, b, d] = [at(i - 1), at(i), at(i + 1)];
    y[d] = (2 * (1 + 5 * c * g[b]) * y[b] - (1 - c * g[a]) * y[a]) / (1 - c * g[d]);
    if (Math.abs(y[d]) > 1e200) for (let k = 0; k <= i + 1; k += 1) y[at(k)] *= 1e-200;
  }
  return y;
}

const countNodes = (y: number[]): number => {
  let nodes = 0;
  let sign = 0;
  for (const v of y) {
    if (v === 0) continue;
    if (sign && Math.sign(v) !== sign) nodes += 1;
    sign = Math.sign(v);
  }
  return nodes;
};

export interface State {
  n: number;
  energy: number; // eV, calculated
  exact: number; // eV, from the textbook formula
  nodes: number;
  psi: (x: number) => number; // calculated and normalised; r R(r) for hydrogen
  psiExact: (x: number) => number;
}

/** Find one level: the energy at which the wave gains its next node, then the wave itself. Neither is scaled yet. */
function level(grid: Grid, wanted: number): { e: number; y: number[] } {
  let [low, high] = grid.range;
  for (let i = 0; i < 70; i += 1) {
    const middle = (low + high) / 2;
    if (countNodes(march(grid.g(middle), grid.h, false, POINTS)) > wanted) high = middle;
    else low = middle;
  }
  const e = (low + high) / 2;
  const g = grid.g(e);
  // Come in from both ends and join where the particle could still classically be
  let meet = g.length - 1;
  while (meet > 0 && g[meet] >= 0) meet -= 1;
  const y = march(g, grid.h, false, Math.min(meet, POINTS));
  if (meet < POINTS - 1) {
    const back = march(g, grid.h, true, meet);
    const join = y[meet] / back[meet];
    for (let i = meet + 1; i <= POINTS; i += 1) y[i] = back[i] * join;
  }
  return { e, y };
}

export function solve(p: Problem, n: number): State {
  const grid = gridFor(p, n);
  const { e, y } = level(grid, n - lowestN(p));

  // Back to nanometres (or Bohr radii) and electronvolts, normalised, first lobe upwards
  const length = p.system === "box" ? p.value : p.system === "oscillator" ? Math.sqrt(HBAR2_M / p.value) : 1 / p.value;
  const energyUnit = p.system === "box" ? HBAR2_M / p.value ** 2 : p.system === "oscillator" ? p.value : HARTREE * p.value ** 2;
  const radial = p.system === "hydrogen";
  const x = grid.t.map((t) => length * (radial ? Math.exp(t) : t));
  const u = y.map((v, i) => (radial ? Math.sqrt(x[i] / length) * v : v));
  let norm = 0;
  for (let i = 1; i < x.length; i += 1) norm += ((x[i] - x[i - 1]) * (u[i] ** 2 + u[i - 1] ** 2)) / 2;
  const peak = Math.max(...u.map(Math.abs));
  const first = u.find((v) => Math.abs(v) > 0.02 * peak) ?? 1;
  const scale = Math.sign(first) / Math.sqrt(norm);
  const wave = u.map((v) => v * scale);
  const psi = (at: number): number => {
    if (at < x[0] || at > x[x.length - 1]) return 0;
    const place = radial ? (Math.log(at / length) - grid.t[0]) / grid.h : (at - x[0]) / (x[1] - x[0]);
    const i = Math.min(x.length - 2, Math.max(0, Math.floor(place)));
    return wave[i] + (wave[i + 1] - wave[i]) * (place - i);
  };
  return { n, energy: e * energyUnit, exact: exactEnergy(p, n), nodes: countNodes(wave.slice(1, -1).map((v) => (Math.abs(v) > 1e-5 * peak * Math.abs(scale) ? v : 0))), psi, psiExact: exactWave(p, n) };
}

// ---- the double well V = V0 ((x/a)^2 - 1)^2, for an electron: V0 in eV, a in nm

export const WELL_CONSTANT = (4 / 3) * Math.sqrt(2 / HBAR2_M); // the tunnelling exponent is this times a sqrt(V0)
export const HBAR_FS = 0.6582119569; // hbar in eV fs
export const doubleWellAt = (barrier: number, a: number, x: number): number => barrier * ((x / a) ** 2 - 1) ** 2;

export interface DoubleWell {
  energies: [number, number]; // the lowest pair, eV
  waves: [(x: number) => number, (x: number) => number]; // normalised, positive in the left well
  swing: number; // the probability of finding the electron on the left is 1/2 + swing cos(dE t / hbar)
}

export function solveDoubleWell(barrier: number, a: number): DoubleWell {
  const unit = HBAR2_M / a ** 2; // energies in this unit and lengths in a
  const v = barrier / unit;
  let edge = 1; // far enough out for the wave to have died away
  while (Math.sqrt(2 * v) * (edge ** 3 / 3 - edge + 2 / 3) < 22) edge += 0.02;
  const grid = build(-edge, edge, [0, v + 20], (x, e) => 2 * (v * (x * x - 1) ** 2 - e));
  const [even, odd] = [0, 1].map((nodes) => {
    const { e, y } = level(grid, nodes);
    const size = Math.sqrt(y.reduce((sum, value) => sum + value * value, 0) * grid.h * a);
    const sign = Math.sign(y[Math.round(((edge - 1) / (2 * edge)) * POINTS)]);
    return { energy: e * unit, y: y.map((value) => (sign * value) / size) };
  });
  const wave = (y: number[]) => (x: number) => {
    const place = (x / a + edge) / grid.h;
    const i = Math.floor(place);
    return i < 0 || i >= POINTS ? 0 : y[i] + (y[i + 1] - y[i]) * (place - i);
  };
  let swing = 0;
  for (let i = 0; i < POINTS / 2; i += 1) swing += even.y[i] * odd.y[i] * grid.h * a;
  return { energies: [even.energy, odd.energy], waves: [wave(even.y), wave(odd.y)], swing };
}

/** Half the distance between the wells of an unknown sample, nm. */
export function unknownDoubleWell(rng: () => number): number {
  rng(); // the first draw is strongly tied to the seed
  return Math.round((0.3 + 0.12 * rng()) * 1000) / 1000;
}

/** Textbook wavefunctions, normalised, first lobe upwards. */
export function exactWave(p: Problem, n: number): (x: number) => number {
  if (p.system === "box") return (x) => (x > 0 && x < p.value ? Math.sqrt(2 / p.value) * Math.sin((n * Math.PI * x) / p.value) : 0);
  if (p.system === "oscillator") {
    const x0 = Math.sqrt(HBAR2_M / p.value);
    return (x) => {
      const z = x / x0;
      let [before, now] = [0, Math.PI ** -0.25 * Math.exp((-z * z) / 2)];
      for (let k = 0; k < n; k += 1) [before, now] = [now, Math.sqrt(2 / (k + 1)) * z * now - Math.sqrt(k / (k + 1)) * before];
      return ((n % 2 ? -1 : 1) * now) / Math.sqrt(x0);
    };
  }
  const { value: Z, l } = p;
  const factorial = (k: number): number => (k < 2 ? 1 : k * factorial(k - 1));
  const front = Math.sqrt(((2 * Z) / n) ** 3 * (factorial(n - l - 1) / (2 * n * factorial(n + l))));
  return (r) => {
    const q = (2 * Z * r) / n;
    let [before, now] = [0, 1]; // associated Laguerre polynomial
    for (let k = 0; k < n - l - 1; k += 1) [before, now] = [now, ((2 * k + 2 * l + 2 - q) * now - (k + 2 * l + 1) * before) / (k + 1)];
    return r * front * Math.exp(-q / 2) * q ** l * now;
  };
}

export const SYSTEMS: Record<System, { label: string; symbol: string; unit: string }> = {
  box: { label: "Infinite well (particle in a box)", symbol: "L", unit: "nm" },
  oscillator: { label: "Harmonic oscillator", symbol: "ħω", unit: "eV" },
  hydrogen: { label: "Hydrogen atom", symbol: "Z", unit: "" },
};

export function unknownProblem(rng: () => number): Problem {
  rng(); // the first draw is strongly tied to the seed
  const system = (Object.keys(SYSTEMS) as System[])[Math.floor(rng() * 3)];
  const round = (v: number) => Math.round(v * 100) / 100;
  return { system, l: 0, value: system === "box" ? round(0.5 + 1.5 * rng()) : system === "oscillator" ? round(0.2 + 1.3 * rng()) : 1 + Math.floor(4 * rng()) };
}
