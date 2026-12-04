# Preamble

A cubic centimetre of silicon contains about \\(7\times10^{23}\\) electrons, and every one of them
repels every other. Quantum mechanics says that everything about the crystal — its lattice
constant, its band gap, how it bends and how it melts — follows from a single many-electron
wavefunction \\(\Psi(\mathbf{r}\_1, \ldots, \mathbf{r}\_N)\\). That wavefunction cannot even be
written down. Sampling each coordinate at only ten points, a *single* silicon atom, with
\\(14\\) electrons and so \\(42\\) coordinates, would need \\(10^{42}\\) numbers. Yet a laptop can
compute the lattice constant of silicon to about a percent in a few minutes.

The trick is that the wavefunction holds far more information than any measurable quantity
needs. Hohenberg and Kohn (1964) proved that the ground state is fixed by the electron density
\\(\rho(\mathbf{r})\\), a function of three coordinates whatever the number of electrons, and Kohn
and Sham (1965) turned that proof into equations a computer can solve: \\(N\\) one-electron
equations in an effective potential. Walter Kohn shared the 1998 Nobel Prize in Chemistry for
this work. There is a price. One term in the energy, the *exchange–correlation* energy, is
unknown and must be approximated, and turning the Kohn–Sham equations into numbers for a real
solid takes a good deal of numerical machinery. These notes are about both: where the theory is
exact, where it is approximate, and how the codes actually reach an answer.

<figure>
<img src="images/roadmap.svg" alt="Roadmap of the notes: Part I goes from the many-electron wavefunction to the density, the Kohn-Sham equations and the approximations they need; Part II is the self-consistency loop of eigensolver, k-point sampling and density mixing" style="width:100%; max-width:700px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 0.1.** How the chapters fit together. Part I reduces the many-electron problem to the
Kohn–Sham equations and lists what must be approximated or chosen to use them. Part II follows
one self-consistent calculation: each pass of the loop solves for the orbitals, builds the new
density from them, and mixes it with the old one, until the two agree.

</figcaption>
</figure>

## What the Notes Cover

**Part I: Foundations** — the theory, from the many-body problem to the approximations every
calculation makes.

1. [Introduction](./01-introduction.md): the many-electron Hamiltonian, the Born–Oppenheimer
   approximation, the variational principle, Hartree and Hartree–Fock theory, and
   Thomas–Fermi theory, the first density functional.
2. [Hohenberg–Kohn Theorems](./02-HKTheorem.md): why the density determines the ground
   state, the variational principle for the density, and the Levy–Lieb constrained search.
3. [Kohn–Sham Equations](./03-KSEqn.md): the non-interacting reference system, the
   derivation of the equations, the self-consistent field cycle, and what the Kohn–Sham
   eigenvalues do and do not mean.
4. [Exchange–Correlation](./04-XCFunctionals.md): the exchange–correlation hole, the LDA,
   GGAs, meta-GGAs, hybrids and double hybrids, van der Waals corrections, and how to choose.
5. [Basis Sets](./05-BasisSets.md): plane waves and the energy cutoff, localised orbitals,
   and the treatment of core electrons: all-electron methods, norm-conserving and ultrasoft
   pseudopotentials, and the PAW method.
6. [Spin-Dependent DFT](./06-SpinDFT.md): spin densities, the Stoner criterion, magnetic
   order and exchange constants, non-collinear magnetism, spin–orbit coupling and magnetic
   anisotropy.
7. [DFT+U](./07-DFTU.md): why semi-local functionals fail for localised \\(d\\) and \\(f\\)
   electrons, the Hubbard correction, double counting, how \\(U\\) is determined, and the step
   to DFT+DMFT.

**Part II: Implementation** — how a plane-wave code such as VASP or Quantum ESPRESSO solves the
Kohn–Sham equations, from the innermost loop outward.

8. [Eigenvalue Solvers](./08-Eigen.md): why the Hamiltonian is never diagonalised directly,
   and how Davidson, RMM-DIIS and conjugate-gradient methods find the lowest bands.
9. [Brillouin Zone Integration](./09-BZint.md): \\(\mathbf{k}\\)-point meshes and symmetry,
   and the smearing and tetrahedron methods that make metals converge.
10. [SCF](./10-SCF.md): why the self-consistency cycle diverges in metals (charge sloshing),
    and how Kerker preconditioning and Pulay and Broyden mixing cure it.

Chapters on forces, structural optimisation and *ab initio* molecular dynamics are in
preparation.

**Part III: Problems** — [exercises](./EX-ExamQA.md) for every chapter, with answer hints.

## How to Read the Notes

The chapters are written to be read in order, but Part II depends mainly on Chapters 3 and 5:
a reader who wants the numerical methods first can read those two and go straight to Chapter 8.

Each chapter derives its main results step by step and checks them on worked examples. Several
figures are computed rather than drawn; their captions say how, and the scripts are linked.
Two kinds of box can be opened when needed. **Code Notes** give the corresponding input tags of
VASP and Quantum ESPRESSO, with their defaults; tags and defaults change between versions, so
check the manual of the version you use. **Further Reading** lists the original papers and the
best reviews.

## Units and Notation

Formal derivations from Chapter 3 onward use **Hartree atomic units**,
\\(\hbar = m\_e = e = 4\pi\varepsilon\_0 = 1\\), in which the kinetic-energy operator is
\\(-\tfrac12\nabla^2\\) and the Coulomb interaction is \\(1/|\mathbf{r} - \mathbf{r}'|\\). Practical
numbers, especially in Part II, are given in electronvolts and ångströms, as VASP reports them.
Quantum ESPRESSO works in Rydberg units. Useful conversions:

<div>
\begin{equation*}
1\ \mathrm{Ha} = 2\ \mathrm{Ry} = 27.2114\ \mathrm{eV}, \qquad
1\ \mathrm{bohr} = 0.529177\ \text{Å}, \qquad
1\ \mathrm{eV}/k_B = 11\,605\ \mathrm{K}.
\end{equation*}
</div>

The symbols used throughout:

| Symbol | Meaning |
|---|---|
| \\(N\\) | number of electrons |
| \\(\Psi\\) | many-electron wavefunction |
| \\(\rho(\mathbf{r})\\) | electron density |
| \\(\phi\_i\\), \\(\epsilon\_i\\), \\(f\_i\\) | Kohn–Sham orbital, eigenvalue and occupation |
| \\(\hat h\_{\rm KS}\\) | Kohn–Sham Hamiltonian |
| \\(V\_{\rm ext}\\), \\(V\_{\rm H}\\), \\(V\_{\rm xc}\\), \\(V\_{\rm eff}\\) | external, Hartree, exchange–correlation and total effective potential |
| \\(E\_{\rm xc}[\rho]\\) | exchange–correlation energy functional |
| \\(\epsilon\_F\\) | Fermi energy |
| \\(\Omega\\) | volume of the unit cell |
| \\(\mathbf{k}\\), \\(\mathbf{G}\\) | Bloch wavevector and reciprocal-lattice vector |
| \\(\sigma\\) | spin index (Chapter 6); smearing width (Chapter 9) |

Square brackets denote functionals, as in \\(E[\rho]\\): a number that depends on a whole
function.

## Prerequisites

The notes assume:

- quantum mechanics at the level of a first graduate course: the hydrogen atom, spin, identical
  particles and the variational principle;
- solid state physics: Bloch's theorem, reciprocal space and band structure;
- thermodynamics and statistical mechanics, for the Fermi–Dirac distribution and free energies;
- linear algebra, including eigenvalue problems, and elementary differential equations.

## Who the Notes Are For

The notes are written for graduate students in physics, chemistry and materials science, and for
researchers who run DFT calculations and want to understand what the codes are doing. After
working through them, a reader should be able to:

- explain why the density determines the ground state, and what the Kohn–Sham equations do and
  do not promise;
- choose an exchange–correlation functional, a basis and pseudopotentials, and judge the
  errors each brings;
- set up spin-polarised, non-collinear and DFT+\\(U\\) calculations and interpret them;
- converge the cutoff, \\(\mathbf{k}\\)-mesh and smearing of a calculation, and diagnose and repair
  a self-consistency cycle that will not converge.

## About the Author

**Dr. Rudra Banerjee**, Department of Physics and Nanotechnology, SRM Institute of Science and
Technology (SRMIST). Research: computational condensed matter physics, magnetic alloys and
electronic structure theory ([The MAVENs Group](https://mavens-group.github.io/)).
