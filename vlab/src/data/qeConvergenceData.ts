import data from "./qe/convergence.json";
import type { QeLevel, QeScfTracePoint } from "../utils/qeParser";
import type { QeSystemKey } from "./qeReferenceData";

export interface QeSweepPoint {
  cutoffRy: number;
  cellAngstrom: number;
  totalEnergyRy: number | null;
  homo: number | null;
  lumo: number | null;
  gap: number | null;
  electrons: number | null;
  levels: QeLevel[];
  iterations: number | null;
  seconds: number;
  converged: boolean;
  jobDone: boolean;
  trace: QeScfTracePoint[];
}

export interface QeSystemConvergence {
  cutoffSweep: QeSweepPoint[];
  cellSweep: QeSweepPoint[];
  referenceTrace: QeScfTracePoint[];
}

export const QE_CONVERGENCE_DATA = data as Record<QeSystemKey, QeSystemConvergence>;
