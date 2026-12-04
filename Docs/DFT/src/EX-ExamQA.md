# Examination Questions and Answer Hints

This chapter collects representative examination questions drawn from all parts of the course,
pitched at the M.Sc. level. Each question is followed by a structured **Answer Hint** — not a
model answer, but a map of the concepts, logical steps, and equations an examiner would expect to
see. Working through these before an examination is most effective when you attempt the question
*before* reading the hint.

The questions are grouped by chapter and marked with an estimated difficulty:
**[S]** short answer (5–10 min), **[M]** medium (15–20 min), **[L]** long / proof-based (30+ min).

> **Note on prerequisites.**
> Q1.3 (variational He atom) and Q2.1 (HK proof) both rely on the
> Rayleigh–Ritz variational principle. These questions assume familiarity with the variational
> theorem: for any normalised trial state \\(|\tilde\Psi\rangle\\), the expectation value of the
> Hamiltonian satisfies \\(\langle\tilde\Psi|\hat{H}|\tilde\Psi\rangle \geq E\_0\\), with equality iff
> \\(|\tilde\Psi\rangle\\) is the true ground state. This result underpins both the justification for
> DFT energy minimisation and the proof of the HK theorems, and is a thread that runs through the
> entire course.

## Part I: Theoretical Foundations

### Chapter 1 — The Many-Body Problem

**Q1.1 [S]** Write down the full many-body Hamiltonian for a system of \\(N\\) electrons and \\(M\\)
nuclei. Identify each term and state which terms are neglected under the Born–Oppenheimer
approximation. Why is this approximation justified?

<div class="remark">

**Answer Hint.** The Hamiltonian has five terms: nuclear kinetic energy \\(\hat{T}\_n\\), electronic
kinetic energy \\(\hat{T}\_e\\), electron–electron repulsion \\(\hat{V}\_{ee}\\), nuclear–nuclear repulsion
\\(\hat{V}\_{nn}\\), and electron–nuclear attraction \\(\hat{V}\_{en}\\). Under Born–Oppenheimer, \\(\hat{T}\_n\\)
is dropped and \\(\hat{V}\_{nn}\\) becomes a constant; \\(\hat V\_{en}\\) becomes a fixed external potential
for the electrons. Justification: nuclei are \\(1836\\) (hydrogen) to about \\(4\times10^5\\) (uranium)
times heavier than electrons, so they move much more slowly and the electrons follow them
adiabatically. Vibrational quanta (\\(0.01\\)–\\(0.5\\) eV) are much smaller than electronic excitation
energies (several eV), the ratio scaling as \\((m\_e/M)^{1/2}\\). The approximation fails where
electronic states come close together, at avoided crossings and conical intersections.

</div>

**Q1.2 [S]** Why does the number of variables in \\(\Psi(r\_1, r\_2, \ldots, r\_N)\\) scale as \\(3N\\)
rather than 3? What practical consequence does this have for \\(N = 100\\)?

<div class="remark">

**Answer Hint.** Each electron has three spatial coordinates; the wavefunction lives in \\(3N\\)-dimensional configuration space. For \\(N=100\\), storing \\(\Psi\\) on a grid of even 10 points per dimension requires \\(10^{300}\\) numbers — vastly more than the estimated \\(10^{80}\\) atoms in the observable universe. This exponential wall motivates the move to density-based (DFT) or other reduced descriptions.

</div>

**Q1.3 [M]** Use a hydrogenic trial wavefunction \\(\phi(\mathbf{r}) = (\alpha^3/\pi)^{1/2} e^{-\alpha r}\\)
to estimate the ground-state energy of helium variationally. Find the optimal \\(\alpha\_{\rm opt}\\),
compute \\(E(\alpha\_{\rm opt})\\), and compare to the Hartree–Fock result (\\(-77.9\\) eV) and experiment
(\\(-79.0\\) eV). What physics is missing from this trial function?

<div class="remark">

**Answer Hint.**

*Setup:* Write the He Hamiltonian as \\(\hat{H} = \hat{h}\_1 + \hat{h}\_2 + \hat{V}\_{ee}\\), where
\\(\hat{h}\_i = -\tfrac{1}{2}\nabla\_i^2 - Z/r\_i\\) (\\(Z=2\\)) and \\(\hat{V}\_{ee} = 1/r\_{12}\\). Use the product
ansatz \\(\Phi(\mathbf{r}\_1, \mathbf{r}\_2) = \phi(\mathbf{r}\_1)\phi(\mathbf{r}\_2)\\) — two electrons
in the same hydrogenic orbital with variational exponent \\(\alpha\\).

*Three expectation values:*

1. Kinetic energy per electron: \\(\langle\phi|-\tfrac{1}{2}\nabla^2|\phi\rangle = \alpha^2/2\\).

2. Electron–nuclear attraction: \\(\langle\phi|-Z/r|\phi\rangle = -Z\alpha\\).

3. Electron–electron repulsion (the key integral): for two hydrogenic densities, the standard
   result is \\(\langle \hat{V}\_{ee}\rangle = 5\alpha/8\\).

*Total energy:*

\\[
E(\alpha) = \alpha^2 - 2Z\alpha + \frac{5\alpha}{8} = \alpha^2 - \left(2Z - \frac{5}{8}\right)\alpha.
\\]

*Minimisation:* \\(\partial E/\partial\alpha = 0\\) gives

\\[
\alpha\_{\rm opt} = Z - \frac{5}{16} = 2 - \frac{5}{16} = \frac{27}{16} \approx 1.6875.
\\]

The physical interpretation: \\(\alpha\_{\rm opt} < Z = 2\\) because each electron partially screens
the nucleus from the other, reducing the effective nuclear charge it feels.

*Optimal energy:*

\\[
E(\alpha\_{\rm opt}) = -\left(Z - \frac{5}{16}\right)^2 = -\left(\frac{27}{16}\right)^2 \approx -2.848 \text{ Ha} \approx -77.5 \text{ eV}.
\\]

*Comparison:* This is above the HF limit (\\(-77.87\\) eV) and the exact energy (\\(-79.01\\) eV), as the
variational principle requires. Of the \\(1.52\\) eV gap, \\(0.38\\) eV comes from the restricted shape of
the orbital (a single exponential) and disappears in the Hartree–Fock limit. The remaining
\\(1.14\\) eV is **electron correlation**: the dependence of the wavefunction on \\(r\_{12}\\), which no
product of orbitals can describe. It is part of what DFT's \\(E\_{\rm xc}\\) must capture.

</div>

**Q1.4 [M]** Show that the Hartree energy \\(E\_{\rm H}[\rho]\\) of the total density contains a spurious
self-interaction of each electron, and that Hartree–Fock removes it exactly. Why, for the helium
ground state, are the Hartree and Hartree–Fock equations identical? Why is the total energy not the
sum of the orbital energies?

<div class="remark">

**Answer Hint.** With \\(\rho = \sum\_j|\phi\_j|^2\\), \\(E\_{\rm H}[\rho] = \tfrac12\sum\_{i,j}J\_{ij}\\), which includes
\\(\tfrac12\sum\_i J\_{ii}\\), the repulsion of each electron with itself (nonzero even for hydrogen). In
\\(E\_{\rm HF} = \sum\_i h\_{ii} + \tfrac12\sum\_{i,j}(J\_{ij} - K\_{ij})\\) the diagonal terms cancel because
\\(K\_{ii} = J\_{ii}\\). For He 1s\\(^2\\), with \\(\hat J\\) and \\(\hat K\\) built from the 1s orbital, the Fock equation reads
\\((\hat h\_0 + 2\hat J - \hat K)\phi\_{1s} = \epsilon\phi\_{1s}\\), and \\(\hat K\phi\_{1s} = \hat J\phi\_{1s}\\), so it becomes
\\((\hat h\_0 + \hat J)\phi\_{1s} = \epsilon\phi\_{1s}\\): the orbital feels the potential of the other electron
alone, which is the Hartree equation. Summing the orbital equations
counts each pair interaction twice: \\(E = \sum\_i\epsilon\_i - \tfrac12\sum\_{i\neq j}J\_{ij}\\) (Hartree), or
\\(E = 2\epsilon\_{1s} - J\_{1s1s}\\) for He.

</div>

**Q1.5 [S]** Thomas–Fermi theory gives \\(E = -0.7687\\,Z^{7/3}\\) Ha for a neutral atom. Compare with the
Hartree–Fock energies of He (\\(-2.862\\) Ha) and Ne (\\(-128.55\\) Ha). Why is the error so large, and
what qualitative failures accompany it? What does the Kohn–Sham scheme do differently?

<div class="remark">

**Answer Hint.** \\(-3.87\\) Ha for He (35% too low) and \\(-165.6\\) Ha for Ne (29%, about \\(1000\\) eV).
The local uniform-gas kinetic energy is accurate only for slowly varying densities, while atoms
have cusps, shells and exponential tails. Consequences: no shell structure, a density tail
\\(\propto r^{-6}\\), and no chemical binding (Teller's theorem). Kohn–Sham computes the kinetic energy
of non-interacting electrons exactly from orbitals and approximates only the much smaller
exchange–correlation energy.

</div>

---

### Chapter 2 — Hohenberg–Kohn Theorems

**Q2.1 [L]** State and prove the First Hohenberg–Kohn Theorem. Your proof must clearly identify
where the Rayleigh–Ritz variational principle is used.

<div class="remark">

**Answer Hint.**

*Statement:* The external potential \\(V\_{\rm ext}(\mathbf{r})\\) is determined uniquely (up to a
constant) by the ground-state electron density \\(\rho\_0(\mathbf{r})\\).

*Proof structure (by contradiction):* Assume two potentials \\(V\\) and \\(V\'\\) (differing by more
than a constant) give the same \\(\rho\_0\\). They define two Hamiltonians \\(\hat{H}\\), \\(\hat{H}\'\\)
with ground states \\(\Psi\_0\\), \\(\Psi\_0\'\\) and energies \\(E\_0\\), \\(E\_0\'\\). Apply the variational
principle using \\(\Psi\_0\'\\) as a trial state for \\(\hat{H}\\):

\\[
E\_0 < \langle \Psi\_0\' | \hat{H} | \Psi\_0\' \rangle = E\_0\' + \int [V - V\']\rho\_0\\, d\mathbf{r}.
\\]

By symmetry (swap primed and unprimed):

\\[
E\_0\' < E\_0 + \int [V\' - V]\rho\_0\\, d\mathbf{r}.
\\]

Adding gives \\(E\_0 + E\_0\' < E\_0 + E\_0\'\\) — a contradiction. Note: the strict inequality requires
the ground states to be non-degenerate; address this subtlety if asked.

</div>

**Q2.2 [M]** State the Second Hohenberg–Kohn Theorem and prove it using the result of the First.
What role does \\(v\\)-representability play?

<div class="remark">

**Answer Hint.**

*Statement:* The true ground-state density \\(\rho\_0\\) minimises the total energy functional
\\(E[\rho] = F[\rho] + \int V\_{\rm ext}\rho\\, d\mathbf{r}\\) among all \\(v\\)-representable densities.

*Proof:* A \\(v\\)-representable trial density \\(\tilde\rho \neq \rho\_0\\) is the ground-state density of some potential, with ground state \\(\tilde\Psi = \Psi[\tilde\rho]\\) (unique by HK1), and \\(\tilde\Psi \neq \Psi\_0\\) because the densities differ. Since \\(\Psi\_0\\) is the true ground state, the variational principle gives
\\(E\_0 = \langle\Psi\_0|\hat{H}|\Psi\_0\rangle \leq \langle\tilde\Psi|\hat{H}|\tilde\Psi\rangle = E[\tilde\rho]\\), with equality iff \\(\tilde\rho = \rho\_0\\).

*\\(v\\)-representability:* The proof requires \\(\tilde\rho\\) to be the ground-state density of *some*
external potential. Not all non-negative, \\(N\\)-normalised densities satisfy this condition — it is
not trivially obvious which densities are physically realisable as ground states. Lieb's
constrained-search (Legendre-transform) formulation defines \\(F[\rho]\\) via

\\[
F[\rho] = \inf\_{\Psi \to \rho} \langle\Psi|\hat{T}+\hat{V}\_{ee}|\Psi\rangle,
\\]

a minimisation over all antisymmetric \\(\Psi\\) yielding density \\(\rho\\). This is well-defined for any
\\(N\\)-representable \\(\rho\\): every non-negative density with \\(\int\rho = N\\) and finite
\\(\int|\nabla\sqrt\rho|^2\\) comes from some Slater determinant (Gilbert 1975, Harriman 1981), a set that
is easy to describe, unlike the \\(v\\)-representable densities. The KS scheme needs in addition
*non-interacting \\(v\\)-representability*: the interacting ground-state density must also be the
ground-state density of some non-interacting system in a local potential. This is not guaranteed in
general (some densities need ensembles of determinants), but it is assumed in practice.

</div>

**Q2.3 [S]** What is the universal functional \\(F[\rho]\\)? Why is it called "universal," and why
is computing it accurately the central challenge of DFT?

<div class="remark">

**Answer Hint.** \\(F[\rho] = \langle\Psi[\rho]|\hat{T}+\hat{V}\_{ee}|\Psi[\rho]\rangle\\). It is
"universal" because it depends only on the density, not on \\(V\_{\rm ext}\\) — it is the same
functional for all systems. Computing it is hard because it encodes all many-body kinetic and
correlation effects. In particular, the kinetic energy \\(T[\rho]\\) as a functional of density alone
(as in Thomas–Fermi theory) is highly inaccurate; this motivates the Kohn–Sham trick of
introducing orbitals.

</div>

**Q2.4 [S]** A student claims: "The HK theorem tells us DFT is exact, so any DFT calculation
gives the exact answer." Identify two reasons why this claim is wrong.

<div class="remark">

**Answer Hint.** (i) The HK theorems guarantee *existence* of a universal functional, not its
explicit form. The exchange-correlation functional \\(E\_{\rm xc}[\rho]\\) must be approximated in
every practical calculation; LDA, GGA etc. introduce uncontrolled errors. (ii) The HK theorems
apply only to the *ground state* at zero temperature. Excited states, finite temperature, and
time-dependent processes require extensions (TDDFT, finite-temperature DFT).

</div>

**Q2.5 [S]** Wilson's argument. For the hydrogen-like ion with nuclear charge \\(Z\\), the ground-state
density is \\(\rho = (Z^3/\pi)e^{-2Zr}\\). Show that \\(d\ln\rho/dr\\) at the nucleus gives \\(Z\\), that
\\(\int\rho\\,d\mathbf{r}\\) gives \\(N\\), and that the decay far away gives the ionisation energy. Why does this
argument not prove the Hohenberg–Kohn theorem in general?

<div class="remark">

**Answer Hint.** \\(d\ln\rho/dr = -2Z\\) everywhere here, in particular at \\(r = 0\\) (Kato's cusp condition,
\\(\partial\bar\rho/\partial r = -2Z\rho\\) at a nucleus, holds for any atom or molecule). \\(\int\rho = 1\\). The
decay \\(e^{-2Zr} = e^{-2\sqrt{2I}\\,r}\\) with \\(I = Z^2/2\\), the ionisation energy; for any system the exact
density decays as \\(e^{-2\sqrt{2I}\\,r}\\). The argument needs the potential to be a sum of point-nucleus
Coulomb terms, whose positions and charges are read from the cusps. Hohenberg and Kohn proved the
result for any external potential, without cusps.

</div>

**Q2.6 [M]** Two non-interacting electrons in a spin singlet have the density
\\(\rho(\mathbf{r}) = 2(\alpha/\pi)^{3/2}e^{-\alpha r^2}\\). Find the potential and the orbital energy using
\\(v = \epsilon + \nabla^2\sqrt\rho/(2\sqrt\rho)\\). Why is no such explicit formula available for
interacting electrons?

<div class="remark">

**Answer Hint.** \\(\sqrt\rho \propto e^{-\alpha r^2/2}\\) and
\\(\nabla^2 e^{-\alpha r^2/2} = (\alpha^2 r^2 - 3\alpha)e^{-\alpha r^2/2}\\), so
\\(v = \epsilon - \tfrac32\alpha + \tfrac12\alpha^2 r^2\\). With \\(v(0) = 0\\) for a harmonic well,
\\(\epsilon = \tfrac32\alpha\\): an isotropic oscillator with \\(\omega = \alpha\\) and both electrons in its
ground state, \\(\epsilon = \tfrac32\omega\\). For interacting electrons the density does not determine a
single orbital; the theorem guarantees that the potential is determined but gives no formula, and
finding it requires solving the many-body problem repeatedly (or, for the Kohn–Sham potential,
inverting the non-interacting problem numerically).

</div>

---

### Chapter 3 — Kohn–Sham Equations

**Q3.1 [M]** Derive the Kohn–Sham equations from the variational minimisation of the total
energy functional. Clearly define the Kohn–Sham effective potential \\(V\_{\rm eff}\\).

<div class="remark">

**Answer Hint.** Start from

\\[
E[\rho] = T\_s[\rho] + E\_{\rm H}[\rho] + E\_{\rm xc}[\rho] + \int V\_{\rm ext}\rho\\, d\mathbf{r}.
\\]

Introduce \\(T\_s\\) as an explicit orbital functional:
\\(T\_s = \sum\_i f\_i \langle\phi\_i|-\tfrac{1}{2}\nabla^2|\phi\_i\rangle\\), with
\\(\rho(\mathbf{r}) = \sum\_i f\_i |\phi\_i(\mathbf{r})|^2\\). Impose orthonormality
\\(\langle\phi\_i|\phi\_j\rangle = \delta\_{ij}\\) via Lagrange multipliers \\(\epsilon\_{ij}\\). The
stationarity condition \\(\delta\mathcal{L}/\delta\phi\_i^\* = 0\\) gives

\\[
-\frac{1}{2}\nabla^2\phi\_i + \frac{\delta(E\_{\rm H}+E\_{\rm xc})}{\delta\rho}\\,\phi\_i + V\_{\rm ext}\phi\_i = \sum\_j \epsilon\_{ij}\phi\_j.
\\]

The functional derivatives are:
\\(\delta E\_{\rm H}/\delta\rho = V\_{\rm H}(\mathbf{r}) = \int\rho(\mathbf{r}\')/|\mathbf{r}-\mathbf{r}\'|\\, d\mathbf{r}\'\\)
and \\(\delta E\_{\rm xc}/\delta\rho = V\_{\rm xc}(\mathbf{r})\\). Choosing the unitary transformation
that diagonalises the multiplier matrix \\(\epsilon\_{ij} \to \epsilon\_i \delta\_{ij}\\) (canonical
KS orbitals) yields the KS equations in their standard form:

\\[
\left[-\frac{1}{2}\nabla^2 + V\_{\rm eff}(\mathbf{r})\right]\phi\_i(\mathbf{r}) = \epsilon\_i\\,\phi\_i(\mathbf{r}),
\qquad V\_{\rm eff} = V\_{\rm ext} + V\_{\rm H} + V\_{\rm xc}.
\\]

Note: \\(V\_{\rm eff}\\) depends on \\(\rho\\) which depends on the \\(\phi\_i\\), so the equations must be
solved self-consistently. With occupations \\(f\_i\\), each term of the derivative carries a factor
\\(f\_i\\), which is divided out (or absorbed into the multipliers) for occupied orbitals.

</div>

**Q3.2 [S]** The KS scheme introduces a fictitious non-interacting system. In what precise sense
is this system "fictitious," and what physical quantity does it share with the true interacting
system?

<div class="remark">

**Answer Hint.** The non-interacting system has no electron–electron interaction; it moves in an
effective one-body potential \\(V\_{\rm eff}\\) that is designed so that its ground-state density
equals that of the true interacting system. The *density* \\(\rho(\mathbf{r})\\) is exact (by
construction); the individual KS eigenvalues \\(\epsilon\_i\\) and orbitals \\(\phi\_i\\) are *not*
observables of the real system (with the notable exception of the highest occupied eigenvalue,
which equals the negative of the ionisation energy under the exact XC functional).

</div>

**Q3.3 [S]** Write out the self-consistent field (SCF) cycle for solving the KS equations. What
quantity is converged, and why is iterative solution necessary?

<div class="remark">

**Answer Hint.** The SCF loop: (1) Start with an initial guess \\(\rho^{(0)}\\). (2) Construct
\\(V\_{\rm eff}[\rho]\\). (3) Solve the KS eigenvalue problem to get \\(\\{\phi\_i, \epsilon\_i\\}\\). (4)
Compute the output density \\(\rho^{\rm out} = \sum\_i f\_i |\phi\_i|^2\\). (5) Mix \\(\rho^{\rm in}\\) and
\\(\rho^{\rm out}\\) to form the new input. Repeat until the change in energy between passes and
\\(\\|\rho^{\rm out} - \rho^{\rm in}\\|\\) are below their tolerances.
Iteration is necessary because \\(V\_{\rm eff}\\) depends on \\(\rho\\), which in turn depends on the
eigenstates of \\(V\_{\rm eff}\\) — a nonlinear self-consistency condition.

</div>

**Q3.4 [M]** A self-consistent LDA calculation for helium gives \\(\epsilon\_{1s} = -0.5703\\) Ha,
\\(E\_{\rm H} = 1.9959\\) Ha, \\(E\_{\rm xc} = -0.9728\\) Ha and \\(\int V\_{\rm xc}\rho\\,d\mathbf{r} = -1.2747\\) Ha. Find the
total energy. Why is \\(\int V\_{\rm H}\rho\\,d\mathbf{r} = 2E\_{\rm H}\\), while \\(\int V\_{\rm xc}\rho\\,d\mathbf{r} \neq 2E\_{\rm xc}\\)?

<div class="remark">

**Answer Hint.** \\(E = 2\epsilon\_{1s} - E\_{\rm H} - \int V\_{\rm xc}\rho + E\_{\rm xc} = -1.1406 - 1.9959 + 1.2747 - 0.9728 = -2.8346\\) Ha
(the chapter's \\(-2.8345\\) comes from unrounded inputs). \\(E\_{\rm H}\\) is quadratic in \\(\rho\\), so
\\(\int\rho\\,\delta E\_{\rm H}/\delta\rho = 2E\_{\rm H}\\) (Euler's theorem for a homogeneous functional of degree 2).
The LDA exchange energy is homogeneous of degree \\(4/3\\), so \\(\int V\_{\rm x}\rho = \tfrac43E\_{\rm x}\\), and
correlation is not homogeneous at all; in general \\(\int V\_{\rm xc}\rho\\) bears no fixed ratio to \\(E\_{\rm xc}\\).

</div>

**Q3.5 [S]** For one electron, what must the exact \\(E\_{\rm xc}\\) and \\(V\_{\rm xc}\\) be? For hydrogen,
\\(E\_{\rm H} = 5/16\\) Ha; the LSDA gives \\(E\_{\rm x} = -0.268\\) and \\(E\_{\rm c} = -0.022\\) Ha on the exact density.
What is the self-interaction error?

<div class="remark">

**Answer Hint.** With no interaction, \\(E\_{\rm H} + E\_{\rm xc} = 0\\) and \\(V\_{\rm H} + V\_{\rm xc} = 0\\), so \\(E\_{\rm x} = -E\_{\rm H}\\)
and \\(E\_{\rm c} = 0\\), and the KS equation is the Schrödinger equation. LSDA:
\\(0.3125 - 0.268 - 0.022 = +0.022\\) Ha \\(\approx 0.6\\) eV of residual self-interaction; the exchange part
alone misses \\(0.044\\) Ha, partly offset by a correlation energy that should be zero.

</div>

**Q3.6 [S]** The Hartree potential is linear in \\(\rho\\). Why, then, is the SCF map
\\(\rho\_{\rm out} = \mathcal{M}[\rho\_{\rm in}]\\) non-linear, and why does the inner eigenvalue solver not need to
be converged fully in early SCF iterations?

<div class="remark">

**Answer Hint.** \\(\mathcal{M}\\) contains the solution of an eigenvalue problem: the orbitals, and so
\\(\sum f\_i|\phi\_i|^2\\), depend non-linearly on \\(V\_{\rm eff}\\); \\(V\_{\rm xc}\\) is also non-linear in \\(\rho\\)
(\\(\propto\rho^{1/3}\\) for LDA exchange). Accurate eigenvectors of a potential that will change in the next
pass are wasted work, so codes do a few solver iterations per band and tighten the threshold as the
density converges (QE reduces `diago_thr_init` automatically; VASP limits RMM-DIIS to `NRMM` steps).

</div>

---

### Chapter 4 — Exchange-Correlation Functionals

**Q4.1 [S]** Write down the LDA expression for \\(E\_{\rm xc}\\) and state the physical system from
which \\(\varepsilon\_{\rm xc}^{\rm UEG}(\rho)\\) is derived.

<div class="remark">

**Answer Hint.**

\\[
E\_{\rm xc}^{\rm LDA}[\rho] = \int \varepsilon\_{\rm xc}^{\rm UEG}(\rho(\mathbf{r}))\\,\rho(\mathbf{r})\\, d\mathbf{r}.
\\]

\\(\varepsilon\_{\rm xc}^{\rm UEG}\\) is the XC energy per particle of the **uniform electron gas** (UEG),
a model of interacting electrons in a uniform positive background. The exchange part is analytic
(Dirac): \\(\varepsilon\_{\rm x}^{\rm UEG} = -(3/4)(3/\pi)^{1/3}\rho^{1/3}\\). The correlation part
is obtained from quantum Monte Carlo simulations (Ceperley–Alder data, parameterised by
Perdew–Wang or Vosko–Wilk–Nusair).

</div>

**Q4.2 [M]** Explain why LDA often gives surprisingly good results despite being based on the
uniform electron gas. What is the role of the XC hole sum rule?

<div class="remark">

**Answer Hint.** The XC energy depends on the *spherically averaged* XC hole \\(\bar{n}\_{\rm xc}(r)\\),
not its angular details. The LDA hole (borrowed from the UEG) satisfies the exact sum rule
\\(\int n\_{\rm xc}(\mathbf{r},\mathbf{r}\')\\, d\mathbf{r}\' = -1\\) by construction, so its spherical
average integrates correctly. Even if the shape of the hole is wrong in detail, this constraint
produces systematic error cancellation. The overbinding tendency of LDA (too negative
\\(E\_{\rm xc}\\)) is a known and quantifiable error rather than random noise.

</div>

**Q4.3 [M]** Describe the GGA improvement over LDA. Why does the raw gradient expansion
approximation (GEA) fail, and how does PBE correct for this?

<div class="remark">

**Answer Hint.** GEA adds a correction proportional to \\(|\nabla\rho|^2/\rho^{4/3}\\) (the
dimensionless reduced gradient \\(s^2\\)), but it violates the XC hole sum rule in the density tails
(where \\(s \to \infty\\)) — the hole becomes positive and the \\(-1\\) sum rule is broken.

PBE uses an *enhancement factor* form \\(E\_{\rm xc}^{\rm GGA} = \int \varepsilon\_{\rm xc}^{\rm UEG}(\rho) F\_{\rm xc}(\rho, s)\rho\\, d\mathbf{r}\\) and determines \\(F\_{\rm xc}\\) by imposing exact constraints: recovery of LDA at \\(s=0\\), correct GEA gradient coefficient near \\(s=0\\), saturation at large \\(s\\) to restore the sum rule, and the Lieb–Oxford bound. PBE has zero empirical parameters.

</div>

**Q4.4 [S]** What is Jacob's Ladder in the context of XC functionals? Name one functional at
each of the first four rungs and the key new ingredient added at each rung.

<div class="remark">

**Answer Hint.**

| Rung | Ingredient added | Example |
|---|---|---|
| LDA | UEG energy density \\(\rho\\) | PW92 |
| GGA | Reduced gradient \\(s = \lvert\nabla\rho\rvert/\rho^{4/3}\\) | PBE |
| meta-GGA | Kinetic energy density \\(\tau\\) or \\(\nabla^2\rho\\) | SCAN |
| Hybrid | Fraction of exact (HF) exchange | PBE0, HSE06 |

Double hybrids add perturbative correlation (GL2). Each rung adds non-locality of a different kind.

</div>

**Q4.5 [S]** What is the self-interaction error (SIE) in DFT, and why does it not appear in
Hartree–Fock theory?

<div class="remark">

**Answer Hint.** In exact theory, the Hartree self-repulsion of each electron
\\(E\_{\rm H}[\rho\_i]\\) is exactly cancelled by a corresponding exchange term. In DFT with
approximate \\(E\_{\rm xc}\\), this cancellation is incomplete, leaving a spurious self-repulsion.
Consequence: delocalisation error, incorrect dissociation of \\(H\_2^+\\), underestimated barriers.
In Hartree–Fock, the exact exchange integral \\(\langle ij|ji\rangle\\) cancels the self-interaction
in \\(E\_{\rm H}\\) exactly for each orbital, by construction.

</div>

**Q4.6 [S]** A DFT+PBE calculation of a van der Waals bonded molecular crystal (e.g. graphite or
a layered organic solid) predicts a near-zero interlayer binding energy. Explain precisely why
PBE fails here, and describe two physically motivated remedies.

<div class="remark">

**Answer Hint.** London dispersion forces arise from *non-local, correlated density fluctuations*
at large inter-fragment separations \\(R\\), producing a \\(-C\_6/R^6\\) attraction. PBE is semi-local:
\\(E\_{\rm xc}^{\rm PBE}\\) at point \\(\mathbf{r}\\) depends only on \\(\rho\\) and \\(\nabla\rho\\) at that
same point. It cannot describe the instantaneous dipole–dipole correlations between distant
fragments; the interaction energy decays exponentially rather than as \\(R^{-6}\\). The GEA and its
constrained resummations cannot cure this — it is a fundamental non-locality, not a gradient
correction problem.

*Remedies:*

1. **DFT-D3(BJ)** (Grimme et al., 2010): Add a pairwise atom–atom correction
   \\(-C\_6^{AB}/r\_{AB}^6 - C\_8^{AB}/r\_{AB}^8\\) with Becke–Johnson damping. Cheap, widely
   implemented, recommended default for molecular crystals. Invoke in VASP via `IVDW = 12`.

2. **Non-local correlation functional (vdW-DF / VV10):** Replace \\(E\_c^{\rm GGA}\\) with a
   functional that includes a double spatial integral coupling densities at different points
   \\(\mathbf{r}\\) and \\(\mathbf{r}\'\\). Physically includes the \\(C\_6/R^6\\) tail without empirical atom
   parameters. Computationally more expensive but more transferable, especially for heterogeneous
   systems.

The key point for the examiner: the failure is *not* due to missing gradient information (adding
\\(\nabla\rho\\) does not help) but due to missing non-local correlation.

</div>

**Q4.7 [S]** For each of the following materials, state the most appropriate class of XC
functional and justify your choice: (a) bcc iron; (b) a hybrid organic–inorganic perovskite with
a band gap of \\(\sim 1.6\\) eV; (c) a weakly correlated simple metal (Al); (d) a Mott insulator
(VO\\(\_2\\)).

<div class="remark">

**Answer Hint.**

(a) **bcc Fe — spin-polarised GGA (PBE or PBEsol):** Fe is a transition metal with itinerant
magnetism; GGA captures the exchange splitting adequately, and the \\(3d\\) states are not as
strongly correlated as in oxides. DFT+U is sometimes added for oxides but is not standard for
pure Fe.

(b) **Hybrid perovskite — range-separated hybrid (HSE06):** Band gap is in the semiconductor
regime where GGA underestimates by \\(\sim 40\\%\\). PBE0 is too expensive for large unit cells;
HSE06 provides similar accuracy with tractable cost by limiting exact exchange to short range.
DFT-D3 should also be added for vdW stacking in layered perovskites.

(c) **Al — LDA or GGA:** Al is a nearly-free-electron metal; its electron density is close to
uniform, so LDA's errors cancel well. PBE slightly overbinds but both work. Hybrids add cost
with no accuracy benefit for nearly free-electron metals.

(d) **VO\\(\_2\\) — DFT+U or hybrid (HSE06):** V \\(3d\\) states are localised and GGA fails to
reproduce the Mott gap. DFT+U with \\(U\_{\rm eff} \sim 3\\)–\\(4\\) eV on V \\(d\\) is the standard
workhorse; HSE06 is an alternative if a parameter-free approach is needed but at higher cost.

</div>

---

### Chapter 5 — Basis Sets and Pseudopotentials

**Q5.1 [S]** What is the kinetic energy cutoff \\(E\_{\rm cut}\\) in a plane-wave calculation? Write
the condition that a reciprocal lattice vector \\(\mathbf{G}\\) must satisfy to be included in the
basis.

<div class="remark">

**Answer Hint.** The plane-wave basis includes all \\(\mathbf{G}\\) satisfying

\\[
\frac{1}{2}|\mathbf{k}+\mathbf{G}|^2 \leq E\_{\rm cut}.
\\]

(atomic units; in SI replace \\(1/2\\) with \\(\hbar^2/2m\_e\\)). Increasing \\(E\_{\rm cut}\\) adds more
plane waves and systematically improves the basis — a key advantage over atom-centred bases.
VASP quotes \\(E\_{\rm cut}\\) in eV; Quantum ESPRESSO in Ry (1 Ry = 13.6 eV).

</div>

**Q5.2 [M]** Compare norm-conserving pseudopotentials (NCPP), ultrasoft pseudopotentials (USPP),
and the PAW method. What physical quantity does norm conservation enforce, and what does
relaxing it require?

<div class="remark">

**Answer Hint.**

- **NCPP:** The pseudo-wavefunction is normalised identically to the all-electron wavefunction
  inside \\(r\_c\\): \\(\int\_0^{r\_c}|\tilde\phi|^2\\, dr = \int\_0^{r\_c}|\phi|^2\\, dr\\). This ensures
  correct scattering properties (logarithmic derivatives). Requires \\(E\_{\rm cut} \sim 60\\)–\\(100\\) Ry.

- **USPP:** Relaxes norm conservation, allowing smoother pseudo-wavefunctions. Missing charge is
  compensated by **augmentation charges** added to the density. Requires only \\(\sim 25\\)–\\(40\\) Ry.

- **PAW:** Formally equivalent to an all-electron calculation via a linear transformation
  \\(\hat{\mathcal{T}}\\) that maps smooth pseudo-wavefunctions onto full oscillatory all-electron
  wavefunctions inside augmentation spheres. Provides access to the full all-electron density.
  \\(E\_{\rm cut} \sim 400\\)–\\(600\\) eV for GGA+PAW. Default in VASP.

</div>

**Q5.3 [S]** A student runs a calculation doubling the plane-wave cutoff but finds no change in
the total energy. What does this confirm, and what should be checked next?

<div class="remark">

**Answer Hint.** It confirms that the total energy is converged with respect to \\(E\_{\rm cut}\\) —
the basis is complete enough for this property. Next convergence checks: (1) \\(k\\)-point mesh
density (especially for metals); (2) supercell size if periodic images of a defect or molecule
are a concern; (3) SCF convergence threshold to ensure the self-consistency loop has actually
converged; (4) force convergence for structural relaxation.

</div>

**Q5.4 [S]** What is basis set superposition error (BSSE), and in which type of basis does it
arise? How can it be corrected?

<div class="remark">

**Answer Hint.** BSSE arises in **atom-centred (localised) basis sets**: when two atoms approach,
each atom borrows basis functions from the other's basis, artificially lowering the total energy
and overestimating the binding. It does *not* occur in plane-wave bases because the basis is not
atom-centred. Correction: the **Boys–Bernardi counterpoise correction** — compute the energy of
each fragment using the full dimer basis and subtract the fragment-only energies.

</div>

---

### Chapter 6 — Spin-Polarised DFT

**Q6.1 [S]** Why must the electron density be spin-resolved \\(\rho\_\uparrow(\mathbf{r}), \rho\_\downarrow(\mathbf{r})\\) for magnetic systems? What goes wrong if spin polarisation is neglected for, say, iron?

<div class="remark">

**Answer Hint.** In a magnetic system, spin-up and spin-down electrons experience different
effective potentials due to exchange splitting. A spin-unpolarised calculation forces
\\(\rho\_\uparrow = \rho\_\downarrow\\) at every point, preventing the system from lowering its energy
by spin polarisation — it constraints the variational search to a subspace that excludes the
magnetic ground state. For bcc Fe, the spin-unpolarised calculation gives the wrong crystal
structure (predicts fcc, because GGA without magnetism favours the more closely-packed fcc
minimum) and zero magnetic moment; spin-polarised LDA/GGA correctly gives bcc
with \\(\sim 2.2\\,\mu\_B\\) per atom and the correct cohesive energy.

</div>

**Q6.2 [S]** Define the spin magnetisation density \\(m(\mathbf{r})\\) and the local spin density
approximation (LSDA). How does LSDA reduce to LDA in the non-magnetic limit?

<div class="remark">

**Answer Hint.** \\(m(\mathbf{r}) = \rho\_\uparrow(\mathbf{r}) - \rho\_\downarrow(\mathbf{r})\\).
LSDA:

\\[
E\_{\rm xc}^{\rm LSDA}[\rho\_\uparrow,\rho\_\downarrow] = \int \varepsilon\_{\rm xc}^{\rm UEG}(\rho\_\uparrow(\mathbf{r}),\rho\_\downarrow(\mathbf{r}))\\,\rho(\mathbf{r})\\, d\mathbf{r},
\\]

where \\(\varepsilon\_{\rm xc}^{\rm UEG}(\rho\_\uparrow, \rho\_\downarrow)\\) is the XC energy per particle of
the *spin-polarised* UEG, parameterised from quantum Monte Carlo (Ceperley–Alder). The
spin-polarisation enters through the relative spin polarisation \\(\zeta = (\rho\_\uparrow - \rho\_\downarrow)/\rho\\),
which interpolates between the unpolarised (\\(\zeta=0\\)) and fully polarised (\\(\zeta=1\\)) limits
via a spin-scaling relation due to von Barth and Hedin. When \\(\rho\_\uparrow = \rho\_\downarrow = \rho/2\\)
(non-magnetic limit), \\(\zeta = 0\\) and \\(\varepsilon\_{\rm xc}^{\rm UEG}\\) reduces to the unpolarised
UEG value — recovering LDA exactly.

</div>

**Q6.3 [M]** Derive the spin-dependent Kohn–Sham equations for collinear spin-polarised DFT.
Show explicitly that the exchange splitting of eigenvalues arises from \\(V\_{\rm xc}^\uparrow \neq V\_{\rm xc}^\downarrow\\), and write down what \\(V\_{\rm xc}^\sigma\\) is in LSDA.

<div class="remark">

**Answer Hint.**

*Starting point:* In collinear SDFT, the total energy is a functional of both spin densities:

\\[
E[\rho\_\uparrow,\rho\_\downarrow] = T\_s[\rho\_\uparrow,\rho\_\downarrow] + E\_{\rm H}[\rho] + E\_{\rm xc}[\rho\_\uparrow,\rho\_\downarrow] + \int V\_{\rm ext}(\mathbf{r})\\,\rho(\mathbf{r})\\,d\mathbf{r}.
\\]

*Variational minimisation with respect to \\(\phi\_{i\sigma}^\*\\)* (subject to orthonormality in each
spin channel) gives two independent sets of KS equations — one per spin channel \\(\sigma \in \\{\uparrow,\downarrow\\}\\):

\\[
\left[-\frac{1}{2}\nabla^2 + V\_{\rm eff}^\sigma(\mathbf{r})\right]\phi\_{i\sigma}(\mathbf{r}) = \epsilon\_{i\sigma}\\,\phi\_{i\sigma}(\mathbf{r}),
\\]

with the spin-dependent effective potential

\\[
V\_{\rm eff}^\sigma = V\_{\rm ext} + V\_{\rm H}[\rho] + V\_{\rm xc}^\sigma[\rho\_\uparrow, \rho\_\downarrow],
\\]

where \\(V\_{\rm H}\\) depends only on the total density \\(\rho = \rho\_\uparrow + \rho\_\downarrow\\) (same
for both spins), and

\\[
V\_{\rm xc}^\sigma(\mathbf{r}) = \frac{\delta E\_{\rm xc}[\rho\_\uparrow, \rho\_\downarrow]}{\delta \rho\_\sigma(\mathbf{r})}.
\\]

*Exchange splitting:* In LSDA, \\(\varepsilon\_{\rm xc}^{\rm UEG}\\) is an asymmetric function of
\\((\rho\_\uparrow, \rho\_\downarrow)\\) whenever \\(\rho\_\uparrow \neq \rho\_\downarrow\\). Therefore
\\(\delta E\_{\rm xc}/\delta\rho\_\uparrow \neq \delta E\_{\rm xc}/\delta\rho\_\downarrow\\), i.e.,
\\(V\_{\rm xc}^\uparrow \neq V\_{\rm xc}^\downarrow\\). This spin-asymmetric potential shifts the spin-up
eigenvalues \\(\epsilon\_{i\uparrow}\\) relative to spin-down \\(\epsilon\_{i\downarrow}\\) — the
**exchange splitting** \\(\Delta\_{\rm xc} = V\_{\rm xc}^\uparrow - V\_{\rm xc}^\downarrow\\).
In LSDA explicitly:

\\[
V\_{\rm xc}^{\sigma,\rm LSDA}(\mathbf{r}) = \varepsilon\_{\rm xc}^{\rm UEG}(\rho\_\uparrow,\rho\_\downarrow) + \rho\\,\frac{\partial \varepsilon\_{\rm xc}^{\rm UEG}}{\partial \rho\_\sigma}\bigg|\_{\mathbf{r}}.
\\]

The two equations are coupled only through the shared \\(V\_{\rm H}[\rho]\\) and the LSDA XC
potential — they are solved self-consistently together within the same SCF loop.

</div>

---

### Chapter 7 — DFT+U

**Q7.1 [M]** Explain the self-interaction error in the context of strongly correlated systems.
Why does a non-magnetic GGA calculation predict NiO to be a metal, and why does even an
antiferromagnetic GGA calculation give a gap far below the measured \\(4.3\\) eV?

<div class="remark">

**Answer Hint.** Ni\\(^{2+}\\) is \\(3d^8\\): in octahedral coordination the \\(t\_{2g}\\) orbitals are full
and the two \\(e\_g\\) orbitals hold two electrons. Without spin polarisation the \\(e\_g\\) band is half
full, so band theory gives a metal. Antiferromagnetic order splits the majority and minority
\\(e\_g\\) states and opens a gap, but GGA makes it small (0.7 eV in the calculation of Chapter 7)
and the moment too small (1.30 \\(\mu\_B\\)). The self-interaction error raises the energy of the
occupied localised \\(d\\) states and makes the energy convex in their occupation, so GGA favours
fractional, hybridised \\(d\\) occupations instead of the integer ones of a Mott insulator; and it has
no derivative discontinuity, so its gap is a Kohn–Sham gap. DFT+U penalises fractional
occupation of the \\(d\\) shell, shifting filled \\(d\\) states down and empty ones up by about
\\(U\_{\rm eff}/2\\), which opens the gap (about 3.1 eV at \\(U\_{\rm eff} = 5\\) eV). The paramagnetic
insulating state above \\(523\\) K is beyond DFT+U, which needs the magnetic order to open the gap.

</div>

**Q7.2 [S]** Write the Dudarev DFT+U energy correction and explain the role of the occupation
matrix \\(\mathbf{n}^{I\sigma}\\). What does the term \\(\mathrm{Tr}[\mathbf{n}(1-\mathbf{n})]\\) penalise?

<div class="remark">

**Answer Hint.**

\\[
E\_U^{\rm Dud} = \frac{U\_{\rm eff}}{2}\sum\_{I,\sigma}\mathrm{Tr}\\!\left[\mathbf{n}^{I\sigma}(\mathbf{1}-\mathbf{n}^{I\sigma})\right],
\\]

where \\(n^{I\sigma}\_{mm\'} = \sum\_{\mathbf{k}\nu} w\_{\mathbf{k}} f\_{\mathbf{k}\nu\sigma}\langle\chi\_m^I|\phi\_{\mathbf{k}\nu\sigma}\rangle\langle\phi\_{\mathbf{k}\nu\sigma}|\chi\_{m\'}^I\rangle\\)
is the occupation matrix of the correlated \\(d\\) (or \\(f\\)) shell on atom \\(I\\), defined through a
chosen set of localised orbitals \\(\chi\_m^I\\). In terms of its eigenvalues \\(f\_\alpha\\) the trace is
\\(\sum\_\alpha f\_\alpha(1 - f\_\alpha)\\): zero when every natural orbital is full or empty and positive
otherwise, so the correction penalises fractional occupations and drives localisation. Only
\\(U\_{\rm eff} = U - J\\) enters. The form follows from the Liechtenstein functional with FLL double
counting if the interaction is taken to be the same for every pair of orbitals; it is
rotationally invariant.

</div>

**Q7.3 [S]** What is the double-counting correction in DFT+U, and why is it necessary? Name the
two most common schemes.

<div class="remark">

**Answer Hint.** The semi-local functional already contains the interaction among the
correlated electrons, in an averaged form, through \\(E\_{\rm H}\\) and \\(E\_{\rm xc}\\). Adding \\(E\_U\\)
directly would count that average twice, so a double-counting term \\(E\_{\rm dc}\\) is subtracted.
Two common schemes: (1) the **fully localised limit (FLL)**, which subtracts the mean-field
energy of a shell with integer occupations and suits Mott and charge-transfer insulators;
(2) **around mean-field (AMF)**, which subtracts the energy of a shell with uniform average
occupations and suits more itinerant systems. The exact form of \\(E\_{\rm dc}\\) is unknown; this
ambiguity is a basic limitation of DFT+U, and DFT+DMFT inherits it.

</div>

**Q7.4 [S]** Starting from the Dudarev energy, derive the potential that acts on the correlated
orbitals. By how much does it shift a fully occupied and an empty natural orbital, and what
gap does it open between them?

<div class="remark">

**Answer Hint.** Differentiate \\(\frac{U\_{\rm eff}}{2}\mathrm{Tr}[\mathbf{n} - \mathbf{n}\mathbf{n}]\\) with
respect to \\(n\_{m\'m}\\): \\(V\_{mm\'} = U\_{\rm eff}\left(\tfrac12\delta\_{mm\'} - n\_{mm\'}\right)\\). In the basis of
natural orbitals this is diagonal, \\(V\_\alpha = U\_{\rm eff}(\tfrac12 - f\_\alpha)\\): \\(-U\_{\rm eff}/2\\) for
\\(f\_\alpha = 1\\) and \\(+U\_{\rm eff}/2\\) for \\(f\_\alpha = 0\\). Occupied and empty states of the shell are
pushed apart by \\(U\_{\rm eff}\\). The full gap grows by less when another band, such as O \\(2p\\) in
NiO, forms one of its edges.

</div>

---

## Part II: Numerical Implementation

---

### Chapter 8 — Eigenvalue Solvers

**Q8.1 [S]** Estimate the number of plane waves for a \\(100\\)-atom silicon cell
(\\(20\\) Å\\(^3\\) per atom) at a cutoff of \\(400\\) eV. How much memory would the full Hamiltonian
matrix need, and how much the occupied orbitals? Why do plane-wave codes never build the matrix?

<div class="remark">

**Answer Hint.** \\(N\_{\rm PW} \approx \Omega k\_c^3/(6\pi^2)\\) with \\(k\_c = \sqrt{400/3.81}\\) Å\\(^{-1}\\)
\\(= 10.2\\) Å\\(^{-1}\\), so about \\(18\\) plane waves per Å\\(^3\\) and \\(N\_{\rm PW} \approx 36\\,000\\) for
\\(\Omega = 2000\\) Å\\(^3\\). The complex matrix needs \\(N\_{\rm PW}^2 \times 16\\) bytes \\(\approx 21\\) GB and
\\(\sim N\_{\rm PW}^3 \approx 5\times10^{13}\\) operations to diagonalise, at every \\(\mathbf{k}\\)-point and SCF
step. The \\(200\\) occupied bands need \\(200 \times 36\\,000 \times 16\\) bytes \\(\approx 115\\) MB. Iterative
solvers need only \\(\hat h|\phi\rangle\\): kinetic energy diagonal in \\(\mathbf{G}\\), local potential
diagonal in \\(\mathbf{r}\\), joined by FFTs at \\(\mathcal{O}(N\_{\rm PW}\log N\_{\rm PW})\\) per band; the rest is
\\(\mathcal{O}(N\_{\rm bands}^2 N\_{\rm PW})\\) linear algebra. And while the potential is not yet
self-consistent, exact eigenvectors would be wasted.

</div>

**Q8.2 [M]** Derive the Davidson correction vector from the first-order equation for the error of
a Ritz vector. Why would solving that equation exactly be useless? Why must the residual be
preconditioned in a plane-wave basis, and what happens to the cost without it as the cutoff is
raised? Does Davidson converge quadratically?

<div class="remark">

**Answer Hint.** For a Ritz pair \\((\theta, \tilde\phi)\\) with residual \\(r = (\hat h - \theta)\tilde\phi\\), the
correction \\(\delta\\) satisfies \\((\hat h - \theta)\delta \approx -r\\). The exact solution is
\\(\delta = -\tilde\phi\\), already in the subspace. Replacing \\(\hat h\\) by its (kinetic) diagonal gives
\\(t(\mathbf{G}) = r(\mathbf{G})/(\tfrac12|\mathbf{k}+\mathbf{G}|^2 + \bar V - \theta)\\), regularised where the
denominator is small; Jacobi–Davidson instead solves the equation orthogonal to \\(\tilde\phi\\).
Error components at large \\(|\mathbf{G}|\\) appear in \\(r\\) multiplied by kinetic energies up to
\\(E\_{\rm cut}\\), so an unpreconditioned residual is dominated by them, and the iteration count grows
with the cutoff (in the silicon model of the chapter, from \\(66\\) to \\(231\\) applications of
\\(\hat h\\) per band between \\(7\\) and \\(28\\) Ry, against a constant \\(24\\) with preconditioning).
Convergence is linear, not quadratic: the residual falls by a roughly constant factor per
iteration.

</div>

**Q8.3 [M]** In RMM-DIIS, derive the linear system for the coefficients \\(c\_k\\) that minimise
\\(\\|\sum\_k c\_k r^{(k)}\\|^2\\) under \\(\sum\_k c\_k = 1\\). Why is the first step written
\\(\phi^{(1)} = \phi^{(0)} - \lambda \hat K r^{(0)}\\) with \\(\lambda > 0\\)? Why does RMM-DIIS need an
orthonormalisation and subspace rotation after its per-band iterations, and what does VASP do to
protect it at the start of a calculation?

<div class="remark">

**Answer Hint.** With \\(B\_{jk} = \langle r^{(j)}|r^{(k)}\rangle\\), make
\\(\mathbf{c}^\dagger\mathbf{B}\mathbf{c} - \mu(\sum\_k c\_k - 1)\\) stationary: \\(\mathbf{B}\mathbf{c} = (\mu/2)\mathbf{1}\\) and
\\(\mathbf{1}^T\mathbf{c} = 1\\), a bordered system of dimension one more than the history. The residual is
half the gradient of the Rayleigh quotient and \\(\hat K\\) is positive, so a descent step goes against
\\(\hat K r\\). The residual norm vanishes at every eigenvector, so each band is drawn to the nearest
one, and nothing in the per-band iteration keeps bands apart; without orthonormalisation, bands
collapse onto the same state. VASP starts with non-self-consistent steps (`NELMDL`, \\(-12\\) for a
random start with `ALGO = VeryFast`) or with Davidson (`ALGO = Fast`).

</div>

**Q8.4 [S]** A VASP run on \\(128\\) cores has \\(16\\) irreducible \\(\mathbf{k}\\)-points and \\(480\\) bands. With
`KPAR = 4` and `NCORE = 8`, how many processes work on each \\(\mathbf{k}\\)-point, how many band groups
are there, and how many bands does each hold? Which level of parallelism communicates least, and
what limits it?

<div class="remark">

**Answer Hint.** \\(128/4 = 32\\) processes per \\(\mathbf{k}\\)-group, each handling \\(4\\) of the
\\(\mathbf{k}\\)-points in turn; `NPAR` \\(= 32/8 = 4\\) band groups of \\(120\\) bands, each band's FFTs shared
by \\(8\\) processes. \\(\mathbf{k}\\)-point parallelism communicates least, since \\(\mathbf{k}\\)-points interact only
through the density, but it is limited by the number of irreducible \\(\mathbf{k}\\)-points and by memory,
because every \\(\mathbf{k}\\)-group holds a full copy of the data.

</div>

---

### Chapter 9 — Brillouin Zone Integration and Smearing

**Q9.1 [S]** Why do metals require special treatment in Brillouin zone integration? Write the
BZ integral for the electron density and explain the origin of the numerical difficulty.

<div class="remark">

**Answer Hint.** Physical observables involve integrals of the form

\\[
\langle A \rangle = \frac{\Omega}{(2\pi)^3}\sum\_n \int\_{\rm BZ} A\_{n\mathbf{k}}\\, f\_{n\mathbf{k}}\\, d\mathbf{k},
\\]

where \\(\Omega\\) is the cell volume and \\(f\_{n\mathbf{k}} = \theta(\mu - \epsilon\_{n\mathbf{k}})\\) is
the occupation at \\(T=0\\). For an insulator every band is either full or empty, the integrand is a
smooth periodic function of \\(\mathbf{k}\\), and a uniform mesh converges exponentially. In a metal
the Heaviside function is discontinuous at the Fermi surface. On a discrete \\(k\\)-mesh, whether a
state just below or just above \\(\mu\\) is sampled depends on where the mesh points fall, so the
sum changes erratically and in sign from one mesh to the next, converging only as a power of the
mesh density. The same all-or-nothing occupation makes the energy, and hence forces and SCF
convergence, jump when a band crosses \\(\mu\\). Smearing or the tetrahedron method is the
remedy.

</div>

**Q9.2 [M]** Compare Gaussian smearing, Methfessel–Paxton smearing, and the linear tetrahedron
method. For which systems and properties is each recommended?

<div class="remark">

**Answer Hint.**

- **Gaussian:** Replaces \\(\theta(\mu-\epsilon)\\) by \\(\tfrac12\mathrm{erfc}[(\epsilon-\mu)/\sigma]\\).
  The energy \\(E\\) and the free energy \\(F = E - \sigma S\\) (with the Gaussian entropy
  \\(s = e^{-x^2}/(2\sqrt\pi)\\)) err by \\(\pm a\sigma^2\\), so \\((E+F)/2\\) is correct to \\(\mathcal{O}(\sigma^4)\\).
  Occupations stay in \\([0,1]\\). Use: **insulators and semiconductors**, and systems of unknown
  character, with small \\(\sigma\\) (\\(0.03\\)–\\(0.1\\) eV). Forces follow \\(F\\), so converge them in \\(\sigma\\).

- **Methfessel–Paxton (MP):** Expands the \\(\delta\\)-function in Hermite functions. At order \\(N\\) the
  error in \\(E\\) and \\(F\\) is \\(\mathcal{O}(\sigma^{2N+2})\\), so \\(N = 1\\) already gives \\(\mathcal{O}(\sigma^4)\\)
  without extrapolation. The price is occupations slightly outside \\([0,1]\\) (between \\(-0.036\\) and
  \\(1.036\\) for \\(N = 1\\)), harmless in a metal but wrong for insulators. Use: **structural
  relaxations and total energies of metals**, with \\(\sigma \sim 0.1\\)–\\(0.2\\) eV and the entropy term
  below about \\(1\\) meV/atom.

- **Tetrahedron method** (VASP `ISMEAR = -4` linear, `-5` with Blöchl corrections; QE
  `'tetrahedra'`, or `'tetrahedra_opt'` for Kawamura's optimised version): linear interpolation of
  the band energies inside tetrahedra of a \\(\Gamma\\)-centred mesh, integrated analytically; no
  \\(\sigma\\). The linear version has a systematic \\(\mathcal{O}(N^{-2})\\) error, which the Blöchl
  correction removes. Use: **DOS, optical spectra and accurate single-point energies**. Do *not*
  use it to relax metals: the corrected energy is not variational with respect to the
  occupations, so forces and stresses can be wrong by up to 5–10% (VASP wiki).

</div>

---

### Chapter 10 — SCF Convergence and Density Mixing

**Q10.1 [S]** What is charge sloshing in a metallic DFT calculation? Identify the physical origin
of the instability and state which mixing scheme was designed to suppress it.

<div class="remark">

**Answer Hint.** A long-wavelength density error \\(\delta\rho(\mathbf{G})\\) creates a Hartree
potential \\(4\pi e^2\delta\rho/G^2\\), and the mobile electrons of a metal respond to it with
\\(\chi\_0 \to -N(\epsilon\_F)\\). The Jacobian of the Kohn–Sham map is
\\(J(G) = 1 - \varepsilon(G) \approx -k\_{\rm TF}^2/G^2\\): the output error is larger than the input
error and of opposite sign, so plain iteration diverges, and linear mixing
\\(\rho^{\rm in}\_{n+1} = \rho^{\rm in}\_n + \alpha(\rho^{\rm out}\_n - \rho^{\rm in}\_n)\\) is stable only for
\\(\alpha \lt 2/\varepsilon\_{\rm max}\\), which shrinks as the cell grows. **Kerker preconditioning**
multiplies the residual by \\(G^2/(G^2 + k\_0^2)\\) with \\(k\_0\\) close to \\(k\_{\rm TF}\\); for
\\(k\_0 = k\_{\rm TF}\\) this is exactly \\(1/\varepsilon(G)\\) of the Thomas–Fermi model, so every mode
converges at the same rate.

</div>

**Q10.2 [M]** Describe the Pulay (DIIS) mixing scheme. What quantity is minimised, and how does
it use information from previous iterations?

<div class="remark">

**Answer Hint.** DIIS (Direct Inversion in the Iterative Subspace) stores the last \\(m\\) input
densities \\(\\{\rho\_n^{\rm in}\\}\\) and residuals \\(\\{R\_n = \rho\_n^{\rm out} - \rho\_n^{\rm in}\\}\\).
It finds coefficients \\(c\_i\\) that minimise \\(\\|\sum\_i c\_i R\_i\\|^2\\) subject to
\\(\sum\_i c\_i = 1\\) (so the combined density keeps \\(N\\) electrons). With a Lagrange multiplier
this is the small bordered linear system built from \\(B\_{ij} = \langle R\_i | R\_j \rangle\\). The next
input is

\\[
\rho^{\rm in}\_{n+1} = \sum\_{i=1}^m c\_i \left(\rho\_i^{\rm in} + \alpha R\_i\right).
\\]

The history acts as a model of the inverse Jacobian of the residual (Pulay mixing is
equivalent to a multisecant form of Broyden's second method). For a linear map with full history
it is equivalent to GMRES. In practice, with a short history, convergence is linear but far faster
than simple mixing, because the slow modes are removed.

</div>

**Q10.3 [S]** A VASP calculation for a metallic slab fails to converge after 200 iterations with
`AMIX = 0.4`. Suggest three modifications to the INCAR and explain the physical reasoning for
each.

<div class="remark">

**Answer Hint.** Kerker preconditioning is already on by default (`IMIX = 4`, `BMIX = 1.0`),
so the first job is to tune it, not switch it on. (1) **Reduce `AMIX`** (e.g. to 0.02–0.1): the
stability bound \\(\alpha \lt 2/\varepsilon\_{\rm max}\\) tightens as the long slab dimension lowers the
smallest \\(G\\). (2) **Tune `BMIX`** from the eigenvalues of the preconditioned dielectric matrix
written to `OUTCAR`: their mean should be close to 1 (decrease `BMIX` if it is above 1, increase
it if below). The VASP wiki also suggests `AMIX = 0.2`, `BMIX = 0.0001`, `AMIX_MAG = 0.8`,
`BMIX_MAG = 0.0001` for slowly converging slabs. (3) **Increase `MAXMIX`** (about three times the
number of electronic steps the first ionic step needs, e.g. 40–60), so that Broyden/Pulay
has a longer history from which to model the inverse Jacobian. Keep the non-self-consistent
start (`NELMDL` negative, e.g. \\(-12\\)), which the wiki calls necessary for surfaces, and check
that the smearing is adequate. `ALGO = All` is *not* the first choice here: it bypasses the mixer,
and the wiki recommends the mixing algorithms (`Normal`, `Fast`) for slabs and systems with
vacuum.

</div>

---

### Chapter 11 — Structural Optimisation and Ab Initio Molecular Dynamics

**Q11.1 [S]** State the Hellmann–Feynman theorem. Define **Pulay forces** and explain why a pure
plane-wave basis has zero ionic Pulay force at fixed cell geometry, whereas plane-wave stress
calculations suffer from **Pulay stress**.

<div class="remark">

**Answer Hint.** The Hellmann–Feynman theorem states that for any exact eigenstate or variational
stationary state \\(|\Psi(\lambda)\rangle\\) of \\(\hat{H}(\lambda)\\),
\\(\mathrm{d}E/\mathrm{d}\lambda = \langle\Psi|\partial\hat{H}/\partial\lambda|\Psi\rangle\\)
(terms from \\(\partial\Psi/\partial\lambda\\) cancel because
\\(E\\,\partial\langle\Psi|\Psi\rangle/\partial\lambda = 0\\)). In a finite atom-centred basis
\\(\\{\chi\_\mu(\mathbf{r};\mathbf{R}\_I)\\}\\), the basis functions move with the ions and are
not varied with respect to \\(\mathbf{R}\_I\\), generating the incomplete-basis-set **Pulay force**
proportional to \\(\langle\partial\chi\_\mu/\partial\mathbf{R}\_I|\hat{h}\_{\rm KS}-\epsilon\_i|\phi\_i\rangle\\).
Plane waves \\(\Omega^{-1/2}e^{i(\mathbf{k}+\mathbf{G})\cdot\mathbf{r}}\\) depend only on the
lattice matrix \\(\mathbf{h}\\), not on \\(\mathbf{R}\_I\\), so their ionic Pulay force vanishes.
When the cell volume \\(\Omega\\) varies at fixed basis set \\(N\_{\rm PW}\\), however, the
effective cutoff scales as \\(E\_{\rm cut}^{\rm eff}\propto \Omega^{-2/3}\\), creating a spurious
negative **Pulay stress** \\(P\_{\rm Pulay} \approx \frac{2}{3\Omega}(\partial E/\partial\ln E\_{\rm cut}) \lt 0\\)
that underestimates equilibrium volumes unless \\(E\_{\rm cut}\\) is raised well above nominal
completeness or a fixed-volume equation of state is fitted (in VASP: raise `ENCUT` to
\\(\gtrsim 1.3\times\\) `ENMAX` or fit `ISIF = 2` points).

</div>

**Q11.2 [M]** Decompose the coupled ionic–cell relaxation manifold into internal, volumetric, and
deviatoric degrees of freedom. Why must variable-cell (volume + shape) relaxation never be applied
to surface slabs containing a vacuum layer?

<div class="remark">

**Answer Hint.** The full configuration space comprises \\(3N\\) internal atomic coordinates (less
3 rigid translations) and \\(6\\) symmetric strain components: **1 isotropic volume trace**
(\\(\mathrm{Tr}\\,\boldsymbol{\varepsilon} = \Delta\Omega/\Omega\\), conjugate to pressure \\(P\\))
and **5 volume-preserving deviatoric shear modes** (conjugate to traceless stress). Three standard
constraint regimes follow: (i) **ions only at fixed cell** (\\(3N\\) DOFs; VASP `ISIF = 2`, QE
`'relax'`), (ii) **unconstrained variable-cell** (\\(3N+6\\) DOFs; VASP `ISIF = 3`, QE
`'vc-relax'`), and (iii) **constant-volume ion + shape relaxation** (\\(3N+5\\) DOFs; VASP
`ISIF = 4`, QE `cell_dofree = 'shape'`). In a slab model with vacuum, residual Pulay or
dispersion stress across the vacuum gap exerts an unphysical normal stress perpendicular to the
surface, collapsing or stretching the vacuum layer under full variable-cell relaxation; slabs, 2D
sheets, and isolated molecules must therefore keep the vacuum cell vector fixed (`ISIF = 2` or
`cell_dofree = '2Dxy'`).

</div>

**Q11.3 [M]** Contrast nonlinear **conjugate gradient** and **quasi-Newton (BFGS / RMM-DIIS)**
algorithms for ionic relaxation. Why must the electronic SCF energy tolerance be tightened by 1–2
orders of magnitude when relaxing structures compared to computing static total energies?

<div class="remark">

**Answer Hint.** (1) Nonlinear conjugate gradient constructs \\(\mathbf{H}\\)-conjugate search
directions paired with a 1D line search (costing \\(\ge 2\\) SCF evaluations per step); it
guarantees downhill progress far from equilibrium where forces are large, but its line search can
stall near tight convergence (`ZBRENT` failure in VASP) when forces contain SCF noise.
Quasi-Newton methods (BFGS / RMM-DIIS) build an iterative inverse-Hessian or DIIS force-residual
model using only **1 SCF evaluation per geometry step**, achieving rapid superlinear convergence
near the harmonic minimum, though they can overshoot if started far from equilibrium. (In VASP:
`IBRION = 2` vs. `IBRION = 1`; in QE: `'bfgs'`.) (2) By the variational principle, the total energy
error is **second-order** in the SCF density residual (\\(\delta E = \mathcal{O}(\|\delta\rho\|^2)\\)),
whereas the Hellmann–Feynman force error is **first-order**
(\\(\delta\mathbf{F}\_I = -\int \delta\rho\\,\nabla\_{\mathbf{R}\_I}V\_{\rm ext}\\,d\mathbf{r} = \mathcal{O}(\|\delta\rho\|)\\)),
requiring tight SCF convergence (e.g. `EDIFF` \\(\le 10^{-6}\text{–}10^{-7}\\) eV) for smooth forces.

</div>

**Q11.4 [M]** Distinguish Born–Oppenheimer MD (BOMD) from Car–Parrinello MD (CPMD). Why is the
**Velocity Verlet** integrator preferred over higher-order Runge–Kutta schemes in AIMD, and how
is the maximum safe timestep \\(\Delta t\\) chosen?

<div class="remark">

**Answer Hint.** In BOMD, the Kohn–Sham ground state is converged self-consistently at every
nuclear timestep and ions move on the exact Born–Oppenheimer surface. In CPMD, orbitals evolve
dynamically alongside ions via a fictitious electron mass \\(\mu\\); adiabatic decoupling requires
\\(\omega\_e^{\min}\propto\sqrt{E\_g/\mu} \gg \omega\_{\rm ion}^{\max}\\), which breaks down in
metals (\\(E\_g=0\\)). Velocity Verlet is **time-reversible** and **symplectic** (phase-space
Jacobian \\(\det J = 1\\)), preserving a nearby shadow Hamiltonian with zero secular energy drift
over long trajectories—unlike non-symplectic Runge–Kutta schemes. The timestep \\(\Delta t\\)
(VASP `POTIM`, QE `dt`) must resolve the fastest vibrational period \\(T\_{\min} = 2\pi/\omega\_{\max}\\)
via \\(\Delta t \lesssim T\_{\min}/20\\) (typically \\(0.5\\) fs for O–H/H\\(\_2\\),
\\(1.0\text{–}1.5\\) fs for oxides, and \\(2.0\\) fs for heavy metals).

</div>

**Q11.5 [L]** Outline a complete, code-independent plane-wave DFT protocol to compute (a) the
high-accuracy \\(0\\text{ K}\\) equilibrium volume and bulk modulus \\(B\_0\\), and (b) the
\\(1000\\text{ K}\\) Li\\(^+\\) diffusivity of a crystalline solid-state electrolyte (e.g.
\\(\text{Li}\_3\text{PS}\_4\\)), noting key VASP/QE control settings and diagnostic checks.

<div class="remark">

**Answer Hint.**
1. **Static relaxation &amp; EOS (eliminating Pulay stress):** Raise \\(E\_{\rm cut}\\) well above
   pseudopotential hardness (\\(\ge 1.3\times\\) nominal max) with fine augmentation/FFT grids and
   tight SCF tolerance (\\(\Delta E\_{\rm SCF} \le 10^{-7}\\) eV). Perform a two-step variable-cell
   relaxation (CG coarse relaxation followed by quasi-Newton polish after restarting so the plane-wave
   sphere and FFT grid are rebuilt at the converged cell), or fit 7–9 constant-volume runs
   (\\(\pm 5\text{–}8\\%\\) around \\(V\_0\\)) to the 3rd-order Birch–Murnaghan EOS for \\(B\_0\\).
   *(VASP: two-step `ISIF = 3` or `ISIF = 4`/`2` EOS with `EDIFF = 1E-7`, `EDIFFG = -0.005`; QE: `'vc-relax'` / `'relax'`.)*
2. **AIMD supercell &amp; timestep:** Build a supercell (lattice vectors \\(\gtrsim 10\\) Å) for
   \\(\Gamma\\)-only sampling at fixed cell (`ISIF = 0` / `'md'`), disable spatial symmetry, enable
   multi-step wavefunction/density extrapolation, and set \\(\Delta t = 1.0\text{–}1.5\\) fs
   (`POTIM`) to resolve P–S vibrations with tight SCF forces (`EDIFF = 1E-6`, `NELMIN = 4`).
3. **\\(NVE\\) validation &amp; \\(NVT\\) equilibration:** Run a 1 ps \\(NVE\\) benchmark confirming
   total-energy drift \\(\lt 1\\) meV/atom/ps. Equilibrate at \\(1000\\) K under a canonical
   thermostat (Nosé–Hoover, VASP `MDALGO = 2`, `SMASS = 0`; or QE `ion_temperature = 'svr'`) for
   2–5 ps until \\(T\\) and \\(\mathcal{F}\\) plateau and the conserved extended Hamiltonian shows zero
   secular drift.
4. **Production &amp; MSD analysis:** Discard equilibration frames, run 20–50 ps, unwrap periodic
   trajectories, compute \\(\mathrm{MSD}\_{\rm Li}(t)\\) averaged over time origins \\(t\_0\\),
   confirm diffusive linearity (\\(\mathrm{MSD} \gg\\) hop distance\\(^2\\), log–log slope
   \\(\approx 1\\)), and extract \\(D\_{\rm Li} = \lim\_{t\to\infty}\mathrm{MSD}\_{\rm Li}(t)/(6t)\\).

</div>

**Q11.6 [M]** Explain why automated geometry optimisation and AIMD are routine in plane-wave
pseudopotential/PAW codes, whereas they are severely constrained or absent in all-electron
**FP-LAPW**, **LMTO-ASA**, and multiple-scattering Green's function (**KKR / KKR-CPA**) codes.

<div class="remark">

**Answer Hint.**
- **Plane-wave PAW:** Basis functions \\(\Omega^{-1/2}e^{i(\mathbf{k}+\mathbf{G})\cdot\mathbf{r}}\\)
  do not depend on atomic coordinates \\(\mathbf{R}\_I\\) (zero ionic Pulay force), space is not
  partitioned into moving domains, and atoms can displace arbitrarily without geometric collisions.
- **FP-LAPW / APW+lo:** Space is partitioned into non-overlapping muffin-tin (MT) spheres
  \\(\Omega\_{\rm MT}^I\\) and interstitial \\(\Omega\_{\rm int}\\). Displacing an atom shifts the
  MT basis and boundary matching conditions—generating huge Pulay forces and moving-boundary
  surface integrals \\(\oint\_{\partial\Omega\_{\rm MT}^I}[\epsilon\_{\rm int}-\epsilon\_{\rm MT}]\\,\hat{n}\\,dS\\)—while
  fixed radii forbid sphere overlap (\\(\lvert\mathbf{R}\_I-\mathbf{R}\_J\rvert \gt R\_{\rm MT}^I+R\_{\rm MT}^J\\)),
  preventing large distortions or AIMD, and making analytical stress tensors very complex.
- **LMTO-ASA:** Replaces the interstitial by overlapping spheres with spherically averaged
  potentials, missing non-spherical multipole and interstitial shear terms required for bond-bending
  or cell-shape derivatives.
- **KKR / KKR-CPA:** Avoids eigenstates via complex-contour Green's functions. Finite angular-momentum
  truncation (\\(\ell\_{\max}\sim 3\text{–}4\\)) breaks variational stationarity and leaves
  incomplete-basis structure-constant derivatives, FP-KKR requires differentiating shifting Voronoi
  polyhedron shape functions \\(\Theta\_I(\mathbf{r})\\), and single-site CPA averages disorder on an
  ideal periodic lattice without local species-dependent atomic displacements.

</div>

---

## Cross-Cutting Conceptual Questions

**Q12.1 [M]** A colleague applies DFT+GGA to a cobalt oxide (CoO) surface and reports a magnetic
moment of 0 \\(\mu\_B\\) per Co, which contradicts experiment. Walk through the chain of possible
failures, from theory choice to numerical implementation.

<div class="remark">

**Answer Hint.** Work from first principles outward: (1) *Spin polarisation:* Is
`ISPIN = 2` set? A spin-unpolarised calculation cannot produce a magnetic moment by construction.
(2) *Initial magnetic moments:* Were reasonable initial moments provided (e.g., `MAGMOM`)?
DFT can converge to a local minimum (non-magnetic) if started too close to zero. (3) *GGA
self-interaction error:* For Co \\(3d\\) states, GGA may underestimate localisation. Try DFT+U
with reasonable \\(U\_{\rm eff} \sim 3\\)–\\(5\\) eV for Co. (4) *\\(k\\)-mesh:* A coarse mesh for a metallic
oxide surface may smear out the magnetic splitting. (5) *Surface vs. bulk:* Surface CoO may have
quenched moments; compare to bulk CoO first.

</div>

**Q12.2 [S]** Rank the following functionals in increasing computational cost for a periodic
solid with 100 atoms: LDA, PBE, SCAN, PBE0, HSE06. Briefly justify each step.

<div class="remark">

**Answer Hint.**

LDA \\(<\\) PBE \\(\approx\\) SCAN \\(<\\) HSE06 \\(<\\) PBE0.

- LDA and PBE are semi-local: same cost, \\(\mathcal{O}(N^3)\\) dominated by diagonalisation.
- SCAN is meta-GGA; needs \\(\tau(\mathbf{r})\\), slightly more expensive but same scaling.
- HSE06 includes short-range exact exchange only: the Fock operator is localised in real space
  (exponential decay), so its evaluation scales \\(\sim\mathcal{O}(N)\\) for large systems and is
  tractable for 100-atom cells.
- PBE0 includes long-range exact exchange: the Fock operator is non-local, requiring 4-index
  integrals over all reciprocal space. Scales \\(\mathcal{O}(N^3)\\) with a large prefactor,
  impractical for 100-atom periodic cells.

</div>

**Q12.3 [L]** A student is computing the vacancy formation energy in rutile TiO\\(\_2\\) using VASP.
List *all* the numerical convergence parameters that must be checked, the order in which to
check them, and a physically motivated reason for each.

<div class="remark">

**Answer Hint.** In order:

1. **\\(E\_{\rm cut}\\):** Plane-wave basis completeness. For TiO\\(\_2\\) with PAW, converge to
   \\(\sim 1\\) meV/atom; typical value \\(\sim 500\\)–\\(600\\) eV.
2. **\\(k\\)-mesh (bulk and supercell):** BZ sampling. Use a \\(\Gamma\\)-centred mesh; the supercell mesh
   is coarser than bulk but must be tested independently.
3. **Supercell size:** Vacancy–vacancy interaction through periodic images. Converge the formation
   energy with cell size (\\(2\times2\times2\\), \\(3\times3\times2\\), etc.); electrostatic correction
   schemes (Freysoldt–Neugebauer–Van de Walle) may be needed for charged vacancies.
4. **SCF convergence (`EDIFF`):** Set to \\(10^{-6}\\)–\\(10^{-7}\\) eV for energy differences; forces
   need \\(10^{-7}\\) eV or tighter.
5. **Ionic relaxation (`EDIFFG`):** Forces below \\(0.01\\)–\\(0.02\\) eV/Å; the vacancy geometry
   relaxes significantly.
6. **Smearing and \\(\sigma\\):** TiO\\(\_2\\) is a semiconductor; use `ISMEAR = 0` (Gaussian) or
   `ISMEAR = -5` (tetrahedron). Check that `EENTRO` \\(< 1\\) meV/atom.
7. **Spin polarisation:** Ti \\(3d^0\\) nominally; but oxygen vacancies can create \\(d^1\\) Ti, which
   is magnetic. Run spin-polarised (`ISPIN = 2`) to be safe.
8. **(Optional) DFT+U:** GGA underestimates the TiO\\(\_2\\) band gap (\\(\sim 1.8\\) vs \\(3.0\\) eV
   experimental); a \\(U\_{\rm eff}\\) on Ti \\(d\\) states may be needed for reliable defect levels.

</div>

---

## Quick-Reference Formula Sheet

The following identities are cited frequently in examination answers. You should be able to
derive each from first principles.

| Quantity | Expression |
|---|---|
| Electron density from KS orbitals | \\(\rho(\mathbf{r}) = \sum\_i f\_i \|\phi\_i(\mathbf{r})\|^2\\) |
| KS effective potential | \\(V\_{\rm eff} = V\_{\rm ext} + V\_{\rm H} + V\_{\rm xc}\\) |
| Spin-dependent \\(V\_{\rm eff}\\) | \\(V\_{\rm eff}^\sigma = V\_{\rm ext} + V\_{\rm H}[\rho] + V\_{\rm xc}^\sigma[\rho\_\uparrow,\rho\_\downarrow]\\) |
| Hartree potential | \\(V\_{\rm H}(\mathbf{r}) = \int \rho(\mathbf{r}\')/\lvert\mathbf{r}-\mathbf{r}\'\rvert\\, d\mathbf{r}\'\\) |
| XC potential | \\(V\_{\rm xc}(\mathbf{r}) = \delta E\_{\rm xc}[\rho]/\delta\rho(\mathbf{r})\\) |
| Variational He trial energy | \\(E(\alpha) = \alpha^2 - (2Z - 5/8)\alpha\\), minimum at \\(\alpha\_{\rm opt} = Z - 5/16\\) |
| LDA exchange (Dirac) | \\(\varepsilon\_{\rm x}^{\rm UEG} = -(3/4)(3/\pi)^{1/3}\rho^{1/3}\\) |
| XC hole sum rule | \\(\int n\_{\rm xc}(\mathbf{r},\mathbf{r}\')\\, d\mathbf{r}\' = -1\\) |
| Dudarev DFT+U correction | \\(E\_U = \frac{U\_{\rm eff}}{2}\sum\_{I,\sigma}\mathrm{Tr}[\mathbf{n}^{I\sigma}(\mathbf{1}-\mathbf{n}^{I\sigma})]\\) |
| Plane-wave cutoff condition | \\(\frac{1}{2}\lvert\mathbf{k}+\mathbf{G}\rvert^2 \leq E\_{\rm cut}\\) |
| Kerker preconditioner | \\(G^2/(G^2 + k\_0^2)\\) |
| PAW density | \\(\rho = \tilde{\rho} + \rho^1 - \tilde{\rho}^1\\) |
| Hellmann–Feynman force | \\(\mathbf{F}\_I = -\int \rho(\mathbf{r})\\,\nabla\_{\mathbf{R}\_I}V\_{\rm ext}\\,d\mathbf{r} - \nabla\_{\mathbf{R}\_I}E\_{\rm II}\\) |
| Cauchy stress tensor | \\(\sigma\_{\alpha\beta} = -\frac{1}{\Omega}\left(\frac{\partial E}{\partial \varepsilon\_{\alpha\beta}}\right)\_{\mathbf{s}\_I}\\) |
| Velocity Verlet position step | \\(\mathbf{R}\_I(t+\Delta t) = \mathbf{R}\_I(t) + \mathbf{v}\_I(t)\Delta t + \frac{\mathbf{F}\_I(t)}{2M\_I}\Delta t^2\\) |
| Nosé–Hoover conserved energy | \\(H\_{\rm NH} = K\_{\rm ion} + \mathcal{F}\_{\rm KS} + \frac{1}{2}Q\zeta^2 + g k\_B T \ln s\\) |
