"""Iterative eigensolvers on a real plane-wave Hamiltonian (Chapter 8).

The Hamiltonian is the empirical pseudopotential of Cohen and Bergstresser
(Phys. Rev. 141, 789 (1966)) for silicon, in a 2 x 2 x 2 supercell of the
conventional cubic cell (64 atoms, 128 occupied bands), at the Gamma point,
in Rydberg units:

    <G|H|G'> = |G|^2 delta_GG' + V_S(|G - G'|^2) cos((G - G').tau),

with V_S = -0.21, 0.04, 0.08 Ry for |G|^2 = 3, 8, 11 (2 pi / a)^2, atoms at
+-tau, tau = a (1, 1, 1) / 8, and a = 5.43 Angstrom. The matrix is small
enough (a few thousand plane waves) to diagonalise exactly, which gives the
reference eigenvalues, and large enough to show how the iterative methods
behave. All solvers work at fixed potential, as inside one SCF step, and the
cost is counted in applications of H to a vector.

Run:  python3 scripts/eigensolver_demo.py      (writes images/eigensolver_*.svg)
"""
import sys
from pathlib import Path

import numpy as np
from scipy.linalg import eigh as geigh
import scipy.fft as sfft

A_SI = 5.43 / 0.529177            # bohr
NSC = 2                           # supercell: NSC^3 conventional cells
NOCC = 4 * 8 * NSC**3 // 2        # 64 atoms x 4 electrons / 2 = 128 bands
FORM = {3: -0.21, 8: 0.04, 11: 0.08}


def hamiltonian(ecut):
    """Dense H (Ry), kinetic diagonal |G|^2, for the Si supercell at Gamma."""
    L = NSC * A_SI
    b = 2 * np.pi / L
    nmax = int(np.sqrt(ecut) / b) + 1
    r = np.arange(-nmax, nmax + 1)
    n = np.array(np.meshgrid(r, r, r, indexing="ij")).reshape(3, -1).T
    g2 = (b**2) * (n**2).sum(1)
    n = n[g2 <= ecut]
    g2 = g2[g2 <= ecut]
    d = n[:, None, :] - n[None, :, :]                 # G - G' in units of 2 pi / L
    # G - G' in units of 2 pi / a is d / NSC; it must be integer for V != 0
    dm = d % NSC == 0
    h = d // NSC
    s = (h**2).sum(-1)
    allsame = dm.all(-1) & ((h % 2 == 0).all(-1) | (h % 2 != 0).all(-1))   # fcc reciprocal (bcc) points
    V = np.zeros(s.shape)
    for s0, v in FORM.items():
        m = allsame & (s == s0)
        V[m] = v * np.cos(2 * np.pi * h[m].sum(-1) / 8)   # G.tau with tau = a(1,1,1)/8
    H = V + np.diag(g2)
    return H, g2


class FFTHamiltonian:
    """H applied as codes do it: kinetic in G space, V(r) on an FFT grid."""

    def __init__(self, ecut):
        L = NSC * A_SI
        b = 2 * np.pi / L
        nmax = int(np.sqrt(ecut) / b) + 1
        r = np.arange(-nmax, nmax + 1)
        n = np.array(np.meshgrid(r, r, r, indexing="ij")).reshape(3, -1).T
        g2 = (b**2) * (n**2).sum(1)
        keep = g2 <= ecut
        self.n, self.g2 = n[keep], g2[keep]
        M = 2 * nmax + 2 * NSC * 4 + 1                 # no aliasing for |h|^2 <= 11
        self.M = M
        Vg = np.zeros((M, M, M))
        for h in np.array(np.meshgrid(*[np.arange(-4, 5)] * 3, indexing="ij")).reshape(3, -1).T:
            s = (h**2).sum()
            if s in FORM and (np.all(h % 2 == 0) or np.all(h % 2 != 0)):
                Vg[tuple((NSC * h) % M)] = FORM[s] * np.cos(2 * np.pi * h.sum() / 8)
        self.Vr = np.fft.ifftn(Vg).real * M**3
        self.idx = tuple((self.n % M).T)
        self.shape = (len(self.g2), len(self.g2))

    def __matmul__(self, X):
        one = X.ndim == 1
        X = X[:, None] if one else X
        out = self.g2[:, None] * X
        for j0 in range(0, X.shape[1], 32):
            Xj = X[:, j0:j0 + 32]
            c = np.zeros((self.M,) * 3 + (Xj.shape[1],), complex)
            c[self.idx] = Xj
            psi = sfft.ifftn(c, axes=(0, 1, 2), workers=-1)
            vpsi = sfft.fftn(self.Vr[..., None] * psi, axes=(0, 1, 2), workers=-1)
            out[:, j0:j0 + 32] += vpsi[self.idx].real
        return out[:, 0] if one else out


# ------------------------------------------------------------- preconditioners
def tpa(r, g2, theta, X):
    """Teter-Payne-Allan form, x = T(G) / (1.5 E_kin), T = |G|^2 in Ry.

    E_kin is the kinetic energy of the band X. (VASP's documentation scales by
    the kinetic energy of the residual instead; in this model that choice made
    the iteration count grow with the cutoff.)
    """
    ekin = (g2[:, None] * X**2).sum(0) / (X**2).sum(0)
    x = g2[:, None] / (1.5 * ekin)
    p = 27 + 18 * x + 12 * x**2 + 8 * x**3
    return r * p / (p + 16 * x**4)


def diagonal(r, g2, theta, X=None):
    """1 / (|G|^2 - theta), regularised smoothly where the denominator is small."""
    x = g2[:, None] - theta[None, :]
    den = 0.5 * (1 + x + np.sqrt(1 + (x - 1) ** 2))
    return r / den


def none(r, g2, theta=None, X=None):
    return r


def orth(V, T):
    """Orthonormalise T against the orthonormal V and among itself (twice)."""
    for _ in range(2):
        T = T - V @ (V.T @ T)
        T, _ = np.linalg.qr(T)
    return T


# ------------------------------------------------------------------ Davidson
def davidson(H, g2, X, nb, prec, tol=1e-8, maxit=200, maxdim=3):
    """Block Davidson; returns history of (H applications per band, max residual)."""
    X, _ = np.linalg.qr(X)
    V, HV = X, H @ X
    napp = X.shape[1]
    hist = []
    for _ in range(maxit):
        th, C = np.linalg.eigh(V.T @ HV)
        th, C = th[:nb], C[:, :nb]
        X, HX = V @ C, HV @ C
        R = HX - X * th
        res = np.linalg.norm(R, axis=0)
        hist.append((napp / nb, res[:NOCC].max()))
        if res[:NOCC].max() < tol:
            break
        act = res > tol
        T = prec(R[:, act], g2, th[act], X[:, act])
        if V.shape[1] + T.shape[1] > maxdim * nb:      # restart from the Ritz vectors
            V, HV = X, HX
        T = orth(V, T)
        HT = H @ T
        napp += T.shape[1]
        V, HV = np.hstack([V, T]), np.hstack([HV, HT])
    return hist, th


# ------------------------------------------------------------------ RMM-DIIS
def rayleigh_ritz(H, X, nb):
    X, _ = np.linalg.qr(X)
    HX = H @ X
    th, C = np.linalg.eigh(X.T @ HX)
    return X @ C, HX @ C, th


def rmm_diis(H, g2, X, nb, sweeps=30, nrmm=4, tol=1e-8):
    """VASP-style RMM-DIIS sweeps (fixed H); orthonormalisation + Rayleigh-Ritz after each sweep.

    Returns history and the final Ritz values; also the signs of the trial steps.
    """
    X, HX, th = rayleigh_ritz(H, X, nb)
    napp = X.shape[1]
    hist, lam_signs = [], []
    for _ in range(sweeps):
        R = HX - X * th
        res = np.linalg.norm(R[:, :NOCC], axis=0)
        hist.append((napp / nb, res.max()))
        if res.max() < tol:
            break
        Xn = X.copy()
        for i in range(X.shape[1]):
            phi, hphi = X[:, i].copy(), HX[:, i].copy()
            Phis, Rs = [phi], []
            lam = None
            for it in range(nrmm):
                t = phi @ hphi / (phi @ phi)
                r = hphi - t * phi
                Rs.append(r)
                if np.linalg.norm(r) < tol:
                    break
                if it > 0:                       # DIIS: minimise |sum c R| with sum c = 1
                    m = len(Rs)
                    B = np.array([[a @ b for b in Rs] for a in Rs])
                    A = np.zeros((m + 1, m + 1)); A[:m, :m] = B; A[m, :m] = A[:m, m] = 1
                    rhs = np.zeros(m + 1); rhs[m] = 1
                    c = np.linalg.lstsq(A, rhs, rcond=None)[0][:m]
                    phi_bar = sum(ci * p for ci, p in zip(c, Phis))
                    r = sum(ci * rr for ci, rr in zip(c, Rs))
                else:
                    phi_bar = phi
                p = tpa(r[:, None], g2, None, phi_bar[:, None])[:, 0]
                if lam is None:                  # step length: minimise the Rayleigh quotient
                    S = np.array([phi_bar, p]).T
                    HS = H @ p
                    napp += 1
                    hs = np.array([[phi_bar @ hphi, phi_bar @ HS], [p @ hphi, p @ HS]])
                    hs = 0.5 * (hs + hs.T)
                    w, v = geigh(hs, S.T @ S)    # lowest of the 2 x 2 problem
                    lam = v[1, 0] / v[0, 0]
                    lam_signs.append(np.sign(lam))
                phi = phi_bar + lam * p
                hphi = H @ phi
                napp += 1
                Phis.append(phi)
            Xn[:, i] = phi
        X, HX, th = rayleigh_ritz(H, Xn, nb)
        napp += X.shape[1]
    return hist, th, lam_signs


# --------------------------------------------------- band-by-band precond. CG
def cg_bands(H, g2, X, nb, sweeps=60, nstep=4, tol=1e-8):
    """Payne et al. style: each band minimised in turn, orthogonal to all others."""
    X, HX, th = rayleigh_ritz(H, X, nb)
    napp = X.shape[1]
    hist = []
    for _ in range(sweeps):
        R = HX - X * th
        res = np.linalg.norm(R[:, :NOCC], axis=0)
        hist.append((napp / nb, res.max()))
        if res.max() < tol:
            break
        for i in range(X.shape[1]):
            phi, hphi = X[:, i], HX[:, i]
            d_old, g_old = None, None
            for _ in range(nstep):
                t = phi @ hphi
                g = hphi - t * phi                       # gradient of the Rayleigh quotient / 2
                if np.linalg.norm(g) < tol:
                    break
                g = g - X @ (X.T @ g)                    # orthogonal to all bands
                z = tpa(g[:, None], g2, None, phi[:, None])[:, 0]
                z = z - X @ (X.T @ z)
                if d_old is None:
                    d = -z
                else:
                    beta = max(0.0, z @ (g - g_old) / (z_old @ g_old))   # Polak-Ribiere
                    d = -z + beta * d_old
                    d = d - X @ (X.T @ d)
                dn = d / np.linalg.norm(d)
                hd = H @ dn
                napp += 1
                a, b2, c2 = t, phi @ hd, dn @ hd           # exact line minimum on the sphere
                ang = 0.5 * np.arctan2(2 * b2, a - c2)
                cand = [ang, ang + np.pi / 2]
                vals = [a * np.cos(x)**2 + 2 * b2 * np.sin(x) * np.cos(x) + c2 * np.sin(x)**2 for x in cand]
                x = cand[int(np.argmin(vals))]
                phi = np.cos(x) * phi + np.sin(x) * dn
                hphi = np.cos(x) * hphi + np.sin(x) * hd
                X[:, i], HX[:, i] = phi, hphi
                d_old, g_old, z_old = d, g, z
        X, HX, th = rayleigh_ritz(H, X, nb)
        napp += X.shape[1]
    return hist, th


# ------------------------------------------------------------------- figures
NBANDS = 136                       # 128 occupied + 8 empty, as codes add a few
ECUTS = [7, 10, 14, 20, 28]        # Ry


def compute():
    """All numbers behind Figure 8.2 (takes about 20 minutes on 8 cores)."""
    data = {"a": {}, "b": {}}
    F = FFTHamiltonian(14.0)
    X0 = np.random.default_rng(1).standard_normal((F.shape[0], NBANDS))
    data["npw_a"] = F.shape[0]
    data["a"]["Davidson, no preconditioner"] = davidson(F, F.g2, X0.copy(), NBANDS, none, maxit=700)[0]
    data["a"]["Davidson, TPA preconditioner"] = davidson(F, F.g2, X0.copy(), NBANDS, tpa)[0]
    data["a"]["RMM-DIIS, TPA"] = rmm_diis(F, F.g2, X0.copy(), NBANDS, sweeps=60)[0]
    data["a"]["CG band by band, TPA"] = cg_bands(F, F.g2, X0.copy(), NBANDS, sweeps=80)[0]
    for k, h in data["a"].items():
        print(f"14 Ry  {k:32s} {h[-1][0]:6.1f} H/band  residual {h[-1][1]:.1e}", flush=True)
    for ec in ECUTS:
        F = FFTHamiltonian(ec)
        X0 = np.random.default_rng(1).standard_normal((F.shape[0], NBANDS))
        for name, prec in (("none", none), ("diagonal", diagonal), ("tpa", tpa)):
            h, th = davidson(F, F.g2, X0.copy(), NBANDS, prec, maxit=700)
            data["b"][f"{ec} {name}"] = (F.shape[0], h[-1][0])
            print(f"{ec:2d} Ry  N_PW {F.shape[0]:6d}  {name:9s} {h[-1][0]:6.1f} H/band  "
                  f"VBM {th[NOCC - 1]:.6f} Ry", flush=True)
    return data


def plot(data):
    import matplotlib
    matplotlib.use("svg")
    import matplotlib.pyplot as plt
    BLUE, ORANGE, GREEN, PLUM, INK, BG = "#257de0", "#f47230", "#00b894", "#b0479a", "#2c2c2c", "#fafaf8"
    plt.rcParams.update({"font.family": "serif", "font.serif": ["Georgia", "DejaVu Serif"],
                         "svg.fonttype": "none", "font.size": 11})
    fig, axes = plt.subplots(1, 2, figsize=(7.6, 3.5), dpi=100)
    fig.patch.set_facecolor(BG)
    for ax in axes:
        ax.set_facecolor(BG)
        for side in ("top", "right"):
            ax.spines[side].set_visible(False)
        for side in ("left", "bottom"):
            ax.spines[side].set_color("#666")
        ax.tick_params(colors="#444")
        ax.grid(True, color="#ddd", lw=0.6)
        ax.set_axisbelow(True)
    ax = axes[0]
    styles = {"Davidson, no preconditioner": (ORANGE, "--"), "Davidson, TPA preconditioner": (BLUE, "-"),
              "RMM-DIIS, TPA": (GREEN, "-"), "CG band by band, TPA": (PLUM, "-.")}
    for k, h in data["a"].items():
        h = np.array(h)
        short = {"Davidson, no preconditioner": "Davidson, none", "Davidson, TPA preconditioner": "Davidson, TPA",
                 "RMM-DIIS, TPA": "RMM-DIIS, TPA", "CG band by band, TPA": "CG by band, TPA"}[k]
        ax.semilogy(h[:, 0], h[:, 1], color=styles[k][0], ls=styles[k][1], lw=2, label=short)
    ax.set_xlim(0, 130)
    ax.set_ylim(1e-8, 1e2)
    ax.set_xlabel("Hamiltonian applications per band", color="#333")
    ax.set_ylabel("largest residual (Ry)", color="#333")
    ax.set_title(f"(a) convergence, {data['npw_a']} plane waves", fontsize=12, color=INK)
    ax.legend(frameon=False, fontsize=9, loc="lower left", bbox_to_anchor=(0.5, 0.0))
    ax = axes[1]
    for name, col, lab, mk in (("none", ORANGE, "no preconditioner", "s"),
                               ("tpa", BLUE, "TPA", "o"), ("diagonal", GREEN, r"$1/(|\mathbf{G}|^2 - \theta)$", "^")):
        x = [data["b"][f"{e} {name}"][0] for e in ECUTS]
        y = [data["b"][f"{e} {name}"][1] for e in ECUTS]
        ax.plot(x, y, marker=mk, color=col, lw=2, ms=6, label=lab)
    ax.set_xlabel(r"number of plane waves $N_\mathrm{PW}$", color="#333")
    ax.set_ylabel("Hamiltonian applications per band", color="#333")
    ax.set_title("(b) cost to converge vs cutoff", fontsize=12, color=INK)
    ax.set_ylim(0, 250)
    ax.legend(frameon=False, fontsize=9, loc="upper left")
    fig.tight_layout()
    out = Path(__file__).resolve().parent.parent / "src" / "images" / "eigensolver_convergence.svg"
    fig.savefig(out, facecolor=BG)
    print("wrote", out)


if __name__ == "__main__":
    import json
    cache = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if cache and cache.exists():
        data = json.loads(cache.read_text())
    else:
        data = compute()
        if cache:
            cache.write_text(json.dumps(data))
    plot(data)
