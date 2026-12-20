import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
} from "recharts";
import {
  Crosshair,
  RotateCcw,
  Eye,
  RefreshCw,
  X,
  FlaskConical,
  Radio,
  Download,
  SlidersHorizontal,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  Save,
} from "lucide-react";
import { makeRng, gaussian } from "../utils/rng";
import { quadraticFit } from "../utils/stats";
import { fitPeaks } from "../utils/peakFit";
import { logEvent } from "../utils/labLog";
import RevealScore from "./RevealScore";
import { evaluateRow, type ScoreRow } from "../utils/score";
import {
  addAnalysis,
  addReadings,
  annotateReading,
  getRunBook,
  setExcluded,
  startRun,
  submitRun,
  useRunBook,
  type LabRun,
  type RunFact,
} from "../utils/runStore";

const LAB = "pxrd";
const EXPLORE_SEED = 7;
const MIN_RECORDED = 3; // peaks needed before answers can be submitted

// ---------------------------------------------------------------------------
// Physics & instrument constants
// ---------------------------------------------------------------------------
const LAMBDA_NM = 0.15406; // Cu Kalpha1, nm
const LAMBDA2_NM = 0.154439; // Cu Kalpha2, nm
const SCHERRER_K = 0.9;
const COUNT_SCALE = 20;

type StepSizeDeg = 0.01 | 0.02 | 0.04 | 0.08;
type CountTimeSec = 0.5 | 1 | 2 | 5;
type DivergenceSlit = "1/4" | "1/2" | "1";

interface CagliotiParams {
  U: number;
  V: number;
  W: number;
  r2?: number;
  nPeaks?: number;
}

const STEP_OPTIONS: StepSizeDeg[] = [0.01, 0.02, 0.04, 0.08];
const COUNT_TIME_OPTIONS: CountTimeSec[] = [0.5, 1, 2, 5];
const SLIT_OPTIONS: DivergenceSlit[] = ["1/4", "1/2", "1"];

const SLIT_SPECS: Record<
  DivergenceSlit,
  { label: string; caglioti: CagliotiParams; intensityFactor: number }
> = {
  "1/4": {
    label: "\u00BC\u00B0",
    caglioti: { U: 0.002, V: -0.001, W: 0.003 },
    intensityFactor: 0.5,
  },
  "1/2": {
    label: "\u00BD\u00B0",
    caglioti: { U: 0.004, V: -0.002, W: 0.006 },
    intensityFactor: 1,
  },
  "1": {
    label: "1\u00B0",
    caglioti: { U: 0.008, V: -0.004, W: 0.016 },
    intensityFactor: 2,
  },
};

function cagliotiFwhm2(thetaRad: number, c: CagliotiParams): number {
  const tanT = Math.tan(thetaRad);
  return c.U * tanT * tanT + c.V * tanT + c.W;
}

function cagliotiFwhmDeg(thetaRad: number, c: CagliotiParams): number {
  return Math.sqrt(Math.max(cagliotiFwhm2(thetaRad, c), 1e-6));
}

function isPhysicalCaglioti(c: CagliotiParams): boolean {
  if (!Number.isFinite(c.U) || !Number.isFinite(c.V) || !Number.isFinite(c.W)) return false;
  if (c.W <= 0) return false;
  const xMin = Math.tan((10 * Math.PI) / 180);
  const xMax = Math.tan((40 * Math.PI) / 180);
  const evalAt = (x: number) => c.U * x * x + c.V * x + c.W;
  if (evalAt(xMin) <= 0 || evalAt(xMax) <= 0) return false;
  if (c.U > 0) {
    const xVert = -c.V / (2 * c.U);
    if (xVert >= xMin && xVert <= xMax && evalAt(xVert) <= 0) return false;
  }
  for (let twoTheta = 20; twoTheta <= 80; twoTheta += 1) {
    if (cagliotiFwhm2(((twoTheta / 2) * Math.PI) / 180, c) <= 0) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Reference crystallographic data (representative literature-typical values —
// for instructional simulation, not a substitute for an ICDD card)
// ---------------------------------------------------------------------------
type MaterialKey = "ZnO" | "CeO2" | "TiO2" | "Fe3O4";
type CrystalSystem = "cubic" | "tetragonal" | "hexagonal";
type LabMode = "explore" | "unknown" | "calibration";
type Hkl = [number, number, number];

interface PeakSpec {
  hkl: Hkl;
  I: number;
}

interface MaterialSpec {
  label: string;
  full: string;
  system: CrystalSystem;
  a: number;
  c?: number;
  peaks: PeakSpec[];
}

interface ReferencePeak extends PeakSpec {
  d: number;
  twoTheta: number;
}

interface SimulatedPeak extends ReferencePeak {
  thetaRad: number;
  betaTotalDeg: number;
  isImpurity: boolean;
}

interface XYPoint {
  x: number;
  y: number;
}

interface MeasuredPeak {
  twoTheta: number;
  twoThetaErr: number;
  intensity: number;
  fwhmDeg: number;
  fwhmErr: number;
  leftX: number;
  rightX: number;
  corrDeg: number;
  betaRad: number;
  thetaRad: number;
  scherrerD: number;
  hkl: Hkl | null;
  isImpurity: boolean | null;
  record?: { run: string; id: number }; // set once the peak is in the Record Book
}

interface FitCurveOverlay {
  window: [number, number];
  curve: XYPoint[];
}

interface UnknownSample {
  phase: MaterialKey;
  D: number;
  strainPct: number;
  impurity: MaterialKey | null;
  a: number; // this sample's own lattice, slightly off the reference card
  c?: number;
  seed: number;
  noiseSeed: number;
}

const MATERIALS: Record<MaterialKey, MaterialSpec> = {
  ZnO: {
    label: "ZnO",
    full: "Zinc oxide",
    system: "hexagonal",
    a: 3.2495,
    c: 5.2069,
    peaks: [
      { hkl: [1, 0, 0], I: 57 },
      { hkl: [0, 0, 2], I: 44 },
      { hkl: [1, 0, 1], I: 100 },
      { hkl: [1, 0, 2], I: 23 },
      { hkl: [1, 1, 0], I: 32 },
      { hkl: [1, 0, 3], I: 29 },
      { hkl: [2, 0, 0], I: 4 },
      { hkl: [1, 1, 2], I: 25 },
      { hkl: [2, 0, 1], I: 14 },
    ],
  },
  CeO2: {
    label: "CeO\u2082",
    full: "Cerium oxide",
    system: "cubic",
    a: 5.4110,
    peaks: [
      { hkl: [1, 1, 1], I: 100 },
      { hkl: [2, 0, 0], I: 30 },
      { hkl: [2, 2, 0], I: 52 },
      { hkl: [3, 1, 1], I: 42 },
      { hkl: [2, 2, 2], I: 8 },
      { hkl: [4, 0, 0], I: 6 },
      { hkl: [3, 3, 1], I: 14 },
      { hkl: [4, 2, 0], I: 12 },
    ],
  },
  TiO2: {
    label: "TiO\u2082",
    full: "Titania (anatase)",
    system: "tetragonal",
    a: 3.7845,
    c: 9.5143,
    peaks: [
      { hkl: [1, 0, 1], I: 100 },
      { hkl: [0, 0, 4], I: 20 },
      { hkl: [2, 0, 0], I: 35 },
      { hkl: [1, 0, 5], I: 20 },
      { hkl: [2, 1, 1], I: 20 },
      { hkl: [2, 0, 4], I: 14 },
      { hkl: [1, 1, 6], I: 6 },
      { hkl: [2, 2, 0], I: 6 },
      { hkl: [2, 1, 5], I: 14 },
    ],
  },
  Fe3O4: {
    label: "Fe\u2083O\u2084",
    full: "Magnetite",
    system: "cubic",
    a: 8.396,
    peaks: [
      { hkl: [2, 2, 0], I: 30 },
      { hkl: [3, 1, 1], I: 100 },
      { hkl: [4, 0, 0], I: 20 },
      { hkl: [4, 2, 2], I: 8 },
      { hkl: [5, 1, 1], I: 20 },
      { hkl: [4, 4, 0], I: 30 },
    ],
  },
};

// NIST SRM 660-type LaB6 line-profile standard (cubic, a = 0.41569 nm = 4.1569 Å)
const LAB6_STANDARD: MaterialSpec = {
  label: "LaB\u2086",
  full: "LaB\u2086 standard (NIST 660-type)",
  system: "cubic",
  a: 4.1569,
  peaks: [
    { hkl: [1, 0, 0], I: 60 },
    { hkl: [1, 1, 0], I: 100 },
    { hkl: [1, 1, 1], I: 40 },
    { hkl: [2, 0, 0], I: 20 },
    { hkl: [2, 1, 0], I: 45 },
    { hkl: [2, 1, 1], I: 25 },
    { hkl: [2, 2, 0], I: 15 },
    { hkl: [3, 0, 0], I: 30 },
    { hkl: [3, 1, 0], I: 25 },
    { hkl: [3, 1, 1], I: 15 },
  ],
};

function dSpacingNm(
  [h, k, l]: Hkl,
  aA: number,
  cA: number | undefined,
  system: CrystalSystem,
): number | null {
  const a = aA / 10;
  const c = cA ? cA / 10 : undefined;
  if (system === "cubic") return a / Math.sqrt(h * h + k * k + l * l);
  if (system === "tetragonal" && c !== undefined)
    return 1 / Math.sqrt((h * h + k * k) / (a * a) + (l * l) / (c * c));
  if (system === "hexagonal" && c !== undefined)
    return 1 / Math.sqrt(((4 / 3) * (h * h + h * k + k * k)) / (a * a) + (l * l) / (c * c));
  return null;
}

function twoThetaDeg(dNm: number, lambdaNm = LAMBDA_NM): number | null {
  const arg = lambdaNm / (2 * dNm);
  if (arg > 1 || arg < -1) return null;
  return (2 * Math.asin(arg) * 180) / Math.PI;
}

function referencePeaksFromSpec(mat: MaterialSpec): ReferencePeak[] {
  return mat.peaks
    .map((p): ReferencePeak | null => {
      const d = dSpacingNm(p.hkl, mat.a, mat.c, mat.system);
      if (d == null) return null;
      const tt = twoThetaDeg(d, LAMBDA_NM);
      return tt == null ? null : { ...p, d, twoTheta: tt };
    })
    .filter((p): p is ReferencePeak => p !== null && p.twoTheta > 20 && p.twoTheta < 80)
    .sort((a, b) => a.twoTheta - b.twoTheta);
}

function referencePeaks(materialKey: MaterialKey, lattice?: { a: number; c?: number }): ReferencePeak[] {
  return referencePeaksFromSpec({ ...MATERIALS[materialKey], ...lattice });
}

const LAB6_REF_PEAKS: ReferencePeak[] = referencePeaksFromSpec(LAB6_STANDARD);

function stripKa2Rachinger(raw: XYPoint[], step: StepSizeDeg): XYPoint[] {
  if (raw.length === 0) return [];
  const x0 = raw[0].x;
  const i1 = new Array<number>(raw.length);
  const bgInit = raw[0].y / 1.5;

  for (let i = 0; i < raw.length; i++) {
    const x = raw[i].x;
    const halfRad = (x * Math.PI) / 360;
    const arg = Math.min(1, (LAMBDA2_NM / LAMBDA_NM) * Math.sin(halfRad));
    const deltaDeg = (2 * (Math.asin(arg) - halfRad) * 180) / Math.PI;
    const xPrev = x - deltaDeg;
    const pos = (xPrev - x0) / step;

    let val: number;
    if (pos <= 0) {
      val = raw[i].y - 0.5 * bgInit;
    } else {
      const lo = Math.floor(pos);
      const frac = pos - lo;
      if (lo >= i - 1 && i > 0) {
        const f = Math.min(1, Math.max(0, pos - (i - 1)));
        val = (raw[i].y - 0.5 * (1 - f) * i1[i - 1]) / (1 + 0.5 * f);
      } else {
        const prevInterp = (1 - frac) * i1[lo] + frac * i1[lo + 1];
        val = raw[i].y - 0.5 * prevInterp;
      }
    }
    i1[i] = Math.max(0, val);
  }

  return raw.map((pt, idx) => ({ x: pt.x, y: i1[idx] }));
}

function generatePattern({
  isCalibration,
  materialKey,
  D,
  strainPct,
  noiseOn,
  seed,
  impurityKey,
  step,
  time,
  caglioti,
  intensityFactor,
  lattice,
}: {
  isCalibration: boolean;
  materialKey: MaterialKey;
  D: number;
  strainPct: number;
  noiseOn: boolean;
  seed: number;
  impurityKey: MaterialKey | null;
  step: StepSizeDeg;
  time: CountTimeSec;
  caglioti: CagliotiParams;
  intensityFactor: number;
  lattice?: { a: number; c?: number };
}) {
  const rng = makeRng(seed);
  const strain = strainPct / 100;

  let primary: SimulatedPeak[];
  let impurity: SimulatedPeak[] = [];

  if (isCalibration) {
    primary = LAB6_REF_PEAKS.map((p) => {
      const thetaRad = ((p.twoTheta / 2) * Math.PI) / 180;
      const betaTotalDeg = cagliotiFwhmDeg(thetaRad, caglioti);
      return { ...p, thetaRad, betaTotalDeg, isImpurity: false };
    });
  } else {
    primary = referencePeaks(materialKey, lattice).map((p) => {
      const thetaRad = ((p.twoTheta / 2) * Math.PI) / 180;
      const betaSizeRad = (SCHERRER_K * LAMBDA_NM) / (D * Math.cos(thetaRad));
      const betaStrainRad = 4 * strain * Math.tan(thetaRad);
      const betaPhysDeg = ((betaSizeRad + betaStrainRad) * 180) / Math.PI;
      const instrDeg = cagliotiFwhmDeg(thetaRad, caglioti);
      const betaTotalDeg = Math.sqrt(betaPhysDeg ** 2 + instrDeg ** 2);
      return { ...p, thetaRad, betaTotalDeg, isImpurity: false };
    });

    if (impurityKey) {
      impurity = referencePeaks(impurityKey).map((p) => {
        const thetaRad = ((p.twoTheta / 2) * Math.PI) / 180;
        const betaSizeRad = (SCHERRER_K * LAMBDA_NM) / (14 * Math.cos(thetaRad));
        const betaPhysDeg = (betaSizeRad * 180) / Math.PI;
        const instrDeg = cagliotiFwhmDeg(thetaRad, caglioti);
        const betaTotalDeg = Math.sqrt(betaPhysDeg ** 2 + instrDeg ** 2);
        return { ...p, I: p.I * 0.16, thetaRad, betaTotalDeg, isImpurity: true };
      });
    }
  }

  const doubletComponents: Array<{ twoTheta: number; I: number; sigma: number }> = [];
  for (const p of [...primary, ...impurity]) {
    const sigma = p.betaTotalDeg / 2.3548;
    doubletComponents.push({ twoTheta: p.twoTheta, I: p.I, sigma });
    const tt2 = twoThetaDeg(p.d, LAMBDA2_NM);
    if (tt2 !== null && tt2 > 19 && tt2 < 81) {
      doubletComponents.push({ twoTheta: tt2, I: p.I * 0.5, sigma });
    }
  }

  const data: XYPoint[] = [];
  const N = Math.round(60 / step);
  const scale = time * intensityFactor * COUNT_SCALE;
  for (let i = 0; i <= N; i++) {
    const x = 20 + i * step;
    let y = (42 + 6 * Math.sin(x / 25)) * scale;
    for (const comp of doubletComponents) {
      const dx = (x - comp.twoTheta) / comp.sigma;
      if (Math.abs(dx) < 6) {
        y += comp.I * scale * Math.exp(-0.5 * dx * dx);
      }
    }
    if (noiseOn) y += gaussian(rng) * Math.sqrt(Math.max(y, 1));
    data.push({ x: +x.toFixed(2), y: Math.max(y, 0) });
  }
  return { data, primary, impurity };
}

function linReg(points: XYPoint[]) {
  const n = points.length;
  const sx = points.reduce((s, p) => s + p.x, 0);
  const sy = points.reduce((s, p) => s + p.y, 0);
  const sxy = points.reduce((s, p) => s + p.x * p.y, 0);
  const sxx = points.reduce((s, p) => s + p.x * p.x, 0);
  const denom = n * sxx - sx * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  const meanY = sy / n;
  const ssTot = points.reduce((sum, point) => sum + (point.y - meanY) ** 2, 0);
  const ssRes = points.reduce(
    (sum, point) => sum + (point.y - (slope * point.x + intercept)) ** 2,
    0,
  );
  let slopeErr: number | null = null;
  let interceptErr: number | null = null;
  if (n > 2) {
    const s2 = ssRes / (n - 2);
    slopeErr = Math.sqrt((n * s2) / denom);
    interceptErr = Math.sqrt((s2 * sxx) / denom);
  }
  return {
    slope,
    intercept,
    slopeErr,
    interceptErr,
    dof: n - 2,
    r2: ssTot < 1e-12 ? 0 : 1 - ssRes / ssTot,
  };
}

function meanAndStd(values: number[]): { mean: number; std: number } | null {
  if (!values.length) return null;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.length > 1
      ? values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
      : 0;
  return { mean, std: Math.sqrt(variance) };
}

function fitLattice(
  system: CrystalSystem,
  points: Array<{ X1: number; X2: number; Y: number }>,
): { aNm: number; cNm?: number } | null {
  if (points.length < 2) return null;
  if (system === "cubic") {
    const sXY = points.reduce((s, p) => s + p.X1 * p.Y, 0);
    const sXX = points.reduce((s, p) => s + p.X1 * p.X1, 0);
    if (sXX < 1e-9) return null;
    const p = sXY / sXX;
    if (p <= 0) return null;
    return { aNm: 1 / Math.sqrt(p) };
  }
  const S11 = points.reduce((s, p) => s + p.X1 * p.X1, 0);
  const S12 = points.reduce((s, p) => s + p.X1 * p.X2, 0);
  const S22 = points.reduce((s, p) => s + p.X2 * p.X2, 0);
  const S1Y = points.reduce((s, p) => s + p.X1 * p.Y, 0);
  const S2Y = points.reduce((s, p) => s + p.X2 * p.Y, 0);
  const det = S11 * S22 - S12 * S12;
  if (Math.abs(det) < 1e-6) return null;
  const p = (S1Y * S22 - S2Y * S12) / det;
  const q = (S11 * S2Y - S12 * S1Y) / det;
  if (p <= 0 || q <= 0) return null;
  return { aNm: 1 / Math.sqrt(p), cNm: 1 / Math.sqrt(q) };
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

const MAT_KEYS = Object.keys(MATERIALS) as MaterialKey[];

/** The same seed always gives the same sample, so a saved run can be reopened. */
function unknownFromSeed(seed: number): UnknownSample {
  const rng = makeRng(seed);
  rng(); // the first draw is strongly tied to the seed
  const phase = MAT_KEYS[Math.floor(rng() * MAT_KEYS.length)];
  const hasImpurity = rng() < 0.4;
  const impurityOptions = MAT_KEYS.filter((k) => k !== phase);
  const impurity = impurityOptions[Math.floor(rng() * impurityOptions.length)];
  const D = +(8 + rng() * 55).toFixed(1);
  const strainPct = +(rng() * 0.55).toFixed(3);
  const noiseSeed = Math.floor(rng() * 1e6);
  // Doping or off-stoichiometry: 0.2 to 0.5 % larger or smaller than the card
  const shifted = (value: number) => +(value * (1 + (rng() < 0.5 ? -1 : 1) * (0.002 + 0.003 * rng()))).toFixed(4);
  const { a, c } = MATERIALS[phase];
  return { phase, D, strainPct, impurity: hasImpurity ? impurity : null, a: shifted(a), c: c === undefined ? undefined : shifted(c), noiseSeed, seed };
}

const randomSeed = () => 1 + Math.floor(Math.random() * 99999);

/** Remove the instrumental width found with the LaB6 standard, if this slit is calibrated. */
function withCalibration(m: MeasuredPeak, cal: CagliotiParams | null): MeasuredPeak {
  const corrDeg = cal ? Math.sqrt(Math.max(m.fwhmDeg ** 2 - cagliotiFwhm2(m.thetaRad, cal), 1e-6)) : m.fwhmDeg;
  const betaRad = (corrDeg * Math.PI) / 180;
  return { ...m, corrDeg, betaRad, scherrerD: (SCHERRER_K * LAMBDA_NM) / (betaRad * Math.cos(m.thetaRad)) };
}

const LATTICE_TOLERANCE_PCT = 0.1;

const hklText = (m: MeasuredPeak) => (m.isImpurity ? "impurity" : m.hkl ? m.hkl.join(" ") : "unassigned");

interface ScanSettings {
  step: StepSizeDeg;
  time: CountTimeSec;
  slit: DivergenceSlit;
  strip: boolean;
}

const DEFAULT_SETTINGS: ScanSettings = { step: 0.02, time: 1, slit: "1/2", strip: false };

/** The settings and peaks of the last scan recorded in a run. */
function reopenRun(run: LabRun | undefined): { settings: ScanSettings; peaks: MeasuredPeak[]; card: MaterialKey } {
  const last = run?.readings.at(-1)?.values;
  if (!run || !last) return { settings: DEFAULT_SETTINGS, peaks: [], card: "ZnO" };
  const settings: ScanSettings = {
    step: STEP_OPTIONS.find((v) => v === last.step) ?? DEFAULT_SETTINGS.step,
    time: COUNT_TIME_OPTIONS.find((v) => v === last.time) ?? DEFAULT_SETTINGS.time,
    slit: SLIT_OPTIONS.find((v) => v === last.slit) ?? DEFAULT_SETTINGS.slit,
    strip: last.ka2 === "stripped",
  };
  const peaks = run.readings
    .filter((r) => !r.excluded && (["step", "time", "slit", "ka2"] as const).every((k) => r.values[k] === last[k]))
    .map((r): MeasuredPeak => {
      const twoTheta = Number(r.values.twoTheta);
      const fwhmDeg = Number(r.values.fwhm);
      const hkl = String(r.values.hkl).split(" ").map(Number);
      const indexed = hkl.length === 3 && hkl.every(Number.isFinite);
      return {
        twoTheta,
        twoThetaErr: Number(r.values.twoThetaErr),
        intensity: Number(r.values.intensity),
        fwhmDeg,
        fwhmErr: Number(r.values.fwhmErr),
        leftX: twoTheta - fwhmDeg / 2,
        rightX: twoTheta + fwhmDeg / 2,
        corrDeg: fwhmDeg,
        betaRad: 0,
        thetaRad: (twoTheta * Math.PI) / 360,
        scherrerD: 0,
        hkl: indexed ? (hkl as Hkl) : null,
        isImpurity: indexed ? false : r.values.hkl === "impurity" ? true : null,
        record: { run: run.id, id: r.id },
      };
    })
    .sort((a, b) => a.twoTheta - b.twoTheta);
  // The indices only mean something together with the card they were read from
  const card = MAT_KEYS.find((k) => k === last.card) ?? "ZnO";
  return { settings, peaks, card };
}

const openUnknownRun = () => getRunBook(LAB).runs.findLast((r) => r.mode === "unknown" && !r.submittedAt);

/** An unfinished unknown sample comes back after a page reload. */
function initialRun(): LabRun | undefined {
  const last = getRunBook(LAB).runs.findLast((r) => r.mode !== "calibration");
  return last?.mode === "unknown" && !last.submittedAt ? last : undefined;
}

const CALIBRATION_KEY = "vlab:pxrd:calibrations";

function loadCalibrations(): Partial<Record<DivergenceSlit, CagliotiParams>> {
  try {
    const saved = JSON.parse(localStorage.getItem(CALIBRATION_KEY) ?? "{}") as Partial<Record<DivergenceSlit, CagliotiParams>>;
    return Object.fromEntries(Object.entries(saved).filter(([, c]) => c && isPhysicalCaglioti(c)));
  } catch {
    return {};
  }
}

export default function PXRDLab() {
    const book = useRunBook(LAB);
  const [resumed] = useState(() => {
    const run = initialRun();
    return { run, ...reopenRun(run) };
  });
  const [materialKey, setMaterialKey] = useState<MaterialKey>(resumed.card);
  const [mode, setMode] = useState<LabMode>(resumed.run ? "unknown" : "explore");
  // The sample on the stage, which stays put while the LaB6 standard is scanned
  const [sampleMode, setSampleMode] = useState<"explore" | "unknown">(resumed.run ? "unknown" : "explore");
  const [sampleRunId, setSampleRunId] = useState<string | null>(resumed.run?.id ?? null);
  const [calRunId, setCalRunId] = useState<string | null>(null);
  const [savedAnalysis, setSavedAnalysis] = useState("");
  const [D, setD] = useState(30);
  const [strainPct, setStrainPct] = useState(0.15);
  const [noiseOn, setNoiseOn] = useState(true);
  const [showImpurityDemo, setShowImpurityDemo] = useState(false);

  // Acquisition settings (all modes)
  const [stepDeg, setStepDeg] = useState<StepSizeDeg>(resumed.settings.step);
  const [countTimeSec, setCountTimeSec] = useState<CountTimeSec>(resumed.settings.time);
  const [slit, setSlit] = useState<DivergenceSlit>(resumed.settings.slit);
  const [stripKa2, setStripKa2] = useState(resumed.settings.strip);

  // Student-fitted Caglioti calibration per slit (from LaB6 standard)
  const [calibrations, setCalibrations] = useState<Partial<Record<DivergenceSlit, CagliotiParams>>>(
    loadCalibrations,
  );
  useEffect(() => {
    try {
      localStorage.setItem(CALIBRATION_KEY, JSON.stringify(calibrations));
    } catch {
      /* private mode: the calibration lasts until the page is closed */
    }
  }, [calibrations]);
  const [calPeaks, setCalPeaks] = useState<MeasuredPeak[]>([]);
  const [calError, setCalError] = useState<string | null>(null);

  const [unknown, setUnknown] = useState<UnknownSample>(() => unknownFromSeed(Number(resumed.run?.config.seed) || randomSeed()));
  const [revealed, setRevealed] = useState(false);
  const [fittedPeaks, setMeasured] = useState<MeasuredPeak[]>(resumed.peaks);

  // Shift-click joint-fit markers & fitted curve overlays
  const [markers, setMarkers] = useState<number[]>([]);
  const [fitOverlays, setFitOverlays] = useState<FitCurveOverlay[]>([]);
  const [calFitOverlays, setCalFitOverlays] = useState<FitCurveOverlay[]>([]);
  const [fitStatusMsg, setFitStatusMsg] = useState<string | null>(null);

  const chartBoxRef = useRef<HTMLDivElement>(null);

  // Student submission form with ± uncertainties (unknown mode)
  const [studentPhase, setStudentPhase] = useState<MaterialKey | "">("");
  const [studentImpurity, setStudentImpurity] = useState<"none" | MaterialKey | "">("");
  const [studentD, setStudentD] = useState("");
  const [studentDErr, setStudentDErr] = useState("");
  const [studentStrain, setStudentStrain] = useState("");
  const [studentStrainErr, setStudentStrainErr] = useState("");
  const [studentA, setStudentA] = useState("");
  const [studentAErr, setStudentAErr] = useState("");
  const [studentC, setStudentC] = useState("");
  const [studentCErr, setStudentCErr] = useState("");

  const mat = MATERIALS[materialKey];
  const otherKeys = MAT_KEYS.filter((k) => k !== materialKey);

  const slitSpec = SLIT_SPECS[slit];
  const activeCal = calibrations[slit] ?? null;
  // Corrected here rather than when fitted, so a later calibration also applies to earlier peaks
  const measured = useMemo(() => fittedPeaks.map((m) => withCalibration(m, activeCal)), [fittedPeaks, activeCal]);
  const stepCountN = Math.round(60 / stepDeg);
  const scanTimeMin = (stepCountN * countTimeSec) / 60;

  const isCalibration = mode === "calibration";
  const effPhase: MaterialKey = mode === "unknown" ? unknown.phase : materialKey;
  const effD = mode === "unknown" ? unknown.D : D;
  const effStrain = mode === "unknown" ? unknown.strainPct : strainPct;
  const effImpurity: MaterialKey | null =
    mode === "explore"
      ? showImpurityDemo
        ? otherKeys[0]
        : null
      : mode === "unknown"
        ? unknown.impurity
        : null;

  const { data: rawData, primary, impurity } = useMemo(
    () =>
      generatePattern({
        isCalibration,
        materialKey: effPhase,
        D: effD,
        strainPct: effStrain,
        noiseOn: mode === "unknown" ? true : noiseOn,
        seed: isCalibration ? 660 : mode === "unknown" ? unknown.noiseSeed : EXPLORE_SEED,
        impurityKey: effImpurity,
        step: stepDeg,
        time: countTimeSec,
        caglioti: slitSpec.caglioti,
        intensityFactor: slitSpec.intensityFactor,
        lattice: mode === "unknown" ? { a: unknown.a, c: unknown.c } : undefined,
      }),
    [
      isCalibration,
      effPhase,
      effD,
      effStrain,
      noiseOn,
      mode,
      unknown.noiseSeed,
      unknown.a,
      unknown.c,
      effImpurity,
      stepDeg,
      countTimeSec,
      slitSpec.caglioti,
      slitSpec.intensityFactor,
    ],
  );

  const data = useMemo(
    () => (stripKa2 ? stripKa2Rachinger(rawData, stepDeg) : rawData),
    [rawData, stripKa2, stepDeg],
  );

  const refStick = useMemo(
    () => (isCalibration ? LAB6_REF_PEAKS : referencePeaks(materialKey)),
    [isCalibration, materialKey],
  );
  const maxI = Math.max(...refStick.map((p) => p.I));

  // Debounced settings-change logging (1 s)
  const didMountSettingsRef = useRef(false);
  useEffect(() => {
    if (!didMountSettingsRef.current) {
      didMountSettingsRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      logEvent("pxrd", "settings_change", {
        mode,
        materialKey,
        stepDeg,
        countTimeSec,
        slit,
        stripKa2,
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [mode, materialKey, stepDeg, countTimeSec, slit, stripKa2]);

  const activeMeasured = isCalibration ? calPeaks : measured;
  const activeOverlays = isCalibration ? calFitOverlays : fitOverlays;

  const sampleRun = book.runs.find((r) => r.id === sampleRunId);
  const calRun = book.runs.find((r) => r.id === calRunId);
  const activeRun = isCalibration ? calRun : sampleRun;
  const locked = Boolean(activeRun?.submittedAt);
  const readingOf = useCallback(
    (m: MeasuredPeak) => book.runs.find((r) => r.id === m.record?.run)?.readings.find((r) => r.id === m.record?.id),
    [book],
  );
  const unrecorded = activeMeasured.filter((m) => !readingOf(m));

  // One data array for the chart: fitted curves are interpolated onto the pattern grid so
  // Recharts never mixes indices from separate per-line datasets.
  const chartData = useMemo(() => {
    const interp = (curve: XYPoint[], x: number): number | null => {
      if (curve.length < 2 || x < curve[0].x || x > curve[curve.length - 1].x) return null;
      let lo = 0;
      let hi = curve.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (curve[mid].x <= x) lo = mid;
        else hi = mid;
      }
      const a = curve[lo];
      const b = curve[hi];
      return b.x === a.x ? a.y : a.y + ((x - a.x) * (b.y - a.y)) / (b.x - a.x);
    };
    return data.map((p) => {
      let fit: number | null = null;
      for (const ov of activeOverlays) {
        if (p.x >= ov.window[0] && p.x <= ov.window[1]) {
          fit = interp(ov.curve, p.x);
          if (fit !== null) break;
        }
      }
      return { x: p.x, y: p.y, fit };
    });
  }, [data, activeOverlays]);

  const updateCagliotiFromPeaks = useCallback(
    (peaksList: MeasuredPeak[]) => {
      if (peaksList.length < 4) {
        setCalError(null);
        return;
      }
      const fit = quadraticFit(
        peaksList.map((pk) => ({
          x: Math.tan(pk.thetaRad),
          y: pk.fwhmDeg * pk.fwhmDeg,
        })),
      );
      if (!fit) {
        setCalError("Calibration unphysical: measure more standard peaks. If Kα₂ is not stripped, low-angle doublets are unresolved (look broader) while high-angle ones split, which distorts the fit.");
        setCalibrations((cPrev) => {
          const next = { ...cPrev };
          delete next[slit];
          return next;
        });
        return;
      }
      const candidate: CagliotiParams = {
        U: fit.a,
        V: fit.b,
        W: fit.c,
        r2: fit.r2,
        nPeaks: peaksList.length,
      };
      if (!isPhysicalCaglioti(candidate)) {
        setCalError("Calibration unphysical: measure more standard peaks. If Kα₂ is not stripped, low-angle doublets are unresolved (look broader) while high-angle ones split, which distorts the fit.");
        setCalibrations((cPrev) => {
          const next = { ...cPrev };
          delete next[slit];
          return next;
        });
        return;
      }
      setCalError(null);
      setCalibrations((cPrev) => ({ ...cPrev, [slit]: candidate }));
      logEvent("pxrd", "calibration_fit", {
        slit,
        U: candidate.U,
        V: candidate.V,
        W: candidate.W,
        r2: candidate.r2,
        nPeaks: peaksList.length,
      });
    },
    [slit],
  );

  // A standard peak excluded in the Record Book must also leave the calibration
  useEffect(() => {
    const kept = calPeaks.filter((p) => !readingOf(p)?.excluded);
    if (kept.length === calPeaks.length) return;
    setCalPeaks(kept);
    updateCagliotiFromPeaks(kept);
  }, [calPeaks, readingOf, updateCagliotiFromPeaks]);

  const handleFitCenters = useCallback(
    (centers: number[]) => {
      if (centers.length === 0) return;
      const result = fitPeaks(data, centers);
      if (!result) {
        setFitStatusMsg("Profile fit did not converge — click closer to a peak or add markers for overlaps.");
        return;
      }
      const implausible = result.peaks.some((fp) => {
        const bg = result.b0 + result.b1 * fp.x0;
        return (
          !Number.isFinite(fp.x0) ||
          !Number.isFinite(fp.w) ||
          fp.x0 < result.window[0] ||
          fp.x0 > result.window[1] ||
          fp.w < stepDeg ||
          fp.w > 3 ||
          !(fp.wErr <= 0.5 * fp.w) ||
          !(fp.x0Err <= 0.5 * fp.w) ||
          fp.A < 3 * Math.sqrt(Math.max(bg, 1))
        );
      });
      if (implausible) {
        setFitStatusMsg("Profile fit did not converge — click closer to a peak or add markers for overlaps.");
        return;
      }
      setFitStatusMsg(null);

      const newOverlay: FitCurveOverlay = {
        window: result.window,
        curve: result.curve,
      };

      const mergeOverlay = (prev: FitCurveOverlay[]) => {
        const [lo, hi] = newOverlay.window;
        const kept = prev.filter((o) => o.window[1] < lo || o.window[0] > hi);
        return [...kept, newOverlay];
      };

      if (isCalibration) {
        setCalFitOverlays(mergeOverlay);
        const newEntries: MeasuredPeak[] = result.peaks.map((fp) => {
          const thetaRad = ((fp.x0 / 2) * Math.PI) / 180;
          let best: ReferencePeak | null = null;
          let bestDist = 999;
          for (const c of LAB6_REF_PEAKS) {
            const dist = Math.abs(c.twoTheta - fp.x0);
            if (dist < bestDist) {
              bestDist = dist;
              best = c;
            }
          }
          const yAtPeak = result.b0 + result.b1 * fp.x0 + fp.A;
          logEvent("pxrd", "calibration_peak_measured", {
            slit,
            twoTheta: fp.x0,
            twoThetaErr: fp.x0Err,
            fwhmDeg: fp.w,
            fwhmErr: fp.wErr,
            stripKa2,
          });
          return {
            twoTheta: fp.x0,
            twoThetaErr: fp.x0Err,
            intensity: yAtPeak,
            fwhmDeg: fp.w,
            fwhmErr: fp.wErr,
            leftX: fp.x0 - fp.w / 2,
            rightX: fp.x0 + fp.w / 2,
            corrDeg: fp.w,
            betaRad: (fp.w * Math.PI) / 180,
            thetaRad,
            scherrerD: Infinity,
            hkl: bestDist < 0.6 && best ? best.hkl : null,
            isImpurity: false,
          };
        });

        setCalPeaks((prev) => {
          let next = [...prev];
          for (const entry of newEntries) {
            next = next.filter((p) => Math.abs(p.twoTheta - entry.twoTheta) > 0.35);
            next.push(entry);
          }
          next.sort((a, b) => a.twoTheta - b.twoTheta);
          updateCagliotiFromPeaks(next);
          return next;
        });
        return;
      }

      setFitOverlays(mergeOverlay);
      const newEntries: MeasuredPeak[] = result.peaks.map((fp) => {
        const thetaRad = ((fp.x0 / 2) * Math.PI) / 180;
        const instrDeg = activeCal ? cagliotiFwhmDeg(thetaRad, activeCal) : 0;
        const corrDeg = activeCal
          ? Math.sqrt(Math.max(fp.w ** 2 - instrDeg ** 2, 1e-6))
          : fp.w;
        const betaRad = (corrDeg * Math.PI) / 180;
        const scherrerD = (SCHERRER_K * LAMBDA_NM) / (betaRad * Math.cos(thetaRad));
        const yAtPeak = result.b0 + result.b1 * fp.x0 + fp.A;

        let assignedHkl: Hkl | null = null;
        let assignedImpurity: boolean | null = null;
        if (mode !== "unknown") {
          const candidates = [...primary, ...impurity];
          let best: SimulatedPeak | null = null;
          let bestDist = 999;
          for (const c of candidates) {
            const dist = Math.abs(c.twoTheta - fp.x0);
            if (dist < bestDist) {
              bestDist = dist;
              best = c;
            }
          }
          const assigned = bestDist < 0.6 ? best : null;
          assignedHkl = assigned ? assigned.hkl : null;
          assignedImpurity = assigned ? assigned.isImpurity : null;
        }

        logEvent("pxrd", "peak_measured", {
          mode,
          twoTheta: fp.x0,
          twoThetaErr: fp.x0Err,
          fwhmDeg: fp.w,
          fwhmErr: fp.wErr,
          corrDeg,
          jointCount: centers.length,
          calibrated: Boolean(activeCal),
          stripKa2,
        });

        return {
          twoTheta: fp.x0,
          twoThetaErr: fp.x0Err,
          intensity: yAtPeak,
          fwhmDeg: fp.w,
          fwhmErr: fp.wErr,
          leftX: fp.x0 - fp.w / 2,
          rightX: fp.x0 + fp.w / 2,
          corrDeg,
          betaRad,
          thetaRad,
          scherrerD,
          hkl: assignedHkl,
          isImpurity: assignedImpurity,
        };
      });

      setMeasured((prev) => {
        let next = [...prev];
        for (const entry of newEntries) {
          next = next.filter((p) => Math.abs(p.twoTheta - entry.twoTheta) > 0.35);
          next.push(entry);
        }
        return next.sort((a, b) => a.twoTheta - b.twoTheta);
      });
    },
    [data, primary, impurity, activeCal, isCalibration, mode, slit, stripKa2, updateCagliotiFromPeaks, stepDeg],
  );

  const handleChartClick = useCallback(
    (clickX: number, isShift: boolean) => {
      if (isShift) {
        setFitStatusMsg(null);
        setMarkers((prev) => [...prev, +clickX.toFixed(2)].sort((a, b) => a - b));
      } else {
        handleFitCenters([clickX]);
      }
    },
    [handleFitCenters],
  );

  const handleAssignPeak = useCallback(
    (rowIdx: number, value: string) => {
      const record = fittedPeaks[rowIdx]?.record;
      if (record) annotateReading(LAB, record.run, record.id, "hkl", value.replace(/,/g, " "));
      setMeasured((prev) =>
        prev.map((row, idx) => {
          if (idx !== rowIdx) return row;
          if (value === "unassigned") {
            return { ...row, hkl: null, isImpurity: null };
          }
          if (value === "impurity") {
            return { ...row, hkl: null, isImpurity: true };
          }
          const matched = refStick.find((p) => p.hkl.join(",") === value);
          if (!matched) {
            return { ...row, hkl: null, isImpurity: null };
          }
          return { ...row, hkl: matched.hkl, isImpurity: false };
        }),
      );
    },
    [refStick, fittedPeaks],
  );

  const assignedPrimary = useMemo(
    () =>
      measured.filter(
        (m): m is MeasuredPeak & { hkl: Hkl; isImpurity: false } =>
          m.isImpurity === false && m.hkl !== null && !readingOf(m)?.excluded,
      ),
    [measured, readingOf],
  );

  const minWhPeaks = mode === "unknown" ? 3 : 2;

  const whFit = useMemo(() => {
    if (assignedPrimary.length < minWhPeaks) return null;
    const pts = assignedPrimary.map((m) => ({
      x: 4 * Math.sin(m.thetaRad),
      y: m.betaRad * Math.cos(m.thetaRad),
    }));
    const r = linReg(pts);
    if (!r || r.intercept <= 0) return null;
    return {
      strainPct: r.slope * 100,
      D: (SCHERRER_K * LAMBDA_NM) / r.intercept,
      points: pts,
      slope: r.slope,
      intercept: r.intercept,
      dErr:
        r.interceptErr === null
          ? null
          : ((SCHERRER_K * LAMBDA_NM) / r.intercept) * (r.interceptErr / r.intercept),
      strainErrPct: r.slopeErr === null ? null : r.slopeErr * 100,
      dof: r.dof,
      r2: r.r2,
    };
  }, [assignedPrimary, minWhPeaks]);

  // Log W-H fit events when a fit is produced or updated
  const lastWhLogRef = useRef<string>("");
  useEffect(() => {
    if (!whFit) return;
    const sig = `${whFit.D.toFixed(2)}:${whFit.strainPct.toFixed(4)}:${whFit.dof}`;
    if (sig === lastWhLogRef.current) return;
    lastWhLogRef.current = sig;
    logEvent("pxrd", "wh_fit", {
      mode,
      D_nm: +whFit.D.toFixed(2),
      strainPct: +whFit.strainPct.toFixed(4),
      r2: +whFit.r2.toFixed(4),
      dof: whFit.dof,
      calibrated: Boolean(activeCal),
    });
  }, [whFit, mode, activeCal]);

  const scherrerStats = useMemo(
    () => meanAndStd(assignedPrimary.map((measurement) => measurement.scherrerD)),
    [assignedPrimary],
  );

  const latticeFit = useMemo(() => {
    const pts = assignedPrimary.map((m) => {
      const [h, k, l] = m.hkl;
      const dMeas = LAMBDA_NM / (2 * Math.sin(m.thetaRad));
      const Y = 1 / (dMeas * dMeas);
      let X1: number;
      let X2: number;
      if (mat.system === "cubic") {
        X1 = h * h + k * k + l * l;
        X2 = 0;
      } else if (mat.system === "tetragonal") {
        X1 = h * h + k * k;
        X2 = l * l;
      } else {
        X1 = (4 / 3) * (h * h + h * k + k * k);
        X2 = l * l;
      }
      return { X1, X2, Y };
    });
    return fitLattice(mat.system, pts);
  }, [assignedPrimary, mat.system]);

  function resetStudentForm() {
    setStudentPhase("");
    setStudentImpurity("");
    setStudentD("");
    setStudentDErr("");
    setStudentStrain("");
    setStudentStrainErr("");
    setStudentA("");
    setStudentAErr("");
    setStudentC("");
    setStudentCErr("");
  }

  function newUnknownSample() {
    const seed = randomSeed();
    setUnknown(unknownFromSeed(seed));
    clearSample();
    logEvent("pxrd", "new_unknown_sample", { seed });
  }

  /** Take the sample off the stage: its peaks, answers and run no longer apply. */
  function clearSample() {
    setSampleRunId(null);
    setRevealed(false);
    resetStudentForm();
    setMeasured([]);
    setFitOverlays([]);
    setMarkers([]);
    setFitStatusMsg(null);
    setSavedAnalysis("");
  }

  /** Go back to an unfinished unknown sample if there is one, otherwise start a new one. */
  function openUnknown() {
    const run = openUnknownRun();
    if (!run) return newUnknownSample();
    const { settings, peaks, card } = reopenRun(run);
    clearSample();
    setUnknown(unknownFromSeed(Number(run.config.seed)));
    setStepDeg(settings.step);
    setCountTimeSec(settings.time);
    setSlit(settings.slit);
    setStripKa2(settings.strip);
    setMaterialKey(card);
    setSampleRunId(run.id);
    setMeasured(peaks);
  }

  function changeKnownSample(update: () => void) {
    update();
    clearSample();
  }

  const settingValues = () => ({ step: stepDeg, time: countTimeSec, slit, ka2: stripKa2 ? "stripped" : "present" });

  function runDetails(): Pick<LabRun, "label" | "mode" | "conditions" | "config"> {
    const beam: RunFact = { label: "Radiation", value: "Cu Kα₁ 1.5406 Å, Kα₂ 1.54439 Å" };
    if (isCalibration) {
      const label = `LaB₆ standard, ${slitSpec.label} slit`;
      return { label, mode: "calibration", config: {}, conditions: [{ label: "Sample", value: "LaB₆ standard, a = 4.1569 Å" }, beam] };
    }
    if (mode === "unknown") {
      const label = `Unknown sample ${unknown.seed}`;
      return { label, mode, config: { seed: unknown.seed }, conditions: [{ label: "Sample", value: label }, beam] };
    }
    return {
      label: `${mat.label} (known sample)`,
      mode,
      config: {},
      conditions: [
        { label: "Sample", value: `${mat.label}${effImpurity ? ` with trace ${MATERIALS[effImpurity].label}` : ""}` },
        { label: "True size and strain", value: `${effD} nm, ${effStrain.toFixed(2)}%` },
        beam,
      ],
    };
  }

  function recordPeaks() {
    if (!unrecorded.length || locked) return;
    const runId = activeRun?.id ?? startRun(LAB, runDetails());
    if (!activeRun) (isCalibration ? setCalRunId : setSampleRunId)(runId);
    const settings = settingValues();
    const earlier = (activeRun?.readings ?? []).filter(
      (r) => !r.excluded && Object.entries(settings).every(([k, v]) => r.values[k] === v),
    );
    const ids = addReadings(
      LAB,
      runId,
      unrecorded.map((m) => ({
        card: isCalibration ? "LaB6" : materialKey,
        hkl: hklText(m),
        twoTheta: m.twoTheta,
        twoThetaErr: m.twoThetaErr,
        fwhm: m.fwhmDeg,
        fwhmErr: m.fwhmErr,
        intensity: m.intensity,
        ...settings,
      })),
    );
    unrecorded.forEach((m, i) => {
      earlier
        .filter((r) => Math.abs(Number(r.values.twoTheta) - m.twoTheta) < 0.35)
        .forEach((r) => setExcluded(LAB, runId, r.id, true, `Refitted as reading ${ids[i]}`));
    });
    const idOf = new Map(unrecorded.map((m, i) => [m.twoTheta, ids[i]]));
    (isCalibration ? setCalPeaks : setMeasured)((prev) =>
      prev.map((p) => {
        const id = idOf.get(p.twoTheta);
        return id === undefined ? p : { ...p, record: { run: runId, id } };
      }),
    );
  }

  const analysisUnrecorded = assignedPrimary.some((m) => !readingOf(m));
  const analysisKey = whFit ? `${sampleRunId}|${whFit.intercept}|${whFit.slope}|${assignedPrimary.length}` : "";

  function saveAnalysis() {
    if (!whFit || !sampleRun || analysisUnrecorded) return;
    const pm = (value: number, err: number | null, digits: number) => `${value.toFixed(digits)}${err === null ? "" : ` ± ${err.toFixed(digits)}`}`;
    const interceptErr = whFit.dErr === null ? null : (whFit.dErr / whFit.D) * whFit.intercept;
    addAnalysis(LAB, sampleRun.id, "Williamson–Hall and lattice fit", [
      { label: "Peaks used", value: assignedPrimary.map((m) => `#${m.record?.id} (${m.hkl.join("")})`).join(", ") },
      {
        label: "Instrument correction",
        value: activeCal ? `${slitSpec.label} slit: U ${activeCal.U.toFixed(5)}, V ${activeCal.V.toFixed(5)}, W ${activeCal.W.toFixed(5)}` : "none (not calibrated)",
      },
      { label: "Intercept", value: pm(whFit.intercept, interceptErr, 6) },
      { label: "Slope", value: pm(whFit.slope, whFit.strainErrPct === null ? null : whFit.strainErrPct / 100, 6) },
      { label: "R² and degrees of freedom", value: `${whFit.r2.toFixed(4)}, ${whFit.dof}` },
      { label: "Size D (1σ)", value: `${pm(whFit.D, whFit.dErr, 1)} nm` },
      { label: "Strain (1σ)", value: `${pm(whFit.strainPct, whFit.strainErrPct, 3)} %` },
      ...(scherrerStats ? [{ label: "Mean Scherrer size (spread)", value: `${pm(scherrerStats.mean, scherrerStats.std, 1)} nm` }] : []),
      ...(latticeFit
        ? [{ label: "Lattice", value: `a = ${(latticeFit.aNm * 10).toFixed(4)} Å${latticeFit.cNm ? `, c = ${(latticeFit.cNm * 10).toFixed(4)} Å` : ""}` }]
        : []),
    ]);
    setSavedAnalysis(analysisKey);
  }

  function switchMode(m: LabMode) {
    setMode(m);
    setMarkers([]);
    setFitStatusMsg(null);
    if (m === "calibration") {
      setCalPeaks([]);
      setCalFitOverlays([]);
      setCalError(null);
      setCalRunId(null);
      return;
    }
    if (m === sampleMode) return; // back from the standard: same sample, same peaks
    setSampleMode(m);
    if (m === "unknown") openUnknown();
    else clearSample();
  }

  function switchMaterial(k: MaterialKey) {
    setMaterialKey(k);
    setMarkers([]);
    setFitStatusMsg(null);
    if (mode === "explore") {
      clearSample();
      setShowImpurityDemo(false);
    } else if (mode === "unknown" && !revealed) {
      for (const { record, hkl } of fittedPeaks) {
        if (!record) continue;
        annotateReading(LAB, record.run, record.id, "card", k);
        if (hkl) annotateReading(LAB, record.run, record.id, "hkl", "unassigned");
      }
      setMeasured((prev) =>
        prev.map((row) => (row.hkl !== null ? { ...row, hkl: null, isImpurity: null } : row)),
      );
    }
  }

  function handleAcquisitionChange(updater: () => void) {
    updater();
    setMeasured([]);
    setCalPeaks([]);
    setFitOverlays([]);
    setCalFitOverlays([]);
    setMarkers([]);
    setCalError(null);
    setCalRunId(null);
    setFitStatusMsg(null);
  }

  function downloadText(filename: string, text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const studentDVal = parseOptionalNumber(studentD);
  const studentDErrVal = parseOptionalNumber(studentDErr);
  const rawStrainVal = parseOptionalNumber(studentStrain);
  const studentStrainVal = rawStrainVal !== null ? Math.abs(rawStrainVal) : null;
  const studentStrainErrVal = parseOptionalNumber(studentStrainErr);
  const studentAVal = parseOptionalNumber(studentA);
  const studentAErrVal = parseOptionalNumber(studentAErr);
  const studentCVal = parseOptionalNumber(studentC);
  const studentCErrVal = parseOptionalNumber(studentCErr);

  const trueMat = MATERIALS[unknown.phase];

  const scoreRows: ScoreRow[] = [
    {
      label: "Phase",
      unit: "",
      truth: trueMat.label,
      student: studentPhase ? MATERIALS[studentPhase].label : null,
    },
    {
      label: "Impurity",
      unit: "",
      truth: unknown.impurity ? MATERIALS[unknown.impurity].label : "none",
      student:
        studentImpurity === ""
          ? null
          : studentImpurity === "none"
            ? "none"
            : MATERIALS[studentImpurity].label,
    },
    {
      label: "D",
      unit: "nm",
      truth: unknown.D,
      student: studentDVal,
      studentErr: studentDErrVal,
      tolerancePct: 15,
    },
    {
      label: "Strain",
      unit: "%",
      truth: Math.abs(unknown.strainPct),
      student: studentStrainVal,
      studentErr: studentStrainErrVal,
      tolerancePct: 25,
      toleranceAbs: 0.03,
    },
    {
      label: "a",
      unit: "\u00C5",
      truth: unknown.a,
      student: studentAVal,
      studentErr: studentAErrVal,
      tolerancePct: LATTICE_TOLERANCE_PCT,
    },
    ...(unknown.c !== undefined
      ? [
          {
            label: "c",
            unit: "\u00C5",
            truth: unknown.c,
            student: studentCVal,
            studentErr: studentCErrVal,
            tolerancePct: LATTICE_TOLERANCE_PCT,
          },
        ]
      : []),
  ];

  const canSubmit = (sampleRun?.readings.filter((r) => !r.excluded).length ?? 0) >= MIN_RECORDED;

  function handleReveal() {
    if (!sampleRun || !canSubmit) return;
    if (!confirm("Submit your answers? Your readings will be locked and the true values shown.")) return;
    const rows = scoreRows.map(evaluateRow);
    submitRun(LAB, sampleRun.id, { rows, points: rows.reduce((a, r) => a + r.points, 0), max: rows.reduce((a, r) => a + r.maxPoints, 0) });
    setRevealed(true);
    logEvent("pxrd", "reveal", { rows: scoreRows });
  }

  const selectCls =
    "w-full bg-[var(--bg-surface-2)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs font-data text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors";
  const inputCls =
    "w-full bg-[var(--bg-surface-2)] border border-[var(--border)] rounded-lg px-2 py-1.5 text-xs font-data text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-muted)]";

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
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-[var(--accent)] text-xs font-data tracking-widest uppercase mb-1">
              <Radio size={13} className="animate-pulse" />
              Virtual Diffraction Bench
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-semibold text-[var(--text-primary)]">
              Powder XRD &mdash; Phase, Size, Strain &amp; Lattice
            </h1>
            <p className="text-[var(--text-tertiary)] text-sm mt-1 max-w-xl">
              Cu K&alpha; doublet (&lambda;&#8321; = 1.5406&nbsp;&Aring;, &lambda;&#8322; =
              1.54439&nbsp;&Aring;). Click a peak to fit a Gaussian profile; Shift-click multiple
              overlapping peaks and press <em>Fit marked peaks</em> for a joint fit.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 font-data text-xs text-[var(--text-quaternary)]">
            <span>
              {isCalibration ? "SRM 660-TYPE" : mode === "unknown" ? `SAMPLE #${unknown.seed.toString().padStart(5, "0")}` : "KNOWN SAMPLE"}
            </span>
            <span
              className={
                mode === "unknown"
                  ? "text-[var(--warn)]"
                  : mode === "calibration"
                    ? "text-[var(--success)]"
                    : "text-[var(--accent)]"
              }
            >
              {mode === "unknown"
                ? "\u25CF UNKNOWN MODE"
                : mode === "calibration"
                  ? "\u25CF LaB\u2086 CALIBRATION"
                  : "\u25CF EXPLORE MODE"}
            </span>
          </div>
        </div>

        {/* Uncalibrated banner */}
        {!isCalibration && !activeCal && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--warn-soft)] border border-[var(--warn)] rounded-xl px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[var(--warn)] font-medium">
              <AlertTriangle size={15} />
              <span>
                Uncalibrated: FWHM not corrected (no LaB&#8326; Caglioti fit for the{" "}
                {slitSpec.label} slit).
              </span>
            </div>
            <button
              onClick={() => switchMode("calibration")}
              className="px-2.5 py-1 rounded-lg bg-[var(--warn)] text-[var(--text-on-warn)] font-medium hover:bg-[var(--warn-strong)] transition-colors"
            >
              Scan LaB&#8326; standard
            </button>
          </div>
        )}

        {/* Material / reference card + mode selectors */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          {!isCalibration && (
            <div className="flex gap-1.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-1">
              {MAT_KEYS.map((k) => (
                <button
                  key={k}
                  onClick={() => switchMaterial(k)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    materialKey === k
                      ? "bg-[var(--accent)] text-[var(--text-on-accent)]"
                      : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {MATERIALS[k].label}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-1.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-1">
            <button
              onClick={() => switchMode("explore")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                mode === "explore"
                  ? "bg-[var(--surface-inverse)] text-[var(--text-on-inverse)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Explore
            </button>
            <button
              onClick={() => switchMode("unknown")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                mode === "unknown"
                  ? "bg-[var(--warn)] text-[var(--text-on-warn)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Unknown sample
            </button>
            <button
              onClick={() => switchMode("calibration")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                mode === "calibration"
                  ? "bg-[var(--accent)] text-[var(--text-on-accent)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              }`}
            >
              LaB&#8326; standard
            </button>
          </div>
          <span className="text-xs text-[var(--text-quaternary)] font-data">
            {isCalibration
              ? "LaB\u2086 standard (NIST 660-type) \u00B7 cubic a = 4.1569 \u00C5 \u00B7 schematic intensities"
              : mode === "unknown"
                ? `Reference card: ${mat.full} \u00B7 ${mat.system}`
                : `${mat.full} \u00B7 ${mat.system}`}
          </span>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main column: chart + stick pattern + table */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-[var(--text-secondary)] text-sm font-medium">
                  <Crosshair size={15} className="text-[var(--accent)]" />
                  {isCalibration
                    ? "LaB\u2086 standard diffractogram (schematic intensities)"
                    : "Diffractogram"}
                  {stripKa2 && (
                    <span className="text-[10px] font-data px-1.5 py-0.5 rounded bg-[var(--accent)]/15 text-[var(--accent-soft)]">
                      K&alpha;&#8322; stripped
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {markers.length > 0 && (
                    <>
                      <button
                        onClick={() => {
                          const toFit = [...markers];
                          setMarkers([]);
                          handleFitCenters(toFit);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 transition"
                      >
                        Fit marked peaks ({markers.length})
                      </button>
                      <button
                        onClick={() => setMarkers([])}
                        className="px-2 py-1 rounded-lg text-xs text-[var(--text-tertiary)] bg-[var(--bg-surface-2)] border border-[var(--border)] hover:text-[var(--danger)] transition-colors"
                      >
                        Clear markers
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      if (isCalibration) {
                        setCalPeaks([]);
                        setCalFitOverlays([]);
                        setCalError(null);
                      } else {
                        setMeasured([]);
                        setFitOverlays([]);
                      }
                      setMarkers([]);
                      setFitStatusMsg(null);
                    }}
                    className="flex items-center gap-1 text-xs text-[var(--text-quaternary)] hover:text-[var(--text-secondary)] transition-colors"
                  >
                    <RotateCcw size={12} /> Clear measurements
                  </button>
                </div>
              </div>

              <div
                ref={chartBoxRef}
                className="cursor-crosshair"
                onClick={(event) => {
                  const grid = chartBoxRef.current?.querySelector(".recharts-cartesian-grid");
                  if (!grid) return;
                  const rect = grid.getBoundingClientRect();
                  if (rect.width <= 0 || event.clientX < rect.left || event.clientX > rect.right) return;
                  const clickX = 20 + ((event.clientX - rect.left) / rect.width) * 60;
                  handleChartClick(clickX, event.shiftKey);
                }}
              >
              <ResponsiveContainer width="100%" height={340}>
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 16, bottom: 4, left: -12 }}
                >
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="x"
                    type="number"
                    domain={[20, 80]}
                    stroke="var(--text-muted)"
                    tick={{
                      fill: "var(--text-quaternary)",
                      fontSize: 11,
                      fontFamily: "JetBrains Mono, monospace",
                    }}
                    label={{
                      value: "2\u03B8 (\u00B0)",
                      position: "insideBottom",
                      offset: -2,
                      fill: "var(--text-quaternary)",
                      fontSize: 11,
                    }}
                  />
                  <YAxis hide domain={[0, (max: number) => Math.ceil(max * 1.1)]} />
                  <Tooltip
                    cursor={{ stroke: "var(--accent)", strokeDasharray: "3 3" }}
                    contentStyle={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontFamily: "JetBrains Mono, monospace",
                      fontSize: 12,
                    }}
                    labelFormatter={(v) => `2\u03B8 = ${v}\u00B0`}
                    formatter={(v) => [Number(v).toFixed(0), "I"]}
                  />
                  {activeMeasured.map((m, i) => (
                    <ReferenceArea
                      key={i}
                      x1={m.leftX}
                      x2={m.rightX}
                      fill="var(--warn-strong)"
                      fillOpacity={0.12}
                      stroke="var(--warn-strong)"
                      strokeOpacity={0.35}
                    />
                  ))}
                  {markers.map((mx, i) => (
                    <ReferenceLine
                      key={`mk-${i}`}
                      x={mx}
                      stroke="var(--danger)"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                    />
                  ))}
                  {activeMeasured.map((m, i) => (
                    <ReferenceDot
                      key={i}
                      x={m.twoTheta}
                      y={m.intensity}
                      r={4}
                      fill="var(--warn-strong)"
                      stroke="var(--bg-surface)"
                      strokeWidth={2}
                    />
                  ))}
                  <Line
                    type="monotone"
                    dataKey="y"
                    stroke="var(--accent)"
                    strokeWidth={1.5}
                    dot={false}
                    isAnimationActive={stepCountN <= 2000}
                    animationDuration={250}
                  />
                  <Line
                    dataKey="fit"
                    type="monotone"
                    stroke="var(--warn-strong)"
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 mt-1 text-[11px] text-[var(--text-quaternary)]">
                <span>
                  Click = fit single peak &middot; Shift-click = mark peaks for joint fit (e.g.
                  overlapping ZnO triplet or impurity shoulder).
                </span>
                {fitStatusMsg && <span className="text-[var(--warn)]">{fitStatusMsg}</span>}
              </div>

              {/* reference stick pattern */}
              <div className="mt-2 pt-3 border-t border-[var(--border)]">
                <div className="text-[10px] text-[var(--text-quaternary)] font-data mb-1.5 uppercase tracking-wide">
                  {isCalibration ? (
                    <>Reference pattern &mdash; LaB&#8326; (NIST 660-type, schematic intensities)</>
                  ) : (
                    <>
                      Reference pattern &mdash; {mat.label}
                      {mode === "explore" && effImpurity && (
                        <span className="text-[var(--danger)]">
                          {" "}
                          &nbsp;+ trace {MATERIALS[effImpurity].label}
                        </span>
                      )}
                      {mode === "unknown" && revealed && (
                        <span className="text-[var(--success)]">
                          {" "}
                          &nbsp;(true phase: {MATERIALS[unknown.phase].label}
                          {unknown.impurity ? ` + ${MATERIALS[unknown.impurity].label}` : ""})
                        </span>
                      )}
                    </>
                  )}
                </div>
                <div className="relative h-10 bg-[var(--bg-canvas)] rounded-lg border border-[var(--border)]">
                  {refStick.map((p, i) => (
                    <div
                      key={i}
                      title={`(${p.hkl.join("")}) ${p.twoTheta.toFixed(2)}\u00B0`}
                      className="absolute bottom-0 w-[2px] bg-[var(--accent)]/70"
                      style={{
                        left: `${((p.twoTheta - 20) / 60) * 100}%`,
                        height: `${10 + (p.I / maxI) * 28}px`,
                      }}
                    />
                  ))}
                  {!isCalibration &&
                    effImpurity &&
                    (revealed || mode === "explore") &&
                    referencePeaks(effImpurity).map((p, i) => (
                      <div
                        key={`imp-${i}`}
                        title={`impurity (${p.hkl.join("")}) ${p.twoTheta.toFixed(2)}\u00B0`}
                        className="absolute bottom-0 w-[2px] bg-[var(--danger)]/70"
                        style={{
                          left: `${((p.twoTheta - 20) / 60) * 100}%`,
                          height: `${10 + (p.I / maxI) * 22}px`,
                        }}
                      />
                    ))}
                </div>
              </div>
            </div>

            {/* Peak table */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="text-[var(--text-secondary)] text-sm font-medium">
                  {isCalibration
                    ? `LaB\u2086 calibration peaks (${calPeaks.length} / 4 min)`
                    : `Measured peaks (${measured.length})`}
                </div>
                {activeMeasured.length > 0 && (
                  <button
                    onClick={recordPeaks}
                    disabled={!unrecorded.length || locked}
                    className="ml-auto flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-accent)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition"
                  >
                    <Save size={13} />
                    {locked ? "Submitted" : unrecorded.length ? `Record ${unrecorded.length} ${unrecorded.length === 1 ? "peak" : "peaks"}` : "All peaks recorded"}
                  </button>
                )}
                {!isCalibration && measured.length > 0 && (
                  <button
                    onClick={() =>
                      downloadText(
                        `${materialKey}_${mode}_peaks.csv`,
                        `hkl,two_theta_deg,two_theta_err_deg,fwhm_measured_deg,fwhm_err_deg,fwhm_corrected_deg,scherrer_nm,assignment\n${measured
                          .map((m) => {
                            const assignment =
                              m.isImpurity === true
                                ? "impurity"
                                : m.hkl !== null && m.isImpurity === false
                                  ? "primary"
                                  : "unassigned";
                            return `${m.hkl ? m.hkl.join("") : "unassigned"},${m.twoTheta.toFixed(4)},${m.twoThetaErr.toFixed(5)},${m.fwhmDeg.toFixed(5)},${m.fwhmErr.toFixed(5)},${m.corrDeg.toFixed(5)},${m.scherrerD.toFixed(4)},${assignment}`;
                          })
                          .join("\n")}\n`,
                      )
                    }
                    className="flex items-center gap-1 text-xs text-[var(--text-quaternary)] hover:text-[var(--accent)]"
                  >
                    <Download size={12} />
                    Export CSV
                  </button>
                )}
              </div>
              {activeMeasured.length === 0 ? (
                <p className="text-sm text-[var(--text-quaternary)]">
                  {isCalibration
                    ? "Click at least 4 LaB\u2086 peaks spanning low to high 2\u03B8 to fit the Caglioti instrumental broadening curve for this slit."
                    : "No peaks fitted yet \u2014 click a peak on the trace above (or Shift-click multiple overlapping peaks and press Fit marked peaks)."}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-data">
                    <thead>
                      <tr className="text-[var(--text-quaternary)] border-b border-[var(--border)]">
                        <th className="text-left py-1.5 pr-3">hkl</th>
                        <th className="text-right py-1.5 pr-3">2&theta; &plusmn; err</th>
                        <th className="text-right py-1.5 pr-3">FWHM &plusmn; err</th>
                        {isCalibration ? (
                          <>
                            <th className="text-right py-1.5 pr-3">tan &theta;</th>
                            <th className="text-right py-1.5 pr-3">FWHM&sup2;</th>
                          </>
                        ) : (
                          <>
                            <th className="text-right py-1.5 pr-3">FWHM(corr)</th>
                            <th className="text-right py-1.5 pr-3">D (Scherrer)</th>
                          </>
                        )}
                        <th className="py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeMeasured.map((m, i) => {
                        const selectVal =
                          m.isImpurity === true
                            ? "impurity"
                            : m.hkl !== null && m.isImpurity === false
                              ? m.hkl.join(",")
                              : "unassigned";
                        const reading = readingOf(m);
                        return (
                          <tr key={i} className={`border-b border-[var(--border-soft)] ${reading?.excluded ? "line-through opacity-50" : ""}`}>
                            <td
                              className={`py-1.5 pr-3 ${
                                m.isImpurity === true
                                  ? "text-[var(--danger)]"
                                  : m.hkl !== null
                                    ? "text-[var(--accent-soft)]"
                                    : "text-[var(--text-quaternary)]"
                              }`}
                            >
                              {mode === "unknown" ? (
                                <select
                                  disabled={locked}
                                  value={selectVal}
                                  onChange={(e) => handleAssignPeak(i, e.target.value)}
                                  aria-label={`Assign reflection for peak at ${m.twoTheta.toFixed(2)} degrees`}
                                  className="bg-[var(--bg-surface-2)] border border-[var(--border)] rounded-md px-1.5 py-1 text-xs font-data text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                                >
                                  <option value="unassigned">unassigned</option>
                                  {refStick.map((p) => {
                                    const key = p.hkl.join(",");
                                    return (
                                      <option key={key} value={key}>
                                        ({p.hkl[0]} {p.hkl[1]} {p.hkl[2]}) 2&theta;=
                                        {p.twoTheta.toFixed(2)}&deg;
                                      </option>
                                    );
                                  })}
                                  <option value="impurity">impurity</option>
                                </select>
                              ) : m.hkl ? (
                                `(${m.hkl.join("")})`
                              ) : (
                                "unassigned"
                              )}
                            </td>
                            <td className="text-right py-1.5 pr-3 whitespace-nowrap">
                              {m.twoTheta.toFixed(3)}
                              <span className="text-[var(--text-quaternary)]">
                                &plusmn;{m.twoThetaErr.toFixed(3)}
                              </span>
                              &deg;
                            </td>
                            <td className="text-right py-1.5 pr-3 text-[var(--text-tertiary)] whitespace-nowrap">
                              {m.fwhmDeg.toFixed(3)}
                              <span className="text-[var(--text-quaternary)]">
                                &plusmn;{m.fwhmErr.toFixed(3)}
                              </span>
                              &deg;
                            </td>
                            {isCalibration ? (
                              <>
                                <td className="text-right py-1.5 pr-3 text-[var(--text-tertiary)]">
                                  {Math.tan(m.thetaRad).toFixed(4)}
                                </td>
                                <td className="text-right py-1.5 pr-3 text-[var(--text-primary)]">
                                  {(m.fwhmDeg * m.fwhmDeg).toFixed(5)}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="text-right py-1.5 pr-3 text-[var(--text-tertiary)]">
                                  {m.corrDeg.toFixed(3)}&deg;
                                </td>
                                <td className="text-right py-1.5 pr-3 text-[var(--text-primary)]">
                                  {m.scherrerD.toFixed(1)} nm
                                </td>
                              </>
                            )}
                            <td className="py-1.5 text-right whitespace-nowrap">
                              {reading && <span className="mr-2 text-[var(--text-tertiary)]">#{reading.id}</span>}
                              <button
                                disabled={locked}
                                aria-label={reading ? (reading.excluded ? `Use reading ${reading.id} again` : `Exclude reading ${reading.id}`) : "Remove this fit"}
                                onClick={() => {
                                  if (reading && m.record) {
                                    setExcluded(LAB, m.record.run, reading.id, !reading.excluded);
                                  } else if (isCalibration) {
                                    setCalPeaks((prev) => {
                                      const next = prev.filter((_, idx) => idx !== i);
                                      updateCagliotiFromPeaks(next);
                                      return next;
                                    });
                                  } else {
                                    setMeasured((prev) => prev.filter((_, idx) => idx !== i));
                                  }
                                }}
                                className="text-[var(--text-muted)] hover:text-[var(--danger)] disabled:opacity-40"
                              >
                                {reading?.excluded ? <RotateCcw size={12} /> : <X size={12} />}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right column: acquisition + calibration + controls + analysis */}
          <div className="space-y-4">
            {/* Acquisition settings */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-[var(--text-secondary)] text-sm font-medium">
                <SlidersHorizontal size={15} className="text-[var(--accent)]" />
                Acquisition settings
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                    Step size (&deg;)
                  </label>
                  <select
                    value={stepDeg}
                    onChange={(e) =>
                      handleAcquisitionChange(() =>
                        setStepDeg(Number(e.target.value) as StepSizeDeg),
                      )
                    }
                    className={selectCls}
                  >
                    {STEP_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}&deg;
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                    Count time (s)
                  </label>
                  <select
                    value={countTimeSec}
                    onChange={(e) =>
                      handleAcquisitionChange(() =>
                        setCountTimeSec(Number(e.target.value) as CountTimeSec),
                      )
                    }
                    className={selectCls}
                  >
                    {COUNT_TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t} s
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                    Divergence slit
                  </label>
                  <select
                    value={slit}
                    onChange={(e) =>
                      handleAcquisitionChange(() => setSlit(e.target.value as DivergenceSlit))
                    }
                    className={selectCls}
                  >
                    {SLIT_OPTIONS.map((sl) => (
                      <option key={sl} value={sl}>
                        {SLIT_SPECS[sl].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={stripKa2}
                  onChange={(e) => handleAcquisitionChange(() => setStripKa2(e.target.checked))}
                  className="accent-[var(--accent)] rounded"
                />
                <span>Strip K&alpha;&#8322; (Rachinger)</span>
              </label>

              <div className="flex items-center justify-between pt-1 border-t border-[var(--border)] text-xs font-data">
                <span className="text-[var(--text-tertiary)]">
                  Scan time = {stepCountN} &times; {countTimeSec} / 60 min
                </span>
                <span className="text-[var(--accent-soft)] font-semibold">
                  {scanTimeMin.toFixed(1)} min
                </span>
              </div>
            </div>

            {/* Instrument calibration (LaB6 Caglioti) card */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[var(--text-secondary)] text-sm font-medium">
                  <Wrench size={15} className="text-[var(--accent)]" />
                  LaB&#8326; calibration ({slitSpec.label} slit)
                </div>
                {activeCal && <CheckCircle2 size={14} className="text-[var(--success)]" />}
              </div>

              {calError && (
                <div className="text-xs text-[var(--danger)] bg-[var(--danger-soft)] border border-[var(--danger-border)] rounded-lg px-2.5 py-1.5">
                  {calError}
                </div>
              )}

              {activeCal ? (
                <div className="space-y-1 text-xs font-data">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-quaternary)]">U</span>
                    <span className="text-[var(--text-primary)]">{activeCal.U.toFixed(5)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-quaternary)]">V</span>
                    <span className="text-[var(--text-primary)]">{activeCal.V.toFixed(5)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-quaternary)]">W</span>
                    <span className="text-[var(--text-primary)]">{activeCal.W.toFixed(5)}</span>
                  </div>
                  {activeCal.r2 !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">fit R&sup2;</span>
                      <span className="text-[var(--accent-soft)]">{activeCal.r2.toFixed(4)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 border-t border-[var(--border)]">
                    <span className="text-[var(--text-quaternary)]">&beta;<sub>inst</sub>(40&deg;)</span>
                    <span className="text-[var(--success)]">
                      {cagliotiFwhmDeg((20 * Math.PI) / 180, activeCal).toFixed(3)}&deg;
                    </span>
                  </div>
                  <div className="flex gap-2 pt-1.5">
                    <button
                      onClick={() => switchMode("calibration")}
                      className="flex-1 text-xs font-body py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)] transition-colors"
                    >
                      Recalibrate
                    </button>
                    <button
                      onClick={() => {
                        setCalibrations((prev) => {
                          const next = { ...prev };
                          delete next[slit];
                          return next;
                        });
                        setCalPeaks([]);
                        setCalFitOverlays([]);
                        setCalError(null);
                      }}
                      className="px-2.5 text-xs font-body py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--text-tertiary)] hover:text-[var(--danger)] transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-[var(--warn)]">
                    Uncalibrated: FWHM not corrected for the {slitSpec.label} slit.
                  </p>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Scan the LaB&#8326; standard (NIST 660-type, schematic intensities) and fit at
                    least 4 peaks across 20&deg;&ndash;80&deg; to determine U, V, W.
                  </p>
                  {!isCalibration && (
                    <button
                      onClick={() => switchMode("calibration")}
                      className="w-full py-1.5 rounded-lg text-xs font-medium bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 transition"
                    >
                      Scan LaB&#8326; standard
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Sample controls / Unknown sample form */}
            {!isCalibration && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
                {mode === "explore" ? (
                  <>
                    <div className="flex items-center gap-2 text-[var(--text-secondary)] text-sm font-medium mb-4">
                      <FlaskConical size={15} className="text-[var(--accent)]" />
                      Sample controls
                    </div>
                    <label className="text-xs text-[var(--text-tertiary)] flex justify-between mb-1">
                      Crystallite size D{" "}
                      <span className="font-data text-[var(--accent-soft)]">{D} nm</span>
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={80}
                      step={1}
                      value={D}
                      onChange={(e) => changeKnownSample(() => setD(+e.target.value))}
                      className="w-full mb-4 accent-[var(--accent)]"
                    />
                    <label className="text-xs text-[var(--text-tertiary)] flex justify-between mb-1">
                      Microstrain &epsilon;{" "}
                      <span className="font-data text-[var(--accent-soft)]">
                        {strainPct.toFixed(2)}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={strainPct}
                      onChange={(e) => changeKnownSample(() => setStrainPct(+e.target.value))}
                      className="w-full mb-4 accent-[var(--accent)]"
                    />
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-[var(--text-tertiary)]">Counting noise</span>
                      <button
                        onClick={() => changeKnownSample(() => setNoiseOn((v) => !v))}
                        className={`text-xs px-2 py-1 rounded-md font-data ${
                          noiseOn
                            ? "bg-[var(--accent)]/15 text-[var(--accent-soft)]"
                            : "bg-[var(--bg-surface-2)] text-[var(--text-quaternary)]"
                        }`}
                      >
                        {noiseOn ? "ON" : "OFF"}
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--text-tertiary)]">
                        Demo: trace impurity
                      </span>
                      <button
                        onClick={() => changeKnownSample(() => setShowImpurityDemo((v) => !v))}
                        className={`text-xs px-2 py-1 rounded-md font-data ${
                          showImpurityDemo
                            ? "bg-[var(--danger)]/15 text-[var(--danger)]"
                            : "bg-[var(--bg-surface-2)] text-[var(--text-quaternary)]"
                        }`}
                      >
                        {showImpurityDemo ? "ON" : "OFF"}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-[var(--text-secondary)] text-sm font-medium mb-2">
                      <FlaskConical size={15} className="text-[var(--warn)]" />
                      Unknown sample
                    </div>
                    <p className="text-xs text-[var(--text-tertiary)] mb-3">
                      Calibrate with LaB&#8326;, compare reference patterns, fit and index the
                      peaks, and enter your answers with &plusmn; uncertainties below.
                    </p>

                    <div className="space-y-2.5 mb-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            Primary phase
                          </label>
                          <select
                            disabled={revealed}
                            value={studentPhase}
                            onChange={(e) => setStudentPhase(e.target.value as MaterialKey | "")}
                            className={selectCls}
                          >
                            <option value="">Select phase</option>
                            {MAT_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {MATERIALS[k].label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            Impurity phase
                          </label>
                          <select
                            disabled={revealed}
                            value={studentImpurity}
                            onChange={(e) =>
                              setStudentImpurity(e.target.value as "none" | MaterialKey | "")
                            }
                            className={selectCls}
                          >
                            <option value="">Select impurity</option>
                            <option value="none">none</option>
                            {MAT_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {MATERIALS[k].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            D (nm)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 24.5"
                            value={studentD}
                            onChange={(e) => setStudentD(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            &plusmn; D (nm)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 2.0"
                            value={studentDErr}
                            onChange={(e) => setStudentDErr(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            Strain (%)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 0.25"
                            value={studentStrain}
                            onChange={(e) => setStudentStrain(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            &plusmn; Strain (%)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 0.04"
                            value={studentStrainErr}
                            onChange={(e) => setStudentStrainErr(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            Lattice a (&Aring;)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 3.2495"
                            value={studentA}
                            onChange={(e) => setStudentA(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            &plusmn; a (&Aring;)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 0.005"
                            value={studentAErr}
                            onChange={(e) => setStudentAErr(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            Lattice c (&Aring;, if non-cubic)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="hex / tet only"
                            value={studentC}
                            onChange={(e) => setStudentC(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--text-tertiary)] block mb-1">
                            &plusmn; c (&Aring;)
                          </label>
                          <input
                            type="number"
                            step="any"
                            disabled={revealed}
                            placeholder="e.g. 0.008"
                            value={studentCErr}
                            onChange={(e) => setStudentCErr(e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>

                    {!revealed ? (
                      <div className="space-y-2">
                        <p className="text-xs text-[var(--text-tertiary)]">
                          Give each &plusmn; as one standard error (1&sigma;). It earns its mark if the true value lies within two of them and it is not needlessly large.
                        </p>
                        <button
                          onClick={handleReveal}
                          disabled={!canSubmit}
                          className="w-full flex items-center justify-center gap-2 text-sm font-medium rounded-lg py-2 transition-colors bg-[var(--surface-inverse)] text-[var(--text-on-inverse)] hover:bg-[var(--surface-inverse-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Eye size={14} /> Submit and show true values
                        </button>
                        {!canSubmit && (
                          <p className="text-xs text-[var(--text-tertiary)]">Record at least {MIN_RECORDED} peaks first.</p>
                        )}
                        <button
                          onClick={newUnknownSample}
                          className="w-full flex items-center justify-center gap-2 bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--text-secondary)] text-xs font-medium rounded-lg py-1.5 hover:border-[var(--warn)] transition-colors"
                        >
                          <RefreshCw size={13} /> New unknown sample
                        </button>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )}

            {mode === "unknown" && revealed && (
              <RevealScore rows={scoreRows} onReset={newUnknownSample} />
            )}

            {/* Williamson-Hall analysis */}
            {!isCalibration && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
                <div className="text-[var(--text-secondary)] text-sm font-medium mb-3">
                  Williamson-Hall fit
                </div>
                {whFit ? (
                  <div className="space-y-2 font-data text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">D (size, W-H)</span>
                      <span className="text-[var(--text-primary)]">
                        {whFit.D.toFixed(1)}
                        {whFit.dErr !== null && (
                          <span className="text-[var(--text-quaternary)]">
                            {" "}
                            &plusmn; {whFit.dErr.toFixed(1)}
                          </span>
                        )}{" "}
                        nm
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">&epsilon; (strain, W-H)</span>
                      <span className="text-[var(--text-primary)]">
                        {whFit.strainPct.toFixed(3)}
                        {whFit.strainErrPct !== null && (
                          <span className="text-[var(--text-quaternary)]">
                            {" "}
                            &plusmn; {whFit.strainErrPct.toFixed(3)}
                          </span>
                        )}
                        %
                      </span>
                    </div>
                    <div className="text-[10px] leading-relaxed text-[var(--text-quaternary)]">
                      {whFit.dof > 0
                        ? `\u00B1 = 1\u03C3 standard error, ${whFit.dof} degree${whFit.dof > 1 ? "s" : ""} of freedom. For a 95 % interval multiply by Student's t${whFit.dof <= 10 ? ` (${[12.71, 4.30, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23][whFit.dof - 1]} for ${whFit.dof} dof)` : ""}, not 2.`
                        : "Two points fit any line exactly: no residual degrees of freedom, so no uncertainty can be estimated. Measure a third peak."}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">linearity R&sup2;</span>
                      <span
                        className={
                          whFit.r2 >= 0.98 ? "text-[var(--success)]" : "text-[var(--warn)]"
                        }
                      >
                        {whFit.r2.toFixed(4)}
                      </span>
                    </div>
                    {(mode === "explore" || revealed) && (
                      <div className="pt-2 mt-2 border-t border-[var(--border)] text-xs text-[var(--text-quaternary)]">
                        <div className="flex justify-between">
                          <span>ground truth D</span>
                          <span className="text-[var(--success)]">{effD.toFixed(1)} nm</span>
                        </div>
                        <div className="flex justify-between">
                          <span>ground truth &epsilon;</span>
                          <span className="text-[var(--success)]">{effStrain.toFixed(3)}%</span>
                        </div>
                      </div>
                    )}
                    {!locked && (
                      <div className="pt-2">
                        <button
                          onClick={saveAnalysis}
                          disabled={analysisUnrecorded || !sampleRun || savedAnalysis === analysisKey}
                          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-2)] py-1.5 text-xs font-body font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <Save size={13} /> {savedAnalysis === analysisKey ? "Saved to record" : "Save analysis to record"}
                        </button>
                        {analysisUnrecorded && <p className="mt-1 text-xs font-body text-[var(--text-tertiary)]">Record the peaks used here first.</p>}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-quaternary)]">
                    {mode === "unknown"
                      ? "Measure and assign at least 3 primary peaks (ideally spanning low and high 2\u03B8) to separate size and strain broadening."
                      : "Measure at least 2 indexed peaks (ideally spanning low and high 2\u03B8) to separate size and strain broadening."}
                  </p>
                )}
              </div>
            )}

            {!isCalibration && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
                <div className="text-[var(--text-secondary)] text-sm font-medium mb-3">
                  Measurement consistency
                </div>
                {scherrerStats ? (
                  <div className="space-y-2 font-data text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">mean Scherrer D</span>
                      <span>{scherrerStats.mean.toFixed(1)} nm</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">peak-to-peak SD</span>
                      <span
                        className={
                          scherrerStats.std / scherrerStats.mean < 0.15
                            ? "text-[var(--success)]"
                            : "text-[var(--warn)]"
                        }
                      >
                        {scherrerStats.std.toFixed(2)} nm
                      </span>
                    </div>
                    <p className="text-[11px] font-sans text-[var(--text-muted)]">
                      A large spread flags overlap, anisotropic broadening, poor FWHM picks, or an
                      invalid single-size assumption.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-quaternary)]">
                    Assign primary peaks to compare their individual Scherrer sizes before trusting
                    the Williamson&ndash;Hall fit.
                  </p>
                )}
              </div>
            )}

            {/* Lattice parameter */}
            {!isCalibration && (
              <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
                <div className="text-[var(--text-secondary)] text-sm font-medium mb-3">
                  Lattice parameter
                </div>
                {latticeFit ? (
                  <div className="space-y-1.5 font-data text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-quaternary)]">a</span>
                      <span className="text-[var(--text-primary)]">
                        {(latticeFit.aNm * 10).toFixed(4)} &Aring;
                      </span>
                    </div>
                    {latticeFit.cNm && (
                      <div className="flex justify-between">
                        <span className="text-[var(--text-quaternary)]">c</span>
                        <span className="text-[var(--text-primary)]">
                          {(latticeFit.cNm * 10).toFixed(4)} &Aring;
                        </span>
                      </div>
                    )}
                    <div className="pt-2 mt-1 border-t border-[var(--border)] text-xs text-[var(--text-quaternary)]">
                      reference card ({mat.label}): a = {mat.a.toFixed(4)} &Aring;
                      {mat.c ? `, c = ${mat.c.toFixed(4)} \u00C5` : ""}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-quaternary)]">
                    {mat.system === "cubic"
                      ? "Assign at least 2 indexed primary peaks."
                      : "Assign at least 2 indexed primary peaks with different l (e.g. an (00l) and an (hk0))."}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] mt-6 max-w-3xl">
          Peak positions are computed from standard unit-cell geometry for both Cu K&alpha;&#8321;
          (&lambda;&#8321; = 1.5406 &Aring;) and Cu K&alpha;&#8322; (&lambda;&#8322; = 1.54439
          &Aring;, 0.5&times; intensity); relative intensities (including LaB&#8326; schematic
          intensities) are representative values for teaching, not a specific ICDD card. Broadening
          follows the uniform-strain Williamson&ndash;Hall model with Caglioti instrumental
          broadening added in quadrature.
        </p>
      </div>
    </div>
  );
}
