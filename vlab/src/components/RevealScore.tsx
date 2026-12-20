import type { JSX } from "react";
import { RefreshCw } from "lucide-react";

import { evaluateRow, type ScoreRow } from "../utils/score";

export type { ScoreRow };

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
