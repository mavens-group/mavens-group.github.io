import type { JSX } from "react";
import { RefreshCw } from "lucide-react";

export interface ScoreRow {
  label: string;          // e.g. "Carrier density"
  unit: string;           // e.g. "m⁻³"
  truth: number | string; // true value, or a category such as "n-type"
  student: number | string | null;
  tolerancePct?: number;  // numeric rows only; default 5
}

interface EvaluatedRow {
  quantity: string;
  studentDisplay: string;
  truthDisplay: string;
  errorDisplay: string;
  pass: boolean;
}

function evaluateRow(row: ScoreRow): EvaluatedRow {
  const quantity = row.unit ? `${row.label} (${row.unit})` : row.label;

  if (typeof row.truth === "number") {
    const tol = row.tolerancePct ?? 5;
    const truthDisplay = row.truth.toPrecision(4);

    if (row.student === null || typeof row.student !== "number" || !Number.isFinite(row.student)) {
      return {
        quantity,
        studentDisplay: "—",
        truthDisplay,
        errorDisplay: "—",
        pass: false,
      };
    }

    const studentDisplay = row.student.toPrecision(4);
    const errPct =
      Math.abs(row.truth) < 1e-12
        ? Math.abs(row.student - row.truth) < 1e-12
          ? 0
          : Infinity
        : (Math.abs(row.student - row.truth) / Math.abs(row.truth)) * 100;

    return {
      quantity,
      studentDisplay,
      truthDisplay,
      errorDisplay: Number.isFinite(errPct) ? `${errPct.toFixed(1)}%` : "—",
      pass: errPct <= tol,
    };
  }

  const truthStr = row.truth;
  if (row.student === null || String(row.student).trim() === "") {
    return {
      quantity,
      studentDisplay: "—",
      truthDisplay: truthStr,
      errorDisplay: "—",
      pass: false,
    };
  }

  const studentStr = String(row.student);
  const pass = studentStr.trim().toLowerCase() === truthStr.trim().toLowerCase();
  return {
    quantity,
    studentDisplay: studentStr,
    truthDisplay: truthStr,
    errorDisplay: "—",
    pass,
  };
}

export default function RevealScore(props: {
  rows: ScoreRow[];
  onReset: () => void;
}): JSX.Element {
  const evaluated = props.rows.map(evaluateRow);
  const passedCount = evaluated.filter((r) => r.pass).length;
  const totalCount = evaluated.length;

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-xs font-data">
          <thead>
            <tr className="text-[var(--text-quaternary)] border-b border-[var(--border)]">
              <th className="text-left py-1.5 pr-2 font-body">Quantity</th>
              <th className="text-right py-1.5 pr-2">Your value</th>
              <th className="text-right py-1.5 pr-2">True value</th>
              <th className="text-right py-1.5 pr-2">Error %</th>
              <th className="text-center py-1.5">✓/✗</th>
            </tr>
          </thead>
          <tbody>
            {evaluated.map((r, idx) => (
              <tr key={idx} className="border-b border-[var(--border-soft)]">
                <td className="py-1.5 pr-2 font-body text-[var(--text-secondary)]">{r.quantity}</td>
                <td className="text-right py-1.5 pr-2 text-[var(--text-primary)]">{r.studentDisplay}</td>
                <td className="text-right py-1.5 pr-2 text-[var(--accent-soft)]">{r.truthDisplay}</td>
                <td className="text-right py-1.5 pr-2 text-[var(--text-tertiary)]">{r.errorDisplay}</td>
                <td
                  className={`text-center py-1.5 font-semibold ${
                    r.pass ? "text-[var(--success)]" : "text-[var(--danger)]"
                  }`}
                >
                  {r.pass ? "✓" : "✗"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-sm font-medium text-[var(--text-primary)] font-data">
          Score: {passedCount} / {totalCount}
        </span>
        <button
          type="button"
          onClick={props.onReset}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--warn)] text-[var(--text-on-warn)] hover:bg-[var(--warn-strong)] transition-colors"
        >
          <RefreshCw size={13} />
          New unknown sample
        </button>
      </div>
    </div>
  );
}
