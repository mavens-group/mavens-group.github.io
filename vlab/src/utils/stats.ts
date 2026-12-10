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
