# Quantum ESPRESSO data

`runs.json` holds the real `pw.x` 7.5 runs (PBE, PAW) that the lab plays back, for silicon, iron, benzene, ammonia and the ammonium ion: a few cutoffs combined with a few k-point meshes (crystals) or box sizes (molecules), plus one density of states each. Molecules are run with and without the Martyna–Tuckerman correction (names ending in `_mt`). `reference` is one stricter run, against which the convergence task is marked. It is written by `scripts/generate-qe-data.py`. Do not edit the numbers by hand.

The folders hold inputs and tables from the earlier version of the lab.
