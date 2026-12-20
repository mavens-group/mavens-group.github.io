// Axis arithmetic shared by the live graphs and the ones kept in the Record Book.
import type { PlotView } from "../framework/types";

/** Round tick values (1, 2 or 5 times a power of ten) covering a range. */
export function ticksFor(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k += 1) out.push(Number((k * step).toPrecision(12)));
  return out;
}

export const showNumber = (v: number) => (Math.abs(v) >= 10000 ? Math.round(v).toLocaleString("en") : String(Number(v.toPrecision(5)))).replace("-", "−");

/** The part of the axes a graph shows: what the lab asked for, or the data with a margin. */
export function rangesOf(plot: PlotView): { xRange: [number, number]; yRange: [number, number] } {
  const xs = plot.points.map((p) => p.x);
  const pad = (lo: number, hi: number, part: number): [number, number] => {
    const gap = (hi - lo || Math.abs(hi) || 1) * part;
    return [lo - gap, hi + gap];
  };
  const xRange = plot.xRange ?? pad(Math.min(...xs), Math.max(...xs), 0.05);
  const inView = [plot.points.map((p) => p.y), ...(plot.layers ?? []).map((l) => l.values)].flatMap((ys) => ys.filter((y, i): y is number => y !== null && xs[i] >= xRange[0] && xs[i] <= xRange[1]));
  return { xRange, yRange: plot.yRange ?? (inView.length ? pad(Math.min(...inView), Math.max(...inView), 0.08) : [0, 1]) };
}
