# DFT+U: Hubbard Correction for Correlated Electrons

Nickel oxide is a green, transparent insulator. Photoemission and inverse photoemission put its
gap at about \\(4.3\\) eV (Sawatzky and Allen, 1984), and it stays insulating above its Néel
temperature of \\(523\\) K, where the magnetic order is gone. Band theory has trouble with all of
this. Each Ni\\(^{2+}\\) ion has eight electrons in a \\(3d\\) shell that holds ten, so a
non-magnetic band calculation leaves the \\(e\_g\\) band half full and predicts a metal. Allowing
antiferromagnetic order helps, but a spin-polarised GGA calculation still gives a gap of only
0.7 eV and a Ni moment that is too small (Section "Worked Example"). In the local spin-density
approximation, MnO and NiO are insulating only with their antiferromagnetic order and with gaps
far too small, while FeO and CoO come out metallic unless the symmetry of the partly filled
\\(t\_{2g}\\) shell is broken (Terakura et al., 1984). Rare-earth and actinide compounds with
partly filled \\(f\\) shells show the same pattern.

What these materials share is a partly filled shell of *localised* \\(d\\) or \\(f\\) orbitals,
where two electrons on the same atom repel each other strongly. Semi-local functionals describe
this repulsion only on average, and their self-interaction error favours spreading the
electrons over several orbitals or sites. The **DFT+U** method (Anisimov, Zaanen and Andersen,
1991) adds to the DFT energy a Hubbard-like term, built from the occupations of a chosen set of
localised orbitals, that penalises fractional occupation of those orbitals. It costs little
more than the underlying GGA calculation and is the most widely used correction for strongly
correlated materials in plane-wave and PAW codes. This chapter derives the functional and its
two common forms, discusses how \\(U\\) is chosen, and works through NiO with real
calculations.


## The Hubbard Model: Physical Motivation

The Hubbard model (Hubbard, 1963) is the minimal lattice model capturing the competition
between kinetic energy (electron hopping, bandwidth \\(W\\)) and on-site Coulomb repulsion:

<div>
\begin{equation}
    \hat{H}_{\rm Hub} = -t\sum_{\langle i,j\rangle,\sigma}\hat{c}_{i\sigma}^\dagger\hat{c}_{j\sigma}
    + U\sum_i \hat{n}_{i\uparrow}\hat{n}_{i\downarrow},
    \label{eq:Hubbard}
\end{equation}
</div>

where \\(\hat{c}\_{i\sigma}^\dagger\\) creates an electron of spin \\(\sigma\\) on site \\(i\\), \\(t\\) is the
nearest-neighbour hopping integral, \\(U\\) is the on-site Coulomb repulsion, and
\\(\hat{n}\_{i\sigma} = \hat{c}\_{i\sigma}^\dagger\hat{c}\_{i\sigma}\\) is the occupation operator.

The two limits are illuminating (Figure 7.1):

- **\\(U \ll W\\) (itinerant limit):** The bandwidth \\(W\\) dominates (\\(W = 2zt\\) for
  nearest-neighbour hopping on a simple cubic lattice with coordination number \\(z\\)).
  Electrons delocalise and form a metallic band. Standard DFT handles this regime well.

- **\\(U \gg W\\) (Mott–Hubbard limit):** The on-site repulsion dominates. For a half-filled band
  (one electron per site), every hop that creates a doubly occupied site costs \\(U\\), so the
  electrons stay on their own sites and the system is a **Mott insulator**, even though band
  theory predicts a metal. The spectrum splits into a *lower Hubbard band* (removing an electron
  from a singly occupied site) and an *upper Hubbard band* (adding one to make a doubly occupied
  site), separated by about \\(U\\).

Each Hubbard band has a width of order \\(W\\), so the gap is roughly \\(U - W\\): it opens when the
repulsion exceeds the kinetic energy gained by delocalising. In \\(3d\\) transition-metal oxides
the on-site repulsion is several electronvolts and the \\(d\\) bandwidths are a few, which puts them
in or near the correlated regime. A static mean-field theory cannot produce this splitting for a
paramagnet: it assigns every site the same average potential. As we shall see, DFT+U reproduces
the gap only by breaking a symmetry, usually through magnetic or orbital order.

<figure>
<img src="images/hubbard_bands.svg" alt="Schematic density of states of the half-filled Hubbard model: a single half-filled band for U smaller than W, and lower and upper Hubbard bands separated by U for U larger than W" style="width:100%; max-width:680px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 7.1.** Schematic density of states of the half-filled Hubbard model (filled states
shaded). *(a)* For \\(U \lt W\\) a single band is filled to its middle and the system is a metal.
*(b)* For \\(U \gt W\\) the band splits into a lower Hubbard band, which holds one electron per
site, and an upper Hubbard band, which costs \\(U\\) more because it creates doubly occupied sites.
The gap is roughly \\(U - W\\). The band shapes are illustrative.

</figcaption>
</figure>


## Why Standard DFT Fails for Correlated Systems

The failure of LDA/GGA for Mott insulators can be traced to two related deficiencies:

**1. Self-interaction error (SIE).** As discussed in Chapter 4, approximate XC functionals
do not fully cancel the spurious repulsion of an electron with its own density. For an occupied
localised \\(d\\) orbital this self-repulsion raises the orbital's energy, towards the Fermi level,
and it makes the energy a *convex* function of the occupation (Figure 7.2). A convex energy is
lowered by sharing charge fractionally between orbitals or sites, so semi-local functionals
favour partly occupied, hybridised \\(d\\) states over the integer occupations of a Mott
insulator.

**2. Missing derivative discontinuity.** The exact XC potential jumps by a finite amount when
the electron number passes through an integer \\(N\\):

<div>
\begin{equation}
    \Delta_{\rm xc} = V_{\rm xc}^+(N) - V_{\rm xc}^-(N) > 0,
    \label{eq:disc}
\end{equation}
</div>

where \\(V\_{\rm xc}^\pm\\) denote the XC potential just above and below integer \\(N\\). The
fundamental gap is \\(E\_g = E\_g^{\rm KS} + \Delta\_{\rm xc}\\) (Chapter 3). Semi-local functionals
are smooth functions of the density and have \\(\Delta\_{\rm xc} = 0\\), so their gaps are Kohn–Sham
gaps, which are too small in general and closed or nearly closed in Mott insulators.

DFT+U addresses both for the chosen orbitals. The Hubbard term penalises fractional occupation,
which cancels the convexity, and its potential is discontinuous in the occupation: it pushes an
orbital down by about \\(U/2\\) when it is filled and up by about \\(U/2\\) when it is empty, a step
of \\(U\\) that mimics the missing discontinuity.

<figure>
<img src="images/dftu_en_curve.svg" alt="Piecewise linear exact energy versus electron number compared with convex LDA/GGA curve and DFT+U restoration" style="width:100%; max-width:640px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 7.2.** Total energy \\(E(N)\\) as a function of fractional electron number \\(N\\)
(schematic). The exact energy is piecewise linear, with a change of slope (the derivative
discontinuity) at each integer, whereas semi-local LDA/GGA gives a convex curve because of the
self-interaction error. The Hubbard term \\(\frac{1}{2}U\_{\rm eff}\\,n(1-n)\\) is concave in the
occupation \\(n\\) and vanishes at integers, so adding it straightens the curve between them.

</figcaption>
</figure>


## The DFT+U Energy Functional

### Occupation Matrix

The central object in DFT+U is the **occupation matrix** of the correlated shell on each atom
\\(I\\), for each spin \\(\sigma\\):

<div>
\begin{equation}
    n_{mm'}^{I\sigma} = \sum_{\mathbf{k},\nu} w_{\mathbf{k}}\, f_{\mathbf{k}\nu\sigma}\,
    \langle\chi_m^I|\phi_{\mathbf{k}\nu\sigma}\rangle
    \langle\phi_{\mathbf{k}\nu\sigma}|\chi_{m'}^I\rangle,
    \label{eq:occmat}
\end{equation}
</div>

where \\(w\_{\mathbf{k}}\\) and \\(f\_{\mathbf{k}\nu\sigma}\\) are the \\(\mathbf{k}\\)-point weight and the
occupation of Kohn–Sham state \\(|\phi\_{\mathbf{k}\nu\sigma}\rangle\\), and \\(|\chi\_m^I\rangle\\) is a
localised orbital of the correlated shell on atom \\(I\\) (for a \\(d\\) shell, \\(m = -2, \ldots, 2\\)).
Equivalently, \\(n^{I\sigma}\_{mm\'}\\) is the matrix element of the density operator between
\\(\chi\_m^I\\) and \\(\chi\_{m\'}^I\\). The choice of \\(\chi\\) is part of the method. VASP projects onto
the PAW partial waves inside the augmentation sphere of atom \\(I\\); Quantum ESPRESSO uses atomic
orbitals from the pseudopotential, preferably Löwdin-orthogonalised (`ortho-atomic`); codes with
localised basis sets can use the basis functions themselves. Because the projection differs,
so does the value of \\(U\\) that gives a particular result.

The occupation matrix is Hermitian, and its trace is the number of electrons of spin \\(\sigma\\) in
the shell:

<div>
\begin{equation}
    N^{I\sigma} = \sum_m n_{mm}^{I\sigma} = \mathrm{Tr}[\mathbf{n}^{I\sigma}].
\end{equation}
</div>

Its eigenvalues are the occupations of the shell's *natural orbitals*. For orthonormal
\\(\chi\_m^I\\) they lie between \\(0\\) and \\(1\\); in a Mott insulator they are close to \\(0\\) or \\(1\\).

### The Full DFT+U Functional

The total DFT+U energy is:

<div>
\begin{equation}
    E_{\rm DFT+U} = E_{\rm DFT}[\rho] + E_U[\{n_{mm'}^{I\sigma}\}] - E_{\rm dc}[\{N^{I\sigma}\}],
    \label{eq:DFTU-total}
\end{equation}
</div>

where \\(E\_{\rm DFT}\\) is the standard LDA or GGA energy, \\(E\_U\\) is the Hubbard correction, and
\\(E\_{\rm dc}\\) is the **double-counting correction**. The semi-local functional already contains
the interaction among the correlated electrons in an averaged form; \\(E\_{\rm dc}\\) removes that
average so that it is not counted twice.


## Two Formulations

### Liechtenstein Formulation (Full Rotationally Invariant)

The formulation of Liechtenstein, Anisimov and Zaanen (1995) takes \\(E\_U\\) as the Hartree–Fock
energy of the screened on-site interaction among the correlated orbitals:

<div>
\begin{equation}
    \begin{split}
    E_U = \frac{1}{2}\sum_{I,\sigma}\sum_{\{m\}}\Big[
    &\langle m_1 m_3|V|m_2 m_4\rangle\, n_{m_1m_2}^{I\sigma}\, n_{m_3m_4}^{I,-\sigma} \\
    &+ \big(\langle m_1 m_3|V|m_2 m_4\rangle - \langle m_1 m_3|V|m_4 m_2\rangle\big)\,
    n_{m_1m_2}^{I\sigma}\, n_{m_3m_4}^{I\sigma}\Big].
    \end{split}
    \label{eq:Lich}
\end{equation}
</div>

The first term is the direct interaction between opposite spins; the second adds exchange
between equal spins. The matrix elements of the screened interaction \\(V\\) are expressed, as in
an atom, through a few radial *Slater integrals*: \\(F^0\\), \\(F^2\\) and \\(F^4\\) for a \\(d\\) shell.
These are fixed by two parameters, the average on-site repulsion \\(U\\) and the average exchange
\\(J\\):

<div>
\begin{equation}
    U = F^0,
    \qquad
    J = \frac{F^2 + F^4}{14},
\end{equation}
</div>

with the ratio \\(F^4/F^2\\) set to an atomic-like value. The usual double counting is the
**fully localised limit (FLL)**, the mean-field energy of a shell with \\(N\\) electrons and integer
occupations:

<div>
\begin{equation}
    E_{\rm dc}^{\rm FLL} = \frac{U}{2}N(N-1) - \frac{J}{2}\sum_\sigma N^\sigma(N^\sigma - 1),
    \label{eq:FLL}
\end{equation}
</div>

where \\(N = \sum\_\sigma N^\sigma\\) is the total occupation of the correlated shell.

### Dudarev Formulation (Simplified, \\(U\_{\rm eff}\\))

For most practical work the simpler **Dudarev formulation** (Dudarev et al., 1998) is used. It
depends only on the effective parameter \\(U\_{\rm eff} = U - J\\) and writes the whole correction,
\\(E\_U - E\_{\rm dc}\\), as a penalty on fractional occupations:

<div>
\begin{equation}
    \boxed{E_{U}^{\rm Dud} = \frac{U_{\rm eff}}{2}\sum_{I,\sigma}
    \mathrm{Tr}\!\left[\mathbf{n}^{I\sigma}\!\left(\mathbf{1} - \mathbf{n}^{I\sigma}\right)\right].}
    \label{eq:Dudarev}
\end{equation}
</div>

The trace is invariant under rotations of the orbitals, so the Dudarev form is rotationally
invariant too. In terms of the natural-orbital occupations \\(f\_\alpha\\) (the eigenvalues of
\\(\mathbf{n}^{I\sigma}\\)) it reads \\(\frac{U\_{\rm eff}}{2}\sum\_\alpha f\_\alpha(1 - f\_\alpha)\\). Each term
vanishes when the orbital is full (\\(f = 1\\)) or empty (\\(f = 0\\)) and is largest at \\(f = 1/2\\), so
the correction penalises *fractional* occupations and drives the occupation matrix towards
integer eigenvalues. This is the opposite of the tendency of the self-interaction error.

The corresponding potential, the derivative of \\(E\_U^{\rm Dud}\\) with respect to
\\(n\_{m\'m}^{I\sigma}\\), acts on the correlated orbitals as

<div>
\begin{equation}
    V_{mm'}^{I\sigma} = \frac{\partial E_U^{\rm Dud}}{\partial n_{m'm}^{I\sigma}}
    = U_{\rm eff}\left(\frac{1}{2}\delta_{mm'} - n_{mm'}^{I\sigma}\right).
    \label{eq:Vpot}
\end{equation}
</div>

A fully occupied natural orbital is shifted by \\(-U\_{\rm eff}/2\\), an empty one by
\\(+U\_{\rm eff}/2\\). Between occupied and empty states of the correlated shell this opens, or
widens, a gap of about \\(U\_{\rm eff}\\).

### From Liechtenstein to Dudarev

The Dudarev form follows from the Liechtenstein one under a single approximation: the
interaction is taken to be the same for every pair of orbitals, \\(U\\) between opposite spins and
\\(U - J\\) between equal spins. In equation \eqref{eq:Lich} this means
\\(\langle m\_1 m\_3|V|m\_2 m\_4\rangle \to U\delta\_{m\_1m\_2}\delta\_{m\_3m\_4}\\) in the first term and
\\((U - J)(\delta\_{m\_1m\_2}\delta\_{m\_3m\_4} - \delta\_{m\_1m\_4}\delta\_{m\_3m\_2})\\) in the second. The sums
then reduce to traces:

<div>
\begin{equation}
    E_U = \frac{U}{2}\sum_\sigma N^\sigma N^{-\sigma}
    + \frac{U - J}{2}\sum_\sigma\left[(N^\sigma)^2 - \mathrm{Tr}(\mathbf{n}^\sigma\mathbf{n}^\sigma)\right].
\end{equation}
</div>

Subtract the FLL double counting, using \\(N(N-1) = \sum\_\sigma (N^\sigma)^2 + \sum\_\sigma N^\sigma N^{-\sigma} - N\\).
The \\(N^\sigma N^{-\sigma}\\) terms cancel, the \\((N^\sigma)^2\\) terms cancel, and what is left is

<div>
\begin{equation}
    E_U - E_{\rm dc}^{\rm FLL} = \frac{U - J}{2}\sum_\sigma\left[N^\sigma - \mathrm{Tr}(\mathbf{n}^\sigma\mathbf{n}^\sigma)\right]
    = \frac{U - J}{2}\sum_\sigma\mathrm{Tr}\left[\mathbf{n}^\sigma(\mathbf{1} - \mathbf{n}^\sigma)\right],
\end{equation}
</div>

which is equation \eqref{eq:Dudarev}. No condition on the occupation matrix is needed: it may be
non-diagonal and the result still holds (a numerical check with random Hermitian occupation
matrices reproduces it to machine precision). The approximation is entirely in the interaction.
If \\(F^2 = F^4 = 0\\), then \\(J = 0\\), the interaction really is orbital-independent, and the two
formulations agree exactly with \\(U\_{\rm eff} = U\\). For \\(J \gt 0\\) the Liechtenstein form keeps the
orbital dependence that comes from \\(F^2\\) and \\(F^4\\), which favours some orbital arrangements of a
given occupation over others (Hund's rules beyond the total spin). That matters for \\(f\\) shells
and for orbitally ordered compounds; for most \\(d\\)-electron oxides the Dudarev form is
adequate.

| Feature | Liechtenstein | Dudarev |
|---|---|---|
| Parameters | \\(U\\) and \\(J\\) separately | \\(U\_{\rm eff} = U - J\\) only |
| Rotational invariance | Yes | Yes |
| Orbital dependence of the interaction | Full (\\(F^0\\), \\(F^2\\), \\(F^4\\)) | None (average \\(U\\), \\(J\\)) |
| Orbital polarisation | Yes, including Hund's-rule anisotropy | Yes, through \\(n(1-n)\\) |
| Double counting | Explicit, usually FLL | FLL, built in |
| Typical use | \\(f\\) systems, orbital order | \\(d\\)-electron oxides, most practical work |
| VASP | `LDAUTYPE = 1` | `LDAUTYPE = 2` (default) |


## The Double-Counting Problem

The double-counting term in equation \eqref{eq:DFTU-total} has no unique form, because the
semi-local XC energy does not separate into a part belonging to the correlated orbitals and a
part belonging to the rest. Two limits are in common use.

The **fully localised limit** of equation \eqref{eq:FLL} assumes the shell is close to the atomic
limit, with natural-orbital occupations near \\(0\\) or \\(1\\). For a spin-unpolarised shell
(\\(N^\uparrow = N^\downarrow = N/2\\)) it becomes \\(\frac{U}{2}N(N-1) - \frac{J}{2}N\left(\frac{N}{2}-1\right)\\).
It suits Mott and charge-transfer insulators and \\(f\\)-electron systems, and it is the default in
most codes.

The **around-mean-field (AMF)** limit (Czyżyk and Sawatzky, 1994) instead subtracts the energy of a
shell in which every orbital of spin \\(\sigma\\) has the average occupation
\\(\bar{n}^\sigma = N^\sigma/(2l+1)\\):

<div>
\begin{equation}
    E_{\rm dc}^{\rm AMF} = \frac{U}{2}N^2 - \frac{U + 2lJ}{2(2l+1)}\sum_\sigma (N^\sigma)^2,
\end{equation}
</div>

where \\(l\\) is the angular momentum of the shell. It is more appropriate when the occupations stay
close to their average, towards the itinerant limit.

The choice changes energies and spectra, and neither is derived from first principles. This
uncertainty is a basic limitation of DFT+U. DFT+DMFT inherits it, since it uses the same
double-counting terms. Methods that do not start from a semi-local functional, such as GW+DMFT,
replace it with a subtraction that is defined diagrammatically.


## Determining \\(U\\)

The Hubbard \\(U\\) is not a unique material property. It depends on the functional, on the
projector that defines \\(n\_{mm\'}\\), and on how strongly the other electrons screen the on-site
interaction. Three approaches are used.

### Empirical Fitting

The simplest approach chooses \\(U\_{\rm eff}\\) to reproduce a measured quantity: a band gap, a
lattice constant, a magnetic moment or a reaction energy. Different targets give different
values. In the NiO example below, the moment and the gap are best reproduced by different
values of \\(U\\). A widely used set is that of the Materials Project, fitted to the formation
enthalpies of binary oxides (Wang, Maxisch and Ceder, 2006; Jain et al., 2011) and applied with
VASP PAW potentials to oxides and fluorides:

| Element | Co | Cr | Fe | Mn | Mo | Ni | V | W |
|---|---|---|---|---|---|---|---|---|
| \\(U\_{\rm eff}\\) (eV) | \\(3.32\\) | \\(3.7\\) | \\(5.3\\) | \\(3.9\\) | \\(4.38\\) | \\(6.2\\) | \\(3.25\\) | \\(6.2\\) |

These values target thermochemistry, not gaps or moments, and they belong to VASP's projectors.
They should not be transferred to other properties or codes without a check.

### Linear Response (Cococcioni–de Gironcoli)

A first-principles approach computes \\(U\\) from the response of the shell occupations to a small
potential shift \\(\alpha\_J\\) applied to the correlated orbitals of site \\(J\\) (Cococcioni and de
Gironcoli, 2005). Define the response matrices

<div>
\begin{equation}
    \chi_{IJ} = \frac{dN^I}{d\alpha_J}\bigg|_{\rm SCF}, \qquad
    \chi^0_{IJ} = \frac{dN^I}{d\alpha_J}\bigg|_{\rm bare},
\end{equation}
</div>

where \\(\chi\\) is the fully self-consistent response and \\(\chi^0\\) the bare response of the
first, non-self-consistent iteration, before the other electrons have screened the shift. Both
are matrices over all Hubbard sites \\(I\\), \\(J\\), because a shift on one site changes the
occupations of the others. Then

<div>
\begin{equation}
    U^I = \left(\chi_0^{-1} - \chi^{-1}\right)_{II}.
    \label{eq:LR-U}
\end{equation}
</div>

The difference of inverse responses is the extra curvature of the energy with respect to the
occupation that the self-consistent electrons add, which is what the Hubbard term must remove.
In the original scheme the perturbation is applied in a supercell, and the slope is taken from
several values of \\(\pm\alpha\\); VASP supports this through `LDAUTYPE = 3`. Quantum ESPRESSO's
`hp.x` computes the same response with density-functional perturbation theory in the primitive
cell (Timrov, Marzari and Cococcioni, 2018), and also gives the inter-site \\(V\\). Because the
result depends on the projectors, a linear-response \\(U\\) must be used with the same projectors
and functional that produced it.

### Constrained Random Phase Approximation (cRPA)

The **constrained RPA** (Aryasetiawan et al., 2004) computes the partially screened interaction
\\(W\_r(\omega)\\), from which the screening by transitions *within* the correlated subspace has been
removed (those are treated explicitly by the Hubbard term):

<div>
\begin{equation}
    U(\omega) = \langle\chi_m\chi_{m'}|W_r(\omega)|\chi_m\chi_{m'}\rangle.
\end{equation}
</div>

cRPA gives a frequency-dependent \\(U(\omega)\\); its static limit \\(U(0)\\) is used in DFT+U and the
full frequency dependence in DFT+DMFT. It needs the empty states of a GW-type calculation and
Wannier functions for the correlated orbitals. In VASP it is selected by `ALGO = CRPA`.


## Effect of \\(U\\) on the Electronic Structure

The potential \eqref{eq:Vpot} produces characteristic changes that can be compared with
experiment:

**Band gap opening.** Occupied \\(d\\) or \\(f\\) states move down by about \\(U\_{\rm eff}/2\\) and empty
ones up by about \\(U\_{\rm eff}/2\\). Where the gap lies between states of the correlated shell it
grows by nearly \\(U\_{\rm eff}\\); where another band, such as O \\(2p\\), forms its edge, it grows more
slowly. Both cases appear in NiO (Figure 7.4).

**Orbital polarisation.** The drive towards integer occupations can lift an orbital degeneracy:
one particular \\(d\\) orbital (for example \\(d\_{z^2}\\) rather than \\(d\_{x^2-y^2}\\)) becomes preferentially
occupied, often together with a lattice distortion. This *orbital ordering* is central in
manganites and other Jahn–Teller-active compounds, and it is why FeO and CoO need DFT+U (or
broken symmetry) to become insulating.

**Magnetic moments.** Localising the \\(d\\) or \\(f\\) electrons increases the local spin moment
towards its ionic value. In NiO the Ni moment rises from 1.30 \\(\mu\_B\\) in PBE to 1.67 \\(\mu\_B\\)
at \\(U\_{\rm eff} = 5\\) eV (Figure 7.4).

**Exchange constants.** Superexchange in a Mott insulator scales roughly as \\(t^2/U\\). Semi-local
functionals underestimate the effective \\(U\\) and therefore tend to overestimate exchange
constants and ordering temperatures; DFT+U reduces them. The result depends on the value of
\\(U\\), so exchange constants (Chapter 6) should be reported together with it.

**Bond lengths and forces.** The Hubbard term contributes to the forces and stress, and by
localising the \\(d\\) electrons it usually lengthens the metal–oxygen bonds. Structures used for
DFT+U properties should be relaxed with DFT+U.


## Multiple Correlated Sites and Inter-Site \\(V\\)

When a material contains more than one correlated species (for example Fe and Co in a double
perovskite, or a \\(3d\\) metal together with a \\(4f\\) rare earth), each gets its own value:

<div>
\begin{equation}
    E_U^{\rm multi} = \sum_{I} \frac{U_{\rm eff}^{(I)}}{2}\sum_\sigma\mathrm{Tr}\!\left[\mathbf{n}^{I\sigma}(\mathbf{1} - \mathbf{n}^{I\sigma})\right],
    \label{eq:multi-U}
\end{equation}
</div>

with the sum over correlated sites. In VASP the values are given per species with `LDAUL`,
`LDAUU` and `LDAUJ`; in Quantum ESPRESSO, one `U` line per species and shell in the `HUBBARD`
card. In a rare-earth manganite \\(R\\)MnO\\(\_3\\), for example, both Mn \\(3d\\) and \\(R\\) \\(4f\\) shells are
partly filled and may each need a \\(U\\).

### DFT+U+V: Inter-Site Hubbard Term

The on-site \\(U\\) ignores the interaction between electrons on *neighbouring* atoms. Where the
correlated states hybridise strongly with their ligands, as in many transition-metal oxides, this
inter-site interaction competes with on-site localisation. The **DFT+U+V** method (Campo and
Cococcioni, 2010) adds a term built from the inter-site occupation matrices

<div>
\begin{equation}
    n_{mm'}^{IJ\sigma} = \sum_{\mathbf{k},\nu} w_{\mathbf{k}} f_{\mathbf{k}\nu\sigma}
    \langle\chi_m^I|\phi_{\mathbf{k}\nu\sigma}\rangle\langle\phi_{\mathbf{k}\nu\sigma}|\chi_{m'}^J\rangle,
\end{equation}
</div>

giving

<div>
\begin{equation}
    E_{U+V} = E_U^{\rm Dud} - \sum_{\langle I,J\rangle, \sigma} \frac{V_{IJ}}{2}\,\mathrm{Tr}\!\left[\mathbf{n}^{IJ\sigma}\mathbf{n}^{JI\sigma}\right],
    \label{eq:DFT-U-V}
\end{equation}
</div>

where the sum runs over pairs of neighbouring sites, typically a metal and its ligands. The
\\(V\\) term *lowers* the energy of states shared between \\(I\\) and \\(J\\), so it favours hybridisation,
while \\(U\\) favours localisation; the balance between them sets the degree of covalency. The
\\(V\_{IJ}\\) follow from the same linear-response procedure as \\(U\\), with the perturbation on one
site and the response read on another. DFT+U+V is available in Quantum ESPRESSO through `V`
lines in the `HUBBARD` card, with the parameters computed by `hp.x`.


## Worked Example: NiO from GGA to DFT+U

NiO is the standard test case for DFT+U. It crystallises in the rock-salt structure and orders
antiferromagnetically below \\(523\\) K in the AFM-II arrangement: ferromagnetic (111) planes of Ni,
alternating in sign. Its gap is about \\(4.3\\) eV (Sawatzky and Allen, 1984), and neutron diffraction
gives Ni moments between about \\(1.6\\) and \\(1.9\\,\mu\_B\\) (for example \\(1.9\\,\mu\_B\\), Cheetham and Hope,
1983). The Ni\\(^{2+}\\) ion is \\(3d^8\\) with \\(S = 1\\). Its octahedral surroundings split the \\(d\\) shell
into \\(t\_{2g}\\) orbitals, filled with six electrons, and \\(e\_g\\) orbitals, which hold two electrons
of the same spin.

**The calculations.** We use VASP with PAW potentials and PBE, in the four-atom rhombohedral
AFM-II cell at the experimental lattice constant \\(a = 4.17\\) Å, a plane-wave cutoff of \\(520\\) eV,
a \\(\Gamma\\)-centred \\(8\times8\times8\\) mesh and the Dudarev form on the Ni \\(3d\\) shell, for
\\(U\_{\rm eff} = 0\\) to \\(8\\) eV. The geometry is held fixed, so only the electronic structure
changes. The gaps are differences of band energies on the \\(\mathbf{k}\\)-mesh (a denser mesh could
lower them slightly), and the moments are those inside VASP's Ni sphere. The script that writes
the inputs and makes the figures is linked in the captions.

| \\(U\_{\rm eff}\\) (eV) | Gap (eV) | Ni moment (\\(\mu\_B\\)) |
|---|---|---|
| \\(0\\) (PBE) | \\(0.68\\) | \\(1.30\\) |
| \\(2\\) | \\(1.73\\) | \\(1.51\\) |
| \\(4\\) | \\(2.65\\) | \\(1.63\\) |
| \\(5\\) | \\(3.07\\) | \\(1.67\\) |
| \\(6\\) | \\(3.29\\) | \\(1.71\\) |
| \\(8\\) | \\(3.45\\) | \\(1.78\\) |
| Experiment | \\(\approx 4.3\\) | \\(1.6\\)–\\(1.9\\) |

**Plain PBE.** Antiferromagnetic PBE gives an insulator, but with a gap of only \\(0.68\\)
eV and a Ni moment of \\(1.30\\,\mu\_B\\). The projected density of states (Figure 7.3, top) shows
what kind of gap it is. The top of the valence band is formed by the filled minority-spin
\\(t\_{2g}\\) states of Ni, and the bottom of the conduction band by the empty minority-spin \\(e\_g\\)
states: the gap lies *within* the Ni \\(d\\) shell, opened by the exchange and crystal-field
splittings. In the top electronvolt of the valence band, 89% of the projected weight is Ni
\\(d\\).

**With \\(U\\).** Increasing \\(U\_{\rm eff}\\) pushes the filled Ni \\(d\\) states down and the empty
minority \\(e\_g\\) states up. At first the gap grows by about \\(0.5\\) eV per eV of \\(U\_{\rm eff}\\), not the
full \\(1\\) eV of the simple estimate, because the states at the band edges are Ni \\(d\\) states
hybridised with O \\(2p\\). Above about \\(5\\) eV it grows much more slowly: only \\(0.38\\) eV between
\\(U\_{\rm eff} = 5\\) and \\(8\\) eV. Figure 7.3 (bottom) shows why. The filled Ni \\(d\\) states have moved down
into and below the O \\(2p\\) band, so the top of the valence band is now about half O \\(2p\\) (51% of
the projected weight in its top electronvolt at \\(U\_{\rm eff} = 5\\) eV, 72% at \\(8\\) eV), and the O
states do not feel \\(U\\). NiO has become a *charge-transfer* insulator, whose gap separates O
\\(2p\\) states from the empty upper Hubbard band (the minority \\(e\_g\\) states), as in the
classification of Zaanen, Sawatzky and Allen (1985). The moment rises steadily as the \\(d\\)
electrons localise and enters the experimental range at \\(U\_{\rm eff} \approx 4\\) eV.

The occupation matrix shows the localisation directly. Its ten eigenvalues on one Ni atom (five
per spin) are:

| \\(U\_{\rm eff}\\) (eV) | Majority \\(d\\) (5 orbitals) | Minority \\(t\_{2g}\\) (3) | Minority \\(e\_g\\) (2) |
|---|---|---|---|
| \\(0\\) | \\(0.92\\)–\\(0.93\\) | \\(0.92\\) | \\(0.28\\) |
| \\(5\\) | \\(0.95\\)–\\(0.98\\) | \\(0.95\\) | \\(0.15\\) |
| \\(8\\) | \\(0.96\\)–\\(0.99\\) | \\(0.96\\) | \\(0.11\\) |

\\(U\\) drives the filled orbitals towards \\(1\\) and the nominally empty minority \\(e\_g\\) orbitals towards
\\(0\\), but not all the way. The \\(e\_g\\) orbitals point at the oxygen neighbours and hybridise with O
\\(2p\\), so some of their weight appears in filled bonding states. Occupations of \\(0.1\\)–\\(0.2\\) for a
formally empty orbital are a sign of covalency, not of a failed calculation.

<figure>
<img src="images/nio_pdos.svg" alt="Projected density of states of antiferromagnetic NiO from PBE and PBE+U, showing Ni 3d majority and minority states and O 2p states" style="width:100%; max-width:680px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 7.3.** Projected density of states of one Ni atom (\\(3d\\), majority spin up, minority spin
down) and one O atom (\\(2p\\), dashed) in antiferromagnetic NiO, from PBE (top) and PBE+U with
\\(U\_{\rm eff} = 5\\) eV (bottom), with Gaussian broadening of \\(0.05\\) eV. Energies are relative to the
top of the valence band. In PBE the gap separates filled minority \\(t\_{2g}\\) from empty minority \\(e\_g\\)
states of Ni. With \\(U\\) the filled Ni \\(d\\) states move down, the top of the valence band acquires
strong O \\(2p\\) character, and the empty minority \\(e\_g\\) band, the upper Hubbard band, moves up to
\\(3\\)–\\(4\\) eV. Computed with VASP; inputs and plotting in
[`dftu_figures.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/dftu_figures.py).

</figcaption>
</figure>

<figure>
<img src="images/nio_u_scan.svg" alt="Band gap and Ni magnetic moment of antiferromagnetic NiO against U_eff from PBE+U calculations, compared with experiment" style="width:100%; max-width:680px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 7.4.** Gap *(a)* and Ni moment *(b)* of antiferromagnetic NiO against \\(U\_{\rm eff}\\), from
the PBE+U calculations in the table. The shaded bands are the experimental ranges: \\(3.4\\)–\\(4.6\\)
eV for the gap from photoemission and inverse photoemission, centred on the \\(4.3\\) eV of Sawatzky and
Allen, and \\(1.6\\)–\\(1.9\\,\mu\_B\\) for the moment. The VASP moment counts only the spin inside the Ni
sphere, so it is slightly smaller than the full moment that neutrons measure.

</figcaption>
</figure>

**What the example shows.** First, \\(U\\) cures the qualitative failure: it turns a small \\(d\\)–\\(d\\) gap
into a large charge-transfer gap, and it does so for any reasonable value. Second, the numbers
depend on \\(U\\), and different properties prefer different values. The moment is within the
experimental range for \\(U\_{\rm eff} \gtrsim 4\\) eV, while the gap is still improving at \\(8\\) eV; the
Materials Project value of \\(6.2\\) eV, fitted to formation enthalpies, gives about \\(3.3\\) eV. Third,
no value of \\(U\\) on Ni alone reaches the measured \\(4.3\\) eV here, because the edge of the gap is
O \\(2p\\), which the correction does not touch. This is one reason why corrections on the ligand
states, inter-site \\(V\\) and hybrid functionals are also used for such oxides. A DFT+U
result is therefore meaningful only together with its value of \\(U\\), its projectors, and a
check of how it changes with \\(U\\).


## Limitations and the Path to DFT+DMFT

DFT+U is a *static mean-field* treatment of the on-site interaction. It corrects the
self-interaction error of the chosen orbitals and mimics the derivative discontinuity, but it
cannot describe effects that depend on the *dynamics* of correlation:

- **Paramagnetic Mott insulators.** A static potential can only open a gap by distinguishing
  orbitals or sites, so DFT+U needs magnetic or orbital order. Above the Néel temperature NiO
  stays insulating with fluctuating local moments; DFT+U cannot describe that state.

- **Spectral weight transfer.** In a correlated metal near the Mott transition, the spectral
  function has Hubbard bands *and* a narrow quasiparticle peak at \\(\epsilon\_F\\). DFT+U gives
  single-particle bands, with all of each state's weight in one peak, so it cannot produce this
  three-peak structure. Photoemission of correlated metals such as SrVO\\(\_3\\) and of V\\(\_2\\)O\\(\_3\\) near
  its metal–insulator transition is out of reach.

- **Mass renormalisation.** In a correlated metal the quasiparticle weight \\(Z \lt 1\\) enhances the
  effective mass, \\(m^\*/m = 1/Z\\) for a local self-energy. DFT+U has \\(Z = 1\\) by construction, which
  is qualitatively wrong for heavy-fermion compounds and bad metals.

- **Dynamical screening.** The frequency dependence of \\(U(\omega)\\) given by cRPA is collapsed to
  its static value, which matters for satellites and high-energy photoemission features.

The next level is **DFT+DMFT** (dynamical mean-field theory; Kotliar et al., 2006). It maps the
correlated shell of each atom onto an Anderson impurity problem, solved without perturbation
theory and made self-consistent with the band structure. The result is a local but fully
frequency-dependent self-energy \\(\Sigma\_{mm\'}(\omega)\\). DFT+DMFT describes all four effects
above and is the standard tool for compounds such as V\\(\_2\\)O\\(\_3\\), SrVO\\(\_3\\), heavy fermions
(CeRu\\(\_2\\)Si\\(\_2\\), URu\\(\_2\\)Si\\(\_2\\)) and the iron pnictides. Its cost is much higher: an impurity solver
(continuous-time quantum Monte Carlo, exact diagonalisation or the numerical renormalisation
group) is called at every iteration, and the codes (for example TRIQS/DFTTools) are research
tools rather than black boxes.

| Method | Self-energy | Hubbard bands | Quasiparticle peak | Paramagnetic Mott insulator |
|---|---|---|---|---|
| GGA | None (static, semi-local potential) | No | No | No |
| Hybrid (HSE06) | Static, non-local | Gap only with order | No | No |
| DFT+U | Static, on-site | Gap only with order | No | No |
| GW | Non-local, weak-coupling \\(\Sigma(\omega)\\) | No | Weak renormalisation | No |
| DFT+DMFT | Local, dynamical \\(\Sigma(\omega)\\) | Yes | Yes | Yes |

**When to go beyond DFT+U.** DFT+U is appropriate when (a) the system is a magnetically or
orbitally ordered insulator, (b) you need ground-state properties (energies, structures,
moments) rather than spectra, and (c) the results are tested for their dependence on \\(U\\). Move
to DFT+DMFT when you need photoemission or optical spectra with satellites, when the system is
near a Mott transition, when it is a heavy fermion or bad metal, or when the paramagnetic phase
matters.


## Practical Recipe and Pitfalls

A practical DFT+U workflow:

1. **Identify the correlated shell.** The \\(3d\\) shell for \\(3d\\) transition metals, the \\(4f\\) or
   \\(5f\\) shell for lanthanides and actinides.

2. **Choose \\(U\_{\rm eff}\\).** For exploratory work, use literature values obtained with the same
   code and projectors. For quantitative work, compute \\(U\\) by linear response or cRPA, or scan
   it as in Figure 7.4, and report the value and the projector with the results.

3. **Choose the starting point.** The DFT+U energy has several local minima, corresponding to
   different orbital occupations and magnetic orders, and the default start may converge to a
   metastable one. Set the initial moments deliberately, try more than one, and compare total
   energies. Quantum ESPRESSO can prescribe the initial occupation-matrix eigenvalues with
   `starting_ns_eigenvalue`; in VASP this needs the occupation-matrix-control patch of Allen and
   Watson (2014), which is not part of the standard code.

4. **Check the converged occupations.** Print the occupation matrices and their eigenvalues. A
   Mott insulator has eigenvalues near \\(1\\) and near \\(0\\), where covalency can leave \\(0.1\\)–\\(0.2\\)
   (as in NiO). Values near \\(0.5\\) point to a metastable solution or to genuinely mixed valence.

5. **Compare energies only at the same \\(U\\).** DFT+U total energies with different \\(U\\), or with
   and without \\(U\\), belong to different functionals and cannot be compared directly. Reaction
   energies that mix compounds with and without \\(U\\), such as a metal and its oxide, need a
   correction scheme (Jain et al., 2011).

6. **Relax with DFT+U** if the structure is needed: the Hubbard term contributes to forces and
   stress.

**Common pitfalls:**
- Using one \\(U\\) for an element in different oxidation states or environments: linear-response
  values change with both.
- Transferring \\(U\\) between codes or projectors: a VASP PAW value is not the value for
  Quantum ESPRESSO's `ortho-atomic` projectors.
- Applying \\(U\\) where the shell is empty in the ground state (\\(d^0\\), such as Ti\\(^{4+}\\) in TiO\\(\_2\\)):
  it then mainly shifts the conduction band. That can be useful for defect states or polarons,
  but it is not a correction for correlation.

<details>
<summary><b>Code Notes: DFT+U in VASP and Quantum ESPRESSO</b></summary>

**VASP:**

| Tag | Meaning |
|---|---|
| `LDAU = .TRUE.` | switch DFT+U on |
| `LDAUTYPE` | \\(2\\): Dudarev (default); \\(1\\): Liechtenstein; \\(4\\): Liechtenstein without exchange splitting; \\(3\\): potential shift for linear-response \\(U\\) |
| `LDAUL` | angular momentum of the correlated shell, per species (\\(2\\) for \\(d\\), \\(3\\) for \\(f\\), \\(-1\\) for none) |
| `LDAUU`, `LDAUJ` | \\(U\\) and \\(J\\) per species (eV); with `LDAUTYPE = 2` only \\(U - J\\) matters |
| `LDAUPRINT` | \\(1\\) or \\(2\\) writes the occupation matrices to `OUTCAR` |
| `LMAXMIX` | \\(4\\) for \\(d\\), \\(6\\) for \\(f\\) elements, so that the mixer keeps the on-site occupations |

The NiO calculations above used `LDAU = .TRUE.`, `LDAUTYPE = 2`, `LDAUL = 2 -1`,
`LDAUU = U 0`, `LDAUJ = 0 0` and `LMAXMIX = 4`, with `MAGMOM = 2 -2 0 0` to start the AFM-II order.

**Quantum ESPRESSO** (version 7.1 and later): Hubbard parameters go in the `HUBBARD` card, which
replaces the old `lda_plus_u` and `Hubbard_U` variables of the `&SYSTEM` namelist. For example

```
HUBBARD (ortho-atomic)
U Ni-3d 6.0
```

The card also accepts `V` lines for DFT+U+V and `J0` or `J` lines; the projector is chosen in the
card's option (`ortho-atomic` is recommended). `starting_ns_eigenvalue(m, ispin, ityp)` in
`&SYSTEM` sets eigenvalues of the initial occupation matrix. Linear-response \\(U\\) and \\(V\\) are
computed by `hp.x`.

</details>

<details>
<summary><b>Further Reading</b></summary>

- **Original DFT+U:** V. I. Anisimov, J. Zaanen, and O. K. Andersen, *Band theory and Mott
  insulators: Hubbard U instead of Stoner I*, Phys. Rev. B **44**, 943 (1991).
- **Rotationally invariant form:** A. I. Liechtenstein, V. I. Anisimov, and J. Zaanen,
  Phys. Rev. B **52**, R5467 (1995).
- **Simplified form:** S. L. Dudarev, G. A. Botton, S. Y. Savrasov, C. J. Humphreys, and
  A. P. Sutton, Phys. Rev. B **57**, 1505 (1998).
- **Linear response:** M. Cococcioni and S. de Gironcoli, Phys. Rev. B **71**, 035105 (2005);
  I. Timrov, N. Marzari, and M. Cococcioni, Phys. Rev. B **98**, 085127 (2018).
- **Review:** B. Himmetoglu, A. Floris, S. de Gironcoli, and M. Cococcioni, *Hubbard-corrected
  DFT energy functionals: The LDA+U description of correlated systems*, Int. J. Quantum Chem.
  **114**, 14 (2014).
- **DFT+DMFT:** G. Kotliar et al., Rev. Mod. Phys. **78**, 865 (2006).
- **NiO gap:** G. A. Sawatzky and J. W. Allen, Phys. Rev. Lett. **53**, 2339 (1984).

</details>


## Outlook

DFT+U is the workhorse correction for strongly correlated electrons in plane-wave DFT. It costs
little more than GGA and corrects the worst failures, but it is a static correction tied to a
chosen set of orbitals and a parameter that must be justified. The systematic route to a full
description of correlation runs through DFT+DMFT and many-body Green's-function methods.

Part II turns from the *physics* of the functional to the *numerical methods* that solve the
Kohn–Sham equations, from the innermost loop outward: iterative diagonalisation of the Kohn–Sham
Hamiltonian (Chapter 8), Brillouin-zone integration and smearing (Chapter 9), and
self-consistent density mixing (Chapter 10). Chapters on forces, structural optimisation and
molecular dynamics are in preparation.
