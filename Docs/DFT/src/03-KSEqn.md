# Kohn–Sham Equations

Thomas–Fermi theory failed because of its kinetic energy. Take the Hartree–Fock density of
helium from Chapter 1 and evaluate the Thomas–Fermi kinetic energy on it: the result is
\\(2.561\\) Ha, against the true kinetic energy of the same orbitals, \\(2.862\\) Ha. The error,
\\(0.30\\) Ha or \\(8\\) eV, is seven times the entire correlation energy of helium. Kinetic-energy
functionals of the density have improved a great deal since Thomas and Fermi, but none is yet
accurate enough for chemistry and materials in general.

Kohn and Sham (1965) avoided the problem instead of solving it. They computed the kinetic energy
not from the density but from orbitals: those of a system of *non-interacting* electrons that has
the same density as the real one. For non-interacting electrons the kinetic energy is easy to
compute exactly, and it is nearly all of the true kinetic energy. Everything that remains, a small part
of the energy, is collected into a single term, the exchange–correlation energy, and only that
term has to be approximated. The price is that the problem becomes a set of one-electron
equations that must be solved self-consistently.

This chapter introduces functional derivatives, splits the energy, derives the Kohn–Sham
equations and the expression for the total energy, and tests them on hydrogen and helium. It
then describes how the equations are solved and what their eigenvalues mean.

## Functional Derivatives

A functional \\(F[\rho]\\) maps a function to a number. Its **functional derivative**
\\(\delta F/\delta\rho(\mathbf{r})\\) is defined by the first-order change of \\(F\\) when \\(\rho\\) changes by a
small \\(\delta\rho\\):

<div>
\begin{equation}
    F[\rho + \delta\rho] - F[\rho] = \int \frac{\delta F}{\delta\rho(\mathbf{r})}\,\delta\rho(\mathbf{r})\,d\mathbf{r}
    + \mathcal{O}(\delta\rho^2) .
    \label{eq:fd}
\end{equation}
</div>

It plays the role of the gradient: the change in \\(F\\) is a sum over points of the derivative at
each point times the change there. Three examples cover everything needed in this chapter.

- **A linear functional.** For \\(F = \int V(\mathbf{r})\rho(\mathbf{r})\\,d\mathbf{r}\\), the change is
  \\(\int V\delta\rho\\,d\mathbf{r}\\), so \\(\delta F/\delta\rho = V(\mathbf{r})\\).
- **A local functional.** For \\(F = \int f(\rho(\mathbf{r}))\\,d\mathbf{r}\\), expanding
  \\(f(\rho + \delta\rho) = f(\rho) + f\'(\rho)\delta\rho\\) gives \\(\delta F/\delta\rho = f\'(\rho(\mathbf{r}))\\). For
  example, the local-density exchange energy \\(E\_{\rm x}^{\rm LDA} = -C\_{\rm x}\int\rho^{4/3}d\mathbf{r}\\),
  with \\(C\_{\rm x} = \tfrac34(3/\pi)^{1/3}\\), has the derivative \\(-\tfrac43 C\_{\rm x}\rho^{1/3} = -(3\rho/\pi)^{1/3}\\).
- **The Hartree energy.** For \\(E\_{\rm H} = \tfrac12\iint\rho(\mathbf{r})\rho(\mathbf{r}\')/|\mathbf{r} - \mathbf{r}\'|\\,d\mathbf{r}\\,d\mathbf{r}\'\\),
  the first-order change has two equal terms, one from each \\(\rho\\), which cancel the \\(\tfrac12\\):

<div>
\begin{equation}
    \delta E_{\rm H} = \int\left[\int\frac{\rho(\mathbf{r}')}{|\mathbf{r} - \mathbf{r}'|}\,d\mathbf{r}'\right]\delta\rho(\mathbf{r})\,d\mathbf{r}
    \quad\Rightarrow\quad
    \frac{\delta E_{\rm H}}{\delta\rho(\mathbf{r})} = V_{\rm H}(\mathbf{r}) .
    \label{eq:dEH}
\end{equation}
</div>

The same definition applies to functionals of orbitals. For a complex orbital, \\(\phi\_i\\) and
\\(\phi\_i^\*\\) can be varied independently, and the derivative with respect to \\(\phi\_i^\*\\) is the one that
gives the equation for \\(\phi\_i\\).

## Splitting the Energy

From Chapter 2 the ground-state energy is the minimum of
\\(E[\rho] = F[\rho] + \int V\_{\rm ext}\rho\\,d\mathbf{r}\\), with \\(F = T + V\_{ee}\\) unknown. Kohn and Sham write
\\(F\\) as three terms:

<div>
\begin{equation}
    E[\rho] = T_s[\rho] + E_{\rm H}[\rho] + E_{\rm xc}[\rho] + \int V_{\rm ext}(\mathbf{r})\,\rho(\mathbf{r})\,d\mathbf{r} .
    \label{eq:KS-energy}
\end{equation}
</div>

- \\(T\_s[\rho]\\) is the kinetic energy of non-interacting electrons with density \\(\rho\\). By the
  constrained search of Chapter 2, \\(T\_s[\rho] = \min\_{\Phi\to\rho}\langle\Phi|\hat T|\Phi\rangle\\), a minimum over
  Slater determinants. If the determinant is built from orbitals \\(\phi\_i\\),

<div>
\begin{equation}
    T_s = \sum_i f_i\,\langle\phi_i|-\tfrac12\nabla^2|\phi_i\rangle, \qquad
    \rho(\mathbf{r}) = \sum_i f_i\,|\phi_i(\mathbf{r})|^2 ,
    \label{eq:KS-density}
\end{equation}
</div>

  where \\(f\_i = 1\\) for the \\(N\\) occupied spin orbitals and \\(0\\) otherwise. In a calculation without
  spin polarisation each spatial orbital holds two electrons and \\(f\_i = 2\\).
- \\(E\_{\rm H}[\rho]\\) is the Hartree energy of Chapter 1, the classical Coulomb energy of the charge
  cloud \\(\rho\\), including its self-interaction.
- \\(E\_{\rm xc}[\rho]\\), the **exchange–correlation energy**, is defined as whatever is left:

<div>
\begin{equation}
    E_{\rm xc}[\rho] = \bigl(T[\rho] - T_s[\rho]\bigr) + \bigl(V_{ee}[\rho] - E_{\rm H}[\rho]\bigr) .
    \label{eq:Exc}
\end{equation}
</div>

The first bracket is the part of the kinetic energy that comes from correlation. It is never
negative: the lowest kinetic energy of *any* wavefunction with density \\(\rho\\) is reached by the
ground state of non-interacting electrons, a determinant, so \\(T\_s\\) is also the minimum of
\\(\langle\hat T\rangle\\) over all wavefunctions with that density, the true one included. The second
bracket is the difference between the quantum electron–electron energy and the classical one. It
removes the self-interaction in \\(E\_{\rm H}\\), adds the exchange energy of the antisymmetric
wavefunction, and adds the Coulomb correlation.

Nothing has been approximated: equation \eqref{eq:KS-energy} is exact by definition. What has been
gained is that the large terms are known. For helium, \\(T\_s\\), \\(E\_{\rm H}\\) and the external energy
are \\(2.9\\), \\(2.1\\) and \\(-6.7\\) Ha, while \\(E\_{\rm xc}\\) is about \\(-1.07\\) Ha, of which correlation is only
\\(-0.04\\) Ha. An error of a few percent in \\(E\_{\rm xc}\\) costs far less than the same error in \\(T\\).

## The Kohn–Sham Equations

We minimise \\(E\\) with respect to the orbitals, keeping them orthonormal. This assumes that the
ground-state density can be written as in equation \eqref{eq:KS-density} with orbitals that are the
ground state of some non-interacting system, the non-interacting \\(v\\)-representability of Chapter 2.
With Lagrange multipliers \\(\lambda\_{ij}\\) for the constraints \\(\langle\phi\_i|\phi\_j\rangle = \delta\_{ij}\\), the
quantity to make stationary is

<div>
\begin{equation}
    \mathcal{L} = E[\rho] - \sum_{i,j} \lambda_{ij}\left(\langle \phi_i | \phi_j \rangle - \delta_{ij}\right) .
\end{equation}
</div>

Take the derivative with respect to \\(\phi\_i^\*(\mathbf{r})\\) for an occupied orbital, with \\(f\_i = 1\\).
The kinetic term gives \\(-\tfrac12\nabla^2\phi\_i(\mathbf{r})\\). The other three terms depend on the orbitals
only through \\(\rho\\), and \\(\delta\rho(\mathbf{r}\')/\delta\phi\_i^\*(\mathbf{r}) = \phi\_i(\mathbf{r})\\,\delta(\mathbf{r} - \mathbf{r}\')\\), so by the chain
rule each contributes its derivative with respect to \\(\rho\\) times \\(\phi\_i(\mathbf{r})\\):
\\(V\_{\rm ext}\\) from the external term, \\(V\_{\rm H}\\) from equation \eqref{eq:dEH}, and

<div>
\begin{equation}
    V_{\rm xc}(\mathbf{r}) = \frac{\delta E_{\rm xc}}{\delta\rho(\mathbf{r})},
\end{equation}
</div>

the **exchange–correlation potential**, from \\(E\_{\rm xc}\\). Setting the derivative of \\(\mathcal{L}\\) to zero
gives

<div>
\begin{equation}
    \left[ -\tfrac12\nabla^2 + V_{\rm eff}(\mathbf{r}) \right] \phi_i(\mathbf{r}) = \sum_j \lambda_{ij}\, \phi_j(\mathbf{r}),
    \qquad
    V_{\rm eff} = V_{\rm ext} + V_{\rm H} + V_{\rm xc} .
\end{equation}
</div>

The matrix \\(\lambda\_{ij}\\) is Hermitian, so a unitary rotation of the occupied orbitals makes it
diagonal. The rotation leaves the density and the energy unchanged, and in the rotated orbitals we
obtain the **Kohn–Sham equations**:

<div>
\begin{equation}
    \boxed{ \left[ -\tfrac12\nabla^2 + V_{\rm eff}(\mathbf{r}) \right] \phi_i(\mathbf{r}) = \epsilon_i\, \phi_i(\mathbf{r}) }
    \label{eq:KS-eqn}
\end{equation}
</div>

They are Schrödinger equations for one electron in the potential \\(V\_{\rm eff}\\), and the \\(N\\) orbitals
of lowest \\(\epsilon\_i\\) are occupied. They have the form of the Hartree equations of Chapter 1, with
one difference that matters: the potential is the *same* for all orbitals, and all the many-body
physics is in \\(V\_{\rm xc}\\). If \\(E\_{\rm xc}\\) were known exactly, the density and energy obtained from
them would be exact.

## The Total Energy

The total energy is not the sum of the eigenvalues. Multiplying equation \eqref{eq:KS-eqn} by
\\(f\_i\phi\_i^\*\\), integrating and summing gives the **band energy**

<div>
\begin{equation}
    \sum_i f_i\epsilon_i = T_s + \int V_{\rm eff}\,\rho\,d\mathbf{r}
    = T_s + \int V_{\rm ext}\rho\,d\mathbf{r} + \int V_{\rm H}\rho\,d\mathbf{r} + \int V_{\rm xc}\rho\,d\mathbf{r} .
\end{equation}
</div>

Compare this with equation \eqref{eq:KS-energy}. Since \\(V\_{\rm H}(\mathbf{r}) = \int\rho(\mathbf{r}\')/|\mathbf{r} - \mathbf{r}\'|\\,d\mathbf{r}\'\\),

\\[
    \int V\_{\rm H}\\,\rho\\,d\mathbf{r} = \iint\frac{\rho(\mathbf{r})\rho(\mathbf{r}\')}{|\mathbf{r} - \mathbf{r}\'|}\\,d\mathbf{r}\\,d\mathbf{r}\' = 2E\_{\rm H} :
\\]

the band energy counts every pair of electrons twice, once from each electron's eigenvalue. The
exchange–correlation term enters as \\(\int V\_{\rm xc}\rho\\) instead of \\(E\_{\rm xc}\\). Correcting both,

<div>
\begin{equation}
    E = \sum_i f_i\epsilon_i - E_{\rm H}[\rho] - \int V_{\rm xc}(\mathbf{r})\rho(\mathbf{r})\,d\mathbf{r} + E_{\rm xc}[\rho] .
    \label{eq:Etot}
\end{equation}
</div>

The last three terms are the **double-counting correction**. This is how codes report the total
energy, and the same correction appeared for the Hartree and Hartree–Fock energies in Chapter 1.

## A Check: One Electron

For a single electron there is no electron–electron interaction, so the Kohn–Sham equation must
reduce to the Schrödinger equation. This requires \\(V\_{\rm H} + V\_{\rm xc} = 0\\) and
\\(E\_{\rm H} + E\_{\rm xc} = 0\\): the exact functional must cancel the self-interaction of the Hartree term,
with \\(E\_{\rm x} = -E\_{\rm H}\\) and \\(E\_{\rm c} = 0\\).

For the hydrogen atom, \\(\rho = e^{-2r}/\pi\\) and \\(E\_{\rm H} = 5/16 = 0.3125\\) Ha (\\(8.50\\) eV), a large
spurious energy that \\(E\_{\rm xc}\\) has to remove. The local spin-density approximation (Chapters 4 and 6),
evaluated on this density, gives \\(E\_{\rm x} = -0.268\\) Ha and \\(E\_{\rm c} = -0.022\\) Ha. Together they leave
\\(+0.022\\) Ha (\\(0.6\\) eV) of self-interaction, and the correlation energy should not be there at all.
This **self-interaction error** of approximate functionals is behind several of their failures,
among them the over-delocalised \\(d\\) and \\(f\\) electrons that DFT+U corrects (Chapter 7).

## Worked Example: Helium

Helium has two electrons in the same \\(1s\\) orbital, \\(f\_{1s} = 2\\), and the density
\\(\rho = 2|\phi\_{1s}|^2\\). The Kohn–Sham equation is a radial equation that can be solved on a grid,
and helium is small enough to solve it with the exact exchange functional, with an approximate one,
and to compare both with the exact answer.

**Exact exchange.** With two electrons in one orbital, the exchange energy is
\\(E\_{\rm x} = -K\_{11} = -J\_{11} = -E\_{\rm H}/2\\), and its derivative is \\(V\_{\rm x} = -V\_{\rm H}/2\\). This potential removes
exactly the self-repulsion: \\(V\_{\rm H} + V\_{\rm x} = V\_{\rm H}/2\\) is the potential of the *other* electron. The
Kohn–Sham equation without correlation is then the Hartree–Fock equation for helium, with the same
energy, \\(-2.8617\\) Ha, and the same eigenvalue, \\(\epsilon\_{1s} = -0.9180\\) Ha. Figure 3.1a shows the
potentials.

This also carries out the inversion promised in Chapter 2. Applying
\\(V\_{\rm eff} = \epsilon + \nabla^2\sqrt\rho/(2\sqrt\rho)\\) to the Hartree–Fock density alone recovers
\\(-2/r + V\_{\rm H}/2\\) to within \\(3\times10^{-9}\\) Ha on the grid. Applied to the *exact* density of helium,
the same formula gives the exact Kohn–Sham potential, correlation included. This has been done with
highly accurate densities (Umrigar and Gonze, 1994), but no closed formula for it exists.

**The local density approximation.** The LDA of Chapter 4 replaces \\(E\_{\rm xc}\\) by that of the uniform
electron gas, \\(E\_{\rm xc}^{\rm LDA} = \int\rho\\,\varepsilon\_{\rm xc}(\rho)\\,d\mathbf{r}\\), with the exchange part
\\(-C\_{\rm x}\int\rho^{4/3}\\) from above and the parametrised correlation of Perdew and Wang (1992). Solving
the radial equation self-consistently gives:

| Quantity (Ha) | Exact exchange (= HF) | LDA | Exact |
|---|---|---|---|
| \\(T\_s\\) | \\(2.8616\\) | \\(2.7673\\) | |
| \\(\int V\_{\rm ext}\rho\\) | \\(-6.7491\\) | \\(-6.6248\\) | |
| \\(E\_{\rm H}\\) | \\(2.0515\\) | \\(1.9959\\) | |
| \\(E\_{\rm x}\\) | \\(-1.0258\\) | \\(-0.8617\\) | |
| \\(E\_{\rm c}\\) | \\(0\\) | \\(-0.1111\\) | |
| **Total energy** \\(E\\) | \\(-2.8617\\) | \\(-2.8345\\) | \\(-2.9037\\) |
| Band energy \\(2\epsilon\_{1s}\\) | \\(-1.8359\\) | \\(-1.1405\\) | |
| \\(\int V\_{\rm xc}\rho\\) | \\(-2.0515\\) | \\(-1.2747\\) | |
| \\(\epsilon\_{1s}\\) | \\(-0.9180\\) | \\(-0.5703\\) | \\(-0.9037\\) (\\(= -I\\)) |

The energies add up both ways. For the LDA, the sum of components is
\\(2.7673 - 6.6248 + 1.9959 - 0.9728 = -2.8345\\) Ha, and equation \eqref{eq:Etot} gives
\\(-1.1405 - 1.9959 + 1.2747 - 0.9728 = -2.8345\\) Ha. Here the band energy is only 40% of the total
energy; the double-counting correction is not a small term. As a check of the program, repeating the
calculation with the VWN parametrisation of the correlation energy gives \\(E = -2.834835\\) Ha and
\\(\epsilon\_{1s} = -0.570424\\) Ha, against \\(-2.834836\\) and \\(-0.570425\\) Ha in the NIST reference tables.

Two features of the LDA column foreshadow Chapter 4. Its total energy is \\(1.9\\) eV above the exact one,
but the exchange energy is 16% too small in magnitude and the correlation energy is more than
twice the exact \\(-0.042\\) Ha, so the errors partly cancel. Its eigenvalue, \\(-15.5\\) eV, is far from
the ionisation energy of \\(24.6\\) eV. Figure 3.1b shows why: the exact exchange potential falls off as
\\(-1/r\\), the potential of the other electron's missing charge, while the LDA potential decays
exponentially with the density. Far from the nucleus the LDA electron feels its own charge, and is
bound too weakly.

<figure>
<img src="images/ks_helium.svg" alt="Two panels. Left: external, Hartree, exchange and effective Kohn-Sham potentials of helium with the 1s eigenvalue at -0.918 Ha. Right: exact exchange potential, which follows -1/r at large r, against the LDA exchange potential, which decays to zero much faster" style="width:100%; max-width:820px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 3.1.** The Kohn–Sham potential of helium. (a) With exact exchange,
\\(V\_{\rm x} = -V\_{\rm H}/2\\) and \\(V\_{\rm eff} = -2/r + V\_{\rm H}/2\\): each electron sees the nucleus and the other
electron. (b) On the same density, the exact exchange potential tends to \\(-1/r\\), while the LDA
potential \\(-(3\rho/\pi)^{1/3}\\) vanishes exponentially. Computed on a radial grid with
[`ks_figures.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/ks_figures.py).

</figcaption>
</figure>

## The Self-Consistent Field (SCF) Cycle

\\(V\_{\rm eff}\\) depends on the density, and the density on the orbitals that \\(V\_{\rm eff}\\) produces.
Written as a map, one pass takes an input density to an output density,

<div>
\begin{equation}
    \rho_{\rm out} = \mathcal{M}[\rho_{\rm in}]:\quad
    \rho_{\rm in} \;\to\; V_{\rm eff}[\rho_{\rm in}] \;\to\; \{\phi_i, \epsilon_i\} \;\to\; \sum_i f_i|\phi_i|^2 ,
    \label{eq:scfmap}
\end{equation}
</div>

and the Kohn–Sham density is its fixed point, \\(\rho = \mathcal{M}[\rho]\\). The map is non-linear. The
Hartree potential is *linear* in \\(\rho\\); the non-linearity comes from \\(V\_{\rm xc}\\), which is a
non-linear function of \\(\rho\\) (\\(\rho^{1/3}\\) in the LDA), and above all from the eigenvalue problem,
because the orbitals depend non-linearly on the potential. The fixed point is found by iteration,
as in Figure 3.2.

1. **Start** from a guess, usually a superposition of atomic densities (VASP `ICHARG = 2`, QE
   `startingpot = 'atomic'`).
2. **Build** \\(V\_{\rm eff}\\): \\(V\_{\rm H}\\) from Poisson's equation, which is diagonal in reciprocal space,
   and \\(V\_{\rm xc}\\) point by point on the real-space grid.
3. **Solve** equation \eqref{eq:KS-eqn} at fixed \\(V\_{\rm eff}\\) for the lowest bands at every
   \\(\mathbf{k}\\)-point (Chapter 8).
4. **Occupy** the bands and form \\(\rho\_{\rm out}\\); in metals this needs the Fermi level and smearing
   (Chapter 9).
5. **Test**: stop when the energy change between passes (VASP `EDIFF`, QE `conv_thr`) and the
   difference between \\(\rho\_{\rm out}\\) and \\(\rho\_{\rm in}\\) are small.
6. **Mix**: otherwise build the next \\(\rho\_{\rm in}\\) from the previous input and output densities
   (Chapter 10), and return to step 2. Using \\(\rho\_{\rm out}\\) directly usually diverges.

<figure>
<img src="images/scf_flowchart.svg" alt="Flowchart of the Kohn-Sham SCF cycle: start from atomic densities, build the potential, solve the eigenproblem at fixed potential in an inner loop, form the new density, test convergence, and mix input and output densities in the outer loop" style="width:100%; max-width:680px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 3.2.** The self-consistent field cycle. The outer loop looks for the fixed point
\\(\rho = \mathcal{M}[\rho]\\); inside each pass, the inner loop solves the eigenvalue problem at fixed
\\(V\_{\rm eff}\\). Chapters 8, 9 and 10 treat the solver, the occupations and the mixing.

</figcaption>
</figure>

**Two nested iterations.** The outer loop is a non-linear fixed-point problem for the density. The
inner loop is a *linear* eigenvalue problem: in a basis of \\(N\_{\rm PW}\\) plane waves equation
\eqref{eq:KS-eqn} becomes \\(H\mathbf{c} = \epsilon\mathbf{c}\\), or \\(H\mathbf{c} = \epsilon S\mathbf{c}\\) with an overlap matrix \\(S\\)
for ultrasoft pseudopotentials and PAW (Chapter 5). The matrix is too large to diagonalise directly,
and only the lowest bands are needed, so iterative methods are used that apply \\(H\\) to trial
vectors (Chapter 8). The inner solver is not run to convergence in every pass: there is no point in
exact eigenvectors of a potential that is still wrong, so a few iterations per band are made (VASP
at most `NRMM` \\(= 4\\)) and the accuracy is tightened as the density converges.

The outer loop needs typically \\(10\\)–\\(30\\) passes for insulators and simple metals: the \\(64\\)-atom
silicon and \\(16\\)-atom iron cells of Chapter 8 took \\(14\\)–\\(26\\). Magnetic systems, surfaces and large
cells can need many more, which is why the limits are generous (VASP `NELM` \\(= 60\\), QE
`electron_maxstep` \\(= 100\\) by default). The two loops fail in different ways: the outer loop by
oscillation or charge sloshing (Chapter 10), the inner one by bands that do not converge or are
missed (Chapter 8).

## What the Kohn–Sham Quantities Mean

The Kohn–Sham system is a device for obtaining the density and the energy. Its orbitals and
eigenvalues are those of fictitious non-interacting electrons, and in general they are not
properties of the real system. There are two exact statements.

**The highest eigenvalue is the ionisation energy.** Far from a finite system the density decays as
\\(e^{-2\sqrt{2I}\\,r}\\), set by the ionisation energy \\(I\\), as Chapter 2 showed for helium. The Kohn–Sham
density is dominated far away by the highest occupied orbital, which decays as
\\(e^{-2\sqrt{-2\epsilon\_{\rm HOMO}}\\,r}\\) if \\(V\_{\rm eff} \to 0\\). The two densities are the same, so

<div>
\begin{equation}
    \epsilon_{\rm HOMO} = -I
    \label{eq:IP}
\end{equation}
</div>

for the exact functional (Levy, Perdew and Sahni, 1984; Almbladh and von Barth, 1985). For helium,
\\(\epsilon\_{1s} = -0.9037\\) Ha \\(= -24.59\\) eV. The LDA value, \\(-15.5\\) eV, misses it because its potential
decays too fast (Figure 3.1b).

**Eigenvalues are derivatives of the energy.** Allowing fractional occupations \\(f\_i\\) in equation
\eqref{eq:KS-density}, the energy changes with the occupation of an orbital as
\\(\partial E/\partial f\_i = \epsilon\_i\\) (Janak, 1978). This holds for any functional of the form of equation
\eqref{eq:KS-energy}. It does not make \\(\epsilon\_i\\) an excitation energy, because \\(\epsilon\_i\\) changes as
\\(f\_i\\) changes.

**The gap.** The fundamental gap of a system with \\(N\\) electrons is \\(E\_g = I - A\\), the ionisation
energy minus the electron affinity. Even with the exact functional it is not the Kohn–Sham gap:

<div>
\begin{equation}
    E_g = \epsilon_{\rm LUMO} - \epsilon_{\rm HOMO} + \Delta_{\rm xc} ,
    \label{eq:gap}
\end{equation}
</div>

where \\(\Delta\_{\rm xc}\\) is the jump of \\(V\_{\rm xc}\\) by a constant when the electron number passes through an
integer, the **derivative discontinuity** (Perdew, Parr, Levy and Balduz, 1982). For semiconductors
\\(\Delta\_{\rm xc}\\) is a sizeable part of the gap, so Kohn–Sham gaps are too small even in principle, and the
local and semi-local approximations of Chapter 4 have no discontinuity at all.

In practice Kohn–Sham band structures and densities of states are used all the time, and they are
usually qualitatively right: band dispersions, orbital character and Fermi surfaces of simple
metals often agree well with experiment. Quantitative excitation energies need methods beyond
ground-state DFT, such as many-body perturbation theory (\\(GW\\)) or time-dependent DFT.

## Outlook

The Kohn–Sham scheme is exact in principle and turns the many-body problem into one-electron
equations that are solved self-consistently. The kinetic energy is computed exactly for the
non-interacting system, and everything not known is in \\(E\_{\rm xc}\\). Helium showed both what is gained
and what is still to do: a simple local approximation gives the total energy within \\(2\\) eV, but it leaves self-interaction, an eigenvalue far from the ionisation energy, and
errors in exchange and correlation that cancel only in part. Chapter 4 develops the approximations
to \\(E\_{\rm xc}\\), and Part II how the equations are solved for solids.

<details>
<summary><b>Further Reading</b></summary>

- **The method:** W. Kohn and L. J. Sham, Phys. Rev. **140**, A1133 (1965).
- **Textbooks:** R. M. Martin, *Electronic Structure*, 2nd ed. (Cambridge, 2020); R. G. Parr and
  W. Yang, *Density-Functional Theory of Atoms and Molecules* (Oxford, 1989), for functional
  derivatives.
- **Eigenvalues:** J. F. Janak, Phys. Rev. B **18**, 7165 (1978); M. Levy, J. P. Perdew and V. Sahni,
  Phys. Rev. A **30**, 2745 (1984); C.-O. Almbladh and U. von Barth, Phys. Rev. B **31**, 3231 (1985).
- **Derivative discontinuity:** J. P. Perdew, R. G. Parr, M. Levy and J. L. Balduz, Phys. Rev. Lett.
  **49**, 1691 (1982).
- **Exact Kohn–Sham potential of helium:** C. J. Umrigar and X. Gonze, Phys. Rev. A **50**, 3827 (1994).
- **LDA correlation and reference atoms:** J. P. Perdew and Y. Wang, Phys. Rev. B **45**, 13244
  (1992); S. Kotochigova, Z. H. Levine, E. L. Shirley, M. D. Stiles and C. W. Clark, Phys. Rev. A
  **55**, 191 (1997), the NIST atomic reference data.

</details>
