# Introduction

The helium atom has two electrons and a nucleus. Its ground-state energy has been computed to
more than twenty significant figures, \\(-2.903\\,724\\,377\ldots\\) hartree, yet there is no formula
for it, and no one has written down its wavefunction in closed form. The simplest reasonable
guess, both electrons in a hydrogen-like orbital, comes within 2% of the answer. The best
possible guess in which each electron moves independently in the average field of the other, the
Hartree–Fock approximation, comes within 1.5%. The remaining \\(1.14\\) eV is the
*correlation energy*, the price of electrons avoiding each other instant by instant. It is small
compared with the total energy, but it is the size of a chemical bond, so a theory that cannot
compute it cannot predict chemistry.

This chapter sets up the many-electron problem and the classical attempts to solve it. We write
the Hamiltonian, separate the slow nuclei from the fast electrons, and introduce the variational
principle, the tool behind every approximation in these notes. We then derive the Hartree and
Hartree–Fock methods, work out helium in detail, and meet the Thomas–Fermi model, the first theory
written entirely in terms of the electron density. Each method shows what a successful theory has
to do, and together they lead to density functional theory.

## The Many-Electron Hamiltonian

For one particle in a potential \\(V(\mathbf{r})\\), the time-independent Schrödinger equation is

<div>
\begin{equation}
    \left[-\frac{\hbar^2}{2m_e}\nabla^2 + V(\mathbf{r})\right]\psi(\mathbf{r}) = E\,\psi(\mathbf{r}).
    \label{eq:schrodinger}
\end{equation}
</div>

A molecule or solid contains \\(N\\) electrons at positions \\(\mathbf{r}\_i\\) and \\(M\\) nuclei at positions
\\(\mathbf{R}\_I\\), with masses \\(M\_I\\) and charges \\(Z\_I e\\). Its Hamiltonian has five terms:

<div>
\begin{equation}
\begin{split}
    \hat H = {} & -\sum_{i=1}^{N}\frac{\hbar^2}{2m_e}\nabla_i^2
      \;-\; \sum_{I=1}^{M}\frac{\hbar^2}{2M_I}\nabla_I^2
      \;+\; \frac{1}{2}\sum_{i\neq j}\frac{e^2}{4\pi\varepsilon_0|\mathbf{r}_i - \mathbf{r}_j|} \\
    & + \frac{1}{2}\sum_{I\neq J}\frac{Z_I Z_J e^2}{4\pi\varepsilon_0|\mathbf{R}_I - \mathbf{R}_J|}
      \;-\; \sum_{i=1}^{N}\sum_{I=1}^{M}\frac{Z_I e^2}{4\pi\varepsilon_0|\mathbf{r}_i - \mathbf{R}_I|} .
\end{split}
\label{eq:full-H}
\end{equation}
</div>

The terms are, in order, the kinetic energies of the electrons and of the nuclei, the repulsion
between electrons, the repulsion between nuclei, and the attraction between electrons and
nuclei. The factors \\(\tfrac12\\) correct for counting each pair twice.

**Atomic units.** The constants are cleared by measuring lengths in bohr,
\\(a\_0 = 4\pi\varepsilon\_0\hbar^2/(m\_e e^2) = 0.529177\\) Å, and energies in hartree,
\\(E\_h = e^2/(4\pi\varepsilon\_0 a\_0) = 27.2114\\) eV. This amounts to setting
\\(\hbar = m\_e = e = 4\pi\varepsilon\_0 = 1\\): the electron kinetic energy becomes \\(-\tfrac12\nabla^2\\) and the
Coulomb interaction \\(1/|\mathbf{r} - \mathbf{r}\'|\\). These **Hartree atomic units** are used from here
on. (One rydberg, the energy unit of Quantum ESPRESSO, is half a hartree.)

**Why it cannot be solved directly.** The wavefunction \\(\Psi(\mathbf{r}\_1, \ldots, \mathbf{r}\_N)\\) depends
on \\(3N\\) coordinates. Store it on a coarse grid of \\(10\\) points per coordinate for an oxygen atom,
with \\(8\\) electrons and so \\(24\\) coordinates, and it has \\(10^{24}\\) values. At \\(8\\) bytes each that is
\\(8\times10^{24}\\) bytes, \\(8\times10^{18}\\) MB; written out at a billion numbers per second, it would
take \\(30\\) million years. Each added electron multiplies the cost by a thousand. (Spin, which we
ignore here, makes it worse.) Exact solutions are possible only for a handful of electrons, and
every practical method is an approximation.

## Born–Oppenheimer Approximation

Nuclei are heavy: a proton is \\(1836\\) times heavier than an electron, and a typical nucleus tens of
thousands of times. Under the same forces they move far more slowly, and the electrons adjust
almost instantly to wherever the nuclei are. The **Born–Oppenheimer (BO) approximation** makes this
precise. The nuclei are held fixed at positions \\(\\{\mathbf{R}\_I\\}\\), which then enter only as
parameters, and the electrons are solved for in their field. Three things happen to
equation \eqref{eq:full-H}:

- The nuclear kinetic energy is dropped from the electronic problem.
- The nuclear repulsion \\(E\_{NN} = \tfrac12\sum\_{I\neq J} Z\_I Z\_J / |\mathbf{R}\_I - \mathbf{R}\_J|\\) is a
  constant for given positions. It shifts the energy but not the wavefunction.
- The electron–nucleus attraction becomes a fixed **external potential** acting on each electron,
  \\(V\_{\rm ext}(\mathbf{r}) = -\sum\_I Z\_I/|\mathbf{r} - \mathbf{R}\_I|\\).

What remains is the **electronic Hamiltonian**, in atomic units,

<div>
\begin{equation}
    \hat H_e = -\frac12\sum_{i=1}^{N}\nabla_i^2 \;+\; \sum_{i=1}^{N} V_{\rm ext}(\mathbf{r}_i)
    \;+\; \frac12\sum_{i\neq j}\frac{1}{|\mathbf{r}_i - \mathbf{r}_j|} .
    \label{eq:He}
\end{equation}
</div>

Its lowest eigenvalue, plus \\(E\_{NN}\\), is the ground-state energy \\(E\_0(\\{\mathbf{R}\_I\\})\\) for that
arrangement of nuclei. As the nuclei move, it traces out the **potential energy surface** on which
they move, which gives equilibrium structures, vibrations and reaction barriers. Everything in these
notes concerns \\(\hat H\_e\\). Its only system-specific ingredient is \\(V\_{\rm ext}\\): the kinetic energy and
the electron–electron repulsion are the same for every atom, molecule and solid. This observation
is at the heart of Chapter 2.

**When it holds.** The approximation is good when electronic excitations cost much more than
nuclear motion. Vibrational quanta are of order \\(0.01\\)–\\(0.5\\) eV, while exciting an electron in a
molecule or insulator costs several eV; the ratio of the two scales roughly as
\\((m\_e/M)^{1/2}\\), about \\(10^{-2}\\). It fails where two electronic states come close together, at
avoided crossings and at the **conical intersections** of polyatomic molecules, where electronic and
nuclear motion mix. Such non-adiabatic effects govern photochemistry and some charge-transfer
reactions, and they are outside ground-state DFT. Metals have no gap at all, but for total energies
and structures the BO approximation still works well; the coupling it neglects appears as
electron–phonon interaction.

<figure>
<img src="images/bo_pes.svg" alt="Ground- and excited-state potential energy curves of a diatomic model, with vibrational levels in the ground-state well, a 9 eV electronic excitation at equilibrium and an avoided crossing near 1.9 angstrom" style="width:100%; max-width:640px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 1.1.** Born–Oppenheimer potential energy curves of a model diatomic molecule. The lower
model state is a Morse curve with the parameters of H\\(\_2\\), whose vibrational levels are about
\\(0.5\\) eV apart, while the excited state lies \\(9\\) eV higher at equilibrium. The two curves come
from two coupled model states (dotted); where these cross, the adiabatic curves avoid each other
with a gap of only \\(0.5\\) eV, and there nuclear motion can carry the system from one surface to the
other. Computed with
[`intro_figures.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/intro_figures.py).

</figcaption>
</figure>

## The Variational Principle

The variational principle is the main tool of approximate quantum mechanics. The Hartree and
Hartree–Fock methods of this chapter, the proof of the Hohenberg–Kohn theorem in Chapter 2 and the
Kohn–Sham equations of Chapter 3 all rest on it.

<div class="theorem">

For any normalised state \\(|\tilde{\Psi}\rangle\\) of the system, the expectation value of the
Hamiltonian is an upper bound to the ground-state energy:

\\[
    E\_0 \leq \langle\tilde{\Psi}|\hat{H}|\tilde{\Psi}\rangle,
\\]

with equality if and only if \\(|\tilde{\Psi}\rangle\\) is a ground state.

</div>

<div class="proof">

Expand the trial state in the orthonormal eigenstates \\(|\Psi\_n\rangle\\) of \\(\hat{H}\\), with eigenvalues
\\(E\_0 \leq E\_1 \leq E\_2 \leq \cdots\\):

\\[
    |\tilde{\Psi}\rangle = \sum\_n c\_n |\Psi\_n\rangle, \qquad \sum\_n |c\_n|^2 = 1.
\\]

Then

\\[
    \langle\tilde{\Psi}|\hat{H}|\tilde{\Psi}\rangle
    = \sum\_n |c\_n|^2 E\_n
    \geq \sum\_n |c\_n|^2 E\_0
    = E\_0 ,
\\]

with equality only if \\(c\_n = 0\\) for every \\(n\\) with \\(E\_n > E\_0\\), that is, if \\(|\tilde\Psi\rangle\\)
lies in the (possibly degenerate) ground state. \\(\blacksquare\\)

</div>

**Strategy.** Choose a family of trial states \\(|\tilde{\Psi}\_\alpha\rangle\\) depending on parameters
\\(\alpha\\), compute \\(E(\alpha) = \langle\tilde{\Psi}\_\alpha|\hat{H}|\tilde{\Psi}\_\alpha\rangle\\), and minimise it.
The minimum is the best upper bound the family can give. A richer family gives a better bound at a
higher cost. The error in the energy is also smaller than the error in the wavefunction: if
\\(\tilde\Psi = \Psi\_0 + \delta\Psi\\), the energy error is of order \\(|\delta\Psi|^2\\), because \\(E\_0\\) is
stationary.

### Worked Example: Hydrogen with a Gaussian

The exact ground state of hydrogen is \\(\psi\_0 = \pi^{-1/2}e^{-r}\\) with \\(E\_0 = -\tfrac12\\) Ha
\\(= -13.606\\) eV. A Gaussian cannot reproduce it, which makes it a clean test of how the principle
bounds without reaching the answer. Take the normalised trial function

\\[
    \tilde{\psi}\_\alpha(\mathbf{r}) = \left(\frac{2\alpha}{\pi}\right)^{3/4} e^{-\alpha r^2},
    \qquad \alpha > 0,
\\]

and \\(\hat{H} = -\tfrac{1}{2}\nabla^2 - 1/r\\). Two Gaussian integrals are needed:
\\(\int\_0^\infty r^4 e^{-2\alpha r^2} dr = \tfrac{3}{8}\sqrt{\pi/2}\\,(2\alpha)^{-5/2}\\), which gives
\\(\langle r^2\rangle = 3/(4\alpha)\\), and \\(\int\_0^\infty r\\,e^{-2\alpha r^2}\\,dr = 1/(4\alpha)\\).

**Kinetic energy.** \\(\nabla\tilde\psi\_\alpha = -2\alpha\mathbf{r}\\,\tilde\psi\_\alpha\\), so

\\[
    \langle\hat{T}\rangle\_\alpha = \tfrac12\int|\nabla\tilde\psi\_\alpha|^2\\,d\mathbf{r}
    = 2\alpha^2\langle r^2\rangle = \frac{3\alpha}{2}.
\\]

**Potential energy.** After the angular integration,

\\[
    \langle\hat{V}\rangle\_\alpha = -\left(\frac{2\alpha}{\pi}\right)^{3/2} 4\pi\int\_0^\infty r\\,e^{-2\alpha r^2}\\,dr
    = -2\sqrt{\frac{2\alpha}{\pi}} .
\\]

**Minimisation.** \\(E(\alpha) = 3\alpha/2 - 2\sqrt{2\alpha/\pi}\\), and \\(dE/d\alpha = 0\\) gives

\\[
    \alpha\_{\rm opt} = \frac{8}{9\pi} \approx 0.2829, \qquad
    E\_{\rm var} = -\frac{4}{3\pi} \approx -0.4244\\,\mathrm{Ha} = -11.55\\,\mathrm{eV}.
\\]

The bound is 15% above the exact energy (Figure 1.2a). The Gaussian has no cusp at the nucleus
and falls off too fast at large \\(r\\); a sum of a few Gaussians does much better, which is why
quantum chemistry uses Gaussian basis sets.

<figure>
<img src="images/variational_h_he.svg" alt="Variational energy of hydrogen against the Gaussian width parameter, with minimum at -0.424 hartree above the exact -0.5; and of helium against the effective charge, with minimum at -2.848 above the Hartree-Fock energy -2.8617 and the exact energy -2.9037" style="width:100%; max-width:720px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 1.2.** The variational principle at work. (a) Hydrogen with a Gaussian trial function: every
value of \\(\alpha\\) gives an energy above the exact one. (b) Helium with both electrons in a 1s orbital
of effective charge \\(\zeta\\). The best \\(\zeta = 27/16\\) lies \\(0.38\\) eV above the Hartree–Fock limit,
the best possible single-determinant energy, computed here on a radial grid; Hartree–Fock in turn
lies \\(1.14\\) eV above the exact energy. That last gap is the correlation energy. Computed with
[`intro_figures.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/intro_figures.py).

</figcaption>
</figure>

## Mean-Field Approximations

### Hartree Approximation

The difficulty of \\(\hat H\_e\\) is the electron–electron repulsion, which couples every electron to every
other. Simply dropping it gives grossly wrong results (for helium, an error of \\(30\\) eV). Hartree's
idea (1928) was that each electron should move in the *average* field of the others. In
variational form, the trial wavefunction is a product of orbitals,

\\[
    \tilde\Psi\_{\rm H}(\mathbf{r}\_1,\ldots,\mathbf{r}\_N) = \phi\_1(\mathbf{r}\_1)\phi\_2(\mathbf{r}\_2)\cdots\phi\_N(\mathbf{r}\_N),
\\]

for which the energy is

<div>
\begin{equation}
    E_{\rm Hartree} = \sum_i \langle\phi_i|\hat h_0|\phi_i\rangle
    + \frac12\sum_{i\neq j} J_{ij}, \qquad
    J_{ij} = \iint\frac{|\phi_i(\mathbf{r})|^2\,|\phi_j(\mathbf{r}')|^2}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{r}\,d\mathbf{r}',
    \label{eq:hartree-energy}
\end{equation}
</div>

with \\(\hat h\_0 = -\tfrac12\nabla^2 + V\_{\rm ext}\\). \\(J\_{ij}\\) is the classical Coulomb energy between the
charge clouds of orbitals \\(i\\) and \\(j\\). Minimising \\(E\_{\rm Hartree}\\) with respect to each \\(\phi\_i^\*\\), with a
Lagrange multiplier \\(\epsilon\_i\\) for its normalisation, gives the **Hartree equations**

<div>
\begin{equation}
    \left[\hat h_0 + \sum_{j\neq i}\int\frac{|\phi_j(\mathbf{r}')|^2}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{r}'\right]\phi_i(\mathbf{r})
    = \epsilon_i\,\phi_i(\mathbf{r}) .
    \label{eq:hartree}
\end{equation}
</div>

Each electron feels the electrostatic potential of all the *other* electrons, so the potential
differs from orbital to orbital, and the equations must be solved self-consistently, since the
potential depends on the orbitals it produces.

**The Hartree potential and self-interaction.** It is simpler to give every electron the same
potential, that of the total density \\(\rho(\mathbf{r}) = \sum\_j|\phi\_j(\mathbf{r})|^2\\):

<div>
\begin{equation}
    V_{\rm H}(\mathbf{r}) = \int\frac{\rho(\mathbf{r}')}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{r}', \qquad
    E_{\rm H}[\rho] = \frac12\iint\frac{\rho(\mathbf{r})\rho(\mathbf{r}')}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{r}\,d\mathbf{r}' .
    \label{eq:VH}
\end{equation}
</div>

\\(V\_{\rm H}\\) is the **Hartree potential** and \\(E\_{\rm H}[\rho]\\) the **Hartree energy**, the classical
electrostatic energy of the charge distribution. Both reappear in every chapter that follows. But
\\(V\_{\rm H}\\) includes the electron's own charge, so each electron now repels itself:
\\(E\_{\rm H}[\rho] = \tfrac12\sum\_{i,j} J\_{ij}\\) contains the spurious terms \\(\tfrac12 J\_{ii}\\). This
**self-interaction** is harmless in a large system with delocalised electrons, but serious for
localised ones; it is the error that DFT+\\(U\\) corrects in Chapter 7.

**Orbital energies do not add up to the energy.** Summing equation \eqref{eq:hartree} over the
occupied orbitals counts every pair interaction twice, once for each partner:

\\[
    \sum\_i \epsilon\_i = \sum\_i\langle\phi\_i|\hat h\_0|\phi\_i\rangle + \sum\_{i\neq j} J\_{ij}
    \quad\Longrightarrow\quad
    E\_{\rm Hartree} = \sum\_i \epsilon\_i - \frac12\sum\_{i\neq j} J\_{ij} .
\\]

The same **double counting** correction appears in the Kohn–Sham total energy of Chapter 3.

The product wavefunction has a deeper flaw: it is not antisymmetric, so it violates the Pauli
principle.

### Hartree–Fock Approximation

Electrons are fermions, and the wavefunction must change sign when any two of them are exchanged.
Fock and Slater (1930) replaced the product by a **Slater determinant** of orthonormal spin orbitals
\\(\psi\_i(\mathbf{x})\\), with \\(\mathbf{x} = (\mathbf{r}, s)\\) combining position and spin:

\\[
\Psi\_{\rm HF}(\mathbf{x}\_1,\ldots,\mathbf{x}\_N)= \frac{1}{\sqrt{N!}}\begin{vmatrix}
\psi\_1(\mathbf{x}\_1) &\cdots &\psi\_1(\mathbf{x}\_N)\\\\
\vdots & \ddots & \vdots\\\\
\psi\_N(\mathbf{x}\_1) &\cdots &\psi\_N(\mathbf{x}\_N)
\end{vmatrix} .
\\]

Exchanging two electrons swaps two columns and changes the sign. The energy of the determinant is

<div>
\begin{equation}
    E_{\rm HF} = \sum_i \langle\psi_i|\hat{h}_0|\psi_i\rangle + \frac{1}{2}\sum_{i,j}\left(J_{ij} - K_{ij}\right),
    \label{eq:EHF}
\end{equation}
</div>

with the Coulomb integrals \\(J\_{ij}\\) as before (integrating over spin as well) and the **exchange
integrals**

<div>
\begin{equation}
    K_{ij} = \iint \frac{\psi_i^*(\mathbf{x})\psi_j(\mathbf{x})\,\psi_j^*(\mathbf{x}')\psi_i(\mathbf{x}')}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{x}\,d\mathbf{x}' .
    \label{eq:Kij}
\end{equation}
</div>

\\(K\_{ij}\\) has no classical analogue. It is the Coulomb self-energy of the "overlap charge"
\\(\psi\_i^\*\psi\_j\\), and so it is never negative; it vanishes when \\(\psi\_i\\) and \\(\psi\_j\\) have opposite
spins. It lowers the energy because antisymmetry keeps electrons of the same spin apart: the
wavefunction vanishes whenever two of them meet. Chapter 4 calls this the exchange hole, and hybrid
functionals mix \\(K\_{ij}\\) back in as "exact exchange".

**Hartree–Fock is free of self-interaction.** The sum in equation \eqref{eq:EHF} now runs over all
\\(i, j\\), including \\(i = j\\). But \\(K\_{ii} = J\_{ii}\\), so the self-interaction terms cancel *exactly*.
Hartree–Fock can therefore use the total density in its Coulomb term, like \\(V\_{\rm H}\\), and remain
exact for one electron.

Minimising \\(E\_{\rm HF}\\) under orthonormality gives the **Hartree–Fock equations**

<div>
\begin{equation}
    \hat{F}\psi_i = \epsilon_i\,\psi_i, \qquad
    \hat{F} = \hat{h}_0 + V_{\rm H} - \hat K, \qquad
    \hat K\psi(\mathbf{x}) = \sum_j \int\frac{\psi_j^*(\mathbf{x}')\psi(\mathbf{x}')}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{x}'\;\psi_j(\mathbf{x}) .
    \label{eq:HF}
\end{equation}
</div>

The exchange operator \\(\hat K\\) is **non-local**: its action at \\(\mathbf{r}\\) depends on \\(\psi\\)
everywhere. This is what makes exact exchange expensive in plane-wave codes (Chapter 4). Like the
Hartree equations, the Hartree–Fock equations are non-linear and solved self-consistently, the
pattern that the Kohn–Sham equations follow in Chapter 3.

**Koopmans' theorem.** If the orbitals are frozen, removing an electron from orbital \\(i\\) costs
exactly \\(-\epsilon\_i\\). Hartree–Fock orbital energies are therefore approximate ionisation
energies. For helium, \\(-\epsilon\_{1s} = 24.98\\) eV, against the measured \\(24.59\\) eV. Kohn–Sham
eigenvalues have no such general meaning, as Chapter 3 discusses.

**Correlation.** Hartree–Fock is the best single determinant, but the true wavefunction is not a
single determinant. The **correlation energy** is defined as what is missing:

\\[
    E\_{\rm corr} = E\_{\rm exact} - E\_{\rm HF} < 0 .
\\]

It is negative by the variational principle, and it amounts to \\(1\\)–\\(2\\) eV per pair of electrons:
\\(1.14\\) eV for helium and about \\(10.6\\) eV for neon, with \\(5\\) pairs. That is 1.4% of the total
energy for helium and 0.3% for neon, but chemistry happens on the scale of the energy *differences* between molecules, a few eV,
and the correlation energy changes by comparable amounts when bonds form or break. Capturing it
cheaply is the main motivation for DFT and its exchange–correlation functional.

### Worked Example: The Helium Atom

Helium (\\(Z = 2\\)) is the simplest atom in which the electron–electron interaction matters. Its
Hamiltonian is

\\[
    \hat{H} = -\frac{1}{2}(\nabla\_1^2 + \nabla\_2^2) - \frac{Z}{r\_1} - \frac{Z}{r\_2} + \frac{1}{|\mathbf{r}\_1 - \mathbf{r}\_2|}.
\\]

**Trial wavefunction.** Put both electrons, with opposite spins, in a 1s orbital with an effective
charge \\(\zeta\\) in place of \\(Z\\):

\\[
    \tilde\Psi(\mathbf{r}\_1,\mathbf{r}\_2) = \phi\_\zeta(r\_1)\\,\phi\_\zeta(r\_2),
    \qquad
    \phi\_\zeta(r) = \left(\frac{\zeta^3}{\pi}\right)^{1/2}e^{-\zeta r}.
\\]

For two electrons in a singlet, this product times the antisymmetric spin function is exactly a
Slater determinant. The parameter \\(\zeta\\) allows for **screening**: each electron sees the nucleus
partly shielded by the other.

**One-electron terms.** From the hydrogen atom with \\(Z \to \zeta\\), each electron has
\\(\langle-\tfrac12\nabla^2\rangle = \zeta^2/2\\) and \\(\langle 1/r\rangle = \zeta\\), so

\\[
    \langle T\rangle = \zeta^2, \qquad \langle V\_{en}\rangle = -2Z\zeta .
\\]

**Electron–electron repulsion.** By Gauss's law, the potential of the spherical charge cloud
\\(|\phi\_\zeta|^2\\) at distance \\(r\\) is the charge inside \\(r\\) divided by \\(r\\), plus the contribution of
the shells outside. Carrying out the two radial integrals gives

\\[
    V\_\zeta(r) = \frac{1}{r} - \left(\zeta + \frac{1}{r}\right)e^{-2\zeta r},
\\]

which tends to \\(1/r\\) far away and to \\(\zeta\\) at the nucleus. The second electron's energy in this
potential is

\\[
    \langle V\_{ee}\rangle = \int |\phi\_\zeta(r)|^2\\,V\_\zeta(r)\\,d\mathbf{r} = \frac{5\zeta}{8}.
\\]

**Minimisation.** \\(E(\zeta) = \zeta^2 - 2Z\zeta + 5\zeta/8\\), so

\\[
    \boxed{\zeta\_{\rm opt} = Z - \frac{5}{16} = \frac{27}{16} = 1.6875,} \qquad
    E\_{\rm var} = -\left(\frac{27}{16}\right)^2 = -2.8477\\,\mathrm{Ha} = -77.49\\,\mathrm{eV}.
\\]

Each electron sees a charge reduced from \\(2\\) to \\(1.69\\): the screening by the other electron,
quantified.

**The Hartree–Fock limit.** Letting the orbital take any radial shape, rather than a single
exponential, gives the Hartree–Fock energy. For helium the Hartree equation \eqref{eq:hartree} and the
Hartree–Fock equation \eqref{eq:HF} are the same equation, because for a 1s\\(^2\\) singlet the exchange
term exactly removes the self-interaction that \\(V\_{\rm H}\\) adds, leaving each electron in the field of
the other. Solving it on a radial grid gives \\(E\_{\rm HF} = -2.86168\\) Ha and
\\(\epsilon\_{1s} = -0.91796\\) Ha.

| Method | Energy (Ha) | Energy (eV) | Comment |
|---|---|---|---|
| No electron–electron repulsion | \\(-4.0000\\) | \\(-108.85\\) | both electrons hydrogenic with \\(Z = 2\\) |
| First-order, \\(\zeta = Z = 2\\) | \\(-2.7500\\) | \\(-74.83\\) | repulsion added, no screening |
| Variational, \\(\zeta = 27/16\\) | \\(-2.8477\\) | \\(-77.49\\) | the calculation above |
| Hartree–Fock limit | \\(-2.8617\\) | \\(-77.87\\) | best single determinant (= Hartree for He) |
| Exact (non-relativistic) | \\(-2.9037\\) | \\(-79.01\\) | the two measured ionisation energies sum to \\(79.005\\) eV |

The **correlation energy** of helium is therefore \\(-0.0420\\) Ha \\(= -1.14\\) eV. It is what the
independent-electron picture leaves out. In the exact wavefunction the two electrons avoid each
other, radially (one close to the nucleus while the other is far) and angularly (on opposite sides),
and no product of orbitals can describe this. Recovering the correlation energy without returning to
the \\(3N\\)-dimensional wavefunction is the problem DFT sets out to solve.

## Thomas–Fermi: The First Density Functional

Long before Kohn and Sham, Thomas (1927) and Fermi (1928) asked whether the energy could be
written in terms of the density \\(\rho(\mathbf{r})\\) alone, with no orbitals at all. Their model fails
quantitatively, but the way it fails shows what the Kohn–Sham construction of Chapter 3 has to add.

The idea is to borrow the kinetic energy of the **uniform electron gas**. A gas of density \\(\rho\\) has
kinetic energy per unit volume \\(t(\rho) = \tfrac{3}{10}(3\pi^2)^{2/3}\rho^{5/3}\\) (derived in Chapter 4).
Applied locally, as if each region of an atom were a small piece of uniform gas, this gives

<div>
\begin{equation}
    T^{\rm TF}[\rho] = \frac{3}{10}(3\pi^2)^{2/3}\int \rho(\mathbf{r})^{5/3}\,d\mathbf{r},
    \qquad
    E^{\rm TF}[\rho] = T^{\rm TF}[\rho] + \int V_{\rm ext}\rho\,d\mathbf{r} + E_{\rm H}[\rho].
    \label{eq:TFkin}
\end{equation}
</div>

Minimising with respect to \\(\rho\\) under \\(\int\rho\\,d\mathbf{r} = N\\), with a Lagrange multiplier
\\(\mu\\), gives the **Thomas–Fermi equation**

\\[
    \frac{1}{2}(3\pi^2)^{2/3}\rho^{2/3}(\mathbf{r}) + V\_{\rm ext}(\mathbf{r}) + V\_{\rm H}(\mathbf{r}) = \mu ,
\\]

a single equation for the density, with no wavefunction anywhere. For a neutral atom it reduces to a
universal differential equation whose solution gives the energy \\(E^{\rm TF} = -0.7687\\,Z^{7/3}\\) Ha
for every element at once. Comparing with Hartree–Fock shows how far off this is:

| Atom | \\(E^{\rm TF}\\) (Ha) | \\(E\_{\rm HF}\\) (Ha) | Error |
|---|---|---|---|
| He | \\(-3.87\\) | \\(-2.86\\) | 35% (\\(28\\) eV) |
| Ne | \\(-165.6\\) | \\(-128.5\\) | 29% (\\(1000\\) eV) |
| Ar | \\(-652.8\\) | \\(-526.8\\) | 24% |
| Kr | \\(-3290\\) | \\(-2752\\) | 20% |

The relative error shrinks slowly as \\(Z\\) grows (Thomas–Fermi theory becomes exact in the limit of
infinite \\(Z\\), a theorem of Lieb and Simon, 1977), but for real atoms it is hundreds of eV, far
beyond chemical accuracy. The failures are qualitative too:

1. **No binding.** Teller (1962) proved that in Thomas–Fermi theory a molecule always has a higher
   energy than its separated atoms. No molecule or solid is stable.
2. **Wrong tail.** The density of a neutral atom falls off as \\(r^{-6}\\) far from the nucleus,
   instead of exponentially.
3. **No shell structure.** The density decreases smoothly from the nucleus outward, without the
   shells that give the periodic table its structure.

All three come from the kinetic energy. The local uniform-gas formula is accurate only where the
density varies slowly, and atoms are nowhere slowly varying: they have cusps at the nuclei,
shells, and exponential tails. Adding Dirac's exchange term (the Thomas–Fermi–Dirac model) does not
cure the kinetic energy.

**The lesson for DFT.** Thomas–Fermi theory suggests that a theory in terms of the density alone
might exist; Chapter 2 proves that it does. It also shows that writing the kinetic energy directly
as a functional of the density is the hard part. The Kohn–Sham scheme of Chapter 3 avoids that
problem: it brings orbitals back, only to compute the kinetic energy of a non-interacting system
exactly, and gathers the remaining many-body effects into the exchange–correlation energy, which is
much smaller and much easier to approximate.

## The Path to DFT

The methods of this chapter form a ladder, each step anchored by the variational principle:

| Method | Trial state | Variables | Captures | Misses |
|---|---|---|---|---|
| Hartree | product \\(\phi\_1\cdots\phi\_N\\) | \\(N\\) orbitals | mean field | antisymmetry, exchange, correlation |
| Hartree–Fock | one Slater determinant | \\(N\\) orbitals | antisymmetry, exchange, no self-interaction | correlation |
| Thomas–Fermi | none | \\(\rho(\mathbf{r})\\) | electrostatics of the density | shell structure, binding |
| Exact | all determinants | \\(3N\\)-dimensional \\(\Psi\\) | everything | tractable only for few electrons |

Hartree–Fock gets exchange right and costs \\(\mathcal{O}(N\_{\rm basis}^4)\\) in its simplest form, but misses
correlation. Exact methods recover it at a cost that grows exponentially with the number of
electrons. Thomas–Fermi works with a function of three variables but loses the physics carried by
the kinetic energy.

The way forward is to **change the basic variable**. Instead of the wavefunction, a function of
\\(3N\\) variables, use the density, a function of three. The **Hohenberg–Kohn theorem** of
Chapter 2 shows that this loses nothing: the ground-state density of an interacting system
determines its external potential, and with it every ground-state property, and the ground-state
energy is the minimum of a functional of the density,

\\[
    E\_0 = \min\_\rho E[\rho].
\\]

The Kohn–Sham construction of Chapter 3 turns this into a method that can actually be computed,
using orbitals for the kinetic energy and leaving one unknown term, the exchange–correlation energy
\\(E\_{\rm xc}[\rho]\\), which Chapter 4 learns to approximate. Unlike Hartree and Hartree–Fock, Kohn–Sham
DFT with an approximate functional does not give an upper bound to the energy; its accuracy rests
on the quality of \\(E\_{\rm xc}\\).

<details>
<summary><b>Further Reading</b></summary>

- **Textbooks:** A. Szabo and N. S. Ostlund, *Modern Quantum Chemistry* (Dover, 1996), Chapters 2
  and 3, for Slater determinants and Hartree–Fock; R. M. Martin, *Electronic Structure*, 2nd ed.
  (Cambridge, 2020), for the many-body problem in solids.
- **Helium:** C. L. Pekeris, Phys. Rev. **115**, 1216 (1959), the first highly accurate variational
  energy; the screened 1s calculation is in every quantum mechanics text.
- **Correlation energies of atoms:** S. J. Chakravorty, S. R. Gwaltney, E. R. Davidson, F. A. Parpia
  and C. F. Fischer, Phys. Rev. A **47**, 3649 (1993).
- **Thomas–Fermi theory:** E. H. Lieb, Rev. Mod. Phys. **53**, 603 (1981); E. Teller, Rev. Mod.
  Phys. **34**, 627 (1962), for the no-binding theorem.

</details>
