"""Numbers and figures for Chapter 3 of the DFT notes (Kohn-Sham equations).

  numbers   Kohn-Sham helium on a radial grid (exact exchange, LDA), the energy
            breakdown and double-counting check, the one-electron (hydrogen)
            check, inversion of the helium density, and the Thomas-Fermi kinetic
            energy of the helium density (printed).
  figures   Figure 3.2 (the Kohn-Sham potential of helium and its exchange part).

Atomic units throughout. LDA correlation: Perdew-Wang 1992 (PW92); VWN5 is
included only to compare with the NIST reference values, which use VWN.

Run:  python3 scripts/ks_figures.py numbers
      python3 scripts/ks_figures.py figures
"""
import sys

import numpy as np
from scipy.linalg import eigh_tridiagonal

sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent))
from intro_figures import (HA, IMG, hartree_potential, helium_hf, _style, _axes,  # noqa: E402
                           BLUE, ORANGE, GREEN, PLUM, INK, BG)

CX = 0.75 * (3 / np.pi) ** (1 / 3)          # e_x = -CX rho^(4/3), unpolarised


# ------------------------------------------------------------------ LDA pieces
def _G(rs, A, a1, b1, b2, b3, b4):
    """PW92 interpolation G(rs) with p = 1."""
    den = 2 * A * (b1 * np.sqrt(rs) + b2 * rs + b3 * rs**1.5 + b4 * rs**2)
    return -2 * A * (1 + a1 * rs) * np.log1p(1 / den)


PW92 = {0: (0.031091, 0.21370, 7.5957, 3.5876, 1.6382, 0.49294),     # unpolarised
        1: (0.015545, 0.20548, 14.1189, 6.1977, 3.3662, 0.62517)}    # fully polarised


def eps_c_pw92(rs, zeta=0):
    return _G(rs, *PW92[zeta])


def eps_c_vwn(rs):
    """VWN5 paramagnetic correlation energy per electron."""
    A, x0, b, c = 0.0310907, -0.10498, 3.72744, 12.9352
    x = np.sqrt(rs)
    X = lambda t: t * t + b * t + c                       # noqa: E731
    Q = np.sqrt(4 * c - b * b)
    at = np.arctan(Q / (2 * x + b))
    return A * (np.log(x * x / X(x)) + 2 * b / Q * at
                - b * x0 / X(x0) * (np.log((x - x0) ** 2 / X(x)) + 2 * (b + 2 * x0) / Q * at))


def lda_xc(rho, corr="pw92", zeta=0):
    """Energy density e_xc (per volume) and potential v_xc of the LDA/LSDA (zeta 0 or 1)."""
    rho = np.maximum(rho, 1e-30)
    sx = 2 ** (1 / 3) if zeta == 1 else 1.0
    ex = -sx * CX * rho ** (4 / 3)
    vx = -sx * (3 * rho / np.pi) ** (1 / 3)
    rs = (3 / (4 * np.pi * rho)) ** (1 / 3)
    f = (lambda t: eps_c_pw92(t, zeta)) if corr == "pw92" else eps_c_vwn
    ec = f(rs)
    d = 1e-6 * rs
    dec = (f(rs + d) - f(rs - d)) / (2 * d)
    vc = ec - rs / 3 * dec                                # v_c = d(rho eps_c)/d rho
    return ex + rho * ec, vx + vc, ex, rho * ec


# ------------------------------------------------------------- KS helium
def ks_helium(h, xc="lda", corr="pw92", rmax=25.0, Z=2.0, tol=1e-12):
    """Closed-shell 1s^2 Kohn-Sham atom. xc = 'lda' or 'x' (exact exchange, = HF for He)."""
    r = np.arange(1, int(rmax / h) + 1) * h
    w = 4 * np.pi * r**2 * h                              # radial quadrature weights
    veff_h = np.zeros_like(r)
    e_old = 0.0
    for it in range(300):
        d = 1.0 / h**2 - Z / r + veff_h
        off = -0.5 / h**2 * np.ones(len(r) - 1)
        eps, u = eigh_tridiagonal(d, off, select="i", select_range=(0, 0))
        u = u[:, 0] / np.sqrt(np.sum(u[:, 0] ** 2) * h)
        rho = 2 * u**2 / (4 * np.pi * r**2)
        vh = hartree_potential(r, rho)
        eh = 0.5 * np.sum(vh * rho * w)
        if xc == "x":
            vxc, exc, ex, ec = -vh / 2, -eh / 2, -eh / 2, 0.0
        else:
            e_dens, vxc, exd, ecd = lda_xc(rho, corr)
            exc, ex, ec = np.sum(e_dens * w), np.sum(exd * w), np.sum(ecd * w)
        veff_h = 0.5 * veff_h + 0.5 * (vh + vxc)
        e_dc = 2 * eps[0] - eh - np.sum(vxc * rho * w) + exc   # double-counting form
        if abs(e_dc - e_old) < tol:
            break
        e_old = e_dc
    eps = eps[0]
    # components evaluated directly, as a check on the double-counting formula
    eext = np.sum(-Z / r * rho * w)
    up = np.concatenate([[0.0], u, [0.0]])                # same 3-point stencil as the Hamiltonian
    lap = (up[2:] - 2 * up[1:-1] + up[:-2]) / h**2
    ts = 2 * np.sum(-0.5 * u * lap) * h
    return dict(E=e_dc, eps=eps, Ts=ts, Eext=eext, EH=eh, Exc=exc, Ex=ex, Ec=ec,
                int_vxc=np.sum(vxc * rho * w), int_vh=np.sum(vh * rho * w),
                E_direct=ts + eext + eh + exc, r=r, u=u, rho=rho, vh=vh, vxc=vxc)


def extrap(f, key, h1=0.004, h2=0.002, **kw):
    a, b = f(h1, **kw), f(h2, **kw)
    return (4 * b[key] - a[key]) / 3


# ------------------------------------------------------------- one electron
def hydrogen(h=0.002, rmax=30.0):
    r = np.arange(1, int(rmax / h) + 1) * h
    w = 4 * np.pi * r**2 * h
    rho = np.exp(-2 * r) / np.pi
    eh = 0.5 * np.sum(hartree_potential(r, rho) * rho * w)
    _, _, exd, ecd = lda_xc(rho, "pw92", zeta=1)
    return eh, np.sum(exd * w), np.sum(ecd * w)


# ------------------------------------------------------------- inversion
def invert_hf_helium(h=0.002):
    """v_s = eps + (d2u/dr2)/(2u) from the HF density alone, against -2/r + V_H/2."""
    E, eps, r, u = helium_hf(h)
    upp = (u[2:] - 2 * u[1:-1] + u[:-2]) / h**2
    v_inv = eps + upp / (2 * u[1:-1])
    rho = 2 * u**2 / (4 * np.pi * r**2)
    vh = hartree_potential(r, rho)
    v_true = -2 / r + vh / 2
    m = (r[1:-1] > 0.05) & (r[1:-1] < 8)
    return np.max(np.abs(v_inv - v_true[1:-1])[m]), eps, r, rho, vh


def tf_kinetic(rho, r, h):
    return 0.3 * (3 * np.pi**2) ** (2 / 3) * np.sum(rho ** (5 / 3) * 4 * np.pi * r**2) * h


# ------------------------------------------------------------- output
def numbers():
    print("== Kohn-Sham helium, 1s^2, radial grid (values at h = 0.002 and Richardson-extrapolated E, eps)")
    for xc, corr, name in (("x", None, "exact exchange (= HF)"), ("lda", "pw92", "LDA (PW92)"),
                           ("lda", "vwn", "LDA (VWN5, for NIST)")):
        kw = dict(xc=xc) if xc == "x" else dict(xc=xc, corr=corr)
        R = ks_helium(0.002, **kw)
        E, e = extrap(ks_helium, "E", **kw), extrap(ks_helium, "eps", **kw)
        print(f"{name:24s} E = {E:.6f}  eps = {e:.6f} Ha ({e * HA:.2f} eV)")
        print(f"   Ts {R['Ts']:.4f}  Eext {R['Eext']:.4f}  EH {R['EH']:.4f}  Exc {R['Exc']:.4f}"
              f" (Ex {R['Ex']:.4f}, Ec {R['Ec']:.4f})  int vxc rho {R['int_vxc']:.4f}"
              f"  int vH rho {R['int_vh']:.4f} = 2 EH")
        print(f"   sum eps {2 * R['eps']:.4f}; E (double counting) {R['E']:.5f}; E (direct) {R['E_direct']:.5f}")
    print("   NIST reference (VWN LDA, He): E = -2.834836, eps_1s = -0.570425")
    print("   exact: E = -2.903724, -I = -(2.903724 - 2) =", round(-(2.903724377 - 2), 6),
          f"Ha ({-(2.903724377 - 2) * HA:.2f} eV)")

    eh, ex, ec = hydrogen()
    print(f"\n== Hydrogen, exact density: E_H = {eh:.6f} (5/16 = 0.3125); LSDA E_x = {ex:.4f}, "
          f"E_c = {ec:.4f}; E_H + E_xc = {eh + ex + ec:.4f} (exact functional: 0)")
    print(f"   exact E = -0.5; with LSDA xc on the exact density: {-0.5 + eh + ex + ec:.4f}")

    err, eps, r, rho, vh = invert_hf_helium()
    print(f"\n== Inversion of the HF helium density: max |v_inv - (-2/r + V_H/2)| on 0.05-8 bohr = {err:.2e} Ha")
    E, eps, r, u = helium_hf(0.002)
    rho = 2 * u**2 / (4 * np.pi * r**2)
    tf = tf_kinetic(rho, r, 0.002)
    print(f"\n== Kinetic energy of the HF helium density: T_s = -E = {-E:.4f}; T_TF[rho] = {tf:.4f}"
          f" ({(tf + E) / -E * 100:.1f}%)")


def fig_ks_potential():
    plt = _style()
    R = ks_helium(0.002, xc="x")
    L = ks_helium(0.002, xc="lda")
    r, vh, vx = R["r"], R["vh"], R["vxc"]
    vxl = -(3 * R["rho"] / np.pi) ** (1 / 3)              # LDA exchange potential on the same density
    fig, (a, b) = plt.subplots(1, 2, figsize=(9.6, 3.9), dpi=100)
    fig.patch.set_facecolor(BG)
    for ax in (a, b):
        _axes(ax)
        ax.grid(True, color="#ddd", lw=0.6)
        ax.set_axisbelow(True)
        ax.axhline(0, color="#999", lw=0.8)
        ax.set_xlabel("distance from the nucleus $r$ (bohr)", color="#333")
    m = r <= 5
    a.plot(r[m], -2 / r[m], color="#888", lw=1.6, ls=":", label=r"$V_{\rm ext} = -2/r$")
    a.plot(r[m], vh[m], color=ORANGE, lw=2, label=r"$V_{\rm H}$")
    a.plot(r[m], vx[m], color=GREEN, lw=2, label=r"$V_{\rm x} = -V_{\rm H}/2$")
    a.plot(r[m], (-2 / r + vh + vx)[m], color=BLUE, lw=2.4, label=r"$V_{\rm eff}$")
    a.axhline(R["eps"], color=BLUE, lw=1, ls="--")
    a.text(2.6, R["eps"] - 0.42, rf"$\epsilon_{{1s}} = {R['eps']:.3f}$ Ha", color=BLUE, fontsize=9.5)
    a.set_ylim(-4, 2.6)
    a.set_xlim(0, 5)
    a.set_ylabel("potential (Ha)", color="#333")
    a.set_title("(a) exact-exchange Kohn–Sham potential", fontsize=11, color=INK, loc="left")
    a.legend(frameon=False, fontsize=9, loc="upper right", ncol=2)

    m = r <= 8
    b.plot(r[m], vx[m], color=GREEN, lw=2.2, label=r"exact: $-V_{\rm H}/2$")
    b.plot(r[m], vxl[m], color=PLUM, lw=2.2, label=r"LDA: $-(3\rho/\pi)^{1/3}$")
    b.plot(r[m & (r > 1.2)], -1 / r[m & (r > 1.2)], color="#333", lw=1.4, ls=(0, (2, 3)), zorder=5, label=r"$-1/r$")
    b.set_xlim(0, 8)
    b.set_ylim(-1.6, 0.1)
    b.set_ylabel("exchange potential (Ha)", color="#333")
    b.set_title("(b) exchange potential, same density", fontsize=11, color=INK, loc="left")
    b.legend(frameon=False, fontsize=9, loc="lower right")
    fig.tight_layout()
    fig.savefig(IMG / "ks_helium.svg", facecolor=BG)
    print("wrote", IMG / "ks_helium.svg", " eps x-only", R["eps"], " eps LDA", L["eps"])


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "figures":
        fig_ks_potential()
    else:
        numbers()
