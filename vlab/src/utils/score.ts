// Scoring shared by every lab: accuracy plus, where asked for, an honest uncertainty.
export interface ScoreRow {
  label: string;          // e.g. "Carrier density"
  unit: string;           // e.g. "m⁻³"
  truth: number | string; // true value, or a category such as "n-type"
  student: number | string | null;
  studentErr?: number | null;
  tolerancePct?: number;  // numeric rows only; default 5
  toleranceAbs?: number;  // optional absolute floor for numeric rows near 0
  figures?: number;       // significant figures shown; default 4
}

export interface EvaluatedRow {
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

export function evaluateRow(row: ScoreRow): EvaluatedRow {
  const quantity = row.unit ? `${row.label} (${row.unit})` : row.label;

  if (typeof row.truth === "number") {
    const tol = row.tolerancePct ?? 5;
    const figures = row.figures ?? 4;
    const truthDisplay = row.truth.toPrecision(figures);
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
    const studentDisplay = studentVal.toPrecision(figures);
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

export function parseNumber(raw: string | undefined): number | null {
  const text = (raw ?? "").trim().replace("−", "-"); // the page prints a true minus sign, which students copy
  const n = Number(text);
  return text !== "" && Number.isFinite(n) ? n : null;
}
