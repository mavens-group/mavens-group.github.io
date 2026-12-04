"""Figures 7.1, 7.3 and 7.4 of the DFT notes (Chapter 7, DFT+U).

Figure 7.1 is a schematic of the Hubbard model; Figures 7.3 and 7.4 plot the
PBE+U calculations of antiferromagnetic NiO described in the chapter.

Run:  python3 scripts/dftu_figures.py hubbard
      python3 scripts/dftu_figures.py inputs <directory> <POTCAR library>
      (run VASP in each <directory>/U<value>, e.g. mpirun -np 8 vasp_std)
      python3 scripts/dftu_figures.py nio <directory>

Each NiO run directory holds a VASP 5.4.4 calculation (OUTCAR, EIGENVAL,
DOSCAR) made with the inputs that `nio_inputs` writes:
rhombohedral AFM-II cell (2 Ni + 2 O) at the experimental a = 4.17 A, PAW PBE
(Ni_pv, O), ENCUT = 520 eV, Gamma-centred 8x8x8 mesh, Gaussian smearing 0.05 eV,
Dudarev DFT+U on Ni 3d.
"""
import sys
from pathlib import Path

import numpy as np
import matplotlib

matplotlib.use("svg")
import matplotlib.pyplot as plt

IMG = Path(__file__).resolve().parent.parent / "src" / "images"
BLUE, ORANGE, GREEN, OCHRE, PLUM = "#257de0", "#f47230", "#00b894", "#9a6b00", "#b0479a"
INK, MUTED, BG = "#2c2c2c", "#666666", "#fafaf8"
U_VALUES = [0, 2, 4, 5, 6, 8]

plt.rcParams.update({"font.family": "serif", "font.serif": ["Georgia", "DejaVu Serif"],
                     "svg.fonttype": "none", "font.size": 11})


def style(ax):
    ax.set_facecolor(BG)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color("#666")
    ax.tick_params(colors="#444")


# ---------------------------------------------------------------- Figure 7.1
def hubbard():
    """Schematic DOS of the half-filled Hubbard model: U < W and U > W."""
    W = 2.0
    e = np.linspace(-4.5, 4.5, 2000)

    def band(centre, width, weight):
        x = (e - centre) / (width / 2)
        return weight * np.where(np.abs(x) < 1, np.sqrt(np.clip(1 - x**2, 0, None)), 0) / width

    fig, axes = plt.subplots(1, 2, figsize=(7.4, 3.4), dpi=100, sharey=True)
    fig.patch.set_facecolor(BG)
    cases = [("(a)  U < W: metal", [(0.0, W, 1.0)]),
             ("(b)  U > W: Mott insulator", [(-2.0, W, 0.5), (2.0, W, 0.5)])]
    for ax, (title, bands) in zip(axes, cases):
        style(ax)
        dos = sum(band(*b) for b in bands)
        line = np.where(dos > 0, dos, np.nan)
        ax.fill_betweenx(e, 0, dos, where=(e <= 0) & (dos > 0), color=BLUE, alpha=0.35, lw=0)
        ax.plot(line, e, color=BLUE, lw=2)
        ax.axhline(0, color=MUTED, lw=1, ls="--")
        ax.set_title(title, fontsize=12, color=INK)
        ax.set_xlabel("density of states", color="#333")
        ax.set_xticks([])
        ax.set_xlim(0, 0.95)
        if len(bands) == 1:
            ax.annotate("", xy=(0.80, 1.0), xytext=(0.80, -1.0),
                        arrowprops=dict(arrowstyle="<->", color=INK, lw=1.2))
            ax.text(0.825, 0.45, "W", va="center", color=INK, fontsize=12, style="italic")
            ax.text(0.50, 0.12, "Fermi level", color=MUTED, fontsize=9.5)
            ax.text(0.03, -1.6, "occupied up to the middle of the band", color=MUTED, fontsize=9.5)
        else:
            ax.annotate("", xy=(0.82, 2.0), xytext=(0.82, -2.0),
                        arrowprops=dict(arrowstyle="<->", color=INK, lw=1.2))
            ax.text(0.845, 0.45, "U", va="center", color=INK, fontsize=12, style="italic")
            ax.annotate("", xy=(0.10, 1.0), xytext=(0.10, -1.0),
                        arrowprops=dict(arrowstyle="<->", color=ORANGE, lw=1.2))
            ax.text(0.13, 0.45, "gap ≈ U − W", color="#a04a1a", fontsize=10, va="center")
            ax.text(0.30, -2.0, "lower Hubbard band\n(one electron per site)", color=MUTED,
                    fontsize=9.5, va="center")
            ax.text(0.30, 2.0, "upper Hubbard band\n(doubly occupied site)", color=MUTED,
                    fontsize=9.5, va="center")
    axes[0].set_ylabel("energy  (units of W/2)", color="#333")
    fig.tight_layout()
    out = IMG / "hubbard_bands.svg"
    fig.savefig(out, facecolor=fig.get_facecolor())
    print("wrote", out)


# -------------------------------------------------------------- NiO inputs
def nio_inputs(root, potcar_lib):
    """Write POSCAR, POTCAR, KPOINTS and INCAR for each U into root/U<value>."""
    a = 4.17
    cell = a * np.array([[0.5, 0.5, 1.0], [1.0, 0.5, 0.5], [0.5, 1.0, 0.5]])   # right-handed
    frac = np.array([[0, 0, 0], [0.5, 0.5, 0.5], [0.25, 0.25, 0.25], [0.75, 0.75, 0.75]])
    potcar = (Path(potcar_lib) / "Ni_pv" / "POTCAR").read_text() + \
             (Path(potcar_lib) / "O" / "POTCAR").read_text()
    for U in U_VALUES:
        d = Path(root) / f"U{U}"
        d.mkdir(parents=True, exist_ok=True)
        lines = ["NiO AFM-II", "1.0"] + ["  ".join(f"{x:.10f}" for x in v) for v in cell]
        lines += ["Ni O", "2 2", "Direct"] + ["  ".join(f"{x:.6f}" for x in r) for r in frac]
        (d / "POSCAR").write_text("\n".join(lines) + "\n")
        (d / "POTCAR").write_text(potcar)
        (d / "KPOINTS").write_text("auto\n0\nGamma\n8 8 8\n0 0 0\n")
        (d / "INCAR").write_text(f"""SYSTEM = NiO AFM-II U={U}
PREC = Accurate
ENCUT = 520
EDIFF = 1E-7
ISMEAR = 0
SIGMA = 0.05
ISPIN = 2
MAGMOM = 2 -2 0 0
LDAU = .TRUE.
LDAUTYPE = 2
LDAUL = 2 -1
LDAUU = {U} 0
LDAUJ = 0 0
LDAUPRINT = 1
LMAXMIX = 4
LORBIT = 11
NEDOS = 3001
EMIN = -12
EMAX = 12
LWAVE = .FALSE.
LCHARG = .FALSE.
""")
        print("wrote", d)


# ------------------------------------------------------------ NiO analysis
def read_eigenval(path):
    """Band energies and occupations, shape (nspin, nk, nb)."""
    lines = Path(path).read_text().splitlines()
    nel, nk, nb = map(int, lines[5].split())
    e, f = [], []
    i = 7
    for _ in range(nk):
        i += 1                                   # k-point line
        rows = [lines[i + j].split() for j in range(nb)]
        e.append([[float(r[1]), float(r[2])] for r in rows])
        f.append([[float(r[3]), float(r[4])] for r in rows])
        i += nb + 1
    e, f = np.array(e), np.array(f)              # (nk, nb, 2)
    return e.transpose(2, 0, 1), f.transpose(2, 0, 1)


def gap(e, f):
    occ = e[f > 0.5]
    emp = e[f <= 0.5]
    return emp.min() - occ.max()


def moment(outcar):
    """Ni d and total moment on atom 1 from the last 'magnetization (x)' block."""
    lines = Path(outcar).read_text().splitlines()
    idx = [i for i, l in enumerate(lines) if l.strip() == "magnetization (x)"][-1]
    row = lines[idx + 4].split()
    return float(row[3]), float(row[4])


def read_doscar(path, natoms=4):
    """Energies (eV, absolute) and projected DOS (LORBIT = 11, spin-polarised)."""
    lines = Path(path).read_text().splitlines()
    nedos, efermi = int(lines[5].split()[2]), float(lines[5].split()[3])
    blocks = []
    start = 6 + nedos + 1
    for a in range(natoms):
        arr = np.array([l.split() for l in lines[start:start + nedos]], float)
        blocks.append(arr)
        start += nedos + 1
    en = blocks[0][:, 0]
    # columns: E, s+, s-, py+, py-, pz+, pz-, px+, px-, dxy+, dxy-, ..., dx2+, dx2-
    def pdos(atom, cols):
        return blocks[atom][:, cols].sum(axis=1)
    ni_d_up = pdos(0, list(range(9, 19, 2)))
    ni_d_dn = pdos(0, list(range(10, 19, 2)))
    o_p_up = pdos(2, [3, 5, 7])
    o_p_dn = pdos(2, [4, 6, 8])
    return en, ni_d_up, ni_d_dn, o_p_up, o_p_dn


def nio(root):
    root = Path(root)
    rows = []
    for U in U_VALUES:
        d = root / f"U{U}"
        e, f = read_eigenval(d / "EIGENVAL")
        g = gap(e, f)
        md, mt = moment(d / "OUTCAR")
        rows.append((U, g, md, mt))
        print(f"U = {U}: gap {g:.2f} eV, Ni moment {mt:.2f} (d {md:.2f}) mu_B")

    # Figure 7.4: gap and moment against U
    U = np.array([r[0] for r in rows]); G = np.array([r[1] for r in rows])
    M = np.array([abs(r[3]) for r in rows])
    fig, axes = plt.subplots(1, 2, figsize=(7.4, 3.2), dpi=100)
    fig.patch.set_facecolor(BG)
    for ax in axes:
        style(ax)
        ax.set_xlabel(r"$U_\mathrm{eff}$ (eV)", color="#333")
        ax.set_xticks(U_VALUES)
        ax.grid(True, color="#ddd", lw=0.6)
        ax.set_axisbelow(True)
    ax = axes[0]
    ax.axhspan(3.4, 4.6, color=ORANGE, alpha=0.15, lw=0)
    ax.text(0.2, 4.3, "experiment, 4.3 eV", color="#a04a1a", fontsize=9.5, va="center")
    ax.plot(U, G, "o-", color=BLUE, lw=2, ms=7)
    ax.set_ylabel("band gap (eV)", color="#333")
    ax.set_ylim(0, 5)
    ax.set_title("(a) gap", fontsize=12, color=INK)
    ax = axes[1]
    ax.axhspan(1.6, 1.9, color=ORANGE, alpha=0.15, lw=0)
    ax.text(0.2, 1.92, "experiment, 1.6–1.9", color="#a04a1a", fontsize=9.5, va="bottom")
    ax.plot(U, M, "o-", color=BLUE, lw=2, ms=7)
    ax.set_ylabel(r"Ni moment ($\mu_\mathrm{B}$)", color="#333")
    ax.set_ylim(1.0, 2.1)
    ax.set_title("(b) moment inside the Ni sphere", fontsize=12, color=INK)
    fig.tight_layout()
    out = IMG / "nio_u_scan.svg"
    fig.savefig(out, facecolor=fig.get_facecolor())
    print("wrote", out)

    # Figure 7.3: projected DOS at U = 0 and U = 5 eV
    fig, axes = plt.subplots(2, 1, figsize=(7.4, 6.0), dpi=100, sharex=True)
    fig.patch.set_facecolor(BG)
    for ax, Uv in zip(axes, (0, 5)):
        style(ax)
        en, du, dd, pu, pd = read_doscar(root / f"U{Uv}" / "DOSCAR")
        e_k, f_k = read_eigenval(root / f"U{Uv}" / "EIGENVAL")
        en = en - e_k[f_k > 0.5].max()            # top of the valence band at 0
        keep = np.flatnonzero((en > -9.5) & (en < 6.5))[::3]   # plotted window, 0.024 eV grid
        en, du, dd, pu, pd = (x[keep] for x in (en, du, dd, pu, pd))
        ax.fill_between(en, 0, du, color=BLUE, alpha=0.25, lw=0)
        ax.plot(en, du, color=BLUE, lw=1.6, label="Ni 3d (majority, up)")
        ax.fill_between(en, 0, -dd, color=PLUM, alpha=0.25, lw=0)
        ax.plot(en, -dd, color=PLUM, lw=1.6, label="Ni 3d (minority, down)")
        ax.plot(en, pu, color=OCHRE, lw=1.4, ls="--", label="O 2p")
        ax.plot(en, -pd, color=OCHRE, lw=1.4, ls="--")
        ax.axvline(0, color=MUTED, lw=1, ls=":")
        ax.axhline(0, color="#999", lw=0.6)
        g = [r[1] for r in rows if r[0] == Uv][0]
        ax.set_title(rf"$U_\mathrm{{eff}}$ = {Uv} eV" + ("  (plain PBE)" if Uv == 0 else "") + f":  gap {g:.1f} eV",
                     fontsize=12, color=INK, loc="left")
        ax.set_ylabel("PDOS (states/eV)", color="#333")
        ax.set_ylim(-4, 4)
    axes[1].set_xlim(-9, 6)
    axes[1].set_xlabel("energy relative to the top of the valence band (eV)", color="#333")
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper center", frameon=False, fontsize=10, ncol=3,
               bbox_to_anchor=(0.5, 1.0))
    fig.tight_layout(rect=(0, 0, 1, 0.95))
    out = IMG / "nio_pdos.svg"
    fig.savefig(out, facecolor=fig.get_facecolor())
    print("wrote", out)


if __name__ == "__main__":
    if sys.argv[1] == "hubbard":
        hubbard()
    elif sys.argv[1] == "inputs":
        nio_inputs(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "nio":
        nio(sys.argv[2])
