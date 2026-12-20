// Physics and instrument model for the ATR-FTIR bench. Pure functions only.
import { fitPeaks } from "./peakFit";

export const NU_MIN = 400;
export const NU_MAX = 4000;
export const NU_STEP = 2;
const AREA = 1.0645; // area of a Gaussian of unit height and unit FWHM
const NOISE = 0.006; // one scan at 4 cm^-1, relative to full signal

export type Oxide = "ZnO" | "TiO2" | "CeO2" | "Fe3O4";
export type Agent = "PVP" | "PEG" | "Oleate" | "CTAB" | "Chitosan";
export type Loaded = "clean" | "received" | "dried";

export interface Band {
  centre: number; // cm^-1
  width: number; // FWHM, cm^-1
  height: number; // absorbance at full coverage, for a probe depth as at 1000 cm^-1
}

// Representative positions and strengths, for teaching.
export const OXIDES: Record<Oxide, { label: string; band: Band }> = {
  ZnO: { label: "ZnO", band: { centre: 460, width: 64, height: 0.1 } },
  TiO2: { label: "TiO₂", band: { centre: 500, width: 80, height: 0.1 } },
  CeO2: { label: "CeO₂", band: { centre: 540, width: 70, height: 0.1 } },
  Fe3O4: { label: "Fe₃O₄", band: { centre: 580, width: 72, height: 0.1 } },
};

/** The band used to measure coverage comes first. */
export const AGENTS: Record<Agent, { label: string; bands: Band[] }> = {
  PVP: { label: "PVP", bands: [{ centre: 1660, width: 32, height: 0.34 }, { centre: 2950, width: 40, height: 0.1 }, { centre: 1425, width: 35, height: 0.1 }, { centre: 1290, width: 38, height: 0.08 }] },
  PEG: { label: "PEG", bands: [{ centre: 1100, width: 45, height: 0.3 }, { centre: 2880, width: 38, height: 0.2 }, { centre: 1460, width: 28, height: 0.05 }, { centre: 1350, width: 32, height: 0.06 }, { centre: 3400, width: 220, height: 0.1 }] },
  Oleate: { label: "Oleic acid (as oleate)", bands: [{ centre: 2924, width: 28, height: 0.3 }, { centre: 2854, width: 26, height: 0.22 }, { centre: 3006, width: 22, height: 0.05 }, { centre: 1550, width: 34, height: 0.16 }, { centre: 1440, width: 30, height: 0.12 }] },
  CTAB: { label: "CTAB", bands: [{ centre: 2918, width: 26, height: 0.32 }, { centre: 2850, width: 24, height: 0.24 }, { centre: 1475, width: 24, height: 0.08 }, { centre: 950, width: 28, height: 0.05 }] },
  Chitosan: { label: "Chitosan", bands: [{ centre: 1050, width: 60, height: 0.26 }, { centre: 1580, width: 34, height: 0.12 }, { centre: 1650, width: 34, height: 0.13 }, { centre: 2870, width: 40, height: 0.07 }, { centre: 3350, width: 240, height: 0.16 }] },
};

export const bandStrength = (b: Band): number => AREA * b.height * b.width;

export interface FtirSample {
  oxide: Oxide;
  agent: Agent;
  coverage: number; // of a full layer
  oxideShift: number; // this sample's own band positions, cm^-1 off the typical ones
  agentShift: number;
  moisture: number;
}

export interface FtirSettings {
  loaded: Loaded;
  resolution: number; // cm^-1
  scans: number;
}

export const oxidePosition = (s: FtirSample): number => OXIDES[s.oxide].band.centre + s.oxideShift;

const gauss = (x: number, c: number, w: number) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);

/** Water vapour and CO2 in the beam path: [centre, absorbance]. */
const AIR: Array<[number, number, number]> = [
  [2340, 0.1, 14],
  [2362, 0.12, 12],
  ...Array.from({ length: 13 }, (_, i): [number, number, number] => [1410 + 33 * i + 7 * Math.sin(5 * i), 0.03 + 0.02 * Math.sin(3 * i) ** 2, 5]),
  ...Array.from({ length: 11 }, (_, i): [number, number, number] => [3590 + 29 * i + 6 * Math.sin(4 * i), 0.03 + 0.02 * Math.cos(3 * i) ** 2, 5]),
];

/** Source, beam splitter, detector and the diamond crystal's own absorption. */
export function throughput(nu: number): number {
  const source = gauss(Math.log(nu), Math.log(1500), 2.4);
  const diamond = 1 - 0.55 * gauss(nu, 2080, 330);
  return source * diamond;
}

/** What stays the same while scans are added up: how the sample sits, and the air in the beam. */
export interface Loading {
  contact: number;
  air: number;
}

/** Every loading presses onto the crystal differently, and the air is never quite the same twice. */
export const loadCrystal = (normal: () => number, uniform: () => number): Loading => ({ contact: 0.6 + 0.4 * uniform(), air: 1 + 0.06 * normal() });

/** One detector spectrum (a "single beam") on a 2 cm^-1 grid from 400 to 4000 cm^-1. */
export function singleBeam(s: FtirSample, set: FtirSettings, normal: () => number, uniform: () => number, loading = loadCrystal(normal, uniform)): number[] {
  const wide = (w: number) => Math.hypot(w, set.resolution);
  const bands: Array<[number, number, number]> = []; // centre, height, width as recorded
  const add = (centre: number, height: number, width: number) => bands.push([centre, (height * width) / wide(width), wide(width)]);
  if (set.loaded !== "clean") {
    const depth = (centre: number) => (loading.contact * 1000) / centre; // probe depth goes as 1/wavenumber
    const oxide = OXIDES[s.oxide].band;
    add(oxidePosition(s), oxide.height * depth(oxide.centre), oxide.width);
    for (const b of AGENTS[s.agent].bands) add(b.centre + s.agentShift, s.coverage * b.height * depth(b.centre), b.width);
    const water = s.moisture * (set.loaded === "received" ? 1 : 0.03);
    add(3400, 0.5 * water * depth(3400), 320);
    add(1640, 0.22 * water * depth(1640), 75);
  }
  for (const [c, a, w] of AIR) add(c, a * loading.air, w);
  const sigma = (NOISE * (4 / set.resolution)) / Math.sqrt(set.scans);
  const out: number[] = [];
  for (let nu = NU_MIN; nu <= NU_MAX; nu += NU_STEP) {
    let a = 0;
    for (const [c, h, w] of bands) if (Math.abs(nu - c) < 2.6 * w) a += h * gauss(nu, c, w);
    out.push(Math.round((throughput(nu) * 10 ** -a + sigma * normal()) * 1e5) / 1e5);
  }
  return out;
}

/** Absorbance from a sample scan and a background scan of the clean crystal. */
export function absorbance(sample: number[], background: number[] | null): Array<{ x: number; y: number }> {
  return sample.map((v, i) => ({ x: NU_MIN + i * NU_STEP, y: -Math.log10(Math.max(v, 1e-5) / Math.max(background?.[i] ?? 1, 1e-5)) }));
}

export interface FittedBand {
  centre: number;
  centreErr: number;
  width: number;
  height: number;
  area: number;
  areaErr: number;
}

export interface BandFit {
  bands: FittedBand[];
  window: [number, number];
  at: (nu: number) => number;
}

/** Fit one band, or several overlapping ones together, on a sloping baseline. */
export function fitBands(data: Array<{ x: number; y: number }>, centres: number[]): BandFit | null {
  // The fitter works in units suited to diffraction peaks, so scale wavenumbers and absorbances into them
  const attempt = (scale: number) => {
    const fit = fitPeaks(data.map((p) => ({ x: p.x / scale, y: p.y * 1000 })), centres.map((c) => c / scale));
    if (!fit) return null;
    const bands = fit.peaks.map((p): FittedBand => {
      const height = p.A / 1000;
      const width = p.w * scale;
      return { centre: p.x0 * scale, centreErr: p.x0Err * scale, width, height, area: AREA * height * width, areaErr: AREA * height * width * Math.hypot(p.AErr / p.A, p.wErr / p.w) };
    });
    const at = (nu: number) => (fit.b0 + (fit.b1 * nu) / scale) / 1000 + bands.reduce((a, b) => a + b.height * gauss(nu, b.centre, b.width), 0);
    return { bands, at, window: [fit.window[0] * scale, fit.window[1] * scale] as [number, number] };
  };
  const narrow = attempt(40);
  const fit = !narrow || narrow.bands.some((b) => b.width > 95) ? (attempt(120) ?? narrow) : narrow;
  if (!fit) return null;
  const sound = fit.bands.every((b) => b.centre >= fit.window[0] && b.centre <= fit.window[1] && b.width > 3 && b.width < 600 && b.areaErr < 0.5 * b.area && b.centreErr < 0.5 * b.width);
  return sound ? fit : null;
}

/** What a band's area would be if the probe depth were the same everywhere. */
export const depthCorrected = (b: Pick<FittedBand, "area" | "centre">): number => (b.area * b.centre) / 1000;

export function unknownFtirSample(rng: () => number): FtirSample {
  rng(); // the first draw is strongly tied to the seed
  const pick = <T,>(list: T[]) => list[Math.floor(rng() * list.length)];
  return {
    oxide: pick(Object.keys(OXIDES) as Oxide[]),
    agent: pick(Object.keys(AGENTS) as Agent[]),
    coverage: Math.round((0.35 + 0.65 * rng()) * 100) / 100,
    oxideShift: Math.round((rng() - 0.5) * 24),
    agentShift: Math.round((rng() - 0.5) * 8),
    moisture: 0.5 + 0.7 * rng(),
  };
}
