export interface FittedPeak {
  x0: number;
  x0Err: number;
  w: number;
  wErr: number;
  A: number;
  AErr: number;
}

export interface PeakFitResult {
  peaks: FittedPeak[];
  b0: number;
  b1: number;
  curve: { x: number; y: number }[];
  ssr: number;
  dof: number;
  converged: boolean;
  window: [number, number];
}

const FOUR_LN2 = 4 * Math.LN2;

function movingAverage5(ys: number[]): number[] {
  const n = ys.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let cnt = 0;
    const lo = Math.max(0, i - 2);
    const hi = Math.min(n - 1, i + 2);
    for (let j = lo; j <= hi; j++) {
      sum += ys[j];
      cnt++;
    }
    out[i] = sum / cnt;
  }
  return out;
}

function solveLinear(A: number[][], b: number[]): number[] | null {
  const p = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < p; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < p; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-15) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const piv = M[col][col];
    for (let r = col + 1; r < p; r++) {
      const factor = M[r][col] / piv;
      for (let k = col; k <= p; k++) {
        M[r][k] -= factor * M[col][k];
      }
    }
  }

  const x = new Array<number>(p).fill(0);
  for (let i = p - 1; i >= 0; i--) {
    let sum = M[i][p];
    for (let j = i + 1; j < p; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = sum / M[i][i];
    if (!Number.isFinite(x[i])) return null;
  }
  return x;
}

function invertMatrix(A: number[][]): number[][] | null {
  const p = A.length;
  const M = A.map((row, i) => {
    const ext = new Array<number>(2 * p).fill(0);
    for (let j = 0; j < p; j++) ext[j] = row[j];
    ext[p + i] = 1;
    return ext;
  });

  for (let col = 0; col < p; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < p; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-15) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const piv = M[col][col];
    for (let j = col; j < 2 * p; j++) {
      M[col][j] /= piv;
    }
    for (let r = 0; r < p; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j < 2 * p; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }

  const inv = M.map((row) => row.slice(p));
  for (let i = 0; i < p; i++) {
    for (let j = 0; j < p; j++) {
      if (!Number.isFinite(inv[i][j])) return null;
    }
  }
  return inv;
}

function evalModel(x: number, xRef: number, params: number[], k: number): number {
  let y = params[3 * k] + params[3 * k + 1] * (x - xRef);
  for (let j = 0; j < k; j++) {
    const A = params[3 * j];
    const x0 = params[3 * j + 1];
    const w = params[3 * j + 2];
    const u = (x - x0) / w;
    y += A * Math.exp(-FOUR_LN2 * u * u);
  }
  return y;
}

export function fitPeaks(
  data: { x: number; y: number }[],
  centers: number[],
): PeakFitResult | null {
  if (data.length < 5 || centers.length === 0) return null;

  const sortedCenters = [...centers].sort((a, b) => a - b);
  const k = sortedCenters.length;
  const p = 3 * k + 2;

  const xsAll = data.map((d) => d.x);
  const ysAll = data.map((d) => d.y);
  const smooth = movingAverage5(ysAll);

  // Estimate initial (A, x0, w) for each peak from the 5-point moving average
  const initPeaks: Array<{ A: number; x0: number; w: number }> = [];
  for (let j = 0; j < k; j++) {
    const c = sortedCenters[j];
    let minNeighborDist = Infinity;
    for (let m = 0; m < k; m++) {
      if (m !== j) {
        minNeighborDist = Math.min(minNeighborDist, Math.abs(sortedCenters[m] - c));
      }
    }
    const snapRadius = k === 1 ? 0.8 : Math.min(0.45, 0.38 * minNeighborDist);

    let peakIdx = -1;
    let peakVal = -Infinity;
    for (let i = 0; i < data.length; i++) {
      if (Math.abs(xsAll[i] - c) <= snapRadius && smooth[i] > peakVal) {
        peakVal = smooth[i];
        peakIdx = i;
      }
    }
    if (peakIdx < 0) {
      // Nearest index fallback
      let bestDist = Infinity;
      for (let i = 0; i < data.length; i++) {
        const d = Math.abs(xsAll[i] - c);
        if (d < bestDist) {
          bestDist = d;
          peakIdx = i;
        }
      }
    }

    const x0 = xsAll[peakIdx];
    let bg = Infinity;
    for (let i = 0; i < data.length; i++) {
      if (Math.abs(xsAll[i] - x0) <= 2.5 && smooth[i] < bg) {
        bg = smooth[i];
      }
    }
    if (!Number.isFinite(bg)) bg = 0;

    const A = Math.max(smooth[peakIdx] - bg, 1);
    const halfH = bg + A / 2;

    let leftX: number | null = null;
    for (let i = peakIdx; i > 0; i--) {
      if (xsAll[peakIdx] - xsAll[i] > 2.5) break;
      if (smooth[i] < halfH) {
        const y0 = smooth[i];
        const y1 = smooth[i + 1];
        leftX =
          Math.abs(y1 - y0) > 1e-12
            ? xsAll[i] + ((halfH - y0) * (xsAll[i + 1] - xsAll[i])) / (y1 - y0)
            : xsAll[i];
        break;
      }
    }
    let rightX: number | null = null;
    for (let i = peakIdx; i < data.length - 1; i++) {
      if (xsAll[i] - xsAll[peakIdx] > 2.5) break;
      if (smooth[i] < halfH) {
        const y0 = smooth[i - 1];
        const y1 = smooth[i];
        rightX =
          Math.abs(y1 - y0) > 1e-12
            ? xsAll[i - 1] + ((halfH - y0) * (xsAll[i] - xsAll[i - 1])) / (y1 - y0)
            : xsAll[i];
        break;
      }
    }

    let w = 0.25;
    if (leftX !== null && rightX !== null && rightX > leftX) {
      w = rightX - leftX;
    } else if (leftX !== null && x0 > leftX) {
      w = 2 * (x0 - leftX);
    } else if (rightX !== null && rightX > x0) {
      w = 2 * (rightX - x0);
    }
    w = Math.min(2.5, Math.max(0.05, w));

    initPeaks.push({ A, x0, w });
  }

  const wBar = initPeaks.reduce((s, pk) => s + pk.w, 0) / k;
  const pad = Math.min(2.5, Math.max(1.5 * wBar, 0.35));
  const minCenter = Math.min(...sortedCenters);
  const maxCenter = Math.max(...sortedCenters);
  const winLo = minCenter - pad;
  const winHi = maxCenter + pad;

  const winData = data.filter((d) => d.x >= winLo && d.x <= winHi);
  const n = winData.length;
  if (n <= p) return null;

  const xRef = 0.5 * (winData[0].x + winData[n - 1].x);

  // Estimate linear background from window endpoints
  const edgeCount = Math.min(3, Math.floor(n / 4));
  let leftY = winData[0].y;
  let rightY = winData[n - 1].y;
  let leftXMean = winData[0].x;
  let rightXMean = winData[n - 1].x;
  if (edgeCount >= 2) {
    leftY = 0;
    rightY = 0;
    leftXMean = 0;
    rightXMean = 0;
    for (let i = 0; i < edgeCount; i++) {
      leftY += winData[i].y;
      leftXMean += winData[i].x;
      rightY += winData[n - 1 - i].y;
      rightXMean += winData[n - 1 - i].x;
    }
    leftY /= edgeCount;
    leftXMean /= edgeCount;
    rightY /= edgeCount;
    rightXMean /= edgeCount;
  }
  const b1Init =
    Math.abs(rightXMean - leftXMean) > 1e-6 ? (rightY - leftY) / (rightXMean - leftXMean) : 0;
  const b0Init = 0.5 * (leftY + rightY) - b1Init * (0.5 * (leftXMean + rightXMean) - xRef);

  const params = new Array<number>(p);
  for (let j = 0; j < k; j++) {
    params[3 * j] = initPeaks[j].A;
    params[3 * j + 1] = initPeaks[j].x0;
    params[3 * j + 2] = initPeaks[j].w;
  }
  params[3 * k] = b0Init;
  params[3 * k + 1] = b1Init;

  function computeSSR(prms: number[]): number {
    let ssr = 0;
    for (let i = 0; i < n; i++) {
      const r = winData[i].y - evalModel(winData[i].x, xRef, prms, k);
      ssr += r * r;
    }
    return ssr;
  }

  let ssr = computeSSR(params);
  let lambda = 1e-3;
  let converged = false;
  const maxIter = 100;

  for (let iter = 0; iter < maxIter; iter++) {
    const H: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
    const g = new Array<number>(p).fill(0);
    const Jrow = new Array<number>(p);

    for (let i = 0; i < n; i++) {
      const xi = winData[i].x;
      const yi = winData[i].y;
      const dxRef = xi - xRef;
      let pred = params[3 * k] + params[3 * k + 1] * dxRef;

      for (let j = 0; j < k; j++) {
        const A = params[3 * j];
        const x0 = params[3 * j + 1];
        const w = params[3 * j + 2];
        const u = (xi - x0) / w;
        const E = Math.exp(-FOUR_LN2 * u * u);
        pred += A * E;
        Jrow[3 * j] = E;
        Jrow[3 * j + 1] = (A * E * 2 * FOUR_LN2 * u) / w;
        Jrow[3 * j + 2] = (A * E * 2 * FOUR_LN2 * u * u) / w;
      }
      Jrow[3 * k] = 1;
      Jrow[3 * k + 1] = dxRef;

      const r = yi - pred;
      for (let a = 0; a < p; a++) {
        const ja = Jrow[a];
        g[a] += ja * r;
        for (let b = a; b < p; b++) {
          H[a][b] += ja * Jrow[b];
        }
      }
    }

    for (let a = 0; a < p; a++) {
      for (let b = 0; b < a; b++) {
        H[a][b] = H[b][a];
      }
    }

    const Hlambda = H.map((row, a) => {
      const copy = [...row];
      copy[a] = copy[a] * (1 + lambda) + lambda * 1e-6;
      return copy;
    });

    const delta = solveLinear(Hlambda, g);
    if (!delta) {
      lambda *= 10;
      if (lambda > 1e12) break;
      continue;
    }

    const cand = params.map((v, idx) => v + delta[idx]);
    let valid = true;
    for (let j = 0; j < k; j++) {
      const A = cand[3 * j];
      const x0 = cand[3 * j + 1];
      const w = cand[3 * j + 2];
      if (
        !Number.isFinite(A) ||
        !Number.isFinite(x0) ||
        !Number.isFinite(w) ||
        A <= 0 ||
        w <= 1e-3 ||
        w > 10 ||
        x0 < winLo - 0.5 ||
        x0 > winHi + 0.5
      ) {
        valid = false;
        break;
      }
    }
    if (!Number.isFinite(cand[3 * k]) || !Number.isFinite(cand[3 * k + 1])) {
      valid = false;
    }

    if (!valid) {
      lambda *= 10;
      if (lambda > 1e12) break;
      continue;
    }

    const candSSR = computeSSR(cand);
    if (Number.isFinite(candSSR) && candSSR < ssr) {
      const relChange = (ssr - candSSR) / Math.max(ssr, 1e-15);
      for (let idx = 0; idx < p; idx++) params[idx] = cand[idx];
      ssr = candSSR;
      lambda = Math.max(lambda / 10, 1e-12);
      if (relChange < 1e-9) {
        converged = true;
        break;
      }
    } else {
      lambda *= 10;
      if (lambda > 1e12) break;
    }
  }

  // Build final J^T J at solution to compute parameter standard errors
  const JTJ: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const Jrow = new Array<number>(p);
  for (let i = 0; i < n; i++) {
    const xi = winData[i].x;
    const dxRef = xi - xRef;
    for (let j = 0; j < k; j++) {
      const A = params[3 * j];
      const x0 = params[3 * j + 1];
      const w = params[3 * j + 2];
      const u = (xi - x0) / w;
      const E = Math.exp(-FOUR_LN2 * u * u);
      Jrow[3 * j] = E;
      Jrow[3 * j + 1] = (A * E * 2 * FOUR_LN2 * u) / w;
      Jrow[3 * j + 2] = (A * E * 2 * FOUR_LN2 * u * u) / w;
    }
    Jrow[3 * k] = 1;
    Jrow[3 * k + 1] = dxRef;
    for (let a = 0; a < p; a++) {
      for (let b = a; b < p; b++) {
        JTJ[a][b] += Jrow[a] * Jrow[b];
      }
    }
  }
  for (let a = 0; a < p; a++) {
    for (let b = 0; b < a; b++) {
      JTJ[a][b] = JTJ[b][a];
    }
  }

  const invJTJ = invertMatrix(JTJ);
  if (!invJTJ) return null;

  const dof = n - p;
  const sigma2 = ssr / dof;
  const peaks: FittedPeak[] = [];
  for (let j = 0; j < k; j++) {
    const A = params[3 * j];
    const x0 = params[3 * j + 1];
    const w = params[3 * j + 2];
    const AErr = Math.sqrt(Math.max(0, sigma2 * invJTJ[3 * j][3 * j]));
    const x0Err = Math.sqrt(Math.max(0, sigma2 * invJTJ[3 * j + 1][3 * j + 1]));
    const wErr = Math.sqrt(Math.max(0, sigma2 * invJTJ[3 * j + 2][3 * j + 2]));
    if (!Number.isFinite(A) || !Number.isFinite(x0) || !Number.isFinite(w) || A <= 0 || w <= 0) {
      return null;
    }
    peaks.push({ x0, x0Err, w, wErr, A, AErr });
  }

  const b1 = params[3 * k + 1];
  const b0 = params[3 * k] - b1 * xRef;
  const curve = winData.map((pt) => ({
    x: pt.x,
    y: evalModel(pt.x, xRef, params, k),
  }));

  return {
    peaks,
    b0,
    b1,
    curve,
    ssr,
    dof,
    converged,
    window: [winData[0].x, winData[n - 1].x],
  };
}
