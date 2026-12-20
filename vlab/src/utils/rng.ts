// Small seeded PRNG so an "unknown sample" is reproducible while it's on screen
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Standard normal draw via Box-Muller transform; guards against log(0)
export function gaussian(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** A number of random, independent events (such as photons) when `mean` are expected. */
export function poisson(mean: number, rng: () => number): number {
  if (mean > 60) return Math.max(0, Math.round(mean + Math.sqrt(mean) * gaussian(rng)));
  const limit = Math.exp(-mean);
  let events = 0;
  for (let p = rng(); p > limit; p *= rng()) events += 1;
  return events;
}
