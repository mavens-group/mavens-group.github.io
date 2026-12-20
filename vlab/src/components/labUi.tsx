import type { ReactNode } from "react";
import { CARD, FIELD, PRIMARY } from "../utils/ui";

export function SectionTitle({ icon, title, note }: { icon: ReactNode; title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><span className="text-[var(--accent)]">{icon}</span>{title}</h2>
      {note && <span className="text-xs text-[var(--text-tertiary)]">{note}</span>}
    </div>
  );
}

export function Facts({ items }: { items: Array<[string, string]> }) {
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

export function Segmented<K extends string>({ label, options, value, onChange }: { label: string; options: Array<[K, string]>; value: K; onChange: (key: K) => void }) {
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

export function Slider({ label, unit, min, max, step, value, digits, onChange }: { label: string; unit: string; min: number; max: number; step: number; value: number; digits: number; onChange: (v: number) => void }) {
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

export interface AnswerField {
  key: string; // the uncertainty is stored under `${key}Err`
  label: string;
  hint?: string;
  options?: string[]; // a choice instead of a number with an uncertainty
}

export function AnswerForm({ fields, answers, onChange, canSubmit, blockedNote, onSubmit }: { fields: AnswerField[]; answers: Record<string, string>; onChange: (answers: Record<string, string>) => void; canSubmit: boolean; blockedNote: string; onSubmit: () => void }) {
  const input = (key: string, label: string, extra: { placeholder?: string; narrow?: boolean }) => (
    <input
      aria-label={label}
      inputMode="decimal"
      className={`${FIELD} ${extra.narrow ? "max-w-24" : ""}`}
      placeholder={extra.placeholder}
      value={answers[key] ?? ""}
      onChange={(e) => onChange({ ...answers, [key]: e.target.value })}
    />
  );
  return (
    <section className={CARD}>
      <h2 className="text-sm font-semibold mb-3">Your answers</h2>
      <div className="space-y-3 text-xs text-[var(--text-tertiary)]">
        {fields.map((f) =>
          f.options ? (
            <label key={f.key} className="block">
              <span className="block mb-1">{f.label}</span>
              <select aria-label={f.label} className={FIELD} value={answers[f.key] ?? ""} onChange={(e) => onChange({ ...answers, [f.key]: e.target.value })}>
                <option value="">Choose</option>
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          ) : (
            <div key={f.key}>
              <span className="block mb-1">{f.label}</span>
              <div className="flex items-center gap-2">
                {input(f.key, f.label, { placeholder: f.hint })}
                <span aria-hidden="true">±</span>
                {input(`${f.key}Err`, `${f.label} uncertainty`, { narrow: true })}
              </div>
            </div>
          ),
        )}
        <p>Give each ± as one standard error. It earns its mark if the true value lies within two of them and it is not needlessly large.</p>
        <button className={`${PRIMARY} w-full`} disabled={!canSubmit} onClick={onSubmit}>Submit and show true values</button>
        {!canSubmit && <p>{blockedNote}</p>}
      </div>
    </section>
  );
}
