import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, AlertTriangle, ArrowLeftRight, CircleDot, ClipboardCheck, Magnet, RefreshCw, Repeat, Save } from "lucide-react";
import RevealScore from "./RevealScore";
import { evaluateRow, type ScoreRow } from "../utils/score";
import { gaussian, makeRng } from "../utils/rng";
import { linearFit } from "../utils/stats";
import { addAnalysis, addReadings, getRunBook, setExcluded, startRun, submitRun, useRunBook, type LabRun } from "../utils/runStore";
import {
  COMPLIANCE_V,
  HALL_MATERIALS,
  HALL_PRESETS,
  T_MAX,
  T_MIN,
  UNKNOWN_MATERIALS,
  majorityMobility,
  measure,
  polaritySets,
  unknownSample,
  type HallSample,
  type PresetKey,
  type SignedReading,
} from "../utils/hall";

const LAB = "hall-effect";
const PRESET_KEYS = Object.keys(HALL_PRESETS) as PresetKey[];
const CARD = "bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 md:p-5";
const FIELD =
  "w-full bg-[var(--bg-surface-2)] border border-[var(--border)] rounded-lg px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-muted)]";
const SECONDARY =
  "flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] disabled:opacity-50 disabled:hover:text-[var(--text-secondary)] disabled:cursor-not-allowed transition-colors";
const PRIMARY =
  "flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--text-on-accent)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition";

type Mode = "explore" | "unknown";
type PlotKind = "field" | "gap" | "sign";

interface Session {
  mode: Mode;
  preset: PresetKey;
  seed: number;
  runId: string | null;
}

interface Answers {
  material: string;
  type: string;
  N: string;
  NErr: string;
  mu: string;
  muErr: string;
  Eg: string;
  EgErr: string;
}

const BLANK: Answers = { material: "", type: "", N: "", NErr: "", mu: "", muErr: "", Eg: "", EgErr: "" };

const signed = (v: number, digits: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(digits)}`;
const sci = (v: number) => v.toExponential(3);

function parseNumber(raw: string): number | null {
  const n = Number(raw.trim());
  return raw.trim() !== "" && Number.isFinite(n) ? n : null;
}

/** Pick up an unfinished run, so a page reload does not lose the sample. */
function initialSession(): Session {
  const last = getRunBook(LAB).runs.at(-1);
  if (last && !last.submittedAt) {
    const preset = PRESET_KEYS.find((k) => k === last.config.preset) ?? "n-Ge";
    return { mode: last.mode === "unknown" ? "unknown" : "explore", preset, seed: Number(last.config.seed) || 0, runId: last.id };
  }
  return { mode: "explore", preset: "n-Ge", seed: 0, runId: null };
}

export default function HallEffectLab() {
  const book = useRunBook(LAB);
  const [session, setSession] = useState<Session>(initialSession);
  const [T, setT] = useState(300);
  const [current, setCurrent] = useState(1);
  const [field, setField] = useState(0.2);
  const [iSign, setISign] = useState<1 | -1>(1);
  const [bSign, setBSign] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Answers>(BLANK);

  const rng = useRef(makeRng(Date.now() % 1e9));
  const [noise, setNoise] = useState<[number, number]>(() => {
    const first = makeRng((Date.now() + 1) % 1e9);
    return [gaussian(first), gaussian(first)];
  });
  const draw = (): [number, number] => [gaussian(rng.current), gaussian(rng.current)];
  useEffect(() => {
    const timer = setInterval(() => setNoise([gaussian(rng.current), gaussian(rng.current)]), 800);
    return () => clearInterval(timer);
  }, []);

  const sample: HallSample = useMemo(
    () => (session.mode === "explore" ? HALL_PRESETS[session.preset] : unknownSample(makeRng(session.seed), gaussian)),
    [session.mode, session.preset, session.seed],
  );
  const sampleName = session.mode === "explore" ? `${session.preset} (known sample)` : `Unknown sample ${session.seed}`;

  const run: LabRun | undefined = book.runs.find((r) => r.id === session.runId);
  const locked = Boolean(run?.submittedAt);
  const live = measure(sample, { T, currentMa: iSign * current, fieldT: bSign * field }, noise);

  const sets = useMemo(
    () => polaritySets((run?.readings ?? []).filter((r) => !r.excluded).map((r) => r.values as unknown as SignedReading)),
    [run?.readings],
  );

  function record(readings: Array<Record<string, number>>) {
    let id = run?.id;
    if (!id) {
      id = startRun(LAB, {
        label: sampleName,
        mode: session.mode,
        config: { preset: session.preset, seed: session.seed },
        conditions: [
          { label: "Sample", value: sampleName },
          { label: "Thickness t", value: `${sample.tMm.toFixed(2)} mm ± 1%` },
          { label: "Width w", value: `${sample.wMm.toFixed(1)} mm` },
          { label: "Voltage probe spacing L", value: `${sample.Lmm.toFixed(1)} mm` },
          { label: "Field calibration", value: "± 1%" },
        ],
      });
      setSession((s) => ({ ...s, runId: id ?? null }));
    }
    addReadings(LAB, id, readings);
  }

  function recordOne() {
    record([{ T, I: iSign * current, B: bSign * field, VH: live.vhMv, VL: live.vlMv }]);
    setNoise(draw()); // a repeat reading must be independent of this one
  }

  const recordSet = () =>
    record(
      ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([si, sb]) => {
        const m = measure(sample, { T, currentMa: si * current, fieldT: sb * field }, draw());
        return { T, I: si * current, B: sb * field, VH: m.vhMv, VL: m.vlMv };
      }),
    );

  function openSample(next: Pick<Session, "mode" | "preset" | "seed">) {
    setSession({ ...next, runId: null });
    setAnswers(BLANK);
  }
  /** Go back to an unfinished unknown sample if there is one, otherwise start a new one. */
  function openUnknown() {
    const open = book.runs.findLast((r) => r.mode === "unknown" && !r.submittedAt);
    if (!open) return newUnknown();
    setSession({ mode: "unknown", preset: session.preset, seed: Number(open.config.seed) || 0, runId: open.id });
    setAnswers(BLANK);
  }
  const newUnknown = () => openSample({ mode: "unknown", preset: session.preset, seed: 1 + Math.floor(Math.random() * 99999) });

  const scoreRows: ScoreRow[] = [
    { label: "Material", unit: "", truth: HALL_MATERIALS[sample.material].label, student: answers.material || null },
    { label: "Doping type", unit: "", truth: `${sample.type}-type`, student: answers.type || null },
    { label: "Doping N", unit: "m⁻³", truth: sample.N, student: parseNumber(answers.N), studentErr: parseNumber(answers.NErr), tolerancePct: 5 },
    { label: "Mobility at 80 K", unit: "m²/V·s", truth: majorityMobility(sample, 80), student: parseNumber(answers.mu), studentErr: parseNumber(answers.muErr), tolerancePct: 8 },
    { label: "Band gap", unit: "eV", truth: HALL_MATERIALS[sample.material].Eg, student: parseNumber(answers.Eg), studentErr: parseNumber(answers.EgErr), tolerancePct: 6 },
  ];

  function submit() {
    if (!run) return;
    if (!confirm("Submit your answers? Your readings will be locked and the true values shown.")) return;
    const rows = scoreRows.map(evaluateRow);
    submitRun(LAB, run.id, { rows, points: rows.reduce((a, r) => a + r.points, 0), max: rows.reduce((a, r) => a + r.maxPoints, 0) });
  }

  const blocked = live.overCompliance
    ? `The sample needs more than ${COMPLIANCE_V} V at this current. Reduce I.`
    : locked
      ? "This run is submitted. Start a new sample to keep measuring."
      : null;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-6xl mx-auto p-4 md:p-8">
        <header className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Hall effect in a semiconductor</h1>
            <p className="text-sm text-[var(--text-tertiary)] mt-1 max-w-2xl">
              Find the doping, mobility and band gap of a sample from its Hall voltage and resistance between {T_MIN} and {T_MAX}&nbsp;K.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Mode"
              options={[["explore", "Known sample"], ["unknown", "Unknown sample"]]}
              value={session.mode}
              onChange={(mode) => {
                if (mode === session.mode) return;
                if (mode === "unknown") openUnknown();
                else openSample({ mode, preset: session.preset, seed: 0 });
              }}
            />
            {session.mode === "explore" ? (
              <select aria-label="Known sample" className={`${FIELD} w-auto`} value={session.preset} onChange={(e) => openSample({ mode: "explore", preset: e.target.value as PresetKey, seed: 0 })}>
                {PRESET_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            ) : (
              <button className={SECONDARY} onClick={newUnknown}><RefreshCw size={13} /> New unknown</button>
            )}
          </div>
        </header>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
          <div className="space-y-5 min-w-0">
            <section className={CARD}>
              <SectionTitle icon={<Magnet size={16} />} title="Bench" note={sampleName} />
              <div className="grid md:grid-cols-[minmax(0,1fr)_230px] gap-4">
                <Schematic iSign={iSign} bSign={bSign} field={field} />
                <div className="space-y-2">
                  <Meter label="Hall voltage V_H" value={live.overCompliance ? "OVERLOAD" : signed(live.vhMv, 4)} testId="meter-vh" />
                  <Meter label="Longitudinal voltage V_L" value={live.overCompliance ? "OVERLOAD" : signed(live.vlMv, 4)} testId="meter-vl" />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 mt-4">
                <Slider label="Stage temperature" unit="K" min={T_MIN} max={T_MAX} step={5} value={T} digits={0} onChange={setT} />
                <Slider label="Current" unit="mA" min={0.1} max={10} step={0.1} value={current} digits={1} onChange={setCurrent} />
                <Slider label="Magnetic field" unit="T" min={0} max={0.5} step={0.01} value={field} digits={2} onChange={setField} />
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                <button className={SECONDARY} onClick={() => setISign((s) => (s === 1 ? -1 : 1))}><ArrowLeftRight size={13} /> Reverse current ({iSign > 0 ? "+" : "−"})</button>
                <button className={SECONDARY} onClick={() => setBSign((s) => (s === 1 ? -1 : 1))}><Repeat size={13} /> Reverse field ({bSign > 0 ? "+" : "−"})</button>
                <span className="flex-1" />
                <button className={SECONDARY} disabled={Boolean(blocked) || !sets.length || field === 0} onClick={recordSet} title={sets.length ? undefined : "Record one full set by hand first"}>
                  <Save size={13} /> Record all 4 polarities
                </button>
                <button className={PRIMARY} disabled={Boolean(blocked)} onClick={recordOne}><CircleDot size={13} /> Record reading</button>
              </div>
              {blocked ? (
                <p role="status" className="mt-3 flex items-center gap-2 text-xs text-[var(--warn)]"><AlertTriangle size={14} /> {blocked}</p>
              ) : !sets.length ? (
                <p className="mt-3 text-xs text-[var(--text-tertiary)]">
                  Record the same T, I and B with all four combinations of current and field direction. After your first full set, one button can do all four.
                </p>
              ) : null}
            </section>

            <ReadingsCard run={run} />
            <AnalysisCard sets={sets} run={run} sample={sample} />
          </div>

          <aside className="space-y-5">
            <section className={CARD}>
              <h2 className="text-sm font-semibold mb-3">Sample details</h2>
              <Facts items={[["Thickness t", `${sample.tMm.toFixed(2)} mm ± 1%`], ["Width w", `${sample.wMm.toFixed(1)} mm`], ["Probe spacing L", `${sample.Lmm.toFixed(1)} mm`], ["Field calibration", "± 1%"]]} />
            </section>

            {session.mode === "explore" ? (
              <section className={CARD}>
                <h2 className="text-sm font-semibold mb-3">True values</h2>
                <Facts
                  items={[
                    ["Material", HALL_MATERIALS[sample.material].label],
                    ["Doping", `${sample.type}-type, ${sci(sample.N)} m⁻³`],
                    ["Mobility at 80 K", `${majorityMobility(sample, 80).toPrecision(3)} m²/V·s`],
                    ["Band gap", `${HALL_MATERIALS[sample.material].Eg} eV`],
                    ["Probe misalignment", `${(sample.misFrac * 100).toFixed(0)}% of V_L`],
                    ["Thermal offset in V_H", `${sample.thermalHallMv} mV`],
                    ["Heating by the current", `${live.heatingK.toFixed(2)} K`],
                  ]}
                />
                <p className="text-xs text-[var(--text-tertiary)] mt-3">Practise here, then switch to an unknown sample, where these are hidden.</p>
              </section>
            ) : locked ? (
              <section className={CARD}>
                <h2 className="text-sm font-semibold">Submitted</h2>
                <p className="text-xs text-[var(--text-tertiary)] mt-1">Your score is below and in the Record Book.</p>
              </section>
            ) : (
              <AnswerForm answers={answers} onChange={setAnswers} canSubmit={sets.length > 0} onSubmit={submit} />
            )}
          </aside>
        </div>

        {locked && session.mode === "unknown" && (
          <div className="mt-5" data-testid="score">
            <SubmittedScore run={run} rows={scoreRows} onReset={newUnknown} />
          </div>
        )}
      </div>
    </div>
  );
}

function SubmittedScore({ run, rows, onReset }: { run: LabRun | undefined; rows: ScoreRow[]; onReset: () => void }) {
  if (!run?.score) return null;
  return <RevealScore rows={rows} onReset={onReset} />;
}

function SectionTitle({ icon, title, note }: { icon: ReactNode; title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><span className="text-[var(--accent)]">{icon}</span>{title}</h2>
      {note && <span className="text-xs text-[var(--text-tertiary)]">{note}</span>}
    </div>
  );
}

function Facts({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="text-xs">
      {items.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3 py-1.5 border-b border-[var(--border-soft)] last:border-0">
          <dt className="text-[var(--text-tertiary)]">{k}</dt>
          <dd className="text-right tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Segmented<K extends string>({ label, options, value, onChange }: { label: string; options: Array<[K, string]>; value: K; onChange: (key: K) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border)] p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${value === key ? "bg-[var(--accent)] text-[var(--text-on-accent)]" : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Meter({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2.5">
      <div className="text-xs text-[var(--text-tertiary)]">{label}</div>
      <div className="mt-0.5 flex items-baseline justify-between gap-2">
        <span data-testid={testId} className="text-xl font-semibold tabular-nums">{value}</span>
        <span className="text-xs text-[var(--text-tertiary)]">mV</span>
      </div>
    </div>
  );
}

function Slider({ label, unit, min, max, step, value, digits, onChange }: { label: string; unit: string; min: number; max: number; step: number; value: number; digits: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between mb-1.5">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="tabular-nums font-medium">{value.toFixed(digits)} {unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
    </label>
  );
}

function Schematic({ iSign, bSign, field }: { iSign: 1 | -1; bSign: 1 | -1; field: number }) {
  const marks = [70, 130, 190, 250, 310];
  return (
    <svg viewBox="0 0 380 170" role="img" aria-label={`Sample with current ${iSign > 0 ? "left to right" : "right to left"} and field ${field === 0 ? "off" : bSign > 0 ? "out of the page" : "into the page"}`} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)]">
      <defs>
        <marker id="hall-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="var(--accent)" /></marker>
      </defs>
      <rect x="50" y="52" width="280" height="64" rx="3" fill="var(--bg-surface-2)" stroke="var(--text-tertiary)" />
      {field > 0 && marks.map((x) => (
        <g key={x} stroke="var(--text-tertiary)" fill="none" opacity={0.35 + field}>
          <circle cx={x} cy="84" r="7" />
          {bSign > 0 ? <circle cx={x} cy="84" r="1.8" fill="var(--text-tertiary)" /> : <path d={`M${x - 4.5} 79.5 l9 9 m0 -9 l-9 9`} />}
        </g>
      ))}
      <path d={iSign > 0 ? "M14 84 H48" : "M48 84 H14"} stroke="var(--accent)" strokeWidth="2.5" markerEnd="url(#hall-arrow)" />
      <path d={iSign > 0 ? "M332 84 H366" : "M366 84 H332"} stroke="var(--accent)" strokeWidth="2.5" markerEnd="url(#hall-arrow)" />
      <g stroke="var(--text-secondary)" strokeWidth="1.5" fill="none">
        <path d="M186 52 V26 M194 116 V144" />
        <path d="M100 116 V144 M280 116 V144" />
      </g>
      <g fill="var(--text-secondary)" fontSize="11">
        <text x="20" y="72" fill="var(--accent)">I</text>
        <text x="186" y="19" textAnchor="middle">V_H −</text>
        <text x="194" y="158" textAnchor="middle">V_H +</text>
        <text x="100" y="158" textAnchor="middle">V_L +</text>
        <text x="280" y="158" textAnchor="middle">V_L −</text>
        <text x="330" y="44" textAnchor="end">{field === 0 ? "B off" : bSign > 0 ? "B out of page" : "B into page"}</text>
      </g>
    </svg>
  );
}

function ReadingsCard({ run }: { run: LabRun | undefined }) {
  const readings = run?.readings ?? [];
  return (
    <section className={CARD}>
      <SectionTitle icon={<ClipboardCheck size={16} />} title="Recorded readings" note={readings.length ? `${readings.length} saved in the Record Book` : undefined} />
      {!run || !readings.length ? (
        <p className="text-xs text-[var(--text-tertiary)]">Nothing recorded yet. Each reading you record is also written to your Record Book.</p>
      ) : (
        <div className="overflow-auto max-h-56">
          <table className="w-full text-xs tabular-nums" data-testid="sim-readings">
            <thead>
              <tr className="text-right text-[var(--text-tertiary)] border-b border-[var(--border)]">
                {["#", "T (K)", "I (mA)", "B (T)", "V_H (mV)", "V_L (mV)", ""].map((h, i) => <th key={i} className="py-1.5 pr-3 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {[...readings].reverse().map((r) => ({ ...r, values: r.values as unknown as SignedReading })).map((r) => (
                <tr key={r.id} className={`text-right border-b border-[var(--border-soft)] ${r.excluded ? "line-through text-[var(--text-muted)]" : ""}`}>
                  <td className="py-1.5 pr-3">{r.id}</td>
                  <td className="py-1.5 pr-3">{r.values.T}</td>
                  <td className="py-1.5 pr-3">{signed(r.values.I, 1)}</td>
                  <td className="py-1.5 pr-3">{signed(r.values.B, 2)}</td>
                  <td className="py-1.5 pr-3">{signed(r.values.VH, 4)}</td>
                  <td className="py-1.5 pr-3">{signed(r.values.VL, 4)}</td>
                  <td className="py-1.5">
                    <button disabled={Boolean(run.submittedAt)} onClick={() => setExcluded(LAB, run.id, r.id, !r.excluded)} className="text-[var(--accent)] disabled:text-[var(--text-muted)]">
                      {r.excluded ? "Use again" : "Exclude"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

interface PlotPoint {
  x: number;
  y: number;
}

const PLOTS: Record<PlotKind, { tab: string; x: string; y: string; hint: string; slopeUnit: string }> = {
  field: {
    tab: "Hall voltage vs I·B",
    x: "I·B (mA·T)",
    y: "V_H (mV)",
    hint: "At one temperature, change the field or the current. The slope is R_H / t.",
    slopeUnit: "V/(A·T)",
  },
  gap: {
    tab: "Resistance vs 1/T",
    x: "1000 / T (1/K)",
    y: "ln(V_L / I in Ω)",
    hint: "Choose the temperature range where conduction is intrinsic. There the slope equals E_g / (2000 k).",
    slopeUnit: "K (per 1000/T)",
  },
  sign: {
    tab: "Hall signal vs T",
    x: "T (K)",
    y: "V_H / (I·B) (V/(A·T))",
    hint: "A flat region means a fixed carrier density. Look for where it ends, and for a change of sign.",
    slopeUnit: "",
  },
};

function AnalysisCard({ sets, run, sample }: { sets: ReturnType<typeof polaritySets>; run: LabRun | undefined; sample: HallSample }) {
  const [plot, setPlot] = useState<PlotKind>("field");
  const [fitT, setFitT] = useState<number | null>(null);
  const [fromT, setFromT] = useState(400);
  const [savedFor, setSavedFor] = useState("");

  const temps = [...new Set(sets.map((s) => s.T))];
  const activeT = fitT !== null && temps.includes(fitT) ? fitT : temps[0];

  const points: PlotPoint[] = sets
    .filter((s) => plot !== "field" || s.T === activeT)
    .map((s) =>
      plot === "field" ? { x: s.I * s.B, y: s.vh } : plot === "gap" ? { x: 1000 / s.T, y: Math.log(Math.abs(s.vl / s.I)) } : { x: s.T, y: s.vh / (s.I * s.B) },
    )
    .sort((a, b) => a.x - b.x);
  const fitPoints = plot === "gap" ? points.filter((p) => p.x <= 1000 / fromT + 1e-9) : points;
  const distinct = new Set(fitPoints.map((p) => p.x.toFixed(6))).size;
  const fit = plot === "sign" || distinct < 3 ? null : linearFit(fitPoints);
  const line = fit ? [fitPoints[0], fitPoints[fitPoints.length - 1]].map((p) => ({ x: p.x, y: fit.slope * p.x + fit.intercept })) : [];
  const signature = fit ? `${run?.id}|${plot}|${fit.slope}|${fitPoints.length}` : "";
  const spec = PLOTS[plot];
  const xs = points.map((p) => p.x);
  const pad = Math.max((Math.max(...xs) - Math.min(...xs)) * 0.06, Math.max(...xs) * 0.02);
  const xDomain: [number, number] = points.length ? [Math.min(...xs) - pad, Math.max(...xs) + pad] : [0, 1];

  function saveFit() {
    if (!fit || !run) return;
    const range = plot === "field" ? `T = ${activeT} K` : `T from ${fromT} K upwards`;
    addAnalysis(LAB, run.id, `${spec.tab} (${range})`, [
      { label: "Slope", value: `${fit.slope.toPrecision(5)} ± ${fit.slopeErr.toPrecision(2)} ${spec.slopeUnit}` },
      { label: "Intercept", value: `${fit.intercept.toPrecision(4)} ± ${fit.interceptErr.toPrecision(2)}` },
      { label: "Points", value: String(fitPoints.length) },
      { label: "R²", value: fit.r2.toFixed(5) },
    ]);
    setSavedFor(signature);
  }

  return (
    <section className={CARD}>
      <SectionTitle icon={<Activity size={16} />} title="Analysis" note={`${sets.length} complete ${sets.length === 1 ? "set" : "sets"}`} />
      {!sets.length ? (
        <p className="text-xs text-[var(--text-tertiary)]">
          A set is complete when all four polarities are recorded. The offsets then cancel: V_H = [V(+I,+B) − V(+I,−B) − V(−I,+B) + V(−I,−B)] / 4.
        </p>
      ) : (
        <>
          <div className="overflow-auto max-h-48 mb-4">
            <table className="w-full text-xs tabular-nums" data-testid="sets">
              <thead>
                <tr className="text-right text-[var(--text-tertiary)] border-b border-[var(--border)]">
                  {["T (K)", "I (mA)", "B (T)", "V_H, offsets removed (mV)", "V_L, offset removed (mV)"].map((h) => <th key={h} className="py-1.5 pr-3 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {sets.map((s) => (
                  <tr key={s.key} className="text-right border-b border-[var(--border-soft)]">
                    <td className="py-1.5 pr-3">{s.T}</td>
                    <td className="py-1.5 pr-3">{s.I.toFixed(1)}</td>
                    <td className="py-1.5 pr-3">{s.B.toFixed(2)}</td>
                    <td className="py-1.5 pr-3">{signed(s.vh, 4)}</td>
                    <td className="py-1.5 pr-3">{signed(s.vl, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <Segmented label="Plot" options={(Object.keys(PLOTS) as PlotKind[]).map((k): [PlotKind, string] => [k, PLOTS[k].tab])} value={plot} onChange={setPlot} />
            {plot === "field" && (
              <label className="flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
                Temperature
                <select className={`${FIELD} w-auto py-1 text-xs`} value={activeT} onChange={(e) => setFitT(Number(e.target.value))}>
                  {temps.map((t) => <option key={t} value={t}>{t} K</option>)}
                </select>
              </label>
            )}
            {plot === "gap" && (
              <label className="flex items-center gap-2 text-xs text-[var(--text-tertiary)] whitespace-nowrap">
                Fit from
                <input type="number" min={T_MIN} max={T_MAX} step={5} value={fromT} onChange={(e) => setFromT(Math.max(T_MIN, Number(e.target.value) || T_MIN))} className={`${FIELD} w-20 py-1 text-xs`} />
                K upwards
              </label>
            )}
          </div>
          <p className="text-xs text-[var(--text-tertiary)] mb-2">{spec.hint}</p>

          <ResponsiveContainer width="100%" height={270}>
            <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 12 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis type="number" dataKey="x" domain={xDomain} tickCount={6} stroke="var(--text-muted)" tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} tickFormatter={(v: number) => String(+v.toPrecision(3))} label={{ value: spec.x, position: "insideBottom", offset: -14, fill: "var(--text-tertiary)", fontSize: 12 }} />
              <YAxis type="number" dataKey="y" domain={["auto", "auto"]} width={64} stroke="var(--text-muted)" tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} tickFormatter={(v: number) => String(+v.toPrecision(3))} label={{ value: spec.y, angle: -90, position: "insideLeft", dy: 50, fill: "var(--text-tertiary)", fontSize: 12 }} />
              <Tooltip contentStyle={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={(v) => Number(v).toPrecision(5)} />
              <Scatter data={points} fill="var(--accent)" isAnimationActive={false} />
              {line.length > 0 && <Scatter data={line} line={{ stroke: "var(--warn)", strokeWidth: 2 }} shape={() => <g />} isAnimationActive={false} />}
            </ScatterChart>
          </ResponsiveContainer>

          {plot !== "sign" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2.5">
              {fit ? (
                <span className="text-xs tabular-nums" data-testid="fit">
                  Slope <strong>{fit.slope.toPrecision(5)} ± {fit.slopeErr.toPrecision(2)}</strong> {spec.slopeUnit}, R² = {fit.r2.toFixed(4)}, {fitPoints.length} points
                </span>
              ) : (
                <span className="text-xs text-[var(--text-tertiary)]">A fit needs at least three different {plot === "field" ? "values of I·B at this temperature" : "temperatures in the range"}.</span>
              )}
              <button className={SECONDARY} disabled={!fit || Boolean(run?.submittedAt) || savedFor === signature} onClick={saveFit}>
                <Save size={13} /> {fit && savedFor === signature ? "Saved to record" : "Save fit to record"}
              </button>
            </div>
          )}
          <p className="mt-3 text-xs text-[var(--text-tertiary)]">
            Work out the results yourself: R_H = slope × t, N = 1/(e|R_H|), ρ = (V_L / I) × (w t / L), μ = |R_H| / ρ. Here t = {sample.tMm.toFixed(2)} mm.
          </p>
        </>
      )}
    </section>
  );
}

function AnswerForm({ answers, onChange, canSubmit, onSubmit }: { answers: Answers; onChange: (a: Answers) => void; canSubmit: boolean; onSubmit: () => void }) {
  const set = (key: keyof Answers, value: string) => onChange({ ...answers, [key]: value });
  const numeric: Array<[keyof Answers, keyof Answers, string, string]> = [
    ["N", "NErr", "Doping N (m⁻³)", "e.g. 4.2e20"],
    ["mu", "muErr", "Mobility at 80 K (m²/V·s)", "e.g. 1.8"],
    ["Eg", "EgErr", "Band gap (eV)", "e.g. 0.5"],
  ];
  return (
    <section className={CARD}>
      <h2 className="text-sm font-semibold mb-3">Your answers</h2>
      <div className="space-y-3 text-xs text-[var(--text-tertiary)]">
        <label className="block">
          <span className="block mb-1">Material</span>
          <select className={FIELD} value={answers.material} onChange={(e) => set("material", e.target.value)}>
            <option value="">Choose</option>
            {UNKNOWN_MATERIALS.map((m) => <option key={m} value={HALL_MATERIALS[m].label}>{HALL_MATERIALS[m].label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block mb-1">Doping type</span>
          <select className={FIELD} value={answers.type} onChange={(e) => set("type", e.target.value)}>
            <option value="">Choose</option>
            <option value="n-type">n-type</option>
            <option value="p-type">p-type</option>
          </select>
        </label>
        {numeric.map(([key, errKey, label, hint]) => (
          <div key={key}>
            <span className="block mb-1">{label}</span>
            <div className="flex items-center gap-2">
              <input aria-label={label} inputMode="decimal" className={FIELD} placeholder={hint} value={answers[key]} onChange={(e) => set(key, e.target.value)} />
              <span aria-hidden="true">±</span>
              <input aria-label={`${label} uncertainty`} inputMode="decimal" className={`${FIELD} max-w-24`} value={answers[errKey]} onChange={(e) => set(errKey, e.target.value)} />
            </div>
          </div>
        ))}
        <p>The ± is marked too: it must cover the true value without being needlessly large.</p>
        <button className={`${PRIMARY} w-full`} disabled={!canSubmit} onClick={onSubmit}>Submit and show true values</button>
        {!canSubmit && <p>Record at least one full set of readings first.</p>}
      </div>
    </section>
  );
}
