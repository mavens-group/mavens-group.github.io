// Class names and small helpers shared by the rebuilt labs.
export const CARD = "bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4 md:p-5";
export const FIELD =
  "w-full bg-[var(--bg-surface-2)] border border-[var(--border)] rounded-lg px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-muted)]";
export const SECONDARY =
  "flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-2)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] disabled:opacity-50 disabled:hover:text-[var(--text-secondary)] disabled:cursor-not-allowed transition-colors";
export const PRIMARY =
  "flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--text-on-accent)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition";

export function parseNumber(raw: string | undefined): number | null {
  const text = (raw ?? "").trim();
  const n = Number(text);
  return text !== "" && Number.isFinite(n) ? n : null;
}
