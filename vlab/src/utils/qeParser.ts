export interface QeLevel {
  index: number;
  energy: number;
  occupied: boolean;
}

export interface QeScfTracePoint {
  iteration: number;
  energyRy: number | null;
  accuracyRy: number | null;
}

export interface ParsedQeOutput {
  program: string | null;
  jobDone: boolean;
  scfConverged: boolean;
  electrons: number | null;
  eigenvalues: number[];
  levels: QeLevel[];
  homo: number | null;
  lumo: number | null;
  gap: number | null;
  totalEnergyRy: number | null;
  scfIterations: number | null;
  scfTrace: QeScfTracePoint[];
  errors: string[];
  warnings: string[];
}

function numbers(text: string): number[] {
  return (text.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[EeDd][+-]?\d+)?/g) || [])
    .map((value) => Number(value.replace(/[dD]/, "E")))
    .filter(Number.isFinite);
}

function lastMatch(text: string, regex: RegExp): RegExpExecArray | null {
  let found: RegExpExecArray | null = null;
  for (const match of text.matchAll(regex)) found = match;
  return found;
}

export function parseQuantumEspressoOutput(text: string | null | undefined): ParsedQeOutput {
  const output = String(text || "");
  const electronMatch = lastMatch(output, /number of electrons\s*=\s*([\d.]+)/gi);
  const electrons = electronMatch ? Number(electronMatch[1]) : null;
  const directGap = lastMatch(output, /highest occupied, lowest unoccupied level \(ev\):\s*([-+\d.Ee]+)\s+([-+\d.Ee]+)/gi);
  const homoOnly = lastMatch(output, /highest occupied level \(ev\):\s*([-+\d.Ee]+)/gi);
  const totalEnergyMatch = lastMatch(output, /^!\s+total energy\s+=\s*([-+\d.Ee]+)\s+Ry/gim);
  const iterations = [...output.matchAll(/iteration #\s*(\d+)/gi)].map((m) => Number(m[1]));

  const iterationHeaders = [...output.matchAll(/iteration #\s*(\d+)/gi)];
  const scfTrace: QeScfTracePoint[] = iterationHeaders.map((match, index) => {
    const block = output.slice(match.index, iterationHeaders[index + 1]?.index ?? output.length);
    const energy = block.match(/total energy\s+=\s*([-+\d.Ee]+)\s+Ry/i);
    const accuracy = block.match(/estimated scf accuracy\s+<\s*([-+\d.Ee]+)\s+Ry/i);
    return {
      iteration: Number(match[1]),
      energyRy: energy ? Number(energy[1]) : null,
      accuracyRy: accuracy ? Number(accuracy[1]) : null,
    };
  }).filter((point) => point.energyRy != null);

  let eigenvalues: number[] = [];
  const bandHeaders = [...output.matchAll(/bands \(ev\):\s*\n/gi)];
  if (bandHeaders.length) {
    const lastHeader = bandHeaders[bandHeaders.length - 1];
    const start = lastHeader.index + lastHeader[0].length;
    const tail = output.slice(start);
    const end = tail.search(/\n\s*(?:occupation numbers|the Fermi energy|highest occupied|Writing output data|End of self-consistent)/i);
    eigenvalues = numbers(end < 0 ? tail.slice(0, 4000) : tail.slice(0, end));
  }

  let homo = directGap ? Number(directGap[1]) : homoOnly ? Number(homoOnly[1]) : null;
  let lumo = directGap ? Number(directGap[2]) : null;
  if ((homo == null || lumo == null) && electrons != null && eigenvalues.length) {
    const occupiedCount = Math.ceil(electrons / 2);
    if (eigenvalues.length > occupiedCount) {
      homo = eigenvalues[occupiedCount - 1];
      lumo = eigenvalues[occupiedCount];
    }
  }

  const errors = output.split("\n").filter((line) => /(?:Error in routine|%%%%%%%%%%%%|stopping \.\.\.|convergence NOT achieved)/i.test(line)).slice(-8);
  const warnings = output.split("\n").filter((line) => /warning:/i.test(line)).slice(-8);
  const occupiedCount = electrons == null ? 0 : Math.ceil(electrons / 2);
  return {
    program: output.match(/Program\s+PWSCF\s+v\.?(\S+)/i)?.[1] || null,
    jobDone: /JOB DONE\./i.test(output),
    scfConverged: /convergence has been achieved/i.test(output),
    electrons,
    eigenvalues,
    levels: eigenvalues.map((energy, index) => ({ index: index + 1, energy, occupied: index < occupiedCount })),
    homo,
    lumo,
    gap: homo != null && lumo != null ? lumo - homo : null,
    totalEnergyRy: totalEnergyMatch ? Number(totalEnergyMatch[1]) : null,
    scfIterations: iterations.length ? Math.max(...iterations) : null,
    scfTrace,
    errors,
    warnings,
  };
}
