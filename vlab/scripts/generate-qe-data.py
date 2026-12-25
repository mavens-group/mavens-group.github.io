"""Run the few pw.x calculations shown in the Quantum ESPRESSO lab; writes src/data/qe/runs.json.

For each system: every combination of a few cutoffs with a few cell sizes (molecules) or
k-point meshes (crystals), and one density of states. Molecules are run with and without the
Martyna-Tuckerman correction ("_mt" in the name of a run). `reference` is one run per system with
stricter settings than the page offers, against which the student's answer is marked.
Finished runs are kept, so the script can be stopped and started again. Two runs are done side by side
if they fit in QE_MEMORY_GB (3 by default) together.

    python3 scripts/generate-qe-data.py PSEUDO_DIR src/data/qe/runs.json   # needs pw.x and dos.x
"""
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed

BOHR = 1.889726125
MEMORY_GB = float(os.environ.get("QE_MEMORY_GB", 3))
THREADS = 4  # for each pw.x
SIDE_BY_SIDE = 2
SPECIES = {"H": ("1.008", "H.pbe-kjpaw_psl.1.0.0.UPF"), "C": ("12.011", "C.pbe-n-kjpaw_psl.1.0.0.UPF"),
           "N": ("14.007", "N.pbe-n-kjpaw_psl.1.0.0.UPF"), "Si": ("28.086", "Si.pbe-n-kjpaw_psl.1.0.0.UPF"),
           "Fe": ("55.845", "Fe.pbe-spn-kjpaw_psl.1.0.0.UPF")}
RING = [(1, 0), (.5, .8660254), (-.5, .8660254), (-1, 0), (-.5, -.8660254), (.5, -.8660254)]
# sizes: cell length in angstrom for molecules, n of the n x n x n mesh for crystals
SYSTEMS = {
    "si": dict(name="Silicon", formula="Si", kind="crystal", a=5.469, ibrav=2, electrons=8, dos_k=24, dos_bands=12, dos_from=-13,
               cutoffs=[15, 20, 30, 40, 50], sizes=[2, 4, 6, 8, 10], fixed=(30, 6), reference=(80, 16),
               atoms=[("Si", 0, 0, 0), ("Si", .25, .25, .25)], extra=["occupations = 'fixed'", "nbnd = 8"]),
    "fe": dict(name="Iron", formula="Fe", kind="crystal", a=2.832, ibrav=3, electrons=16, dos_k=20, dos_bands=14, dos_from=-10,
               cutoffs=[30, 40, 50, 60, 70], sizes=[4, 6, 8, 10, 12], fixed=(50, 8),
               atoms=[("Fe", 0, 0, 0)], extra=["occupations = 'smearing'", "smearing = 'mv'", "degauss = 0.02",
                                               "nspin = 2", "starting_magnetization(1) = 0.4"]),
    "benzene": dict(name="Benzene", formula="C₆H₆", kind="molecule", ibrav=1, electrons=30,
                    cutoffs=[20, 25, 30, 40, 50], sizes=[10, 12, 14, 16], fixed=(30, 14), reference=(70, 12),
                    atoms=[("C", 1.396 * x, 1.396 * y, 0) for x, y in RING] + [("H", 2.479 * x, 2.479 * y, 0) for x, y in RING],
                    extra=["occupations = 'fixed'", "nbnd = 21"]),
    "ammonia": dict(name="Ammonia", formula="NH₃", kind="molecule", ibrav=1, electrons=8,
                    cutoffs=[20, 25, 30, 40, 50], sizes=[10, 12, 14, 16], fixed=(30, 14), reference=(80, 12),
                    atoms=[("N", 0, 0, .117), ("H", 0, .938, -.273), ("H", .812, -.469, -.273), ("H", -.812, -.469, -.273)],
                    extra=["occupations = 'fixed'", "nbnd = 10"]),
    "ammonium": dict(name="Ammonium ion", formula="NH₄⁺", kind="molecule", ibrav=1, electrons=8,
                     cutoffs=[20, 25, 30, 40, 50], sizes=[10, 12, 14, 16], fixed=(30, 14), reference=(80, 12),
                     atoms=[("N", 0, 0, 0), ("H", .593, .593, .593), ("H", -.593, -.593, .593), ("H", -.593, .593, -.593), ("H", .593, -.593, -.593)],
                     extra=["occupations = 'fixed'", "tot_charge = 1", "nbnd = 10"]),
}


def scf_input(key, cutoff, size, mt=False):
    s = SYSTEMS[key]
    crystal = s["kind"] == "crystal"
    cell = s["a"] if crystal else size
    species = sorted({a[0] for a in s["atoms"]})
    shift = 0 if crystal else cell / 2
    return "\n".join([
        "&control", "  calculation = 'scf'", f"  prefix = '{key}'", "  outdir = './tmp'", "  pseudo_dir = './pseudo'", "  verbosity = 'high'", "/",
        "&system", f"  ibrav = {s['ibrav']}", f"  celldm(1) = {cell * BOHR:.6f}", f"  nat = {len(s['atoms'])}", f"  ntyp = {len(species)}",
        f"  ecutwfc = {cutoff:.1f}", f"  ecutrho = {cutoff * 8:.1f}", *("  " + line for line in s["extra"]), *(["  assume_isolated = 'mt'"] if mt else []), "/",
        "&electrons", "  conv_thr = 1.0d-6", "  mixing_beta = 0.4", "/",
        "ATOMIC_SPECIES", *(f"  {e}  {SPECIES[e][0]}  {SPECIES[e][1]}" for e in species),
        f"ATOMIC_POSITIONS {'alat' if crystal else 'angstrom'}",
        *(f"  {e}  " + "  ".join(f"{v + shift:.6f}" for v in xyz) for e, *xyz in s["atoms"]),
        *(["K_POINTS automatic", f"  {size} {size} {size} 0 0 0"] if crystal else ["K_POINTS gamma"]), ""])


def density_of_states(key, folder, env, scf_output):
    """Tetrahedron method on a dense mesh centred on the gamma point, from the converged density."""
    s = SYSTEMS[key]
    with open(f"{folder}/scf.in") as handle:
        text = handle.read()
    text = text.replace("'scf'", "'nscf'").replace("occupations = 'fixed'", "occupations = 'tetrahedra_opt'")
    text = text.replace("occupations = 'smearing'", "occupations = 'tetrahedra_opt'")
    text = re.sub(r"  (smearing|degauss|nbnd) = .*\n", "", text)
    text = text.replace("  ibrav", f"  nbnd = {s['dos_bands']}\n  ibrav", 1)
    text = re.sub(r"(K_POINTS automatic\n).*", rf"\1  {s['dos_k']} {s['dos_k']} {s['dos_k']} 0 0 0", text)
    with open(f"{folder}/nscf.in", "w") as handle:
        handle.write(text)
    env = {**env, "OMP_NUM_THREADS": "4"}
    out = subprocess.run(["pw.x", "-in", "nscf.in"], cwd=folder, capture_output=True, text=True, env=env).stdout
    if "JOB DONE." not in out:
        raise RuntimeError(f"{key} dos\n{out[-1500:]}")
    subprocess.run(["dos.x"], cwd=folder, env=env, check=True, capture_output=True, text=True,
                   input=f"&dos\n prefix='{key}', outdir='./tmp', fildos='dos.txt', DeltaE=0.05\n/\n")
    with open(f"{folder}/dos.txt") as handle:
        rows = [[float(v) for v in line.split()] for line in handle if not line.startswith("#")]
    edge = re.findall(r"highest occupied, lowest unoccupied level \(ev\):\s*(-?[\d.]+)", scf_output)  # top of the valence band
    zero = float((edge or re.findall(r"the Fermi energy is\s+(-?[\d.]+)", out))[-1])
    rows = [r for r in rows if s["dos_from"] <= r[0] - zero <= 6]
    result = {"mesh": s["dos_k"], "x": [round(r[0] - zero, 3) for r in rows], "up": [round(r[1], 3) for r in rows]}
    if any("nspin = 2" in line for line in s["extra"]):
        result["down"] = [round(r[2], 3) for r in rows]
    return result


def run_name(cutoff, size, mt):
    return f"{cutoff}_{size}" + ("_mt" if mt else "")


def execute(key, cutoff, size, mt, pseudo, dos=False):
    with tempfile.TemporaryDirectory() as folder:
        os.symlink(os.path.abspath(pseudo), f"{folder}/pseudo")
        with open(f"{folder}/scf.in", "w") as handle:
            handle.write(scf_input(key, cutoff, size, mt))
        env = {**os.environ, "OMP_NUM_THREADS": str(THREADS)}
        out = subprocess.run(["pw.x", "-in", "scf.in"], cwd=folder, capture_output=True, text=True, env=env).stdout
        if "JOB DONE." not in out or "convergence has been achieved" not in out:
            raise RuntimeError(f"{key} {cutoff} {size} {mt}\n{out[-1500:]}")
        if dos:
            return density_of_states(key, folder, env, out)
    number = r"(-?[\d.]+(?:E[-+]\d+)?)"
    run = {"e": float(re.findall(rf"^!\s+total energy\s+=\s*{number}", out, re.M)[-1]),
           "t": [float(v) for v in re.findall(rf"^!?\s+total energy\s+=\s*{number}", out, re.M)],
           "a": [float(v) for v in re.findall(rf"estimated scf accuracy\s+<\s*{number}", out)]}
    edges = re.findall(rf"lowest unoccupied level \(ev\):\s*{number}\s+{number}", out)
    if edges:
        run["gap"] = round(float(edges[-1][1]) - float(edges[-1][0]), 4)
    moment = re.findall(rf"total magnetization\s+=\s*{number}", out)
    if moment:
        run["moment"] = float(moment[-1])
    if SYSTEMS[key]["kind"] == "molecule":
        bands = int(re.search(r"\d+", SYSTEMS[key]["extra"][-1])[0])
        run["levels"] = [float(v) for v in re.findall(r"-?\d+\.\d+", out.split("bands (ev):")[-1])][:bands]
    return run


def smear(levels, homo, sigma=0.12):
    """Density of states of a molecule: two electrons per level, each level a narrow Gaussian."""
    norm = 2 / (sigma * math.sqrt(2 * math.pi))
    low, high = min(levels) - homo - 1, max(levels) - homo + 0.5
    xs = [round(low + 0.03 * i, 2) for i in range(int((high - low) / 0.03) + 1)]
    return {"x": xs, "up": [round(sum(norm * math.exp(-.5 * ((x + homo - e) / sigma) ** 2) for e in levels), 3) for x in xs]}


def memory(key, cutoff, size):
    """What pw.x will need, in GB: it follows the density grid, and was 2.8 at 50 Ry in a 16 angstrom box."""
    return .3 if SYSTEMS[key]["kind"] == "crystal" else min(MEMORY_GB, .1 + 2.8 * (cutoff / 50) ** 1.5 * (size / 16) ** 3)


def in_turn(job, state={"free": MEMORY_GB}, change=threading.Condition()):
    need = memory(*job[:3])
    with change:
        change.wait_for(lambda: state["free"] >= need - 1e-9)
        state["free"] -= need
    try:
        return execute(*job)
    finally:
        with change:
            state["free"] += need
            change.notify_all()


def save(path, data):
    with open(path + ".next", "w") as handle:
        json.dump(data, handle, separators=(",", ":"), ensure_ascii=False)
    os.replace(path + ".next", path)


def main():
    pseudo, path = sys.argv[1:3]
    data = json.load(open(path)) if os.path.exists(path) else {}
    jobs = []
    for key, s in SYSTEMS.items():
        entry = data.setdefault(key, {"runs": {}})
        entry.update({k: s[k] for k in ("name", "formula", "kind", "electrons", "cutoffs", "sizes", "fixed")}, atoms=len(s["atoms"]))
        if s["kind"] == "molecule":
            entry["picture"] = [[a[0], *(round(v, 4) for v in a[1:])] for a in s["atoms"]]
        molecule = s["kind"] == "molecule"
        settings = [(c, n, mt) for c in s["cutoffs"] for n in s["sizes"] for mt in ([False, True] if molecule else [False])]
        jobs += [(key, *p, pseudo) for p in settings if run_name(*p) not in entry["runs"]]
        if "reference" in s and "reference" not in entry:
            jobs.append((key, *s["reference"], molecule, pseudo))
        if not molecule and "dos" not in entry:
            jobs.append((key, *s["fixed"], False, pseudo, True))
    jobs.sort(key=lambda job: memory(*job[:3]))
    print(len(jobs), "runs to do", flush=True)
    with ThreadPoolExecutor(SIDE_BY_SIDE) as pool:
        running = {pool.submit(in_turn, job): job for job in jobs}
        for finished in as_completed(running):
            job, result = running[finished], finished.result()
            entry = data[job[0]]
            if len(job) == 6:
                entry["dos"] = result
            elif job[1:3] == SYSTEMS[job[0]].get("reference"):
                entry["reference"] = {"cutoff": job[1], "size": job[2], "e": result["e"]}
            else:
                entry["runs"][run_name(*job[1:4])] = result
            save(path, data)
            print(*job[:4], flush=True)
    for key, s in SYSTEMS.items():
        entry = data[key]
        for name, run in entry["runs"].items():
            cutoff, size, *mt = name.split("_")
            run["input"] = scf_input(key, int(cutoff), int(size), bool(mt))
        if s["kind"] == "molecule":
            for run in entry["runs"].values():
                levels = run.pop("levels", None)
                if levels and run["input"] == scf_input(key, *s["fixed"]):
                    entry["levels"] = levels
            entry["dos"] = smear(entry["levels"], entry["levels"][s["electrons"] // 2 - 1])
    save(path, data)


if __name__ == "__main__":
    main()
