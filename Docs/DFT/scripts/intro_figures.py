"""Numbers and figures for Chapters 1 and 2 of the DFT notes.

  numbers   Hartree-Fock for helium on a radial grid, the Thomas-Fermi atom,
            the variational energies of Chapter 1 and the cusp of the helium
            density in Chapter 2 (printed).
  figures   Figure 1.1 (Born-Oppenheimer curves of a two-state model),
            Figure 1.2 (variational energies of H and He) and Figure 2.2
            (the cusp of the helium density).

Run:  python3 scripts/intro_figures.py numbers
      python3 scripts/intro_figures.py figures [bo] [variational] [cusp]
All energies in hartree unless stated; 1 Ha = 27.211386 eV.
"""
import sys
from pathlib import Path

import numpy as np
from scipy.linalg import eigh_tridiagonal
from scipy.integrate import solve_ivp, cumulative_trapezoid

HA = 27.211386
IMG = Path(__file__).resolve().parent.parent / "src" / "images"
E_HE_EXACT = -2.903724377            # non-relativistic, e.g. Pekeris (1959); Drake


# ------------------------------------------------------------- helium HF
def hartree_potential(r, rho):
    """Potential of a spherical charge density rho(r) (electrons per bohr^3)."""
    q = cumulative_trapezoid(4 * np.pi * r**2 * rho, r, initial=0)          # charge inside r
    outer = cumulative_trapezoid((4 * np.pi * r * rho)[::-1], r[::-1], initial=0)[::-1]
    return q / r - outer                     # outer integral runs inward, so it carries a minus sign


def helium_hf(h, rmax=20.0, Z=2.0, tol=1e-12):
    """Closed-shell 1s^2 HF: [-1/2 d2/dr2 - Z/r + J(r)] u = eps u, u = r phi."""
    r = np.arange(1, int(rmax / h) + 1) * h
    vh = np.zeros_like(r)
    e_old = 0.0
    for it in range(200):
        d = 1.0 / h**2 - Z / r + vh
        off = -0.5 / h**2 * np.ones(len(r) - 1)
        eps, u = eigh_tridiagonal(d, off, select="i", select_range=(0, 0))
        u = u[:, 0] / np.sqrt(np.sum(u[:, 0] ** 2) * h)
        rho1 = u**2 / (4 * np.pi * r**2)     # density of ONE electron
        vh_new = hartree_potential(r, rho1)
        vh = 0.5 * vh + 0.5 * vh_new
        J = np.sum(rho1 * vh_new * 4 * np.pi * r**2) * h
        E = 2 * eps[0] - J                   # E = 2 eps - J (double counting)
        if abs(E - e_old) < tol:
            break
        e_old = E
    return E, eps[0], r, u


def helium_hf_extrapolated():
    (E1, e1, *_), (E2, e2, r, u) = helium_hf(0.004), helium_hf(0.002)
    return (4 * E2 - E1) / 3, (4 * e2 - e1) / 3, r, u      # O(h^2) Richardson


# ------------------------------------------------------------- Thomas-Fermi
def thomas_fermi(xmax=2000.0):
    """Solve chi'' = chi^{3/2}/sqrt(x), chi(0) = 1, chi(inf) = 0; return chi'(0), E/Z^{7/3}.

    Shooting on the slope: too steep and chi crosses zero, too shallow and it turns
    upward. The energy is then taken from the density, with the asymptotic tail
    chi -> 144/x^3 (Sommerfeld) beyond xmax.
    """
    f = lambda x, y: [y[1], np.maximum(y[0], 0) ** 1.5 / np.sqrt(x)]
    cross = lambda x, y: y[0]
    cross.terminal = True
    turn = lambda x, y: y[1]
    turn.terminal = True
    turn.direction = 1

    def shoot(s, dense=False):
        x0 = 1e-10                                   # chi = 1 + s x + (4/3) x^{3/2} + ...
        y0 = [1 + s * x0 + 4 / 3 * x0**1.5, s + 2 * x0**0.5]
        return solve_ivp(f, (x0, xmax), y0, method="LSODA", rtol=1e-12, atol=1e-14,
                         events=[cross, turn], dense_output=dense)
    lo, hi = -1.60, -1.57
    for _ in range(55):
        mid = 0.5 * (lo + hi)
        sol = shoot(mid)
        if sol.t_events[0].size:
            lo = mid                                 # crossed zero: too steep
        else:
            hi = mid
    s = 0.5 * (lo + hi)
    sol = shoot(hi, dense=True)                      # the shallow side reaches furthest
    xend = sol.t[-1]
    b = 0.5 * (3 * np.pi / 4) ** (2 / 3)
    x = np.geomspace(1e-8, min(xend, 60.0), 400001)  # beyond x = 60 the tail is used
    chi = np.maximum(sol.sol(x)[0], 0)
    r = b * x
    rho = (chi / x) ** 1.5 / (4 * np.pi * b**3)
    CF = 0.3 * (3 * np.pi**2) ** (2 / 3)
    w = 4 * np.pi * r**2
    T = np.trapezoid(CF * rho ** (5 / 3) * w, r)
    Vne = np.trapezoid(-rho / r * w, r)
    Vee = 0.5 * np.trapezoid(rho * hartree_potential(r, rho) * w, r)
    # closed form for the neutral atom: E = (3/7) chi'(0) / b  (hartree, Z = 1)
    return s, T + Vne + Vee, (T, Vne, Vee), 3 / 7 * s / b


# ------------------------------------------------------------- variational
def e_h_gauss(a):
    return 1.5 * a - 2 * np.sqrt(2 * a / np.pi)


def e_he_zeta(z, Z=2.0):
    return z**2 - 2 * Z * z + 5 * z / 8


def numbers():
    print("H, Gaussian: alpha_opt = 8/(9 pi) =", 8 / (9 * np.pi), " E =", e_h_gauss(8 / (9 * np.pi)),
          "=", -4 / (3 * np.pi), "Ha", e_h_gauss(8 / (9 * np.pi)) * HA, "eV")
    # check the Gaussian integrals by quadrature
    a = 0.3
    r = np.linspace(1e-6, 30, 300001)
    psi = (2 * a / np.pi) ** 0.75 * np.exp(-a * r**2)
    dpsi = -2 * a * r * psi
    print("   check <T> =", 0.5 * np.trapezoid(dpsi**2 * 4 * np.pi * r**2, r), "vs 3a/2 =", 1.5 * a,
          "; <V> =", np.trapezoid(-psi**2 / r * 4 * np.pi * r**2, r), "vs", -2 * np.sqrt(2 * a / np.pi))
    z = 27 / 16
    print("He, screened 1s: zeta =", z, " E =", e_he_zeta(z), "Ha =", e_he_zeta(z) * HA, "eV")
    # check <V_ee> = 5 zeta / 8 by quadrature
    rho1 = z**3 / np.pi * np.exp(-2 * z * r)
    print("   check <Vee> =", np.trapezoid(rho1 * hartree_potential(r, rho1) * 4 * np.pi * r**2, r),
          "vs 5z/8 =", 5 * z / 8)
    print("He, unscreened (zeta = 2):", e_he_zeta(2.0), "Ha =", e_he_zeta(2.0) * HA, "eV;",
          " no V_ee:", -4.0, "Ha =", -4 * HA, "eV")
    E, eps, r, u = helium_hf_extrapolated()
    print(f"He HF (radial grid, extrapolated): E = {E:.6f} Ha = {E * HA:.3f} eV, eps_1s = {eps:.6f} Ha "
          f"= {eps * HA:.3f} eV")
    print(f"He exact {E_HE_EXACT} Ha = {E_HE_EXACT * HA:.3f} eV; E_corr = {E_HE_EXACT - E:.5f} Ha "
          f"= {(E_HE_EXACT - E) * HA:.3f} eV; HF error of variational 1s: {(e_he_zeta(z) - E) * HA:.3f} eV")
    s, e_num, parts, e1 = thomas_fermi()
    print(f"TF: chi'(0) = {s:.6f}; E = {e1:.5f} Z^(7/3) Ha (closed form), {e_num:.5f} (from the density,"
          f" x < 60); virial (2T + V)/T = {(2 * parts[0] + parts[1] + parts[2]) / parts[0]:.1e}")
    slope, n, *_ = cusp_slope()
    print(f"He HF density: d ln(rho)/dr at the nucleus = {slope:.4f} (Kato: -2Z = -4); integral = {n:.6f}")
    for name, Zn, ehf in (("He", 2, -2.86168), ("Ne", 10, -128.54710), ("Ar", 18, -526.81751),
                          ("Kr", 36, -2752.0550)):
        etf = e1 * Zn ** (7 / 3)
        print(f"   {name}: TF {etf:10.2f} Ha  HF {ehf:10.2f} Ha  TF/HF {etf / ehf:.3f}  "
              f"difference {(etf - ehf) * HA:8.0f} eV")


# ------------------------------------------------------------- figures
def _style():
    import matplotlib
    matplotlib.use("svg")
    import matplotlib.pyplot as plt
    plt.rcParams.update({"font.family": "serif", "font.serif": ["Georgia", "DejaVu Serif"],
                         "svg.fonttype": "none", "font.size": 11})
    return plt


BLUE, ORANGE, GREEN, PLUM, INK, BG = "#257de0", "#f47230", "#00b894", "#b0479a", "#2c2c2c", "#fafaf8"


def _axes(ax):
    ax.set_facecolor(BG)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color("#666")
    ax.tick_params(colors="#444")


def fig_bo():
    """Two diabatic states coupled by a constant: adiabatic curves with an avoided crossing."""
    plt = _style()
    R = np.linspace(0.45, 4.0, 800)
    morse = lambda R, D, a, Re: D * (1 - np.exp(-a * (R - Re))) ** 2
    V1 = morse(R, 4.75, 1.94, 0.741)                       # H2-like ground diabat (eV, angstrom)
    V2 = 3.5 + morse(R, 2.0, 0.6, 2.4)                      # bound excited diabat
    c = 0.25
    Em = 0.5 * (V1 + V2) - np.sqrt(0.25 * (V1 - V2) ** 2 + c**2)
    Ep = 0.5 * (V1 + V2) + np.sqrt(0.25 * (V1 - V2) ** 2 + c**2)
    # Morse vibrational levels of the ground diabat (H2-like reduced mass)
    hbar_omega = 0.546                                       # eV, H2
    xe = hbar_omega / (4 * 4.75)
    lev = [hbar_omega * (n + 0.5) - hbar_omega * xe * (n + 0.5) ** 2 for n in range(4)]
    fig, ax = plt.subplots(figsize=(7.2, 4.2), dpi=100)
    fig.patch.set_facecolor(BG)
    _axes(ax)
    ax.plot(R, Em, color=BLUE, lw=2.2, label=r"ground state $E_0(R)$")
    ax.plot(R, Ep, color=ORANGE, lw=2.2, label=r"excited state $E_1(R)$")
    ax.plot(R, V1, color=BLUE, lw=0.8, ls=":", alpha=0.7)
    ax.plot(R, V2, color=ORANGE, lw=0.8, ls=":", alpha=0.7)
    for e in lev:                                            # levels drawn between the walls
        inside = R[Em <= e]
        ax.plot([inside.min(), inside.max()], [e, e], color=GREEN, lw=1.2)
    ax.text(1.2, 0.05, "vibrational levels,\n" + r"spacing $\approx 0.5$ eV",
            fontsize=9.5, color="#1d7a5f", va="bottom")
    ix = np.argmin(Ep - Em)
    ax.annotate("avoided crossing:\nthe gap is small and\nthe BO approximation fails",
                xy=(R[ix], 0.5 * (Ep[ix] + Em[ix])), xytext=(2.5, 1.6), fontsize=9.5, color=INK,
                arrowprops=dict(arrowstyle="->", color="#666"))
    i0 = np.argmin(Em)
    ax.annotate("", xy=(R[i0] + 0.02, Ep[i0]), xytext=(R[i0] + 0.02, Em[i0]),
                arrowprops=dict(arrowstyle="<->", color=PLUM, lw=1.4))
    ax.text(R[i0] + 0.07, 0.5 * (Ep[i0] + Em[i0]), f"electronic\nexcitation\n{Ep[i0] - Em[i0]:.0f} eV",
            fontsize=9.5, color=PLUM, va="center")
    ax.set_xlim(0.4, 4.0)
    ax.set_ylim(-0.3, 12.5)
    ax.set_xlabel(r"nuclear separation $R$ (Å)", color="#333")
    ax.set_ylabel("energy (eV)", color="#333")
    ax.legend(frameon=False, fontsize=9.5, loc="upper right")
    fig.tight_layout()
    fig.savefig(IMG / "bo_pes.svg", facecolor=BG)
    print("wrote", IMG / "bo_pes.svg", " gap at crossing", (Ep - Em)[ix], "eV at R =", R[ix],
          " excitation at R_e", Ep[i0] - Em[i0])


def cusp_slope(h=0.001, k=8):
    """d ln(rho)/dr at the nucleus from the HF orbital, R(r) = u/r fitted by a + b r + c r^2."""
    E, eps, r, u = helium_hf(h)
    R = u / r
    A = np.vstack([np.ones(k), r[:k], r[:k] ** 2]).T
    a, b, c = np.linalg.lstsq(A, R[:k], rcond=None)[0]
    rho = 2 * u**2 / (4 * np.pi * r**2)
    return 2 * b / a, np.sum(rho * 4 * np.pi * r**2) * h, r, rho


def fig_cusp():
    plt = _style()
    slope, n, r, rho = cusp_slope()
    eps = helium_hf(0.001)[1]
    tail = -2 * np.sqrt(2 * abs(eps))                 # orbital ~ exp(-sqrt(2|eps|) r)
    fig, ax = plt.subplots(figsize=(6.6, 3.8), dpi=100)
    fig.patch.set_facecolor(BG)
    _axes(ax)
    ax.grid(True, color="#ddd", lw=0.6)
    ax.set_axisbelow(True)
    m = r <= 6
    ax.plot(r[m], np.log(rho[m]), color=BLUE, lw=2.4, label="helium, Hartree–Fock density")
    rr = np.linspace(0, 1.3, 50)
    ax.plot(rr, np.log(rho[0]) + slope * (rr - r[0]), color=ORANGE, lw=1.6, ls="--",
            label=f"slope at the nucleus: −{-slope:.2f} = −2Z")
    i5 = np.argmin(abs(r - 5.0))
    rt = np.linspace(2.5, 6, 50)
    ax.plot(rt, np.log(rho[i5]) + tail * (rt - r[i5]), color=GREEN, lw=1.6, ls="--",
            label=r"slope far away: $-2\sqrt{2|\epsilon_{1s}|}$ = " + f"−{-tail:.2f}")
    ax.text(3.2, 0.2, r"$\int\rho\,d\mathbf{r} = 2 = N$", fontsize=10.5, color=INK)
    ax.set_xlabel("distance from the nucleus $r$ (bohr)", color="#333")
    ax.set_ylabel(r"$\ln \rho(r)$  ($\rho$ in bohr$^{-3}$)", color="#333")
    ax.set_xlim(0, 6)
    ax.set_ylim(-16, 2.5)
    ax.legend(frameon=False, fontsize=9.5, loc="lower left")
    fig.tight_layout()
    fig.savefig(IMG / "he_cusp.svg", facecolor=BG)
    print("wrote", IMG / "he_cusp.svg", " slope", slope, " tail", tail, " N", n)


def fig_variational():
    plt = _style()
    E_hf = helium_hf_extrapolated()[0]
    fig, axes = plt.subplots(1, 2, figsize=(7.6, 3.4), dpi=100)
    fig.patch.set_facecolor(BG)
    for ax in axes:
        _axes(ax)
        ax.grid(True, color="#ddd", lw=0.6)
        ax.set_axisbelow(True)
    ax = axes[0]
    a = np.linspace(0.05, 1.2, 400)
    ax.plot(a, e_h_gauss(a), color=BLUE, lw=2.2, label=r"Gaussian trial, $E(\alpha)$")
    ax.axhline(-0.5, color=INK, lw=1.2, ls="--", label="exact, −0.5 Ha")
    ao = 8 / (9 * np.pi)
    ax.plot([ao], [e_h_gauss(ao)], "o", color=BLUE, ms=7)
    ax.annotate("minimum −0.424 Ha,\n15% above the exact energy", xy=(ao, e_h_gauss(ao)),
                xytext=(0.5, -0.475), fontsize=9.5, color=INK, va="bottom",
                arrowprops=dict(arrowstyle="->", color="#666"))
    ax.set_xlabel(r"width parameter $\alpha$ (bohr$^{-2}$)", color="#333")
    ax.set_ylabel("energy (Ha)", color="#333")
    ax.set_title("(a) hydrogen", fontsize=12, color=INK)
    ax.set_ylim(-0.55, 0.0)
    ax.legend(frameon=False, fontsize=9, loc="upper left")
    ax = axes[1]
    z = np.linspace(1.2, 2.2, 400)
    ax.plot(z, e_he_zeta(z), color=BLUE, lw=2.2, label=r"screened 1s, $E(\zeta)$")
    ax.axhline(E_hf, color=GREEN, lw=1.6, label=f"Hartree–Fock, −{-E_hf:.4f} Ha")
    ax.axhline(E_HE_EXACT, color=INK, lw=1.2, ls="--", label=f"exact, −{-E_HE_EXACT:.4f} Ha")
    ax.plot([27 / 16], [e_he_zeta(27 / 16)], "o", color=BLUE, ms=7)
    ax.annotate("", xy=(2.12, E_HE_EXACT), xytext=(2.12, E_hf),
                arrowprops=dict(arrowstyle="<->", color=PLUM, lw=1.4))
    ax.text(2.10, 0.5 * (E_hf + E_HE_EXACT), "correlation\n1.14 eV", ha="right", va="center",
            fontsize=9.5, color=PLUM)
    ax.set_xlabel(r"effective charge $\zeta$", color="#333")
    ax.set_title("(b) helium", fontsize=12, color=INK)
    ax.set_ylim(-2.95, -2.6)
    ax.legend(frameon=False, fontsize=9, loc="upper center")
    fig.tight_layout()
    fig.savefig(IMG / "variational_h_he.svg", facecolor=BG)
    print("wrote", IMG / "variational_h_he.svg")


if __name__ == "__main__":
    if sys.argv[1] == "numbers":
        numbers()
    elif sys.argv[1] == "figures":
        which = sys.argv[2:] or ["bo", "variational", "cusp"]
        for name in which:
            {"bo": fig_bo, "variational": fig_variational, "cusp": fig_cusp}[name]()
