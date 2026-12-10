export interface LinearFitResult {
  slope: number;
  intercept: number;
  slopeErr: number;
  interceptErr: number;
  r2: number;
  dof: number;
}

export function linearFit(
  points: { x: number; y: number }[],
): LinearFitResult | null {
  const n = points.length;
  if (n < 3) return null;

  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sxy += p.x * p.y;
    sxx += p.x * p.x;
  }

  const denom = n * sxx - sx * sx;
  if (denom < 1e-12) return null;

  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  const meanY = sy / n;

  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    ssTot += (p.y - meanY) ** 2;
    ssRes += (p.y - (slope * p.x + intercept)) ** 2;
  }

  const dof = n - 2;
  const s2 = ssRes / dof;
  const slopeErr = Math.sqrt(Math.max(0, (n * s2) / denom));
  const interceptErr = Math.sqrt(Math.max(0, (s2 * sxx) / denom));
  const r2 = ssTot < 1e-12 ? 0 : 1 - ssRes / ssTot;

  return { slope, intercept, slopeErr, interceptErr, r2, dof };
}

export interface QuadraticFitResult {
  a: number;
  b: number;
  c: number;
  r2: number;
}

/**
 * Ordinary least-squares quadratic fit y = a*x^2 + b*x + c via 3x3 normal equations.
 * Returns null if fewer than 3 points or the normal matrix is singular.
 */
export function quadraticFit(
  points: { x: number; y: number }[],
): QuadraticFitResult | null {
  const n = points.length;
  if (n < 3) return null;

  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let t0 = 0;
  let t1 = 0;
  let t2 = 0;

  for (const p of points) {
    const x2 = p.x * p.x;
    s1 += p.x;
    s2 += x2;
    s3 += x2 * p.x;
    s4 += x2 * x2;
    t0 += p.y;
    t1 += p.x * p.y;
    t2 += x2 * p.y;
  }

  // Augmented 3x4 matrix for [a, b, c]
  const M: [number[], number[], number[]] = [
    [s4, s3, s2, t2],
    [s3, s2, s1, t1],
    [s2, s1, n, t0],
  ];

  // Gaussian elimination with partial pivoting
  for (let col = 0; col < 3; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(M[pivotRow][col]) < 1e-14) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let r = col + 1; r < 3; r++) {
      const factor = M[r][col] / pivot;
      for (let k = col; k < 4; k++) {
        M[r][k] -= factor * M[col][k];
      }
    }
  }

  const c = M[2][3] / M[2][2];
  const b = (M[1][3] - M[1][2] * c) / M[1][1];
  const a = (M[0][3] - M[0][1] * b - M[0][2] * c) / M[0][0];

  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
    return null;
  }

  const meanY = t0 / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const pred = a * p.x * p.x + b * p.x + c;
    ssTot += (p.y - meanY) ** 2;
    ssRes += (p.y - pred) ** 2;
  }
  const r2 = ssTot < 1e-12 ? 0 : 1 - ssRes / ssTot;

  return { a, b, c, r2 };
}
