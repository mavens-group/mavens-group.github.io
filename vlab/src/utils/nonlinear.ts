// The nonlinear pendulum, three integrators and the Lorenz system. Pure functions only.

export type Method = "euler" | "rk2" | "rk4";
export const METHODS: Record<Method, { label: string; order: number }> = {
  euler: { label: "Euler", order: 1 },
  rk2: { label: "Midpoint (RK2)", order: 2 },
  rk4: { label: "Runge–Kutta 4", order: 4 },
};

export type Deriv = (y: number[]) => number[];
const along = (y: number[], k: number[], h: number) => y.map((v, i) => v + h * k[i]);

export function advance(method: Method, f: Deriv, y: number[], h: number): number[] {
  const k1 = f(y);
  if (method === "euler") return along(y, k1, h);
  const k2 = f(along(y, k1, h / 2));
  if (method === "rk2") return along(y, k2, h);
  const k3 = f(along(y, k2, h / 2));
  const k4 = f(along(y, k3, h));
  return y.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

/** State [angle, angular velocity]; w2 = g / L. */
export const pendulum = (w2: number): Deriv => ([th, om]) => [om, -w2 * Math.sin(th)];
export const energy = (w2: number, [th, om]: number[]): number => (om * om) / 2 + w2 * (1 - Math.cos(th));

/** Exact period of a pendulum released from rest, by the arithmetic-geometric mean. */
export function exactPeriod(theta0: number, length: number, g: number): number {
  let [a, b] = [1, Math.cos(theta0 / 2)];
  while (Math.abs(a - b) > 1e-14) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return (2 * Math.PI * Math.sqrt(length / g)) / a;
}

export const ERROR_TIME = 5; // s, the moment at which solvers are compared

/** Largest distance in the phase plane from the true orbit during the first ERROR_TIME seconds. */
export function solverError(method: Method, w2: number, theta0: number, dt: number): number {
  const f = pendulum(w2);
  const fine = 1e-4;
  const per = Math.round(dt / fine);
  let y = [theta0, 0];
  let exact = [theta0, 0];
  let worst = 0;
  for (let i = 0; i < Math.round(ERROR_TIME / dt); i += 1) {
    y = advance(method, f, y, dt);
    for (let k = 0; k < per; k += 1) exact = advance("rk4", f, exact, fine);
    worst = Math.max(worst, Math.hypot(y[0] - exact[0], (y[1] - exact[1]) / Math.sqrt(w2)));
  }
  return worst;
}

export const SIGMA = 10;
export const BETA = 8 / 3;
export const LORENZ_DT = 0.005;
export const lorenz = (rho: number): Deriv => ([x, y, z]) => [SIGMA * (y - x), x * (rho - z) - y, x * y - BETA * z];

/** Largest Lyapunov exponent, averaged over a long orbit (Benettin's method). */
export function lyapunov(rho: number, time = 600): number {
  const f = lorenz(rho);
  let a = [1, 1, 20];
  for (let i = 0; i < 4000; i += 1) a = advance("rk4", f, a, 0.01);
  const d0 = 1e-8;
  let b = [a[0] + d0, a[1], a[2]];
  let sum = 0;
  const steps = Math.round(time / 0.01);
  for (let i = 1; i <= steps; i += 1) {
    a = advance("rk4", f, a, 0.01);
    b = advance("rk4", f, b, 0.01);
    if (i % 20 === 0) {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      sum += Math.log(d / d0);
      b = a.map((v, k) => v + ((b[k] - v) * d0) / d);
    }
  }
  return sum / (steps * 0.01);
}

export interface Hidden {
  g: number;
  method: Method;
  rho: number;
}

export function unknownCase(rng: () => number): Hidden {
  rng(); // the first draw is strongly tied to the seed
  const g = Math.round((1.5 + 22 * rng()) * 100) / 100;
  const method = (Object.keys(METHODS) as Method[])[Math.floor(rng() * 3)];
  const rho = rng() < 0.5 ? Math.round(10 + 8 * rng()) : Math.round(27 + 13 * rng());
  return { g, method, rho };
}
