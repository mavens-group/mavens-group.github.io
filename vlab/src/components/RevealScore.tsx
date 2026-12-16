import type { JSX } from "react";
import { RefreshCw } from "lucide-react";

export interface ScoreRow {
  label: string;          // e.g. "Carrier density"
  unit: string;           // e.g. "m⁻³"
  truth: number | string; // true value, or a category such as "n-type"
  student: number | string | null;
  studentErr?: number | null;
  tolerancePct?: number;  // numeric rows only; default 5
  toleranceAbs?: number;  // optional absolute floor for numeric rows near 0
}

interface EvaluatedRow {
  quantity: string;
  studentDisplay: string;
  errDisplay: string;
  truthDisplay: string;
  errorPctDisplay: string;
  pass: boolean;
  honest: boolean | null; // null when row does not score uncertainty
  points: number;
  maxPoints: number;
}

function evaluateRow(row: ScoreRow): EvaluatedRow {
  const quantity = row.unit ? `${row.label} (${row.unit})` : row.label;

  if (typeof row.truth === "number") {
    const tol = row.tolerancePct ?? 5;
    const truthDisplay = row.truth.toPrecision(4);
    const scoresUncertainty = row.studentErr !== undefined;
    const maxPoints = scoresUncertainty ? 2 : 1;

    const hasValidStudent =
      row.student !== null &&
      typeof row.student === "number" &&
      Number.isFinite(row.student);
    const hasValidErr =
      scoresUncertainty &&
      row.studentErr !== null &&
      typeof row.studentErr === "number" &&
      Number.isFinite(row.studentErr) &&
      row.studentErr > 0;

    const errDisplay = hasValidErr
      ? (row.studentErr as number).toPrecision(3)
      : "—";

    if (!hasValidStudent) {
      return {
        quantity,
        studentDisplay: "—",
        errDisplay,
        truthDisplay,
        errorPctDisplay: "—",
        pass: false,
        honest: scoresUncertainty ? false : null,
        points: 0,
        maxPoints,
      };
    }

    const studentVal = row.student as number;
    const studentDisplay = studentVal.toPrecision(4);
    const absDiff = Math.abs(studentVal - row.truth);
    const errPct =
      Math.abs(row.truth) < 1e-12
        ? absDiff < 1e-12
          ? 0
          : Infinity
        : (absDiff / Math.abs(row.truth)) * 100;

    const tolFloor = Math.max((tol / 100) * Math.abs(row.truth), row.toleranceAbs ?? 0);
    const pass = absDiff <= tolFloor * (1 + 1e-9);

    let honest: boolean | null = null;
    if (scoresUncertainty) {
      if (!hasValidErr) {
        honest = false;
      } else {
        const sErr = row.studentErr as number;
        const within2Sigma = absDiff <= 2 * sErr * (1 + 1e-9);
        const notInflated = sErr <= 2 * tolFloor * (1 + 1e-9);
        honest = within2Sigma && notInflated;
      }
    }

    const points = (pass ? 1 : 0) + (honest === true ? 1 : 0);

    return {
      quantity,
      studentDisplay,
      errDisplay,
      truthDisplay,
      errorPctDisplay: Number.isFinite(errPct) ? `${errPct.toFixed(1)}%` : "—",
      pass,
      honest,
      points,
      maxPoints,
    };
  }

  const truthStr = row.truth;
  if (row.student === null || String(row.student).trim() === "") {
    return {
      quantity,
      studentDisplay: "—",
      errDisplay: "—",
      truthDisplay: truthStr,
      errorPctDisplay: "—",
      pass: false,
      honest: null,
      points: 0,
      maxPoints: 1,
    };
  }

  const studentStr = String(row.student);
  const pass = studentStr.trim().toLowerCase() === truthStr.trim().toLowerCase();
  return {
    quantity,
    studentDisplay: studentStr,
    errDisplay: "—",
    truthDisplay: truthStr,
    errorPctDisplay: "—",
    pass,
    honest: null,
    points: pass ? 1 : 0,
    maxPoints: 1,
  };
}

export default function RevealScore(props: {
  rows: ScoreRow[];
  onReset: () => void;
}): JSX.Element {
  const evaluated = props.rows.map(evaluateRow);
  const totalPoints = evaluated.reduce((s, r) => s + r.points, 0);
  const maxPoints = evaluated.reduce((s, r) => s + r.maxPoints, 0);

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-xs font-data">
          <thead>
            <tr className="text-[var(--text-quaternary)] border-b border-[var(--border)]">
              <th className="text-left py-1.5 pr-2 font-body">Quantity</th>
              <th className="text-right py-1.5 pr-2">Your value</th>
              <th className="text-right py-1.5 pr-2">&plusmn; yours</th>
              <th className="text-right py-1.5 pr-2">True value</th>
              <th className="text-right py-1.5 pr-2">Error %</th>
              <th className="text-center py-1.5 pr-2">✓/✗</th>
              <th className="text-center py-1.5">Honest?</th>
            </tr>
          </thead>
          <tbody>
            {evaluated.map((r, idx) => (
              <tr key={idx} className="border-b border-[var(--border-soft)]">
                <td className="py-1.5 pr-2 font-body text-[var(--text-secondary)]">
                  {r.quantity}
                </td>
                <td className="text-right py-1.5 pr-2 text-[var(--text-primary)]">
                  {r.studentDisplay}
                </td>
                <td className="text-right py-1.5 pr-2 text-[var(--text-tertiary)]">
                  {r.errDisplay}
                </td>
                <td className="text-right py-1.5 pr-2 text-[var(--accent-soft)]">
                  {r.truthDisplay}
                </td>
                <td className="text-right py-1.5 pr-2 text-[var(--text-tertiary)]">
                  {r.errorPctDisplay}
                </td>
                <td
                  className={`text-center py-1.5 pr-2 font-semibold ${
                    r.pass ? "text-[var(--success)]" : "text-[var(--danger)]"
                  }`}
                >
                  {r.pass ? "✓" : "✗"}
                </td>
                <td
                  className={`text-center py-1.5 font-semibold ${
                    r.honest === null
                      ? "text-[var(--text-quaternary)]"
                      : r.honest
                        ? "text-[var(--success)]"
                        : "text-[var(--danger)]"
                  }`}
                >
                  {r.honest === null ? "—" : r.honest ? "✓" : "✗"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-sm font-medium text-[var(--text-primary)] font-data">
          Score: {totalPoints} / {maxPoints}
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
