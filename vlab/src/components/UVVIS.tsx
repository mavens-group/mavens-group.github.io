import { useMemo, useRef, useState, type MouseEvent } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, RefreshCw, Save, ScanLine, SunMedium } from "lucide-react";
import RevealScore from "./RevealScore";
import { AnswerForm, Facts, SectionTitle, Segmented, Slider, type AnswerField } from "./labUi";
import { CARD, FIELD, PRIMARY, SECONDARY, parseNumber } from "../utils/ui";
import { evaluateRow, type ScoreRow } from "../utils/score";
import { gaussian, makeRng } from "../utils/rng";
import { linearFit } from "../utils/stats";
import { addAnalysis, addReadings, getRunBook, setExcluded, startRun, submitRun, useRunBook, type LabRun } from "../utils/runStore";
import {
  FILMS,
  K0,
  LAMBDA_MAX,
  LAMBDA_MIN,
  UV_PRESETS,
  correct,
  crossing,
  scan,
  taucPoints,
  trueGap,
  unknownUvSample,
  type PresetKey,
  type ScanSettings,
  type Specimen,
  type UvSample,
} from "../utils/uvvis";

const LAB = "uvvis";
const PRESET_KEYS = Object.keys(UV_PRESETS) as PresetKey[];
const SPECIMENS: Array<[Specimen, string]> = [["blank", "Blank substrate"], ["thin", FILMS.thin.label], ["medium", FILMS.medium.label], ["thick", FILMS.thick.label]];
const specimenLabel = (s: Specimen) => SPECIMENS.find(([key]) => key === s)?.[1] ?? s;
const BLANK_LABEL = specimenLabel("blank");
const TAUC_RANGE: [number, number] = [1.6, 4.9];
const ANSWER_FIELDS: AnswerField[] = [
  { key: "type", label: "Transition", options: ["direct", "indirect"] },
  { key: "Eg", label: "Band gap of the film (eV)", hint: "e.g. 3.1" },
  { key: "R", label: "Mean particle radius (nm)", hint: "e.g. 2.4" },
];
const AXIS = { stroke: "var(--text-muted)", tick: { fill: "var(--text-tertiary)", fontSize: 11 } };
const TOOLTIP = { background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };

type Mode = "explore" | "unknown";

interface Session {
  mode: Mode;
  preset: PresetKey;
  R: number;
  seed: number;
  runId: string | null;
}

interface LiveScan {
  settings: ScanSettings;
  data: number[];
  recorded: boolean;
}

const sessionOf = (run: LabRun): Session => ({
  mode: run.mode === "unknown" ? "unknown" : "explore",
  preset: PRESET_KEYS.find((k) => k === run.config.preset) ?? "ZnO",
  R: Number(run.config.R) || 3,
  seed: Number(run.config.seed) || 0,
  runId: run.id,
});

/** Pick up an unfinished run, so a page reload does not lose the sample. */
function initialSession(): Session {
  const last = getRunBook(LAB).runs.at(-1);
  return last && !last.submittedAt ? sessionOf(last) : { mode: "explore", preset: "ZnO", R: 3, seed: 0, runId: null };
}

export default function UVVisLab() {
  const book = useRunBook(LAB);
  const [session, setSession] = useState<Session>(initialSession);
  const [settings, setSettings] = useState<ScanSettings>({ specimen: "blank", slitNm: 1, averages: 4 });
  const [live, setLive] = useState<LiveScan | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const rng = useRef(makeRng(Date.now() % 1e9));

  const sample: UvSample = useMemo(
    () => (session.mode === "explore" ? { ...UV_PRESETS[session.preset], R: session.R } : unknownUvSample(makeRng(session.seed))),
    [session.mode, session.preset, session.R, session.seed],
  );
  const sampleName = session.mode === "explore" ? `${sample.label}, R = ${session.R.toFixed(1)} nm (known sample)` : `Unknown oxide ${session.seed}`;
  const run = book.runs.find((r) => r.id === session.runId);
  const locked = Boolean(run?.submittedAt);

  function openSample(next: Session) {
    setSession(next);
    setLive(null);
    setAnswers({});
  }
  const newUnknown = () => openSample({ ...session, mode: "unknown", seed: 1 + Math.floor(Math.random() * 99999), runId: null });

  /** Go back to an unfinished unknown sample if there is one, otherwise start a new one. */
  function openUnknown() {
    const open = book.runs.findLast((r) => r.mode === "unknown" && !r.submittedAt);
    if (open) openSample(sessionOf(open));
    else newUnknown();
  }

  const startScan = () => setLive({ settings, data: scan(sample, settings, () => gaussian(rng.current)), recorded: false });

  function recordScan() {
    if (!live || live.recorded || locked) return;
    const runId =
      run?.id ??
      startRun(LAB, {
        label: sampleName,
        mode: session.mode,
        config: { preset: session.preset, R: session.R, seed: session.seed },
        conditions: [
          { label: "Sample", value: sampleName },
          { label: "Bulk band gap", value: `${sample.bulkGap.toFixed(2)} eV` },
          { label: "Effective masses", value: `electron ${sample.me}, hole ${sample.mh}` },
          { label: "Range", value: `${LAMBDA_MIN} to ${LAMBDA_MAX} nm, 1 nm steps` },
        ],
      });
    addReadings(
      LAB,
      runId,
      [{ specimen: specimenLabel(live.settings.specimen), slit: live.settings.slitNm, averages: live.settings.averages, max: Math.max(...live.data) }],
      [live.data],
    );
    setSession((s) => ({ ...s, runId }));
    setLive({ ...live, recorded: true });
  }

  const scoreRows: ScoreRow[] = [
    { label: "Transition", unit: "", truth: sample.transition, student: answers.type || null },
    { label: "Band gap", unit: "eV", truth: trueGap(sample), student: parseNumber(answers.Eg), studentErr: parseNumber(answers.EgErr), tolerancePct: 0, toleranceAbs: 0.035 },
    { label: "Mean radius", unit: "nm", truth: sample.R, student: parseNumber(answers.R), studentErr: parseNumber(answers.RErr), tolerancePct: 10 },
  ];

  function submit() {
    if (!run) return;
    if (!confirm("Submit your answers? Your scans will be locked and the true values shown.")) return;
    const rows = scoreRows.map(evaluateRow);
    submitRun(LAB, run.id, { rows, points: rows.reduce((a, r) => a + r.points, 0), max: rows.reduce((a, r) => a + r.maxPoints, 0) });
  }

  const hasFilmScan = (run?.readings ?? []).some((r) => !r.excluded && r.values.specimen !== BLANK_LABEL);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="max-w-6xl mx-auto p-4 md:p-8">
        <header className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">UV-Vis: band gap and particle size</h1>
            <p className="text-sm text-[var(--text-tertiary)] mt-1 max-w-2xl">Scan a nanoparticle film, decide whether its gap is direct or indirect, and find the particle radius from the shift of the gap.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Mode"
              options={[["explore", "Known sample"], ["unknown", "Unknown sample"]]}
              value={session.mode}
              onChange={(mode: Mode) => {
                if (mode === session.mode) return;
                if (mode === "unknown") openUnknown();
                else openSample({ ...session, mode, runId: null });
              }}
            />
            {session.mode === "explore" ? (
              <select aria-label="Known material" className={`${FIELD} w-auto`} value={session.preset} onChange={(e) => openSample({ ...session, preset: e.target.value as PresetKey, runId: null })}>
                {PRESET_KEYS.map((k) => <option key={k} value={k}>{UV_PRESETS[k].label}</option>)}
              </select>
            ) : (
              <button className={SECONDARY} onClick={newUnknown}><RefreshCw size={13} /> New unknown</button>
            )}
          </div>
        </header>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
          <div className="space-y-5 min-w-0">
            <section className={CARD}>
              <SectionTitle icon={<SunMedium size={16} />} title="Spectrophotometer" note={sampleName} />
              <div className="grid sm:grid-cols-3 gap-3 text-xs text-[var(--text-secondary)]">
                <label>
                  <span className="block mb-1">In the beam</span>
                  <select className={FIELD} value={settings.specimen} onChange={(e) => setSettings((s) => ({ ...s, specimen: e.target.value as Specimen }))}>
                    {SPECIMENS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label>
                  <span className="block mb-1">Slit width</span>
                  <select className={FIELD} value={settings.slitNm} onChange={(e) => setSettings((s) => ({ ...s, slitNm: Number(e.target.value) }))}>
                    {[0.5, 1, 2, 5].map((v) => <option key={v} value={v}>{v} nm</option>)}
                  </select>
                </label>
                <label>
                  <span className="block mb-1">Scans to average</span>
                  <select className={FIELD} value={settings.averages} onChange={(e) => setSettings((s) => ({ ...s, averages: Number(e.target.value) }))}>
                    {[1, 4, 16].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-2 mt-4 mb-3">
                <button className={live ? SECONDARY : PRIMARY} onClick={startScan}><ScanLine size={13} /> Scan</button>
                <button className={PRIMARY} disabled={!live || live.recorded || locked} onClick={recordScan}><Save size={13} /> {live?.recorded ? "Scan recorded" : "Record scan"}</button>
              </div>
              {live ? (
                <SpectrumChart data={live.data} title={`${specimenLabel(live.settings.specimen)}, ${live.settings.slitNm} nm slit, ${live.settings.averages} averaged`} />
              ) : (
                <p className="rounded-xl border border-dashed border-[var(--border)] py-12 text-center text-xs text-[var(--text-tertiary)]">Choose what is in the beam and press Scan. Start with the blank substrate.</p>
              )}
              {locked && <p role="status" className="mt-3 text-xs text-[var(--warn)]">This run is submitted. Start a new sample to keep recording.</p>}
            </section>

            <ScansCard run={run} />
            <TaucCard key={session.runId ?? "none"} run={run} sample={sample} />
          </div>

          <aside className="space-y-5">
            <section className={CARD}>
              <h2 className="text-sm font-semibold mb-3">Sample details</h2>
              <Facts items={[["Bulk band gap", `${sample.bulkGap.toFixed(2)} eV`], ["Electron mass", `${sample.me} m₀`], ["Hole mass", `${sample.mh} m₀`], ["Films", "100, 200 and 400 nm"]]} />
            </section>

            {session.mode === "explore" ? (
              <section className={CARD}>
                <h2 className="text-sm font-semibold mb-3">True values</h2>
                <Slider label="Mean particle radius" unit="nm" min={1.5} max={8} step={0.1} value={session.R} digits={1} onChange={(R) => openSample({ ...session, R, runId: null })} />
                <div className="mt-3">
                  <Facts items={[["Transition", sample.transition], ["Gap of the film", `${trueGap(sample).toFixed(3)} eV`], ["Shift from bulk", `${(trueGap(sample) - sample.bulkGap).toFixed(3)} eV`], ["Left after the blank", `${sample.offset} absorbance`]]} />
                </div>
                <p className="text-xs text-[var(--text-tertiary)] mt-3">Practise here, then switch to an unknown sample, where these are hidden.</p>
              </section>
            ) : locked ? (
              <section className={CARD}>
                <h2 className="text-sm font-semibold">Submitted</h2>
                <p className="text-xs text-[var(--text-tertiary)] mt-1">Your score is below and in the Record Book.</p>
              </section>
            ) : (
              <AnswerForm fields={ANSWER_FIELDS} answers={answers} onChange={setAnswers} canSubmit={hasFilmScan} blockedNote="Record at least one film scan first." onSubmit={submit} />
            )}
          </aside>
        </div>

        {locked && session.mode === "unknown" && (
          <div className="mt-5" data-testid="score">
            <RevealScore rows={scoreRows} onReset={newUnknown} />
          </div>
        )}
      </div>
    </div>
  );
}

function SpectrumChart({ data, title }: { data: number[]; title: string }) {
  const points = data.map((y, i) => ({ x: LAMBDA_MIN + i, y }));
  return (
    <figure>
      <figcaption className="text-xs text-[var(--text-tertiary)] mb-1">{title}</figcaption>
      <ResponsiveContainer width="100%" height={230}>
        <LineChart data={points} margin={{ top: 6, right: 12, bottom: 20, left: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="x" type="number" domain={[LAMBDA_MIN, LAMBDA_MAX]} ticks={[300, 400, 500, 600, 700, 800]} {...AXIS} label={{ value: "Wavelength (nm)", position: "insideBottom", offset: -12, fill: "var(--text-tertiary)", fontSize: 12 }} />
          <YAxis domain={["auto", "auto"]} width={48} {...AXIS} tickFormatter={(v: number) => String(+v.toFixed(2))} label={{ value: "Absorbance", angle: -90, position: "insideLeft", dy: 36, fill: "var(--text-tertiary)", fontSize: 12 }} />
          <Tooltip contentStyle={TOOLTIP} labelFormatter={(v) => `${v} nm`} formatter={(v) => [Number(v).toFixed(4), "Absorbance"]} />
          <Line dataKey="y" stroke="var(--accent)" strokeWidth={1.6} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

function ScansCard({ run }: { run: LabRun | undefined }) {
  if (!run?.readings.length) return null;
  return (
    <section className={CARD}>
      <SectionTitle icon={<Save size={16} />} title="Recorded scans" note={`${run.readings.length} saved in the Record Book`} />
      <div className="overflow-auto max-h-48">
        <table className="w-full text-xs tabular-nums" data-testid="sim-readings">
          <thead>
            <tr className="text-left text-[var(--text-tertiary)] border-b border-[var(--border)]">
              {["#", "Specimen", "Slit (nm)", "Averaged", "Highest absorbance", ""].map((h, i) => <th key={i} className="py-1.5 pr-3 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {run.readings.map((r) => (
              <tr key={r.id} className={`border-b border-[var(--border-soft)] ${r.excluded ? "line-through text-[var(--text-muted)]" : ""}`}>
                <td className="py-1.5 pr-3">{r.id}</td>
                <td className="py-1.5 pr-3">{r.values.specimen}</td>
                <td className="py-1.5 pr-3">{r.values.slit}</td>
                <td className="py-1.5 pr-3">{r.values.averages}</td>
                <td className="py-1.5 pr-3">{Number(r.values.max).toFixed(3)}</td>
                <td className="py-1.5 text-right">
                  <button disabled={Boolean(run.submittedAt)} onClick={() => setExcluded(LAB, run.id, r.id, !r.excluded)} className="text-[var(--accent)] disabled:text-[var(--text-muted)]">
                    {r.excluded ? "Use again" : "Exclude"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Blank correction, Tauc transform and straight-line fit, all from recorded scans. */
function TaucCard({ run, sample }: { run: LabRun | undefined; sample: UvSample }) {
  const [filmPick, setFilmPick] = useState<number | null>(null);
  const [blankPick, setBlankPick] = useState<number | "none" | null>(null);
  const [zeroText, setZeroText] = useState("");
  const [power, setPower] = useState<"direct" | "indirect">("direct");
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  const [savedFor, setSavedFor] = useState("");
  const chartRef = useRef<HTMLDivElement>(null);

  const usable = (run?.readings ?? []).filter((r) => !r.excluded && r.series);
  const films = usable.filter((r) => r.values.specimen !== BLANK_LABEL);
  const blanks = usable.filter((r) => r.values.specimen === BLANK_LABEL);
  const film = films.find((r) => r.id === filmPick) ?? films.at(-1);
  const blank = blankPick === "none" ? undefined : (blanks.find((r) => r.id === blankPick) ?? blanks.at(-1));

  const zero = parseNumber(zeroText);
  const zeroAt = zero !== null && zero >= LAMBDA_MIN && zero <= LAMBDA_MAX ? zero : null;
  const n = power === "direct" ? 2 : 0.5;
  const points = useMemo(
    () => (film?.series ? taucPoints(correct(film.series, blank?.series ?? null, zeroAt), n).filter((p) => p.x >= TAUC_RANGE[0] && p.x <= TAUC_RANGE[1]) : []),
    [film, blank, zeroAt, n],
  );

  if (!run || !film) {
    return (
      <section className={CARD}>
        <SectionTitle icon={<Activity size={16} />} title="Tauc analysis" />
        <p className="text-xs text-[var(--text-tertiary)]">Record a scan of the blank and at least one film. The analysis uses recorded scans only.</p>
      </section>
    );
  }

  const from = parseNumber(fromText);
  const to = parseNumber(toText);
  const inWindow = from !== null && to !== null ? points.filter((p) => p.x >= Math.min(from, to) && p.x <= Math.max(from, to)) : [];
  const line = inWindow.length >= 5 ? linearFit(inWindow) : null;
  const fit = line && line.slope > 0 ? { ...line, ...crossing(inWindow, line) } : null;
  const chart = points.map((p) => {
    const y = fit && p.x >= fit.gap && p.x <= inWindow[inWindow.length - 1].x + 0.12 ? fit.slope * p.x + fit.intercept : null;
    return { ...p, line: y };
  });
  const signature = fit ? `${film.id}|${blank?.id}|${zeroAt}|${power}|${fit.gap}` : "";

  /** First click starts the window, second click ends it. */
  function pickWindow(event: MouseEvent) {
    const grid = chartRef.current?.querySelector(".recharts-cartesian-grid")?.getBoundingClientRect();
    if (!grid || grid.width <= 0 || event.clientX < grid.left || event.clientX > grid.right) return;
    const x = (TAUC_RANGE[0] + ((event.clientX - grid.left) / grid.width) * (TAUC_RANGE[1] - TAUC_RANGE[0])).toFixed(2);
    if (from === null || to !== null) {
      setFromText(x);
      setToText("");
    } else if (Number(x) < from) {
      setToText(fromText);
      setFromText(x);
    } else setToText(x);
  }

  function saveFit() {
    if (!fit || !run || !film || from === null || to === null) return;
    addAnalysis(LAB, run.id, `Tauc fit, ${power} (n = ${n === 2 ? "2" : "1/2"})`, [
      { label: "Scans used", value: `film #${film.id} (${film.values.specimen}), ${blank ? `blank #${blank.id}` : "no blank"}` },
      { label: "Zeroed at", value: zeroAt === null ? "not zeroed" : `${zeroAt} nm` },
      { label: "Window", value: `${Math.min(from, to).toFixed(2)} to ${Math.max(from, to).toFixed(2)} eV, ${inWindow.length} points` },
      { label: "Slope and intercept", value: `${fit.slope.toPrecision(5)}, ${fit.intercept.toPrecision(5)}` },
      { label: "Meets the energy axis at", value: `${fit.gap.toFixed(3)} ± ${fit.err.toFixed(3)} eV (fit error only)` },
      { label: "R²", value: fit.r2.toFixed(5) },
    ]);
    setSavedFor(signature);
  }

  const small = `${FIELD} py-1 text-xs`;
  return (
    <section className={CARD}>
      <SectionTitle icon={<Activity size={16} />} title="Tauc analysis" />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-[var(--text-secondary)] mb-3">
        <label>
          <span className="block mb-1">Film scan</span>
          <select className={small} value={film.id} onChange={(e) => setFilmPick(Number(e.target.value))}>
            {films.map((r) => <option key={r.id} value={r.id}>#{r.id} {r.values.specimen}</option>)}
          </select>
        </label>
        <label>
          <span className="block mb-1">Subtract blank</span>
          <select className={small} value={blank?.id ?? "none"} onChange={(e) => setBlankPick(e.target.value === "none" ? "none" : Number(e.target.value))}>
            <option value="none">None</option>
            {blanks.map((r) => <option key={r.id} value={r.id}>#{r.id}, {r.values.slit} nm slit</option>)}
          </select>
        </label>
        <label>
          <span className="block mb-1">Set to zero at (nm)</span>
          <input inputMode="decimal" className={small} placeholder="where the film is clear" value={zeroText} onChange={(e) => setZeroText(e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <Segmented label="Tauc power" options={[["direct", "Direct: (A·hν)²"], ["indirect", "Indirect: (A·hν)^½"]]} value={power} onChange={setPower} />
        <div className="flex items-center gap-2 text-xs text-[var(--text-tertiary)] whitespace-nowrap">
          Fit from
          <input aria-label="Fit from (eV)" inputMode="decimal" className={`${small} w-16`} value={fromText} onChange={(e) => setFromText(e.target.value)} />
          to
          <input aria-label="Fit to (eV)" inputMode="decimal" className={`${small} w-16`} value={toText} onChange={(e) => setToText(e.target.value)} />
          eV
        </div>
      </div>
      <p className="text-xs text-[var(--text-tertiary)] mb-2">Click the plot twice to mark the straight part of the rise, or type the two energies.</p>

      <div ref={chartRef} className="cursor-crosshair" onClick={pickWindow}>
        <ResponsiveContainer width="100%" height={290}>
          <LineChart data={chart} margin={{ top: 6, right: 12, bottom: 20, left: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="x" type="number" domain={TAUC_RANGE} allowDataOverflow ticks={[2, 2.5, 3, 3.5, 4, 4.5]} {...AXIS} label={{ value: "Photon energy hν (eV)", position: "insideBottom", offset: -12, fill: "var(--text-tertiary)", fontSize: 12 }} />
            <YAxis domain={[0, "auto"]} width={48} {...AXIS} tickFormatter={(v: number) => String(+v.toPrecision(3))} label={{ value: n === 2 ? "(A·hν)²" : "(A·hν)^½", angle: -90, position: "insideLeft", dy: 24, fill: "var(--text-tertiary)", fontSize: 12 }} />
            <Tooltip contentStyle={TOOLTIP} labelFormatter={(v) => `${Number(v).toFixed(3)} eV`} formatter={(v, name) => [Number(v).toPrecision(4), name === "line" ? "Fit" : "Data"]} />
            {from !== null && <ReferenceArea x1={from} x2={to ?? from + 0.01} fill="var(--warn)" fillOpacity={0.15} stroke="var(--warn)" strokeOpacity={0.5} />}
            <Line dataKey="y" stroke="var(--accent)" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            <Line dataKey="line" stroke="var(--warn)" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2.5">
        {fit ? (
          <span className="text-xs tabular-nums" data-testid="fit">
            Meets the energy axis at <strong>{fit.gap.toFixed(3)} ± {fit.err.toFixed(3)} eV</strong>, R² = {fit.r2.toFixed(5)}, {inWindow.length} points
          </span>
        ) : (
          <span className="text-xs text-[var(--text-tertiary)]">A fit needs at least five points on a rising part of the plot.</span>
        )}
        <button className={SECONDARY} disabled={!fit || Boolean(run.submittedAt) || savedFor === signature} onClick={saveFit}>
          <Save size={13} /> {fit && savedFor === signature ? "Saved to record" : "Save fit to record"}
        </button>
      </div>
      <p className="mt-3 text-xs text-[var(--text-tertiary)]">
        The ± is the fit error only. Move the window and compare films to find the real uncertainty. Then R = √[{K0.toFixed(3)} (1/{sample.me} + 1/{sample.mh}) / (E_g − {sample.bulkGap.toFixed(2)})] nm.
      </p>
    </section>
  );
}
