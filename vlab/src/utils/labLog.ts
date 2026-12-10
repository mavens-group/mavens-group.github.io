export interface LabLogEntry {
  t: string;
  type: string;
  payload: Record<string, unknown>;
}

const MAX_ENTRIES = 500;

function storageKey(lab: string): string {
  return lab.startsWith("vlab:log:") ? lab : `vlab:log:${lab}`;
}

export function readLog(lab: string): LabLogEntry[] {
  try {
    const raw = localStorage.getItem(storageKey(lab));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LabLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function logEvent(
  lab: string,
  type: string,
  payload: Record<string, unknown>,
): void {
  try {
    const existing = readLog(lab);
    const next: LabLogEntry[] = [
      ...existing,
      { t: new Date().toISOString(), type, payload },
    ];
    const trimmed =
      next.length > MAX_ENTRIES ? next.slice(next.length - MAX_ENTRIES) : next;
    localStorage.setItem(storageKey(lab), JSON.stringify(trimmed));
  } catch {
    /* ignore storage quota or privacy-mode errors */
  }
}

export function clearLog(lab: string): void {
  try {
    localStorage.removeItem(storageKey(lab));
  } catch {
    /* ignore storage errors */
  }
}
