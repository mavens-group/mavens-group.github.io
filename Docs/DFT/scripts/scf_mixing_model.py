"""Figure 10.2 of the DFT notes: SCF mixing schemes on a linearised Lindhard model.

Residual iteration R = (J - 1) e with J(G) = 1 - eps(G), eps the static Lindhard
dielectric function of a free-electron gas with the density of Al (r_s = 2.07),
for all distinct |G| of a cubic cell of edge L up to GMAX. Each mode is weighted
by its multiplicity in the residual norm.

Run:  python3 scripts/scf_mixing_model.py
Writes src/images/scf_mixing_model.svg and prints the iteration counts and the
estimates quoted in Chapter 10, including the bcc Fe worked example.
"""
from pathlib import Path

import numpy as np
import matplotlib

matplotlib.use("svg")
import matplotlib.pyplot as plt

A0 = 0.529177          # bohr in Angstrom
L = 40.0               # cell edge, Angstrom
GMAX = 8.0             # largest |G| kept, 1/Angstrom
TOL = 1e-6             # stop when ||R|| / ||R0|| < TOL
SEED = 7
OUT = Path(__file__).resolve().parent.parent / "src" / "images" / "scf_mixing_model.svg"


def free_electron(rs):
    """Fermi and Thomas-Fermi wavevectors (1/Angstrom) for density parameter rs."""
    kf = (9 * np.pi / 4) ** (1 / 3) / rs          # bohr^-1
    ktf = np.sqrt(4 * kf / np.pi)                  # k_TF^2 = 4 k_F / (pi a0), bohr^-1
    return kf / A0, ktf / A0


def lindhard_f(x):
    """Static Lindhard function F(x), x = q / 2k_F, with F(0) = 1 and F(1) = 1/2."""
    x = np.asarray(x, float)
    out = np.full_like(x, 0.5)
    ok = np.abs(x - 1) > 1e-12
    xx = x[ok]
    out[ok] = 0.5 + (1 - xx**2) / (4 * xx) * np.log(np.abs((1 + xx) / (1 - xx)))
    return out


def modes(edge, gmax):
    """Distinct |G| of a cubic cell and their multiplicities."""
    nmax = int(gmax * edge / (2 * np.pi)) + 1
    r = np.arange(-nmax, nmax + 1)
    s = (r[:, None, None] ** 2 + r[None, :, None] ** 2 + r[None, None, :] ** 2).ravel()
    s = s[(s > 0) & (2 * np.pi / edge * np.sqrt(s) <= gmax)]
    vals, mult = np.unique(s, return_counts=True)
    return 2 * np.pi / edge * np.sqrt(vals), mult


def run(eps, w, scheme, alpha, precond, m=8, nit=1400, seed=SEED):
    """Iterate one mixing scheme; return the relative residual history."""
    rng = np.random.default_rng(seed)
    e = rng.normal(size=eps.size)                 # error amplitude per mode
    norm = lambda v: np.sqrt(np.sum(w * v * v))
    R = -eps * e
    r0 = norm(R)
    hist = [1.0]
    X, F = [], []
    for _ in range(nit):
        if scheme == "linear":
            e = e + alpha * precond * R
        else:                                     # Pulay / Anderson
            X.append(e.copy()); F.append(R.copy())
            X, F = X[-m:], F[-m:]
            Rm = np.array(F)
            k = len(F)
            A = np.zeros((k + 1, k + 1))
            A[:k, :k] = (Rm * w) @ Rm.T
            A[:k, k] = A[k, :k] = 1
            rhs = np.zeros(k + 1); rhs[k] = 1
            c = np.linalg.lstsq(A, rhs, rcond=None)[0][:k]
            e = sum(ci * (xi + alpha * precond * ri) for ci, xi, ri in zip(c, X, F))
        R = -eps * e
        hist.append(norm(R) / r0)
        if hist[-1] < TOL or not np.isfinite(hist[-1]) or hist[-1] > 1e8:
            break
    return np.array(hist)


def fe_example(ktf=3.9, a=2.87, k0=2.0, gmax=GMAX):
    """Worked example of Chapter 10: Thomas-Fermi model of bcc Fe, charge channel only.

    1-atom cell: reciprocal lattice fcc, G = (2 pi / a)(h, k, l) with h + k + l even.
    128-atom cell (4x4x4 conventional): simple cubic, G = (2 pi / 4a)(h, k, l).
    Kerker uses k0 = 2 1/A, deliberately not k_TF: with k0 = k_TF the Thomas-Fermi
    model is cured exactly, which no real metal allows.
    """
    def lattice(step, fcc):
        nmax = int(gmax / step) + 1
        r = np.arange(-nmax, nmax + 1)
        h, k, l = np.meshgrid(r, r, r, indexing="ij")
        ok = (h**2 + k**2 + l**2 > 0)
        if fcc:
            ok &= (h + k + l) % 2 == 0
        s = (h**2 + k**2 + l**2)[ok]
        s = s[step * np.sqrt(s) <= gmax]
        vals, mult = np.unique(s, return_counts=True)
        return step * np.sqrt(vals), mult

    print(f"\nbcc Fe, Thomas-Fermi k_TF = {ktf} 1/A, Kerker k0 = {k0} 1/A; iterations to {TOL:g}:")
    for name, step, fcc in [("1-atom cell", 2 * np.pi / a, True),
                            ("128-atom cell", 2 * np.pi / (4 * a), False)]:
        G, mult = lattice(step, fcc)
        eps = 1 + ktf**2 / G**2
        kerker = G**2 / (G**2 + k0**2)
        ones = np.ones_like(G)
        aopt = 2 / (eps.min() + eps.max())
        print(f"  {name}: {G.size} distinct |G|, eps_max {eps.max():.1f}")
        for label, scheme, alpha, pre in [
                (f"linear, optimal alpha = {aopt:.3f}", "linear", aopt, ones),
                ("Pulay m = 8, alpha = 0.8 x optimal", "pulay", 0.8 * aopt, ones),
                ("Kerker, alpha = 0.4", "linear", 0.4, kerker),
                ("Pulay + Kerker, alpha = 0.4", "pulay", 0.4, kerker)]:
            h = run(eps, mult, scheme, alpha, pre, nit=5000)
            print(f"    {label}: {len(h) - 1 if h[-1] < TOL else 'not converged'}")


def main():
    kf, ktf = free_electron(2.07)
    G, mult = modes(L, GMAX)
    eps = 1 + ktf**2 / G**2 * lindhard_f(G / (2 * kf))
    kerker = G**2 / (G**2 + ktf**2)
    ones = np.ones_like(G)
    aopt = 2 / (eps.min() + eps.max())

    print(f"Al: k_F = {kf:.3f}, k_TF = {ktf:.3f} 1/A")
    print(f"{G.size} distinct |G|; eps from {eps.min():.3f} to {eps.max():.1f}")
    print(f"Kerker * eps from {(kerker * eps).min():.3f} to {(kerker * eps).max():.3f}")
    naive = run(eps, mult, "linear", 1.0, ones)
    print(f"naive iteration: residual {naive[-1]:.1e} after {len(naive) - 1} steps (diverges)")

    cases = [
        (f"Linear, optimal α = {aopt:.3f}", "linear", aopt, ones, "#257de0", "-"),
        ("Pulay, m = 8, α = 0.01", "pulay", 0.01, ones, "#f47230", "--"),
        ("Kerker, α = 0.8", "linear", 0.8, kerker, "#00b894", "-."),
        ("Pulay + Kerker, α = 0.8", "pulay", 0.8, kerker, "#9a6b00", ":"),
    ]
    plt.rcParams.update({"font.family": "serif", "font.serif": ["Georgia", "DejaVu Serif"],
                         "svg.fonttype": "none", "font.size": 11})
    fig, ax = plt.subplots(figsize=(6.4, 4.6), dpi=100)
    fig.patch.set_facecolor("#fafaf8")
    ax.set_facecolor("#fafaf8")
    for label, scheme, alpha, pre, color, ls in cases:
        h = run(eps, mult, scheme, alpha, pre)
        print(f"{label}: {len(h) - 1} iterations")
        ax.semilogy(np.arange(len(h)), h, color=color, lw=2, ls=ls,
                    label=f"{label} ({len(h) - 1} it.)")
    ax.set_xscale("symlog", linthresh=10, linscale=1.0)
    ax.set_xlim(0, 1400)
    ax.set_ylim(TOL, 3)
    ticks = [0, 2, 4, 6, 8, 10, 100, 1000]
    ax.set_xticks(ticks)
    ax.set_xticklabels([str(t) for t in ticks])
    ax.set_xlabel("SCF iteration  (linear to 10, logarithmic beyond)", color="#333")
    ax.set_ylabel(r"Residual norm  $\|R^{(n)}\|/\|R^{(0)}\|$", color="#333")
    ax.grid(True, which="major", color="#ddd", lw=0.6)
    ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color("#666")
    ax.tick_params(colors="#444")
    ax.legend(loc="upper center", frameon=False, fontsize=9.5, ncol=2,
              bbox_to_anchor=(0.5, -0.17), handlelength=3)
    ax.set_title("Lindhard model of Al in a 40 Å cubic cell (linearised)",
                 fontsize=12, color="#2c2c2c")
    fig.tight_layout()
    fig.savefig(OUT, facecolor=fig.get_facecolor())
    print(f"wrote {OUT}")
    fe_example()


if __name__ == "__main__":
    main()
