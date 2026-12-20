// Physics and instrument model for the UV-Vis bench. Pure functions only.

export const LAMBDA_MIN = 250;
export const LAMBDA_MAX = 800;
export const HC_EV_NM = 1239.84;
export const K0 = 0.37603; // h^2 / 8 m0, eV nm^2
const STRAY_LIGHT = 0.001;
const NOISE = 0.002; // in transmittance, for a 1 nm slit and one scan

export type Transition = "direct" | "indirect";
export type Film = "thin" | "medium" | "thick";
export type Specimen = "blank" | Film;

export const FILMS: Record<Film, { label: string; nm: number; scale: number }> = {
  thin: { label: "Thin film (100 nm)", nm: 100, scale: 0.5 },
  medium: { label: "Medium film (200 nm)", nm: 200, scale: 1 },
  thick: { label: "Thick film (400 nm)", nm: 400, scale: 2 },
};

export interface UvSample {
  label: string;
  bulkGap: number; // eV
  me: number;
  mh: number;
  transition: Transition;
  R: number; // volume-weighted mean radius, nm
  spread: number; // relative width of the size distribution
  offset: number; // reflection loss the blank does not remove
}

export interface ScanSettings {
  specimen: Specimen;
  slitNm: number;
  averages: number;
}

/** Confinement shift of the gap, without the Coulomb term. */
export const gapShift = (R: number, me: number, mh: number): number => (K0 * (1 / me + 1 / mh)) / (R * R);

export const trueGap = (s: UvSample): number => s.bulkGap + gapShift(s.R, s.me, s.mh);

const Z15 = [-1.834, -1.282, -0.967, -0.728, -0.524, -0.341, -0.168, 0, 0.168, 0.341, 0.524, 0.728, 0.967, 1.282, 1.834];

/** Gaps and volume weights for the particle sizes in the film. */
function ensemble(s: UvSample): Array<{ gap: number; weight: number }> {
  const raw = Z15.map((z) => Math.exp(s.spread * z));
  const sum3 = raw.reduce((a, r) => a + r ** 3, 0);
  const mean = raw.reduce((a, r) => a + r ** 4, 0) / sum3;
  return raw.map((r) => ({ gap: s.bulkGap + gapShift((s.R * r) / mean, s.me, s.mh), weight: r ** 3 / sum3 }));
}

const edge = (hv: number, gap: number, kind: Transition): number => (hv <= gap ? 0 : (kind === "direct" ? Math.sqrt(hv - gap) : (hv - gap) ** 2) / hv);

const substrate = (lambda: number): number => 0.04 + 1.2 * Math.exp(-(lambda - LAMBDA_MIN) / 18);

/** Transmittance on a 1 nm grid from 250 to 800 nm, as the detector sees it. */
export function sweep(s: UvSample, set: ScanSettings, gauss: () => number): number[] {
  const parts = ensemble(s);
  const film = set.specimen === "blank" ? null : FILMS[set.specimen];
  const full = 2.2 / edge(HC_EV_NM / LAMBDA_MIN, trueGap(s), s.transition);
  const absorbance = (lambda: number): number => {
    if (!film) return substrate(lambda);
    const hv = HC_EV_NM / lambda;
    const core = film.scale * full * parts.reduce((a, p) => a + p.weight * edge(hv, p.gap, s.transition), 0);
    const fringe = 0.008 * Math.exp(-2 * core) * Math.sin((4 * Math.PI * 2.2 * film.nm) / lambda);
    return substrate(lambda) + s.offset + core + fringe;
  };
  const half = set.slitNm / 2;
  const sigma = NOISE / Math.sqrt(set.slitNm * set.averages);
  const out: number[] = [];
  for (let lambda = LAMBDA_MIN; lambda <= LAMBDA_MAX; lambda += 1) {
    let t = 0;
    for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) t += 10 ** -absorbance(lambda + u * half) / 5;
    out.push((t + STRAY_LIGHT) / (1 + STRAY_LIGHT) + sigma * gauss());
  }
  return out;
}

export const toAbsorbance = (transmittance: number): number => Math.round(-Math.log10(Math.max(transmittance, 1e-5)) * 1e4) / 1e4;

/** One finished spectrum, as absorbance. */
export const scan = (s: UvSample, set: ScanSettings, gauss: () => number): number[] => sweep(s, set, gauss).map(toAbsorbance);

export type PresetKey = "ZnO" | "TiO2" | "CeO2" | "Fe3O4";

// Rounded literature-typical values, for teaching.
export const UV_PRESETS: Record<PresetKey, Omit<UvSample, "R">> = {
  ZnO: { label: "ZnO", bulkGap: 3.37, me: 0.24, mh: 0.45, transition: "direct", spread: 0.08, offset: 0.05 },
  TiO2: { label: "TiO₂ (anatase)", bulkGap: 3.2, me: 1.0, mh: 0.8, transition: "indirect", spread: 0.08, offset: 0.05 },
  CeO2: { label: "CeO₂", bulkGap: 3.19, me: 0.4, mh: 2.0, transition: "direct", spread: 0.08, offset: 0.05 },
  Fe3O4: { label: "Fe₃O₄ (apparent gap)", bulkGap: 2.0, me: 0.5, mh: 0.5, transition: "direct", spread: 0.08, offset: 0.05 },
};

/** An unnamed oxide: the bulk gap and masses are quoted, the transition type and size are not. */
export function unknownUvSample(rng: () => number): UvSample {
  rng(); // the first draw is strongly tied to the seed
  const transition: Transition = rng() < 0.5 ? "direct" : "indirect";
  const bulkGap = Math.round((2.4 + 0.8 * rng()) * 100) / 100;
  const me = Math.round((0.2 + 0.6 * rng()) * 100) / 100;
  const mh = Math.round((0.4 + 0.8 * rng()) * 100) / 100;
  // The size is chosen through the shift, so that it can always be measured
  const shift = 0.15 + 0.3 * rng();
  return {
    label: "Unknown oxide",
    bulkGap,
    me,
    mh,
    transition,
    R: Math.sqrt((K0 * (1 / me + 1 / mh)) / shift),
    spread: 0.04 + 0.08 * rng(),
    offset: 0.02 + 0.06 * rng(),
  };
}

export interface TaucPoint {
  x: number; // eV
  y: number; // (A hv)^n
}

/** Blank-corrected absorbance; `zeroAt` also removes what is left at a wavelength where the film is transparent. */
export function correct(sample: number[], blank: number[] | null, zeroAt: number | null): number[] {
  const a = sample.map((v, i) => v - (blank?.[i] ?? 0));
  if (zeroAt === null) return a;
  const c = Math.round(zeroAt) - LAMBDA_MIN;
  const window = a.slice(Math.max(0, c - 10), c + 11);
  const zero = window.reduce((x, v) => x + v, 0) / window.length;
  return a.map((v) => v - zero);
}

export function taucPoints(absorbance: number[], n: number): TaucPoint[] {
  return absorbance
    .map((a, i) => {
      const hv = HC_EV_NM / (LAMBDA_MIN + i);
      return { x: hv, y: Math.max(a * hv, 0) ** n };
    })
    .reverse();
}

/** Where a fitted line meets the energy axis, with the slope-intercept correlation included. */
export function crossing(points: TaucPoint[], fit: { slope: number; slopeErr: number; dof: number }): { gap: number; err: number } {
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  const sxx = points.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  const meanErr = (fit.slopeErr * Math.sqrt(sxx)) / Math.sqrt(n);
  return { gap: mx - my / fit.slope, err: Math.hypot(meanErr / fit.slope, (my * fit.slopeErr) / fit.slope ** 2) };
}
