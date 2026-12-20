import { useRef, type MouseEvent } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PlotView } from "./types";
import { Rich } from "./parts";

/** Round tick values (1, 2 or 5 times a power of ten) covering a range. */
function ticksFor(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k += 1) out.push(Number((k * step).toPrecision(12)));
  return out;
}

const AXIS = { stroke: "var(--plot-axis)", tickLine: false, tick: { fill: "var(--text-tertiary)", fontSize: 12 } } as const;
const TONES = {
  fit: { stroke: "var(--plot-fit)", width: 2, opacity: 1 },
  soft: { stroke: "var(--plot-data)", width: 1.5, opacity: 0.5 },
  faint: { stroke: "var(--plot-axis)", width: 1, opacity: 1 },
  under: { stroke: "var(--plot-fit)", width: 7, opacity: 0.35 },
} as const;
const show = (v: number) => (Math.abs(v) >= 10000 ? Math.round(v).toLocaleString("en") : String(Number(v.toPrecision(5)))).replace("-", "−");

interface TipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown }>;
  label?: unknown;
}

export default function Plot({ plot }: { plot: PlotView }) {
  const box = useRef<HTMLDivElement>(null);
  const xs = plot.points.map((p) => p.x);
  const pad = (lo: number, hi: number, part: number): [number, number] => {
    const gap = (hi - lo || Math.abs(hi) || 1) * part;
    return [lo - gap, hi + gap];
  };
  const xRange = plot.xRange ?? pad(Math.min(...xs), Math.max(...xs), 0.05);
  const inView = [plot.points.map((p) => p.y), ...(plot.layers ?? []).map((l) => l.values)].flatMap((ys) => ys.filter((y, i): y is number => y !== null && xs[i] >= xRange[0] && xs[i] <= xRange[1]));
  const yRange = plot.yRange ?? (inView.length ? pad(Math.min(...inView), Math.max(...inView), 0.08) : [0, 1]);
  const names = plot.names ?? { data: "Data", fit: "Fit" };
  const { fit } = plot;
  const onLine = (x: number) => (fit ? fit.at(x) : null);
  const layers = plot.layers ?? [];
  const visible = plot.points
    .map((p, i) => ({ ...p, ...Object.fromEntries(layers.map((l, k) => [`layer${k}`, l.values[i] ?? null])) }))
    .filter((p) => p.x >= xRange[0] && p.x <= xRange[1]);
  const data: Array<{ x: number; y: number | null; fit: number | null }> = visible.map((p) => ({ ...p, fit: fit && p.x >= fit.from - 1e-9 && p.x <= fit.to + 1e-9 ? onLine(p.x) : null }));
  if (fit && plot.mode === "points") {
    // Run the line a little past its points, or closely spaced points would hide it
    const past = (xRange[1] - xRange[0]) * 0.035;
    for (const x of [fit.from - past, fit.to + past]) data.push({ x, y: null, fit: onLine(x) });
    data.sort((a, b) => a.x - b.x);
  }

  function pick(event: MouseEvent) {
    const grid = box.current?.querySelector(".recharts-cartesian-grid")?.getBoundingClientRect();
    if (!plot.onPick || !grid?.width || event.clientX < grid.left || event.clientX > grid.right) return;
    const across = (event.clientX - grid.left) / grid.width;
    plot.onPick(xRange[0] + (plot.xReversed ? 1 - across : across) * (xRange[1] - xRange[0]));
  }

  const tip = ({ active, payload, label }: TipProps) =>
    active && payload?.length ? (
      <div className="fw-tip">
        {payload.filter((p) => p.value != null && !String(p.dataKey).startsWith("layer")).map((p) => (
          <div key={String(p.dataKey)}><i className={p.dataKey === "fit" ? "fw-key-fit" : "fw-key-data"} /><strong>{show(Number(p.value))}</strong> {p.dataKey === "fit" ? names.fit.toLowerCase() : ""}</div>
        ))}
        <span><Rich text={plot.xLabel} />: {show(Number(label))}</span>
      </div>
    ) : null;

  return (
    <figure className="fw-plot" aria-label={plot.description}>
      <figcaption>
        <span><Rich text={plot.yLabel} /></span>
        {!fit && layers.some((l) => l.name) && (
          <span className="fw-legend">
            <i className="fw-key-line" /> {names.data}
            {layers.filter((l) => l.name).map((l) => <span key={l.name}> <i className={l.tone === "under" ? "fw-key-under" : "fw-key-fit"} /> {l.name}</span>)}
          </span>
        )}
        {fit && <span className="fw-legend"><i className="fw-key-data" /> {names.data} <i className="fw-key-fit" /> {names.fit}</span>}
      </figcaption>
      <div ref={box} className={plot.onPick ? "fw-pickable" : undefined} onClick={pick}>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--plot-grid)" vertical={false} />
            <XAxis dataKey="x" type="number" domain={xRange} reversed={plot.xReversed} allowDataOverflow ticks={ticksFor(xRange[0], xRange[1], 7).filter((t) => !plot.xWhole || Number.isInteger(t))} tickFormatter={show} {...AXIS} />
            <YAxis type="number" domain={yRange} allowDataOverflow ticks={ticksFor(yRange[0], yRange[1], 5)} tickFormatter={show} width={52} {...AXIS} axisLine={false} />
            <Tooltip content={tip} cursor={{ stroke: "var(--plot-axis)" }} isAnimationActive={false} />
            {plot.window && <ReferenceArea x1={plot.window[0]} x2={plot.window[1]} fill="var(--plot-fit)" fillOpacity={0.12} />}
            {plot.marks?.map((x) => <ReferenceLine key={x} x={x} stroke="var(--plot-fit)" strokeWidth={1.5} />)}
            {layers.map((l, k) => (
              <Line key={k} dataKey={`layer${k}`} stroke={TONES[l.tone].stroke} strokeWidth={TONES[l.tone].width} strokeOpacity={TONES[l.tone].opacity} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />
            ))}
            <Line
              dataKey="y"
              stroke={plot.mode === "line" ? "var(--plot-data)" : "none"}
              strokeWidth={2}
              dot={plot.mode === "line" ? false : { r: 5, fill: "var(--plot-data)", stroke: "var(--plot-surface)", strokeWidth: 2 }}
              activeDot={{ r: 6, fill: "var(--plot-data)", stroke: "var(--plot-surface)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line dataKey="fit" stroke="var(--plot-fit)" strokeWidth={2} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {plot.sticks && (
        <div className="fw-sticks">
          <svg viewBox="0 0 1000 30" preserveAspectRatio="none" role="img" aria-label={plot.sticks.label}>
            {plot.sticks.items.map((s) => {
              const x = ((s.x - xRange[0]) / (xRange[1] - xRange[0])) * 1000;
              return <line key={s.name} x1={x} x2={x} y1={30} y2={30 - 28 * s.height}><title>{s.name}</title></line>;
            })}
          </svg>
          <span>{plot.sticks.label}</span>
        </div>
      )}
      <div className="fw-x-label"><Rich text={plot.xLabel} /></div>
    </figure>
  );
}
