// The convergence task of the Quantum ESPRESSO lab: which settings are good enough, decided
// from the stored runs, and the energy they should give. Pure functions only.

export interface QeRun { e: number; t: number[]; a: number[]; gap?: number; moment?: number; input: string }
export interface QeRuns {
  kind: "crystal" | "molecule";
  atoms: number;
  cutoffs: number[];
  sizes: number[];
  runs: Record<string, QeRun>;
  reference?: { cutoff: number; size: number; e: number }; // one stricter run, not offered on the page
}

export const TARGET = 0.002; // Ry per atom: what counts as converged
export const RUNS_ALLOWED = 8;
/** Iron is left out: its energy still jumps by 3 mRy per atom between the meshes on offer, so no mesh is the right answer. */
export const TASK_SYSTEMS = ["si", "benzene", "ammonia", "ammonium"];

export const runKey = (cutoff: number, size: number, mt: boolean): string => `${cutoff}_${size}${mt ? "_mt" : ""}`;

export interface QeTruth {
  cutoff: number;
  size: number;
  correction: boolean;
  energy: number; // Ry per atom
}

export function truthOf(s: QeRuns): QeTruth {
  const [topCutoff, topSize] = [Math.max(...s.cutoffs), Math.max(...s.sizes)];
  const energy = (cutoff: number, size: number, mt: boolean) => s.runs[runKey(cutoff, size, mt)].e / s.atoms;
  // Without the correction, is even the largest box still wrong?
  const correction = s.kind === "molecule" && Math.abs(energy(topCutoff, topSize, false) - energy(topCutoff, topSize, true)) > TARGET;
  const best = energy(topCutoff, topSize, correction);
  const enough = (values: number[], of: (v: number) => number) => values.find((_, i) => values.slice(i).every((w) => Math.abs(of(w) - best) < TARGET)) ?? values[values.length - 1];
  return {
    correction,
    cutoff: enough(s.cutoffs, (c) => energy(c, topSize, correction)),
    size: enough(s.sizes, (n) => energy(topCutoff, n, correction)),
    energy: s.reference ? s.reference.e / s.atoms : best,
  };
}
