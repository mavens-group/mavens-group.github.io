// Graphs as they are kept in the Record Book: plain numbers, drawn again as an SVG.
import type { Control, LabView, PlotView } from "../framework/types";
import { rangesOf, showNumber, ticksFor } from "./plotScale";
import { RICH, escapeHtml as esc } from "./rich";

type Tone = "fit" | "soft" | "faint" | "under";

export interface SavedPlot {
  key: string; // a newer graph with the same key replaces this one
  source: "instrument" | "analysis";
  title: string;
  note: string; // the settings it was drawn with
  mode: "points" | "line";
  xLabel: string;
  yLabel: string;
  xRange: [number, number];
  yRange: [number, number];
  xReversed?: boolean;
  xWhole?: boolean;
  x: number[];
  y: Array<number | null>;
  layers?: Array<{ tone: Tone; name?: string; y: Array<number | null> }>;
  fit?: Array<[number, number]>;
  window?: [number, number];
  names?: { data: string; fit: string };
  sticks?: Array<[number, number]>;
  removed?: true; // the student took it out of the record
}

const MOST_POINTS = 1000; // enough for a graph as wide as the paper
const short = (v: number) => Number(v.toPrecision(6));
const shortOrNull = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : short(v));

/** Thin out a long curve, keeping the lowest and highest point of every stretch so that no peak is lost. */
function thin(indices: number[], height: (i: number) => number | null): number[] {
  if (indices.length <= MOST_POINTS) return indices;
  const size = (2 * indices.length) / MOST_POINTS;
  const kept = new Set([indices[0], indices[indices.length - 1]]);
  for (let at = 0; at < indices.length; at += size) {
    const part = indices.slice(Math.floor(at), Math.floor(at + size));
    const real = part.filter((i) => height(i) !== null);
    if (real.length < part.length) kept.add(part.find((i) => height(i) === null)!); // keep the gap
    if (!real.length) continue;
    kept.add(real.reduce((a, b) => (height(b)! < height(a)! ? b : a)));
    kept.add(real.reduce((a, b) => (height(b)! > height(a)! ? b : a)));
  }
  return [...kept].sort((a, b) => a - b);
}

export function savePlot(plot: PlotView, source: SavedPlot["source"], note = ""): SavedPlot | null {
  const { xRange, yRange } = rangesOf(plot);
  const layers = plot.layers ?? [];
  const height = (i: number) => plot.points[i].y ?? layers.find((l) => l.values[i] !== null)?.values[i] ?? null;
  const inView = plot.points.map((_, i) => i).filter((i) => plot.points[i].x >= xRange[0] && plot.points[i].x <= xRange[1]);
  if (inView.filter((i) => height(i) !== null).length < 2) return null; // nothing to show yet
  const kept = plot.mode === "line" ? thin(inView, height) : inView;
  const { fit } = plot;
  return {
    key: [source, plot.description, plot.xLabel, plot.yLabel, note].join("|"),
    source, note,
    title: plot.description,
    mode: plot.mode,
    xLabel: plot.xLabel, yLabel: plot.yLabel,
    xRange: [short(xRange[0]), short(xRange[1])],
    yRange: [short(yRange[0]), short(yRange[1])],
    ...(plot.xReversed ? { xReversed: true } : {}),
    ...(plot.xWhole ? { xWhole: true } : {}),
    x: kept.map((i) => short(plot.points[i].x)),
    y: kept.map((i) => shortOrNull(plot.points[i].y)),
    ...(layers.length ? { layers: layers.map((l) => ({ tone: l.tone, ...(l.name ? { name: l.name } : {}), y: kept.map((i) => shortOrNull(l.values[i])) })) } : {}),
    ...(fit ? { fit: Array.from({ length: 61 }, (_, i) => fit.from + ((fit.to - fit.from) * i) / 60).map((x): [number, number] => [short(x), short(fit.at(x))]) } : {}),
    ...(plot.window ? { window: [short(plot.window[0]), short(plot.window[1])] as [number, number] } : {}),
    ...(plot.names ? { names: plot.names } : {}),
    ...(plot.sticks ? { sticks: plot.sticks.items.map((s): [number, number] => [short(s.x), short(s.height)]) } : {}),
  };
}

const chosen = (c?: Control) => ((c?.kind === "menu" && !c.aside) || c?.kind === "switch" ? `${c.label}: ${c.options.find((o) => o.value === c.value)?.label ?? c.value}` : "");

/** The analysis graph on the screen, with the choices that made it. */
export function analysisPlot({ analysis }: LabView): SavedPlot | null {
  if (analysis.empty || !analysis.plot) return null;
  return savePlot(analysis.plot, "analysis", (analysis.controls ?? []).map(chosen).filter(Boolean).join(", "));
}

/** Every graph on the screen that has something in it. */
export function plotsOf(view: LabView): SavedPlot[] {
  const { visual, trace } = view.stage;
  return [visual.kind === "plot" ? savePlot(visual.plot, "instrument") : null, trace ? savePlot(trace, "instrument") : null, analysisPlot(view)].filter((p) => p !== null);
}

function ticksWithin(lo: number, hi: number, step: number, from: number): number[] {
  const out: number[] = [];
  for (let k = Math.ceil((lo - from) / step - 1e-9); from + k * step <= hi + 1e-9 * step; k += 1) out.push(from + k * step);
  return out;
}

/** Same data and same fit, whatever it is called. */
export const sameGraph = (a: SavedPlot, b: SavedPlot) => a.xLabel === b.xLabel && a.yLabel === b.yLabel && JSON.stringify([a.x, a.y, a.fit]) === JSON.stringify([b.x, b.y, b.fit]);

/** "V_H" with a subscript and "x^2" with a superscript, as in the labs. */
const rich = (s: string) =>
  s
    .split(RICH)
    .map((part, i) => (i % 2 === 0 ? esc(part) : `<tspan dy="${part[0] === "_" ? 3 : -4}" font-size="75%">${esc(part.slice(1))}</tspan><tspan dy="${part[0] === "_" ? -3 : 4}">\u200b</tspan>`))
    .join("");

// Theme colours on the page; the fallbacks are for files and paper, which have no theme
const DATA = "var(--plot-data, #005db7)";
const FIT = "var(--plot-fit, #c2571f)";
const GRID = "var(--plot-grid, #e3e6eb)";
const AXIS = "var(--plot-axis, #9aa1ad)";
const TONES: Record<Tone, string> = {
  fit: `stroke="${FIT}" stroke-width="1.6"`,
  soft: `stroke="${DATA}" stroke-width="1.2" stroke-opacity="0.5"`,
  faint: `stroke="${AXIS}" stroke-width="1"`,
  under: `stroke="${FIT}" stroke-width="5" stroke-opacity="0.35"`,
};

/** The graph as an SVG, for the page, the report file and paper. On `paper` it gets the squares of graph paper. */
export function plotSvg(p: SavedPlot, { w, h } = { w: 480, h: 310 }, paper = false): string {
  const [left, right, top, bottom] = [60, 12, 44, 48];
  const [x0, x1] = p.xRange;
  const [y0, y1] = p.yRange;
  const px = (x: number) => left + (p.xReversed ? (x1 - x) / (x1 - x0 || 1) : (x - x0) / (x1 - x0 || 1)) * (w - left - right);
  const py = (y: number) => h - bottom - ((y - y0) / (y1 - y0 || 1)) * (h - bottom - top);
  const path = (xs: number[], ys: Array<number | null>) => {
    let pen = "M";
    return xs.map((x, i) => {
      const y = ys[i];
      if (y === null) { pen = "M"; return ""; }
      const step = `${pen}${px(x).toFixed(1)} ${py(y).toFixed(1)}`;
      pen = "L";
      return step;
    }).join("");
  };
  const text = (x: number, y: number, s: string, anchor: string) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-size="13" fill="currentColor">${s}</text>`;
  const clip = `c${[...p.key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
  const names = p.names ?? { data: "Data", fit: "Fit" };
  const legend: Array<[string, string]> = p.fit ? [[names.data, DATA], [names.fit, FIT]] : p.layers?.some((l) => l.name) ? [[names.data, DATA], ...p.layers.filter((l) => l.name).map((l): [string, string] => [l.name!, FIT])] : [];
  const [xTicks, yTicks] = [ticksFor(x0, x1, paper ? 8 : 6), ticksFor(y0, y1, paper ? 10 : 5)];
  const squares = (ticks: number[], lo: number, hi: number) => {
    const small = (ticks[1] - ticks[0]) / 5;
    return Number.isFinite(small) && small > 0 ? ticksWithin(lo, hi, small, ticks[0]) : [];
  };
  let keyX = left;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" font-family="system-ui, sans-serif" role="img" aria-label="${esc(p.title)}">
<defs><clipPath id="${clip}"><rect x="${left}" y="${top}" width="${w - left - right}" height="${h - top - bottom}"/></clipPath></defs>
${text(4, 13, rich(p.yLabel), "start")}
${legend.map(([name, colour]) => { const at = keyX; keyX += 32 + 7.4 * name.length; return `<line x1="${at}" x2="${at + 12}" y1="28" y2="28" stroke="${colour}" stroke-width="2.5"/>${text(at + 16, 32, esc(name), "start")}`; }).join("")}
${paper ? `<g stroke="${GRID}" stroke-width="0.5">${squares(xTicks, x0, x1).map((t) => `<line x1="${px(t).toFixed(1)}" x2="${px(t).toFixed(1)}" y1="${top}" y2="${h - bottom}"/>`).join("")}${squares(yTicks, y0, y1).map((t) => `<line x1="${left}" x2="${w - right}" y1="${py(t).toFixed(1)}" y2="${py(t).toFixed(1)}"/>`).join("")}</g>${xTicks.map((t) => `<line x1="${px(t).toFixed(1)}" x2="${px(t).toFixed(1)}" y1="${top}" y2="${h - bottom}" stroke="#c9ced8"/>`).join("")}<rect x="${left}" y="${top}" width="${w - left - right}" height="${h - top - bottom}" fill="none" stroke="${AXIS}"/>` : ""}
${yTicks.map((t) => `<line x1="${left}" x2="${w - right}" y1="${py(t).toFixed(1)}" y2="${py(t).toFixed(1)}" stroke="${paper ? "#c9ced8" : GRID}"/>${text(left - 6, py(t) + 4, showNumber(t), "end")}`).join("")}
${xTicks.filter((t) => !p.xWhole || Number.isInteger(t)).map((t) => text(px(t), h - bottom + 17, showNumber(t), "middle")).join("")}
<line x1="${left}" x2="${w - right}" y1="${h - bottom}" y2="${h - bottom}" stroke="${AXIS}"/>
<g clip-path="url(#${clip})" fill="none" stroke-linejoin="round">
${p.window ? `<rect x="${Math.min(px(p.window[0]), px(p.window[1])).toFixed(1)}" y="${top}" width="${Math.abs(px(p.window[1]) - px(p.window[0])).toFixed(1)}" height="${h - top - bottom}" fill="${FIT}" fill-opacity="0.12"/>` : ""}
${(p.sticks ?? []).map(([x, s]) => `<line x1="${px(x).toFixed(1)}" x2="${px(x).toFixed(1)}" y1="${h - bottom}" y2="${(h - bottom - 22 * s).toFixed(1)}" stroke="${FIT}"/>`).join("")}
${(p.layers ?? []).map((l) => `<path d="${path(p.x, l.y)}" ${TONES[l.tone]}/>`).join("")}
${p.mode === "line" ? `<path d="${path(p.x, p.y)}" stroke="${DATA}" stroke-width="1.6"/>` : ""}
${p.fit ? `<path d="${path(p.fit.map((f) => f[0]), p.fit.map((f) => f[1]))}" stroke="${FIT}" stroke-width="1.6"/>` : ""}
</g>
${p.mode === "points" ? p.x.map((x, i) => (p.y[i] === null ? "" : `<circle cx="${px(x).toFixed(1)}" cy="${py(p.y[i]).toFixed(1)}" r="3.5" fill="${DATA}"/>`)).join("") : ""}
${text(w - right, h - 8, rich(p.xLabel), "end")}
</svg>`;
}
