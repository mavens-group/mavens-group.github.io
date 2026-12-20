// Physics and instrument model for the powder diffractometer. Pure functions only.
import { fitPeaks, type PeakFitResult } from "./peakFit";
import { gaussian, makeRng } from "./rng";
import { quadraticFit } from "./stats";

// ---------------------------------------------------------------------------
// Physics & instrument constants
// ---------------------------------------------------------------------------
export const LAMBDA_NM = 0.15406; // Cu Kalpha1, nm
export const LAMBDA2_NM = 0.154439; // Cu Kalpha2, nm
export const SCHERRER_K = 0.9;
export const COUNT_SCALE = 20;

export type StepSizeDeg = 0.01 | 0.02 | 0.04 | 0.08;
export type CountTimeSec = 0.5 | 1 | 2 | 5;
export type DivergenceSlit = "1/4" | "1/2" | "1";

export interface CagliotiParams {
  U: number;
  V: number;
  W: number;
  r2?: number;
  nPeaks?: number;
}

export const STEP_OPTIONS: StepSizeDeg[] = [0.01, 0.02, 0.04, 0.08];
export const COUNT_TIME_OPTIONS: CountTimeSec[] = [0.5, 1, 2, 5];
export const SLIT_OPTIONS: DivergenceSlit[] = ["1/4", "1/2", "1"];

export const SLIT_SPECS: Record<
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

export function cagliotiFwhm2(thetaRad: number, c: CagliotiParams): number {
  const tanT = Math.tan(thetaRad);
  return c.U * tanT * tanT + c.V * tanT + c.W;
}

export function cagliotiFwhmDeg(thetaRad: number, c: CagliotiParams): number {
  return Math.sqrt(Math.max(cagliotiFwhm2(thetaRad, c), 1e-6));
}

export function isPhysicalCaglioti(c: CagliotiParams): boolean {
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
export type MaterialKey = "ZnO" | "CeO2" | "TiO2" | "Fe3O4";
export type CrystalSystem = "cubic" | "tetragonal" | "hexagonal";
export type Hkl = [number, number, number];

export interface PeakSpec {
  hkl: Hkl;
  I: number;
}

export interface MaterialSpec {
  label: string;
  full: string;
  system: CrystalSystem;
  a: number;
  c?: number;
  peaks: PeakSpec[];
}

export interface ReferencePeak extends PeakSpec {
  d: number;
  twoTheta: number;
}

export interface SimulatedPeak extends ReferencePeak {
  thetaRad: number;
  betaTotalDeg: number;
  isImpurity: boolean;
}

export interface XYPoint {
  x: number;
  y: number;
}

export interface UnknownSample {
  phase: MaterialKey;
  D: number;
  strainPct: number;
  impurity: MaterialKey | null;
  a: number; // this sample's own lattice, slightly off the reference card
  c?: number;
  seed: number;
  noiseSeed: number;
}

export const MATERIALS: Record<MaterialKey, MaterialSpec> = {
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
export const LAB6_STANDARD: MaterialSpec = {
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

export function dSpacingNm(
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

export function twoThetaDeg(dNm: number, lambdaNm = LAMBDA_NM): number | null {
  const arg = lambdaNm / (2 * dNm);
  if (arg > 1 || arg < -1) return null;
  return (2 * Math.asin(arg) * 180) / Math.PI;
}

export function referencePeaksFromSpec(mat: MaterialSpec): ReferencePeak[] {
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

export function referencePeaks(materialKey: MaterialKey, lattice?: { a: number; c?: number }): ReferencePeak[] {
  return referencePeaksFromSpec({ ...MATERIALS[materialKey], ...lattice });
}

export const LAB6_REF_PEAKS: ReferencePeak[] = referencePeaksFromSpec(LAB6_STANDARD);

export function stripKa2Rachinger(raw: XYPoint[], step: StepSizeDeg): XYPoint[] {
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

export function generatePattern({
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

export function fitLattice(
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

export const MAT_KEYS = Object.keys(MATERIALS) as MaterialKey[];

/** The same seed always gives the same sample, so a saved run can be reopened. */
export function unknownFromSeed(seed: number): UnknownSample {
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

/** Fit peaks and refuse results that only look like a fit. */
export function fitPattern(data: XYPoint[], centres: number[], step: number): PeakFitResult | null {
  const fit = fitPeaks(data, centres);
  if (!fit) return null;
  const sound = fit.peaks.every(
    (p) =>
      p.x0 >= fit.window[0] &&
      p.x0 <= fit.window[1] &&
      p.w >= step &&
      p.w <= 3 &&
      p.wErr <= 0.5 * p.w &&
      p.x0Err <= 0.5 * p.w &&
      p.A >= 3 * Math.sqrt(Math.max(fit.b0 + fit.b1 * p.x0, 1)),
  );
  return sound ? fit : null;
}

/** Fit the instrument's own peak width from a strain-free standard. Needs four peaks and a physical curve. */
export function calibrate(peaks: Array<{ theta: number; fwhm: number }>): CagliotiParams | null {
  if (peaks.length < 4) return null;
  const fit = quadraticFit(peaks.map((p) => ({ x: Math.tan(p.theta), y: p.fwhm ** 2 })));
  if (!fit) return null;
  const params: CagliotiParams = { U: fit.a, V: fit.b, W: fit.c, r2: fit.r2, nPeaks: peaks.length };
  return isPhysicalCaglioti(params) ? params : null;
}

/** Width left after the instrument's own is removed in quadrature. */
export const sampleWidth = (fwhm: number, theta: number, cal: CagliotiParams | null): number =>
  cal ? Math.sqrt(Math.max(fwhm ** 2 - cagliotiFwhm2(theta, cal), 1e-6)) : fwhm;
