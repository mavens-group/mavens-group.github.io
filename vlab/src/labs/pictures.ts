// Home-page line drawings, computed from the same models and data the labs use.
import { QE_REFERENCE_DATA } from "../data/qeReferenceData";
import { HALL_PRESETS, transport } from "../utils/hall";
import { solveHarmonicOscillator } from "../utils/numerov";
import { UV_PRESETS, scan, type Film } from "../utils/uvvis";
import type { Picture } from "./registry";

const range = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
const peak = (x: number, centre: number, width: number) => Math.exp(-4 * Math.LN2 * ((x - centre) / width) ** 2);

const ZNO: Array<[number, number]> = [[31.77, 57], [34.42, 44], [36.25, 100], [47.54, 23], [56.6, 32], [62.86, 29], [66.38, 4], [67.96, 25], [69.1, 14], [72.56, 2], [76.95, 4]];
const PVP: Array<[number, number, number]> = [[3440, 220, 22], [2950, 40, 18], [1660, 30, 55], [1425, 35, 20], [1290, 40, 14], [460, 110, 38]];

export const pxrdPicture = (): Picture => [range(28, 80, 1300).map((x) => [x, ZNO.reduce((a, [c, i]) => a + i * peak(x, c, 0.45), 0)])];
export const ftirPicture = (): Picture => [range(4000, 400, 900).map((x, i) => [i, -PVP.reduce((a, [c, w, d]) => a + d * peak(x, c, w), 0)])];
export const uvvisPicture = (): Picture =>
  (["medium", "thin"] as Film[]).map((specimen) => scan({ ...UV_PRESETS.ZnO, R: 3 }, { specimen, slitNm: 1, averages: 16 }, () => 0).slice(30, 400).map((a, i) => [i, a]));
export const qePicture = (): Picture => [QE_REFERENCE_DATA.benzene.dos.map((p) => [p.energy, p.dos])];
export const schrodingerPicture = (): Picture =>
  [0, 1, 2].map((quantumNumber) => solveHarmonicOscillator({ quantumNumber, omega: 1, halfIntervals: 240 }).points.filter((p) => Math.abs(p.x) < 5).map((p) => [p.x, 1.1 * quantumNumber + p.psi]));
export const hallPicture = (): Picture =>
  (["p-Ge", "n-Ge"] as const).map((k) => range(250, 500, 200).map((T) => [T, transport(HALL_PRESETS[k], T, 0.1).rH]));
export function lorenzPicture(): Picture {
  let [x, y, z] = [1, 1, 20];
  const h = 0.004;
  const line: Array<[number, number]> = [];
  for (let i = 0; i < 9000; i += 1) {
    [x, y, z] = [x + h * 10 * (y - x), y + h * (x * (28 - z) - y), z + h * (x * y - (8 / 3) * z)];
    if (i > 500 && i % 3 === 0) line.push([x, z]);
  }
  return [line];
}
