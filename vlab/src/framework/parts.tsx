import { useId, type CSSProperties } from "react";
import type { Action, AnswersView, Control, DiagramView, FactGroup, Result, RunView, Table } from "./types";
import type { RunScore } from "../utils/runStore";

/** Plain text in which "V_H" gets a subscript and "x^2" a superscript. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/((?<=[A-Za-zρμνθ])_[A-Za-z0-9]+|\^[0-9½−]+)/g);
  return <>{parts.map((part, i) => (i % 2 === 0 ? part : part[0] === "_" ? <sub key={i}>{part.slice(1)}</sub> : <sup key={i}>{part.slice(1)}</sup>))}</>;
}

export function Button({ action }: { action: Action }) {
  return (
    <button type="button" className={`fw-button ${action.main ? "fw-button-main" : ""}`} disabled={action.disabled} title={action.disabled ? action.why : undefined} onClick={action.onPress}>
      <Rich text={action.label} />
    </button>
  );
}

export function RunBar({ run }: { run: RunView }) {
  const busy = run.status === "running" || run.status === "paused";
  return (
    <div className="fw-run">
      {busy ? (
        <>
          <Button action={run.status === "running" ? { label: "Pause", onPress: run.onPause } : { label: "Resume", onPress: run.onResume, main: true }} />
          <Button action={{ label: "Stop", onPress: run.onStop }} />
        </>
      ) : (
        <button type="button" className={`fw-button fw-run-button ${run.main ? "fw-button-main" : ""}`} disabled={run.disabled} title={run.disabled ? run.why : undefined} onClick={run.onRun}>
          <svg viewBox="0 0 10 12" aria-hidden="true"><path d="M1 1l8 5-8 5z" /></svg>
          {run.label}
        </button>
      )}
      <div className="fw-progress" role="progressbar" aria-label="Progress of the run" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * (run.status === "ready" ? 0 : run.progress))}>
        <i style={{ width: `${run.status === "ready" ? 0 : 100 * run.progress}%` }} />
      </div>
      {run.note && <span className="fw-small">{run.note}</span>}
    </div>
  );
}

export function ControlView({ control }: { control: Control }) {
  const id = useId();
  if (control.kind === "slider") {
    const filled = ((control.value - control.min) / (control.max - control.min)) * 100;
    return (
      <div className="fw-control">
        <div className="fw-control-head">
          <label htmlFor={id}><Rich text={control.label} /></label>
          <output htmlFor={id}>{control.value.toFixed(control.digits)} {control.unit}</output>
        </div>
        <input id={id} type="range" className="fw-slider" style={{ "--filled": `${filled}%` } as CSSProperties} min={control.min} max={control.max} step={control.step} value={control.value} onChange={(e) => control.onChange(Number(e.target.value))} />
      </div>
    );
  }
  if (control.kind === "switch") {
    return (
      <div role="group" aria-label={control.label} className="fw-switch">
        {control.options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === control.value} onClick={() => control.onChange(o.value)}><Rich text={o.label} /></button>
        ))}
      </div>
    );
  }
  if (control.kind === "fixed") {
    return (
      <div className="fw-control fw-control-inline">
        <span><Rich text={control.label} /></span>
        <output className="fw-field fw-field-fixed"><Rich text={control.value} /></output>
      </div>
    );
  }
  if (control.kind === "file") {
    return (
      <div className="fw-control fw-control-inline">
        <label htmlFor={id}>{control.label}</label>
        <input id={id} type="file" className="fw-small" accept={control.accept} onChange={(e) => { const file = e.target.files?.[0]; if (file) void file.text().then((text) => control.onText(file.name, text)); }} />
      </div>
    );
  }
  return (
    <div className="fw-control fw-control-inline">
      <label htmlFor={id}><Rich text={control.label} /></label>
      {control.kind === "menu" ? (
        <select id={id} className="fw-field" value={control.value} onChange={(e) => control.onChange(e.target.value)}>
          {control.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input id={id} className="fw-field fw-field-short" inputMode="decimal" placeholder={control.placeholder} value={control.value} onChange={(e) => control.onChange(e.target.value)} />
      )}
      {control.kind === "entry" && control.unit && <span>{control.unit}</span>}
    </div>
  );
}

/** Columns of words read from the left; columns of numbers line up on the right. */
const isWords = (cells: string[]) => {
  const filled = cells.filter((c) => c && c !== "—");
  return filled.length > 0 && filled.every((c) => /^\p{L}/u.test(c));
};

export function DataTable({ table }: { table: Table }) {
  const side = table.columns.map((_, i) => (isWords(table.rows.map((r) => r.cells[i] ?? "")) ? "fw-words" : undefined));
  return (
    <div className="fw-table-scroll">
      <table className="fw-table" data-testid={table.id}>
        <thead>
          <tr>{table.columns.map((c, i) => <th key={c} scope="col" className={side[i]}><Rich text={c} /></th>)}{table.rows.some((r) => r.action) && <th aria-label="Action" />}</tr>
        </thead>
        <tbody>
          {table.rows.map((r) => (
            <tr key={r.id} className={r.excluded ? "fw-excluded" : undefined}>
              {r.cells.map((c, i) => (
                <td key={i} className={side[i]}>
                  {r.choice?.column === i ? (
                    <select aria-label={r.choice.label} className="fw-field fw-field-small" value={r.choice.value} onChange={(e) => r.choice?.onChange(e.target.value)}>
                      {r.choice.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : <Rich text={c} />}
                </td>
              ))}
              {r.action && <td><button type="button" className="fw-link" disabled={r.action.disabled} onClick={r.action.onPress}>{r.action.label}</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResultLine({ result, actions }: { result?: Result; actions: Action[] }) {
  if (!result && !actions.length) return null;
  return (
    <div className="fw-result">
      {result && ("missing" in result ? (
        <p className="fw-small">{result.missing}</p>
      ) : (
        <p data-testid="fit"><span>{result.lead}</span> <strong>{result.value}</strong> <span>{result.rest}</span></p>
      ))}
      {actions.length > 0 && <div className="fw-result-actions">{actions.map((a) => <Button key={a.label} action={a} />)}</div>}
    </div>
  );
}

export function Facts({ group }: { group: FactGroup }) {
  const body = (
    <>
      <dl className="fw-facts">
        {group.facts.map(([k, v]) => <div key={k}><dt><Rich text={k} /></dt><dd><Rich text={v} /></dd></div>)}
      </dl>
      {group.note && <p className="fw-small">{group.note}</p>}
    </>
  );
  return group.folded ? (
    <details className="fw-fold"><summary>{group.title}</summary>{body}</details>
  ) : (
    <section><h2 className="fw-heading">{group.title}</h2>{body}</section>
  );
}

export function Answers({ view }: { view: AnswersView }) {
  const set = (key: string, value: string) => view.onChange({ ...view.values, [key]: value });
  return (
    <section>
      <h2 className="fw-heading">Your answers</h2>
      <div className="fw-answers">
        {view.fields.map((f) =>
          f.options ? (
            <label key={f.key}>
              <span><Rich text={f.label} /></span>
              <select aria-label={f.label} className="fw-field" value={view.values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)}>
                <option value="">Choose</option>
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          ) : (
            <div key={f.key}>
              <span><Rich text={f.label} /></span>
              <div className="fw-value-pair">
                <input aria-label={f.label} className="fw-field" inputMode="decimal" placeholder={f.hint} value={view.values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} />
                <span aria-hidden="true">±</span>
                <input aria-label={`${f.label} uncertainty`} className="fw-field" inputMode="decimal" value={view.values[`${f.key}Err`] ?? ""} onChange={(e) => set(`${f.key}Err`, e.target.value)} />
              </div>
            </div>
          ),
        )}
        <p className="fw-small">Give each ± as one standard error. It earns its mark if the true value lies within two of them and it is not needlessly large.</p>
        <Button action={{ label: "Submit and show true values", main: true, disabled: Boolean(view.blocked), why: view.blocked, onPress: view.onSubmit }} />
        {view.blocked && <p className="fw-small">{view.blocked}</p>}
      </div>
    </section>
  );
}

export function ScoreTable({ score, id }: { score: RunScore; id: string }) {
  return (
    <DataTable
      table={{
        id,
        columns: ["Quantity", "Your answer", "±", "True value", "Error", "Points"],
        rows: score.rows.map((r) => ({ id: r.quantity, cells: [r.quantity, r.studentDisplay, r.errDisplay, r.truthDisplay, r.errorPctDisplay, `${r.points} of ${r.maxPoints}`] })),
      }}
    />
  );
}

export function Diagram({ diagram }: { diagram: DiagramView }) {
  const arrow = useId();
  return (
    <svg className="fw-diagram" viewBox={`0 0 ${diagram.width} ${diagram.height}`} role="img" aria-label={diagram.description}>
      <defs><marker id={arrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path className="fw-arrow-head" d="M0 0 10 5 0 10z" /></marker></defs>
      {diagram.shapes.map((s, i) => {
        switch (s.shape) {
          case "body": return <rect key={i} className="fw-body" x={s.x} y={s.y} width={s.w} height={s.h} rx="4" />;
          case "wire": return <polyline key={i} className={s.tone ? `fw-wire-${s.tone}` : "fw-wire"} points={s.points.map((p) => p.join()).join(" ")} />;
          case "atom": return <g key={i}><circle className={`fw-atom fw-atom-${s.element}`} cx={s.x} cy={s.y} r={s.r} /><text className={`fw-atom-name fw-atom-name-${s.element}`} x={s.x} y={s.y} dy="0.35em" textAnchor="middle">{s.element}</text></g>;
          case "arrow": return <line key={i} className="fw-arrow" x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} markerEnd={`url(#${arrow})`} />;
          case "bob": return <circle key={i} className={`fw-bob-${s.tone ?? "data"}`} cx={s.x} cy={s.y} r={s.r} />;
          case "trace": return <polyline key={i} className={`fw-trace-${s.tone}`} points={s.points.map((p) => p.join()).join(" ")} />;
          case "label": {
            const [head, sub, ...tail] = s.text.split(/_([A-Za-z0-9]+)/);
            return <text key={i} className={s.strong ? "fw-label-strong" : "fw-label"} x={s.x} y={s.y} textAnchor={s.align ?? "middle"}>{head}{sub && <tspan dy="3" fontSize="75%">{sub}</tspan>}{sub && <tspan dy="-3">{tail.join("")}</tspan>}</text>;
          }
          default: return (
            <g key={i} className="fw-field-mark" opacity={0.3 + 0.7 * s.strength}>
              <circle cx={s.x} cy={s.y} r="7" />
              {s.shape === "fieldOut" ? <circle className="fw-dot" cx={s.x} cy={s.y} r="1.8" /> : <path d={`M${s.x - 4.5} ${s.y - 4.5}l9 9m0-9l-9 9`} />}
            </g>
          );
        }
      })}
    </svg>
  );
}
