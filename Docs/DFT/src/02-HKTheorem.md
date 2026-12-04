# Hohenberg–Kohn Theorems

Look at the electron density of a molecule and you can read off its Hamiltonian. The density has
a sharp cusp at every nucleus, so the cusps give the positions of the nuclei. The slope of the
density at each cusp is fixed by the charge of that nucleus, so the slopes give the charges.
Integrating the density gives the number of electrons. With positions, charges and the number of
electrons known, the Hamiltonian is known, and with it the wavefunction and every property of the
ground state. This argument, attributed to E. Bright Wilson, shows that for molecules the density
contains everything. Figure 2.1 checks it on the helium atom.

Hohenberg and Kohn (1964) proved the same thing for *any* external potential, not only the
Coulomb potential of point nuclei: the ground-state density determines the potential, and so
everything else. They also showed that the ground-state density minimises an energy functional.
These two theorems turn the search for a wavefunction of \\(3N\\) variables into a search for a
function of three, and they are the foundation of density functional theory. This chapter states
and proves them, shows how the density determines the potential explicitly in the simplest case,
and discusses which densities the theory applies to, a question that the constrained-search
formulation of Levy and Lieb settles.

<figure>
<img src="images/he_cusp.svg" alt="Logarithm of the Hartree-Fock density of helium against distance from the nucleus: the slope at the nucleus is -4, which is -2Z, and the slope far away is -2.71, which is fixed by the orbital energy" style="width:100%; max-width:620px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 2.1.** The density of the helium atom carries its Hamiltonian. At the nucleus,
\\(\ln\rho\\) falls with slope \\(-2Z = -4\\) (Kato's cusp condition), which gives the nuclear charge; its
integral gives the number of electrons; far away it falls with slope
\\(-2\sqrt{2|\epsilon\_{1s}|}\\), set by the energy of the outermost electron. The density is the
Hartree–Fock density of Chapter 1, computed on a radial grid; the slope at the nucleus comes out as
\\(-4.00\\). Computed with
[`intro_figures.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/intro_figures.py).

</figcaption>
</figure>

## The Setting

We consider \\(N\\) interacting electrons in their ground state, at zero temperature, in a static
external potential \\(V\_{\rm ext}(\mathbf{r})\\). In atomic units the Hamiltonian is

<div>
\begin{equation}
    \hat{H} = \hat{T} + \hat{V}_{ee} + \hat{V}_{\rm ext}, \qquad
    \hat T = -\frac12\sum_{i=1}^N\nabla_i^2, \quad
    \hat V_{ee} = \frac12\sum_{i\neq j}\frac{1}{|\mathbf{r}_i - \mathbf{r}_j|}, \quad
    \hat V_{\rm ext} = \sum_{i=1}^N V_{\rm ext}(\mathbf{r}_i).
    \label{eq:H-hk}
\end{equation}
</div>

The first two terms are **the same for every system** of \\(N\\) electrons: atoms, molecules and
solids differ only in \\(V\_{\rm ext}\\), the potential of their nuclei and of any applied field. Once
\\(V\_{\rm ext}\\) and \\(N\\) are given, the Hamiltonian, and with it the ground state, is fixed.

The **electron density** is the number of electrons per unit volume at \\(\mathbf{r}\\). It is obtained
from the wavefunction by integrating out all coordinates but one, and summing over spins
\\(s\_i\\); the factor \\(N\\) counts the electrons that could be at \\(\mathbf{r}\\):

<div>
\begin{equation}
    \rho(\mathbf{r}) = N\sum_{s_1,\ldots,s_N}\int |\Psi(\mathbf{r}s_1,\mathbf{r}_2 s_2,\ldots,\mathbf{r}_N s_N)|^2\,d\mathbf{r}_2\cdots d\mathbf{r}_N ,
    \qquad \int\rho(\mathbf{r})\,d\mathbf{r} = N .
    \label{eq:charge-wf}
\end{equation}
</div>

The external potential couples to the electrons only through the density:
\\(\langle\Psi|\hat V\_{\rm ext}|\Psi\rangle = \int V\_{\rm ext}(\mathbf{r})\rho(\mathbf{r})\\,d\mathbf{r}\\). This simple identity drives
both theorems.

## The First Hohenberg–Kohn Theorem

<div class="theorem">

The ground-state density \\(\rho\_0(\mathbf{r})\\) of a system of interacting electrons determines the
external potential \\(V\_{\rm ext}(\mathbf{r})\\) uniquely, up to an additive constant.

</div>

Since \\(V\_{\rm ext}\\) fixes \\(\hat H\\), the density determines the Hamiltonian, and through it the
ground-state wavefunction, \\(\Psi\_0 = \Psi[\rho\_0]\\), and every ground-state property. The map from
potentials to densities can be inverted (Figure 2.2).

<figure>
<img src="images/hk_mapping.svg" alt="Schematic of the Hohenberg-Kohn map: external potential to ground state by the Schroedinger equation, ground state to density by integrating out N-1 electrons, and the inverse map from density back to potential" style="width:100%; max-width:640px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 2.2.** The Hohenberg–Kohn map. The Schrödinger equation takes \\(V\_{\rm ext}\\) to the
ground state \\(\Psi\_0\\), and integrating out \\(N - 1\\) electrons takes \\(\Psi\_0\\) to \\(\rho\_0\\). The first
theorem shows that the composite map can be inverted, up to an additive constant in
\\(V\_{\rm ext}\\), so every ground-state observable is a functional of \\(\rho\_0\\).

</figcaption>
</figure>

<div class="proof" data-title="by contradiction, non-degenerate ground state">

Suppose two potentials \\(V\_{\rm ext}\\) and \\(V\_{\rm ext}\'\\), which differ by more than a constant, have
ground states \\(\Psi\\) and \\(\Psi\'\\) with energies \\(E\_0\\) and \\(E\_0\'\\) and the *same* density \\(\rho\_0\\).

First, \\(\Psi\' \neq \Psi\\) (beyond a phase). If they were equal, subtracting the two Schrödinger
equations would give \\(\sum\_i[V\_{\rm ext}(\mathbf{r}\_i) - V\_{\rm ext}\'(\mathbf{r}\_i)]\Psi = (E\_0 - E\_0\')\Psi\\), so the
potentials would differ by a constant wherever \\(\Psi \neq 0\\). For the potentials met in practice a
ground state vanishes only on a set of measure zero, so they would differ by a constant everywhere,
contrary to the assumption.

Since the ground state of \\(\hat H\\) is non-degenerate, any other state has a strictly higher energy.
Using \\(\Psi\'\\) as a trial state for \\(\hat H\\),

<div>
\begin{equation}
    E_0 \lt \langle \Psi' | \hat{H} | \Psi' \rangle
       = \langle \Psi' | \hat{H}' | \Psi' \rangle + \langle \Psi' | \hat{V}_{\rm ext} - \hat{V}'_{\rm ext} | \Psi' \rangle
       = E'_0 + \int \left[ V_{\rm ext} - V'_{\rm ext} \right] \rho_0 \, d\mathbf{r}.
    \label{eq:ineq1}
\end{equation}
</div>

The last step uses the fact that \\(\hat V\_{\rm ext}\\) enters only through the density, which is the same
for both states. Exchanging the roles of the two systems,

<div>
\begin{equation}
    E'_0 \lt E_0 + \int \left[ V'_{\rm ext} - V_{\rm ext} \right] \rho_0 \, d\mathbf{r}.
    \label{eq:ineq2}
\end{equation}
</div>

Adding equations \eqref{eq:ineq1} and \eqref{eq:ineq2}, the integrals cancel and
\\(E\_0 + E\_0\' < E\_0 + E\_0\'\\), a contradiction. Hence two potentials that differ by more than a
constant cannot have the same ground-state density. \\(\blacksquare\\)

</div>

**The universal functional.** Because \\(\rho\_0\\) determines \\(\Psi\_0\\), the energy can be written as a
functional of the density,

<div>
\begin{equation}
    E[\rho] = F[\rho] + \int V_{\rm ext}(\mathbf{r})\rho(\mathbf{r})\,d\mathbf{r}, \qquad
    F[\rho] = \langle\Psi[\rho]|\hat{T} + \hat{V}_{ee}|\Psi[\rho]\rangle .
    \label{eq:F-HK}
\end{equation}
</div>

\\(F[\rho]\\), the **universal functional**, contains the kinetic energy and the electron–electron
interaction. It does not involve \\(V\_{\rm ext}\\): it is the same functional for a hydrogen molecule
and for a crystal of iron. As defined here it exists only for densities that are the ground-state
density of *some* potential, the **\\(v\\)-representable** densities; we return to this restriction
below.

### Worked Example: Inverting a One-Orbital Density

For interacting electrons the theorem guarantees that the potential is determined, but it does not
say how to find it. When the density comes from a single orbital the inversion is explicit. This
covers one electron, or two electrons with opposite spins in the same orbital and no interaction
between them.

A nodeless ground-state orbital can be taken real and positive, so \\(\phi = \sqrt{\rho/n}\\), where
\\(n = 1\\) or \\(2\\) is the occupation. The Schrödinger equation
\\(-\tfrac12\nabla^2\phi + v\phi = \epsilon\phi\\) can then be solved for the potential:

<div>
\begin{equation}
    v(\mathbf{r}) = \epsilon + \frac{\nabla^2\sqrt{\rho(\mathbf{r})}}{2\sqrt{\rho(\mathbf{r})}} .
    \label{eq:inversion}
\end{equation}
</div>

The density fixes the potential up to the constant \\(\epsilon\\), exactly as the theorem says, and the
constant is fixed by requiring \\(v \to 0\\) far away.

*Hydrogen.* With \\(\rho = e^{-2r}/\pi\\), \\(\sqrt\rho \propto e^{-r}\\), and the radial Laplacian gives
\\(\nabla^2 e^{-r} = (1 - 2/r)\\,e^{-r}\\). Hence \\(v(r) = \epsilon + \tfrac12 - 1/r\\). Requiring
\\(v \to 0\\) gives \\(\epsilon = -\tfrac12\\) and \\(v = -1/r\\): the density alone has given back both the
Coulomb potential of the proton and the ground-state energy.

Equation \eqref{eq:inversion} is not restricted to the true external potential. Applied to the
density of an *interacting* two-electron system, it gives the potential in which two
*non-interacting* electrons have that same density. That potential is the Kohn–Sham potential of
Chapter 3, where this construction is carried out for helium.

## The Second Hohenberg–Kohn Theorem

<div class="theorem">

For a given \\(V\_{\rm ext}\\), the ground-state density \\(\rho\_0\\) minimises \\(E[\rho]\\) of
equation \eqref{eq:F-HK} over all \\(v\\)-representable densities with \\(\int\rho\\,d\mathbf{r} = N\\), and the
minimum is the ground-state energy \\(E\_0\\).

</div>

<div class="proof">

Let \\(\tilde\rho \neq \rho\_0\\) be \\(v\\)-representable, the ground-state density of some potential, with
ground state \\(\tilde\Psi = \Psi[\tilde\rho]\\). Because the densities differ, \\(\tilde\Psi\\) is a different
state from the ground state \\(\Psi\_0\\) of our system. By the variational principle,

\\[
    E\_0 = \langle\Psi\_0|\hat H|\Psi\_0\rangle < \langle\tilde\Psi|\hat H|\tilde\Psi\rangle
    = F[\tilde\rho] + \int V\_{\rm ext}\\,\tilde\rho\\,d\mathbf{r} = E[\tilde\rho],
\\]

where \\(\hat H\\) is the Hamiltonian of *our* system, so \\(\tilde\Psi\\) enters only as a trial state. For
\\(\tilde\rho = \rho\_0\\), \\(E[\rho\_0] = E\_0\\). \\(\blacksquare\\)

</div>

The second theorem replaces the Schrödinger equation by a minimisation over densities, functions
of three variables instead of \\(3N\\). If \\(F[\rho]\\) were known, the ground state of any system could be
found by minimising \\(E[\rho]\\) under the constraint \\(\int\rho = N\\), which gives the Euler–Lagrange
equation \\(\delta F/\delta\rho(\mathbf{r}) + V\_{\rm ext}(\mathbf{r}) = \mu\\), with \\(\mu\\) the chemical potential. The
Thomas–Fermi equation of Chapter 1 is this equation with an approximate \\(F\\).

### Degenerate Ground States

Both proofs assumed a non-degenerate ground state, but the first theorem survives without it. Let
\\(\Psi\\) and \\(\Psi\'\\) be ground states, possibly from degenerate sets, of potentials that share a
density \\(\rho\_0\\). The variational principle now gives only \\(E\_0 \le E\_0\' + \int(V\_{\rm ext} - V\_{\rm ext}\')\rho\_0\\)
and the mirror inequality. Adding them gives \\(E\_0 + E\_0\' \le E\_0 + E\_0\'\\), so both must hold with
equality. Then \\(\Psi\'\\) attains the minimum of \\(\langle\hat H\rangle\\) and is itself a ground state of \\(\hat H\\).
Subtracting the Schrödinger equations for \\(\Psi\'\\), as in the proof above, shows that the potentials
differ by a constant. What is lost is the map from density to wavefunction: different ground states
of a degenerate set can have different densities, and \\(F[\rho]\\) must then be defined without
reference to a unique \\(\Psi[\rho]\\). The constrained search below does exactly this.

## Which Densities? The Constrained Search

The theorems as stated apply only to \\(v\\)-representable densities, and there is no simple test of
whether a given density is the ground-state density of some potential; for interacting electrons
the question is open. This is a practical problem, because a minimisation over densities must know
over which densities to search.

**\\(N\\)-representable densities are easy.** A density is called \\(N\\)-representable if it comes from
*some* antisymmetric \\(N\\)-electron wavefunction, ground state or not. Every density that is
non-negative, integrates to \\(N\\) and has finite \\(\int|\nabla\sqrt\rho|^2 d\mathbf{r}\\) (finite kinetic
energy) is \\(N\\)-representable. Gilbert (1975) and Harriman (1981) proved this by constructing, for
any such density, \\(N\\) orthonormal orbitals whose Slater determinant has exactly that density.

**The Levy–Lieb functional.** Levy (1979) and Lieb (1983) defined the universal functional by a
constrained search over all wavefunctions with the given density:

<div>
\begin{equation}
    F[\rho] = \min_{\Psi \to \rho}\,\langle\Psi|\hat{T} + \hat{V}_{ee}|\Psi\rangle ,
    \label{eq:Levy}
\end{equation}
</div>

where \\(\Psi \to \rho\\) means all antisymmetric \\(N\\)-electron wavefunctions with density \\(\rho\\), through
equation \eqref{eq:charge-wf}. This is defined for every \\(N\\)-representable density, it equals the
Hohenberg–Kohn functional on \\(v\\)-representable densities, and it needs no non-degeneracy. The
variational principle then follows in two steps: minimise first over the wavefunctions with a
given density, then over the densities,

<div>
\begin{equation}
    E_0 = \min_{\Psi}\langle\Psi|\hat H|\Psi\rangle
    = \min_{\rho}\left[\min_{\Psi\to\rho}\langle\Psi|\hat T + \hat V_{ee}|\Psi\rangle + \int V_{\rm ext}\rho\,d\mathbf{r}\right]
    = \min_\rho E[\rho] .
    \label{eq:two-step}
\end{equation}
</div>

The first equality is the variational principle of Chapter 1, and the second holds because
\\(\hat V\_{\rm ext}\\) depends on \\(\Psi\\) only through \\(\rho\\). The outer minimum now runs over all
\\(N\\)-representable densities, a set that is easy to describe.

**The non-interacting case.** The Kohn–Sham method of Chapter 3 uses the same construction without
the interaction, minimising over Slater determinants:

\\[
    T\_s[\rho] = \min\_{\Phi \to \rho}\\,\langle\Phi|\hat T|\Phi\rangle .
\\]

By the Gilbert–Harriman construction this too is defined for every \\(N\\)-representable density.
Kohn–Sham theory needs one more assumption: that the ground-state density of the interacting system
is also the ground-state density of some *non-interacting* system in a local potential. This
**non-interacting \\(v\\)-representability** is not guaranteed in general. Pure-state counterexamples
are known, and some densities can be represented only by ensembles of determinants with fractional
occupations (Englisch and Englisch, 1983). In practice the assumption is made, and calculations rarely
run into trouble with it.

## What the Theorems Do Not Say

- **They do not give \\(F[\rho]\\).** The theorems prove that the functional exists, not what it is. Thomas–Fermi
  theory shows how badly a simple guess can fail. Every practical calculation approximates part of
  \\(F\\), and the quality of the result depends on that approximation (Chapter 4).
- **They concern the ground state.** Excited states, and properties such as the band gap, are not
  given by the minimisation. Extensions exist: Mermin (1965) for thermal equilibrium, Runge and Gross
  (1984) for time-dependent potentials, which underlie TDDFT.
- **They do not give the wavefunction in practice.** \\(\Psi[\rho]\\) exists, but observables that are
  not simple functionals of the density, such as the momentum distribution, are not directly
  available.
- **The spin is separate.** For magnetic systems the theory is extended to two spin densities, or
  to the density and magnetisation (Chapter 6).

## Outlook

The Hohenberg–Kohn theorems show that the density is a complete description of the ground state and
that the ground-state energy is the minimum of a functional of it. The constrained search makes the
functional well defined over a set of densities that is easy to describe. What is missing is the
functional itself, and in particular its kinetic-energy part, which Thomas–Fermi theory showed to be
hard to write in terms of the density. The **Kohn–Sham equations** of Chapter 3 solve this problem by
introducing non-interacting electrons with the same density, whose kinetic energy can be computed
exactly from orbitals.

<details>
<summary><b>Further Reading</b></summary>

- **The theorems:** P. Hohenberg and W. Kohn, Phys. Rev. **136**, B864 (1964).
- **Constrained search:** M. Levy, Proc. Natl. Acad. Sci. USA **76**, 6062 (1979); E. H. Lieb,
  Int. J. Quantum Chem. **24**, 243 (1983), the mathematically complete treatment.
- **\\(N\\)-representability of densities:** T. L. Gilbert, Phys. Rev. B **12**, 2111 (1975); J. E.
  Harriman, Phys. Rev. A **24**, 680 (1981).
- **Cusp condition:** T. Kato, Commun. Pure Appl. Math. **10**, 151 (1957).
- **Textbooks:** R. M. Dreizler and E. K. U. Gross, *Density Functional Theory* (Springer, 1990);
  R. G. Parr and W. Yang, *Density-Functional Theory of Atoms and Molecules* (Oxford, 1989).
- **Extensions:** N. D. Mermin, Phys. Rev. **137**, A1441 (1965); E. Runge and E. K. U. Gross,
  Phys. Rev. Lett. **52**, 997 (1984).

</details>
