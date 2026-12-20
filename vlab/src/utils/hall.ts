// Physics and instrument model for the Hall-effect bench.
// Everything here is pure, so the same code drives the page and the tests.

export const E_CHARGE = 1.602176634e-19; // C
export const KB_EV = 8.617333e-5; // eV/K

export const T_MIN = 80;
export const T_MAX = 500;
export const COMPLIANCE_V = 10; // current source gives up above this voltage
const THERMAL_RESISTANCE = 150; // K per W between the sample and the stage
const VOLTMETER_FLOOR_V = 5e-7;
const VOLTMETER_REL = 5e-4;

export type HallMaterial = "Ge" | "Si" | "InAs" | "InSb";
export type Dopant = "n" | "p";

export interface HallMaterialSpec {
  label: string;
  Eg: number; // eV
  ni300: number; // m^-3
  muN300: number; // m^2/Vs
  muP300: number;
}

// Rounded literature-typical values, for teaching.
export const HALL_MATERIALS: Record<HallMaterial, HallMaterialSpec> = {
  Ge: { label: "Germanium", Eg: 0.66, ni300: 2.4e19, muN300: 0.39, muP300: 0.19 },
  Si: { label: "Silicon", Eg: 1.12, ni300: 1.0e16, muN300: 0.14, muP300: 0.045 },
  InAs: { label: "Indium arsenide", Eg: 0.35, ni300: 1.0e21, muN300: 3.3, muP300: 0.046 },
  InSb: { label: "Indium antimonide", Eg: 0.17, ni300: 2.0e22, muN300: 7.7, muP300: 0.085 },
};

export interface HallSample {
  material: HallMaterial;
  type: Dopant;
  N: number; // net doping, m^-3
  tMm: number; // nominal geometry, as quoted to the student
  wMm: number;
  Lmm: number;
  tFactor: number; // true thickness / quoted thickness
  bFactor: number; // true field / displayed field
  misFrac: number; // Hall-probe misalignment as a fraction of V_L
  thermalHallMv: number; // thermoelectric offsets, fixed in sign
  thermalLongMv: number;
}

export interface Transport {
  n: number;
  p: number;
  muN: number;
  muP: number;
  rho: number; // ohm m, at the given field
  rH: number; // m^3/C, at the given field
}

/** Two-carrier transport at any field strength (no carrier freeze-out). */
export function transport(s: Pick<HallSample, "material" | "type" | "N">, T: number, B: number): Transport {
  const m = HALL_MATERIALS[s.material];
  const ni = m.ni300 * (T / 300) ** 1.5 * Math.exp((-m.Eg / (2 * KB_EV)) * (1 / T - 1 / 300));
  const major = s.N / 2 + Math.sqrt((s.N * s.N) / 4 + ni * ni);
  const minor = (ni * ni) / major;
  const n = s.type === "n" ? major : minor;
  const p = s.type === "n" ? minor : major;
  const muN = m.muN300 * (T / 300) ** -1.5;
  const muP = m.muP300 * (T / 300) ** -1.5;
  const sum = p * muP + n * muN;
  const mix = muP * muN * B;
  const den = E_CHARGE * (sum * sum + (p - n) ** 2 * mix * mix);
  return {
    n,
    p,
    muN,
    muP,
    rho: (sum + (p * muN + n * muP) * muP * muN * B * B) / den,
    rH: (p * muP * muP - n * muN * muN + (p - n) * mix * mix) / den,
  };
}

export interface BenchSettings {
  T: number; // stage temperature, K
  currentMa: number; // signed
  fieldT: number; // signed, as displayed
}

export interface BenchReading {
  vhMv: number;
  vlMv: number;
  heatingK: number;
  powerMw: number;
  overCompliance: boolean;
}

/** One pair of voltmeter readings. `noise` holds two standard-normal draws. */
export function measure(s: HallSample, set: BenchSettings, noise: [number, number]): BenchReading {
  const I = set.currentMa * 1e-3;
  const B = set.fieldT * s.bFactor;
  const t = s.tMm * 1e-3 * s.tFactor;
  const geometry = (s.Lmm * 1e-3) / (s.wMm * 1e-3 * t);
  const cold = transport(s, set.T, B).rho * geometry;
  const power = I * I * cold;
  const heatingK = Math.min(THERMAL_RESISTANCE * power, 80);
  const tr = transport(s, set.T + heatingK, B);
  const vLong = I * tr.rho * geometry;
  const vh = (tr.rH * I * B) / t + s.misFrac * vLong + s.thermalHallMv * 1e-3;
  const vl = vLong + s.thermalLongMv * 1e-3;
  const sigma = (v: number) => Math.hypot(VOLTMETER_FLOOR_V, VOLTMETER_REL * v);
  const round = (v: number) => Math.round(v * 1e7) / 1e4; // V -> mV, 0.1 uV resolution
  return {
    vhMv: round(vh + sigma(vh) * noise[0]),
    vlMv: round(vl + sigma(vl) * noise[1]),
    heatingK,
    powerMw: power * 1e3,
    overCompliance: Math.abs(vLong) > COMPLIANCE_V,
  };
}

export type PresetKey = "n-Ge" | "p-Ge" | "n-Si" | "n-InAs" | "p-InSb";

const IDEAL = { tMm: 0.5, wMm: 5, Lmm: 10, tFactor: 1, bFactor: 1, misFrac: 0.05, thermalHallMv: 0.12, thermalLongMv: -0.08 };

export const HALL_PRESETS: Record<PresetKey, HallSample> = {
  "n-Ge": { ...IDEAL, material: "Ge", type: "n", N: 5e20 },
  "p-Ge": { ...IDEAL, material: "Ge", type: "p", N: 5e20 },
  "n-Si": { ...IDEAL, material: "Si", type: "n", N: 5e21 },
  "n-InAs": { ...IDEAL, material: "InAs", type: "n", N: 2e21 },
  "p-InSb": { ...IDEAL, material: "InSb", type: "p", N: 4e21 },
};

// Silicon is left out: it stays extrinsic up to 500 K, so its gap cannot be measured here.
export const UNKNOWN_MATERIALS: HallMaterial[] = ["Ge", "InAs", "InSb"];
const UNKNOWN_DOPING: Record<"Ge" | "InAs" | "InSb", [number, number]> = {
  Ge: [1e20, 8e20],
  InAs: [2e20, 1.5e21],
  InSb: [1e21, 6e21],
};

export function unknownSample(rng: () => number, gauss: (rng: () => number) => number): HallSample {
  const clip = (g: number) => Math.max(-2, Math.min(2, g));
  rng(); // the first draw is strongly tied to the seed
  const material = UNKNOWN_MATERIALS[Math.floor(rng() * 3)] as "Ge" | "InAs" | "InSb";
  const type: Dopant = rng() < 0.5 ? "n" : "p";
  const [lo, hi] = UNKNOWN_DOPING[material];
  return {
    material,
    type,
    N: lo * (hi / lo) ** rng(),
    tMm: [0.35, 0.5, 0.75][Math.floor(rng() * 3)],
    wMm: 5,
    Lmm: 10,
    tFactor: 1 + 0.01 * clip(gauss(rng)),
    bFactor: 1 + 0.01 * clip(gauss(rng)),
    misFrac: (rng() < 0.5 ? -1 : 1) * (0.02 + 0.06 * rng()),
    thermalHallMv: -0.3 + 0.6 * rng(),
    thermalLongMv: -0.3 + 0.6 * rng(),
  };
}

/** Majority-carrier mobility at T, the quantity |R_H|/rho gives in the extrinsic region. */
export function majorityMobility(s: HallSample, T: number): number {
  const tr = transport(s, T, 0);
  return s.type === "n" ? tr.muN : tr.muP;
}

export interface SignedReading {
  T: number;
  I: number; // mA, signed
  B: number; // T, signed
  VH: number; // mV
  VL: number; // mV
}

export interface PolaritySet {
  key: string;
  T: number;
  I: number; // magnitude
  B: number; // magnitude
  vh: number; // mV, offsets cancelled
  vl: number; // mV, offset cancelled
  count: number;
}

/** Combine readings into complete (+I+B, +I-B, -I+B, -I-B) sets. Repeats are averaged. */
export function polaritySets(readings: SignedReading[]): PolaritySet[] {
  const groups = new Map<string, SignedReading[]>();
  for (const r of readings) {
    if (r.I === 0 || r.B === 0) continue;
    const key = `${r.T}|${Math.abs(r.I)}|${Math.abs(r.B)}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const sets: PolaritySet[] = [];
  for (const [key, rows] of groups) {
    const mean = (si: number, sb: number) => {
      const hit = rows.filter((r) => Math.sign(r.I) === si && Math.sign(r.B) === sb);
      if (!hit.length) return null;
      return {
        vh: hit.reduce((a, r) => a + r.VH, 0) / hit.length,
        vl: hit.reduce((a, r) => a + r.VL, 0) / hit.length,
      };
    };
    const pp = mean(1, 1);
    const pm = mean(1, -1);
    const mp = mean(-1, 1);
    const mm = mean(-1, -1);
    if (!pp || !pm || !mp || !mm) continue;
    sets.push({
      key,
      T: rows[0].T,
      I: Math.abs(rows[0].I),
      B: Math.abs(rows[0].B),
      vh: (pp.vh - pm.vh - mp.vh + mm.vh) / 4,
      vl: (pp.vl + pm.vl - mp.vl - mm.vl) / 4,
      count: rows.length,
    });
  }
  return sets.sort((a, b) => a.T - b.T || a.I - b.I || a.B - b.B);
}
