"""Figure 9.2 of the DFT notes and the numbers quoted in Chapter 9.

Part 1 (printed): energy and free-energy errors of Gaussian, Fermi-Dirac,
Methfessel-Paxton (N = 1, 2) and Marzari-Vanderbilt smearing for a
free-electron density of states D(e) = sqrt(e) with e_F = 1, and the effect of
using the Fermi-Dirac entropy formula with Gaussian occupations.

Part 2 (figure): band energy of one simple-cubic tight-binding band,
e(k) = -2t (cos k_x a + cos k_y a + cos k_z a), t = 1 eV, 30% filled, on
Gamma-centred N x N x N meshes, by sharp occupations, the linear tetrahedron
method, the tetrahedron method with Bloechl's correction, Gaussian smearing
(raw E and (E+F)/2) and Methfessel-Paxton N = 1 (E), all with sigma = 0.4 eV.

Run:  python3 scripts/bz_convergence.py
Writes src/images/bz_convergence.svg.
"""
import itertools
from pathlib import Path

import numpy as np
from scipy.special import erf, erfc, eval_hermite, factorial
from scipy.optimize import brentq
from scipy.integrate import quad
import matplotlib

matplotlib.use("svg")
import matplotlib.pyplot as plt

SQPI = np.sqrt(np.pi)
SQ2 = np.sqrt(2.0)
OUT = Path(__file__).resolve().parent.parent / "src" / "images" / "bz_convergence.svg"


# ---------------------------------------------------------------- smearing
# x = (e - mu) / sigma; occupation f(x); generalised entropy s(x) with ds/dx = -x delta(x)
def occ(kind, x):
    if kind == "gauss":
        return 0.5 * erfc(x)
    if kind.startswith("mp"):
        f = 0.5 * erfc(x)
        for n in range(1, int(kind[2:]) + 1):
            a = (-1) ** n / (factorial(n) * 4**n * SQPI)
            f = f + a * eval_hermite(2 * n - 1, x) * np.exp(-x**2)
        return f
    if kind == "fd":
        return 1 / (1 + np.exp(x))
    if kind == "mv":                      # as in QE's wgauss(ngauss = -1)
        z = x + 1 / SQ2
        return 0.5 * erfc(z) + np.exp(-z**2) / np.sqrt(2 * np.pi)
    raise ValueError(kind)


def entropy(kind, x):
    if kind == "gauss":
        return np.exp(-x**2) / (2 * SQPI)
    if kind.startswith("mp"):
        n = int(kind[2:])
        a = (-1) ** n / (factorial(n) * 4**n * SQPI)
        return 0.5 * a * eval_hermite(2 * n, x) * np.exp(-x**2)
    if kind == "fd":
        return fd_entropy(occ("fd", x))
    if kind == "mv":
        z = x + 1 / SQ2
        return z * np.exp(-z**2) / np.sqrt(2 * np.pi)
    raise ValueError(kind)


def fd_entropy(f):
    f = np.clip(f, 1e-300, 1 - 1e-16)
    return -(f * np.log(f) + (1 - f) * np.log(1 - f))


def free_electron_errors(kind, sigma, fd_formula=False):
    """E - E0 and F - E0 for D(e) = sqrt(e), N chosen so that e_F = 1."""
    dos = lambda e: np.sqrt(e)
    n_el, e0 = 2 / 3, 2 / 5
    top = lambda mu: mu + 12 * sigma
    count = lambda mu: quad(lambda e: dos(e) * occ(kind, (e - mu) / sigma), 0, top(mu),
                            points=[mu], limit=400)[0]
    mu = brentq(lambda m: count(m) - n_el, 0.5, 1.5, xtol=1e-14)
    E = quad(lambda e: e * dos(e) * occ(kind, (e - mu) / sigma), 0, top(mu),
             points=[mu], limit=400)[0]
    s = (lambda x: fd_entropy(occ(kind, x))) if fd_formula else (lambda x: entropy(kind, x))
    S = quad(lambda e: dos(e) * s((e - mu) / sigma), 0, top(mu), points=[mu], limit=400)[0]
    return E - e0, E - sigma * S - e0


# ------------------------------------------------------------- tetrahedra
def tet_weights(e, ef):
    """Bloechl (1994) integration weights, filled fraction and DOS per unit
    tetrahedron volume. e: (M, 4) vertex energies in any order."""
    order = np.argsort(e, axis=1)
    e1, e2, e3, e4 = np.take_along_axis(e, order, 1).T
    M = e.shape[0]
    w = np.zeros((M, 4)); fill = np.zeros(M); dos = np.zeros(M)
    E = ef
    c = E >= e4
    w[c] = 0.25; fill[c] = 1
    c = (E >= e1) & (E < e2)
    if c.any():
        d = E - e1[c]; a, b, g = e2[c] - e1[c], e3[c] - e1[c], e4[c] - e1[c]
        C = d**3 / (4 * a * b * g)
        w[c, 0] = C * (4 - d * (1 / a + 1 / b + 1 / g))
        w[c, 1], w[c, 2], w[c, 3] = C * d / a, C * d / b, C * d / g
        fill[c] = d**3 / (a * b * g); dos[c] = 3 * d**2 / (a * b * g)
    c = (E >= e2) & (E < e3)
    if c.any():
        E1, E2, E3, E4 = e1[c], e2[c], e3[c], e4[c]
        e21, e31, e41, e32, e42 = E2 - E1, E3 - E1, E4 - E1, E3 - E2, E4 - E2
        C1 = (E - E1) ** 2 / (4 * e41 * e31)
        C2 = (E - E1) * (E - E2) * (E3 - E) / (4 * e41 * e32 * e31)
        C3 = (E - E2) ** 2 * (E4 - E) / (4 * e42 * e32 * e41)
        w[c, 0] = C1 + (C1 + C2) * (E3 - E) / e31 + (C1 + C2 + C3) * (E4 - E) / e41
        w[c, 1] = C1 + C2 + C3 + (C2 + C3) * (E3 - E) / e32 + C3 * (E4 - E) / e42
        w[c, 2] = (C1 + C2) * (E - E1) / e31 + (C2 + C3) * (E - E2) / e32
        w[c, 3] = (C1 + C2 + C3) * (E - E1) / e41 + C3 * (E - E2) / e42
        fill[c] = w[c].sum(1)
        dos[c] = (3 * e21 + 6 * (E - E2) - 3 * (e31 + e42) * (E - E2) ** 2 / (e32 * e42)) / (e31 * e41)
    c = (E >= e3) & (E < e4)
    if c.any():
        d = e4[c] - E; a, b, g = e4[c] - e1[c], e4[c] - e2[c], e4[c] - e3[c]
        C = d**3 / (4 * a * b * g)
        w[c, 0], w[c, 1], w[c, 2] = 0.25 - C * d / a, 0.25 - C * d / b, 0.25 - C * d / g
        w[c, 3] = 0.25 - C * (4 - d * (1 / a + 1 / b + 1 / g))
        fill[c] = 1 - d**3 / (a * b * g); dos[c] = 3 * d**2 / (a * b * g)
    out = np.zeros_like(w)
    np.put_along_axis(out, order, w, 1)
    return out, fill, dos


FILL = 0.3
T = 1.0     # hopping, eV
SIGMA = 0.4  # eV
# six tetrahedra sharing the cube diagonal (0,0,0)-(1,1,1)
TETS = [[(0, 0, 0)] + [tuple(int(sum(1 for j in range(i + 1) if p[j] == ax)) for ax in range(3))
                      for i in range(3)] for p in itertools.permutations(range(3))]


def band(u):
    return -2 * T * np.cos(2 * np.pi * u).sum(-1)


def mesh(N):
    return np.array(list(itertools.product(range(N), repeat=3)))


def e_tetra(N, bloechl):
    idx = mesh(N)
    eps = band(idx / N).reshape(N, N, N)
    ev = np.concatenate([np.stack([eps[tuple(((idx + v) % N).T)] for v in t], 1) for t in TETS])
    vol = 1 / len(ev)
    ef = brentq(lambda x: tet_weights(ev, x)[1].sum() * vol - FILL, -7, 7, xtol=1e-13)
    w, _, dos = tet_weights(ev, ef)
    w = w * vol
    if bloechl:
        w = w + (dos * vol)[:, None] / 40 * (ev.sum(1)[:, None] - 4 * ev)
    return (w * ev).sum()


def e_sharp(N):
    eps = np.sort(band(mesh(N) / N))
    m = FILL * len(eps); k = int(m)
    return (eps[:k].sum() + (m - k) * eps[k]) / len(eps)


def e_smeared(N, kind):
    eps = band(mesh(N) / N)
    mu = brentq(lambda m: occ(kind, (eps - m) / SIGMA).mean() - FILL, -7, 7, xtol=1e-14)
    x = (eps - mu) / SIGMA
    E = (eps * occ(kind, x)).mean()
    F = E - SIGMA * entropy(kind, x).mean()
    return E, F


def main():
    print("Free-electron DOS, sigma = 0.08 e_F; error and power of sigma (fit over 0.02-0.08):")
    sig = np.array([0.02, 0.04, 0.08])
    for kind, fdf in [("gauss", False), ("gauss", True), ("fd", False), ("mp1", False), ("mv", False)]:
        r = np.array([free_electron_errors(kind, s, fdf) for s in sig])
        avg = r.mean(1)
        p = lambda e: np.polyfit(np.log(sig), np.log(np.abs(e)), 1)[0]
        lab = kind + (" with FD entropy" if fdf else "")
        print(f"  {lab:22s} E {r[-1,0]:+.2e} (σ^{p(r[:,0]):.1f})  F {r[-1,1]:+.2e} (σ^{p(r[:,1]):.1f})"
              f"  (E+F)/2 {avg[-1]:+.2e} (σ^{p(avg):.1f})")
    x = np.linspace(-6, 6, 120001)
    for kind in ["mp1", "mp2", "mv"]:
        f = occ(kind, x)
        print(f"  occupation range {kind}: [{f.min():.4f}, {f.max():.4f}]")

    ref = {N: e_tetra(N, False) for N in (96, 128)}
    e_ref = (128**2 * ref[128] - 96**2 * ref[96]) / (128**2 - 96**2)
    print(f"\nTB band: reference band energy {e_ref:.9f} eV (Richardson, linear tetrahedra 96/128);"
          f" Bloechl N=160 gives {e_tetra(160, True):.9f}")
    Ns = list(range(6, 49, 2))
    err = {k: [] for k in ("sharp", "lin", "bl", "gaussE", "gauss", "mp1")}
    for N in Ns:
        err["sharp"].append(e_sharp(N) - e_ref)
        err["lin"].append(e_tetra(N, False) - e_ref)
        err["bl"].append(e_tetra(N, True) - e_ref)
        g = e_smeared(N, "gauss")
        err["gaussE"].append(g[0] - e_ref)
        err["gauss"].append(np.mean(g) - e_ref)
        err["mp1"].append(e_smeared(N, "mp1")[0] - e_ref)
    err = {k: np.abs(np.array(v)) for k, v in err.items()}
    Ns = np.array(Ns)
    for k in err:
        sel = Ns >= 12
        print(f"  {k:6s} N=12: {err[k][Ns == 12][0]:.1e}  N=24: {err[k][Ns == 24][0]:.1e}"
              f"  N=48: {err[k][-1]:.1e}  fitted slope (N>=12): "
              f"{np.polyfit(np.log(Ns[sel]), np.log(err[k][sel]), 1)[0]:.2f}")
    lim = {k: abs((np.mean(e_smeared(96, k)) if k == "gauss" else e_smeared(96, k)[0]) - e_ref)
           for k in ("gauss", "mp1")}
    print(f"  smearing limit at N=96: Gaussian (E+F)/2 {lim['gauss']:.1e}, MP1 E {lim['mp1']:.1e} eV")

    plt.rcParams.update({"font.family": "serif", "font.serif": ["Georgia", "DejaVu Serif"],
                         "svg.fonttype": "none", "font.size": 11})
    fig, ax = plt.subplots(figsize=(6.4, 4.9), dpi=100)
    fig.patch.set_facecolor("#fafaf8"); ax.set_facecolor("#fafaf8")
    style = [("sharp", "Sharp occupations", "#257de0", "o", "-"),
             ("lin", "Linear tetrahedron", "#f47230", "s", "--"),
             ("bl", "Tetrahedron + Blöchl correction", "#00b894", "^", "-."),
             ("gaussE", "Gaussian, E, σ = 0.4 eV", "#008a17", "o", (0, (1, 1))),
             ("gauss", "Gaussian, (E+F)/2, σ = 0.4 eV", "#9a6b00", "D", ":"),
             ("mp1", "Methfessel–Paxton N = 1, E, σ = 0.4 eV", "#b0479a", "v", (0, (5, 1, 1, 1)))]
    for key, lab, col, mk, ls in style:
        ax.loglog(Ns, err[key], color=col, marker=mk, ms=4.5, lw=1.6, ls=ls, label=lab)
    guide = 2.0 * (Ns / 12.0) ** -2 * err["lin"][Ns == 12][0] / 2.0
    ax.loglog(Ns, guide * 0.45, color="#888", lw=1, ls="-")
    ax.text(30, guide[Ns == 30][0] * 0.33, r"$\propto N^{-2}$", color="#666", fontsize=10)
    ax.set_xlabel(r"k-points per direction $N$  (mesh $N\times N\times N$)", color="#333")
    ax.set_ylabel("|error in band energy|  (eV per cell)", color="#333")
    ax.set_xticks([6, 8, 12, 16, 24, 32, 48]); ax.set_xticklabels(["6", "8", "12", "16", "24", "32", "48"])
    ax.minorticks_off()
    ax.grid(True, which="major", color="#ddd", lw=0.6); ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color("#666")
    ax.tick_params(colors="#444")
    ax.set_title("One tight-binding band (t = 1 eV), 30% filled", fontsize=12, color="#2c2c2c")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.16), ncol=2, frameon=False,
              fontsize=9, handlelength=3)
    fig.tight_layout()
    fig.savefig(OUT, facecolor=fig.get_facecolor())
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
