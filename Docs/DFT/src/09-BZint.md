# Brillouin Zone Integration

An insulator such as silicon is usually converged with a \\(6\times6\times6\\) mesh of
\\(\mathbf{k}\\)-points. A metal is not, and the trouble is not just slowness. As the mesh is
refined the energy of a metal jumps up and down, and with sharp occupations the model metal of
Figure 9.2 still errs by up to \\(0.6\\) meV per cell at \\(20\\)–\\(30\\) points per direction. Forces
on atoms jump in the same way. Nothing in the Kohn–Sham equations has changed. What differs is
the occupation of the bands: in an insulator every band is full or empty, so the quantity summed
over \\(\mathbf{k}\\) is smooth, while a metal has a Fermi surface across which the occupation drops
from \\(1\\) to \\(0\\), and a sum over a finite mesh cannot place that step precisely.

This chapter treats the problem and its two cures: *smearing* the step over an energy width
\\(\sigma\\), and the *tetrahedron method*, which interpolates the bands between mesh points and
integrates the step exactly. Both work inside every SCF step. Chapter 8 supplied the band
energies \\(\epsilon\_{i\mathbf{k}}\\) and orbitals at each \\(\mathbf{k}\\)-point for a fixed potential;
the \\(\mathbf{k}\\)-mesh and the occupations chosen here turn them into the output density
\\(\rho\_{\rm out}(\mathbf{r})\\) and the total energy, and their smoothness decides how well the
self-consistency cycle of Chapter 10 behaves.


## Monkhorst–Pack \\(k\\)-Point Sampling

In a periodic solid, all physical observables require integration over the first Brillouin zone.
The electron density, total energy, and density of states are all BZ integrals of the form:

<div>
\begin{equation}
    \langle A \rangle = \frac{1}{\Omega_{\rm BZ}}\int_{\rm BZ} A(\mathbf{k})\,d\mathbf{k}
    = \frac{\Omega}{(2\pi)^3}\int_{\rm BZ} A(\mathbf{k})\,d\mathbf{k}
    \approx \sum_{\mathbf{k} \in \mathcal{S}} w_{\mathbf{k}}\,A(\mathbf{k}),
    \label{eq:BZ-integral}
\end{equation}
</div>

where \\(\Omega\\) is the volume of the unit cell, \\(\Omega\_{\rm BZ} = (2\pi)^3/\Omega\\) that of the
Brillouin zone, and the continuous average is replaced by a weighted sum over a discrete set
\\(\mathcal{S}\\) of \\(\mathbf{k}\\)-points with weights \\(w\_{\mathbf{k}}\\) summing to unity.
The central question is: how to choose \\(\mathcal{S}\\) so that the sum converges to the
integral as rapidly as possible?

### The Monkhorst–Pack Grid

The **Monkhorst–Pack (MP) scheme** (Monkhorst and Pack, 1976) places a uniform grid of
\\(N\_1 \times N\_2 \times N\_3\\) \\(\mathbf{k}\\)-points in the BZ, placed symmetrically about \\(\Gamma\\):

<div>
\begin{equation}
    \mathbf{k}_{n_1 n_2 n_3} = \sum_{i=1}^{3} \frac{2n_i - N_i - 1}{2N_i}\,\mathbf{b}_i,
    \qquad n_i = 1,\ldots,N_i,
    \label{eq:MP-grid}
\end{equation}
</div>

where \\(\mathbf{b}\_i\\) are the primitive reciprocal lattice vectors. For an odd \\(N\_i\\), the grid
includes \\(\Gamma\\); for even \\(N\_i\\), it is offset from \\(\Gamma\\) by half a grid spacing. A
**\\(\Gamma\\)-centred** grid, \\(\mathbf{k} = \sum\_i (n\_i/N\_i)\\,\mathbf{b}\_i\\), always contains
\\(\Gamma\\); for odd \\(N\_i\\) the two are identical. The total number of \\(\mathbf{k}\\)-points in the
full BZ is \\(N\_{\rm tot} = N\_1 N\_2 N\_3\\).

**Reducing by symmetry.** The crystal point group maps each \\(\mathbf{k}\\) to a set of
symmetry-equivalent points (its *orbit*). Only the **irreducible \\(\mathbf{k}\\)-points** — one
representative from each orbit — need to be computed explicitly; each carries the weight
\\(w\_{\mathbf{k}} = |\text{orbit}(\mathbf{k})|/N\_{\rm tot}\\). A cubic crystal has 48 point
operations, but points on mirror planes and rotation axes have fewer than 48 images, so the
saving is smaller than 48. For bcc Fe, a \\(12 \times 12 \times 12\\) mesh has \\(1728\\) points,
of which \\(72\\) are irreducible when the mesh is \\(\Gamma\\)-centred and \\(68\\) when it is the shifted MP
mesh: a saving of about 24.

The shift can also *break* symmetry. For fcc the offset of an even MP mesh along the
\\(\mathbf{b}\_i\\) is not invariant under all cubic operations: a shifted \\(12^3\\) mesh for fcc keeps
\\(182\\) irreducible points, against \\(72\\) for the \\(\Gamma\\)-centred one. (Such counts are easy to
reproduce: apply the 48 operations to every mesh point and count the distinct orbits.) The same problem is why \\(\Gamma\\)-centred meshes are
recommended for hexagonal lattices.

<figure>
<img src="images/mp_mesh.svg" alt="Monkhorst-Pack k-point mesh in the Brillouin zone and smearing of the Fermi level" style="max-width:700px; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 9.1.** *(a)* A 6×6 Monkhorst–Pack mesh in the square Brillouin zone of a square
lattice, with \\(\Gamma\\) at the centre. For even \\(N\\) the mesh avoids \\(\Gamma\\). The point group
(order 8) maps every point into the irreducible wedge \\(\Gamma XM\\) (shaded), which holds 6 of the
36 points. The number beside each is how many mesh points it represents: 4 on the diagonal
\\(\Gamma M\\), which is a mirror line, and 8 elsewhere. The weights are therefore \\(4/36\\) and
\\(8/36\\), and the saving is a factor of 6, less than the order of the group. *(b)* Occupation function \\(f(\epsilon)\\)
and density of states \\(D(\epsilon)\\) near the Fermi level for a metal. The step function
(grey dashed) requires infinite k-point density; Fermi–Dirac (terracotta) and
Methfessel–Paxton (plum) smearings regularise the integral at the cost of a finite broadening
\\(\sigma\\), which must be corrected or extrapolated to zero.

</figcaption>
</figure>

**Convergence rate.** For a smooth, periodic integrand (insulators, gapped systems), the
trapezoidal rule on a uniform grid converges **exponentially** with \\(N\\). For metals the
occupied region ends abruptly at the Fermi surface. Convergence then becomes irregular, with
errors that change sign from one mesh to the next and decrease only as a power of \\(N\\)
(Figure 9.2) — this is the problem that smearing and tetrahedron methods resolve.

### Convergence Testing

The \\(\mathbf{k}\\)-point convergence of a calculation must always be tested explicitly. The
standard protocol:

1. Fix all other parameters (\\(E\_{\rm cut}\\), \\(\sigma\\), geometry).
2. Compute the total energy for a sequence of meshes: \\(4^3, 6^3, 8^3, 10^3, 12^3, \ldots\\)
3. Plot the energy per atom vs. \\(1/N\_k\\) (or \\(1/N\_k^{1/3}\\)). For insulators, convergence
   is exponential and the curve drops quickly; for metals, it is a slower power law.
4. Declare convergence when the energy change between successive meshes is below your target
   threshold (typically \\(1\\)–\\(5\\) meV/atom for structural properties; \\(<1\\) meV/atom for
   energy differences and phase stability).

Typical starting meshes by system type are listed below. They are rules of thumb, to be
confirmed by the convergence test. The irreducible counts for the bulk rows are for
\\(\Gamma\\)-centred meshes in cubic (\\(O\_h\\)) crystals, computed as described above. The VASP wiki
gives a coarser guide: about \\(100\\) \\(\mathbf{k}\\)-points per atom in the full zone for insulators
and about \\(1000\\) for metals, for an error below \\(10\\) meV.

| System type | Typical mesh | Irreducible k-points |
|---|---|---|
| Insulator / semiconductor (fcc primitive cell, e.g. Si) | \\(6\times6\times6\\) | \\(16\\) |
| Simple metal (fcc primitive cell, e.g. Al, Cu) | \\(12\times12\times12\\) | \\(72\\) |
| Transition metal (bcc or fcc primitive cell) | \\(16\times16\times16\\) | \\(145\\) |
| Magnetic supercell (\\(\sim 50\\) atoms) | \\(4\times4\times4\\) | depends on symmetry |
| Surface slab | \\(12\times12\times1\\) | depends on symmetry |
| Molecule (large box) | \\(\Gamma\\)-only | \\(1\\) |

For supercells, the BZ folds. A \\(2\times2\times2\\) supercell has a Brillouin zone half as long in
each direction, so an \\(N\times N\times N\\) mesh in the supercell has the same k-point density as a
\\(2N\times2N\times2N\\) mesh in the primitive cell. Always compare meshes at the same
**k-point density** (points per unit length in reciprocal space), not the same grid indices.

<details>
<summary><b>Code Notes: k-point setup in VASP and Quantum ESPRESSO</b></summary>

**VASP** — the `KPOINTS` file controls the mesh. The most common format for an automatic MP grid:

```
Automatic
0
Monkhorst-Pack
 12 12 12
  0  0  0
```

In `Monkhorst-Pack` mode VASP generates equation \eqref{eq:MP-grid}: an even subdivision does
*not* contain \\(\Gamma\\). Replace `Monkhorst-Pack` by `Gamma` for a \\(\Gamma\\)-centred mesh. The last
line is an optional extra shift in units of the grid spacing (usually `0 0 0`). The VASP wiki
recommends \\(\Gamma\\)-centred meshes for hexagonal lattices, because the MP offset of an even
mesh breaks the threefold symmetry, and for the tetrahedron method. Alternatively, the
`KSPACING` tag in the `INCAR` sets the mesh from a target spacing, with no `KPOINTS` file.

**Quantum ESPRESSO** — set in the `K_POINTS` card of `pw.x`:

```
K_POINTS automatic
12 12 12  0 0 0
```

The three integers are \\(N\_1 N\_2 N\_3\\); the last three are offsets (0 = none, so the mesh
contains \\(\Gamma\\); 1 = offset by half a grid step, \\(1/(2N\_i)\\)). Note the opposite default to
VASP's `Monkhorst-Pack` mode. Use `K_POINTS gamma` for \\(\Gamma\\)-only calculations (molecules,
large supercells).

</details>


## Smearing and Partial Occupancies


### The Problem with Sharp Occupation

The KS total energy involves a sum over occupied states weighted by occupation numbers \\(f\_i\\).
For an insulator at zero temperature, every state below the gap has \\(f\_i = 1\\) and every state
above has \\(f\_i = 0\\). The Brillouin zone (BZ) integral of any smooth quantity — the band energy or the charge
density — converges exponentially with the density of the
\\(\mathbf{k}\\)-point mesh, because the integrand is an analytic function of \\(\mathbf{k}\\)
throughout the BZ. A \\(6 \times 6 \times 6\\) Monkhorst–Pack grid is often sufficient for a
well-converged insulator calculation.

For a metal, the situation is qualitatively different. The occupation function is a step
function at the Fermi energy:

<div>
\begin{equation}
    f_i(\mathbf{k}) = \theta(\epsilon_F - \epsilon_i(\mathbf{k})),
    \label{eq:step-occupation}
\end{equation}
</div>

which is discontinuous at the **Fermi surface** — the set of \\(\mathbf{k}\\)-points where
\\(\epsilon\_i(\mathbf{k}) = \epsilon\_F\\). A sum over a uniform mesh no longer converges
exponentially. The error depends on where the mesh points happen to fall relative to the Fermi
surface, so it changes erratically, and in sign, from one mesh to the next, decreasing only on
average. For the model band of Figure 9.2 (bandwidth \\(12\\) eV), sharp occupations still err by
\\(0.03\\)–\\(0.6\\) meV per cell at \\(N = 20\\)–\\(30\\), a mesh far denser than an insulator needs.
Real transition metals, with several bands crossing \\(\epsilon\_F\\), behave no better.

The origin is the sampling itself. States just above or just below \\(\epsilon\_F\\) contribute
all or nothing: a state that is occupied on one mesh may be replaced by an unoccupied one on a
slightly denser mesh, so the total energy jumps. The same jumps occur at fixed mesh when atoms
move and a band crosses \\(\epsilon\_F\\), which makes forces discontinuous and spoils SCF
convergence (Chapter 10).

All smearing methods address this by replacing the discontinuous step function with a smooth
approximation, effectively broadening the Fermi surface over an energy window of width \\(\sigma\\).
This converts the BZ integrand from a discontinuous to a smooth (or even analytic) function,
restoring rapid convergence with \\(\mathbf{k}\\)-point density — at the cost of introducing a
systematic error that must be controlled or corrected.

### Gaussian Smearing

The simplest approach replaces the step function with a smooth occupation based on the
complementary error function:

<div>
\begin{equation}
    \boxed{f_i = \frac{1}{2}\,\mathrm{erfc}\!\left(\frac{\epsilon_i - \epsilon_F}{\sigma}\right),}
    \label{eq:gaussian-occ}
\end{equation}
</div>

where \\(\sigma \gt 0\\) is the **smearing width** and \\(\mathrm{erfc}(x) = 1 - \mathrm{erf}(x) =
\frac{2}{\sqrt{\pi}}\int\_x^\infty e^{-t^2}\\,dt\\). This corresponds to convolving the step
function with a Gaussian of width \\(\sigma\\): states more than \\(\sim 2\sigma\\) below \\(\epsilon\_F\\)
have \\(f\_i \approx 1\\); states more than \\(\sim 2\sigma\\) above have \\(f\_i \approx 0\\); and states
within \\(\sim \sigma\\) of \\(\epsilon\_F\\) have fractional occupations.

The smearing introduces a systematic error in the total energy. For a system with a slowly
varying density of states near \\(\epsilon\_F\\), the error scales as:

<div>
\begin{equation}
    E[\sigma] - E_0 = \mathcal{O}(\sigma^2),
    \label{eq:gaussian-error}
\end{equation}
</div>

where \\(E\_0\\) is the true zero-temperature energy. To obtain \\(E\_0\\), one must either use a very
small \\(\sigma\\) (which reintroduces the convergence problem) or extrapolate.

**The free energy and the \\(\sigma \to 0\\) extrapolation.** Each smearing function defines a
*generalised entropy* \\(s(x)\\), chosen so that the free energy below is variational: it is stationary with
respect to the occupations (at fixed electron number) exactly at the smeared occupations. With
\\(x = (\epsilon\_i - \epsilon\_F)/\sigma\\) and \\(\tilde\delta(x) = -df/dx\\) the smeared
\\(\delta\\)-function, the condition follows in two lines. Regard each \\(s\_i\\) as a function of its
occupation \\(f\_i\\) and make \\(\sum\_i w\_i f\_i\epsilon\_i - \sigma\sum\_i w\_i s\_i - \epsilon\_F(\sum\_i w\_i f\_i - N)\\)
stationary in \\(f\_i\\) (the band energy changes by \\(\epsilon\_i\\) per unit of \\(f\_i\\), by Janak's theorem
for the full Kohn–Sham energy). This gives \\(\epsilon\_i - \epsilon\_F - \sigma\\,ds/df = 0\\), so
\\(ds/df = x\\). By the chain rule \\(ds/dx = (ds/df)(df/dx)\\), which gives
\\(ds/dx = -x\\,\tilde\delta(x)\\). With \\(s \to 0\\) far from the Fermi level,

<div>
\begin{equation}
    s(x) = \int_x^\infty t\,\tilde\delta(t)\,dt, \qquad
    S = \sum_{i,\mathbf{k}} w_\mathbf{k}\, s\!\left(\frac{\epsilon_{i\mathbf{k}} - \epsilon_F}{\sigma}\right),
    \label{eq:entropy}
\end{equation}
</div>

where \\(w\_\mathbf{k}\\) is the \\(\mathbf{k}\\)-point weight and \\(S\\) is dimensionless. For Gaussian
smearing \\(s(x) = e^{-x^2}/(2\sqrt{\pi})\\). It is **not** the Fermi–Dirac expression
\\(-[f\ln f + (1-f)\ln(1-f)]\\), which belongs to Fermi–Dirac occupations only. The corresponding
**free energy** is:

<div>
\begin{equation}
    F[\sigma] = E[\sigma] - \sigma\, S.
    \label{eq:free-energy}
\end{equation}
</div>

For a density of states that varies smoothly near \\(\epsilon\_F\\), the total energy and the free
energy bracket the true \\(E\_0\\):

<div>
\begin{equation}
    E[\sigma] = E_0 + a\sigma^2 + \mathcal{O}(\sigma^4), \qquad
    F[\sigma] = E_0 - a\sigma^2 + \mathcal{O}(\sigma^4),
    \label{eq:E-F-expansion}
\end{equation}
</div>

with the *same* coefficient \\(a\\) but opposite signs. For a constant density of states \\(D\\) the
calculation is short: \\(E - E\_0 = D\sigma^2\int x\\,[f(x) - \theta(-x)]\\,dx = D\sigma^2/4\\) and
\\(\sigma S = D\sigma^2\int s\\,dx = D\sigma^2/2\\), so \\(F - E\_0 = -D\sigma^2/4\\), giving \\(a = D(\epsilon\_F)/4\\).
Averaging eliminates the \\(\sigma^2\\) error:

<div>
\begin{equation}
    \boxed{E_0 \approx \frac{1}{2}\left(E[\sigma] + F[\sigma]\right) + \mathcal{O}(\sigma^4).}
    \label{eq:sigma-extrapolation}
\end{equation}
</div>

This is the **\\(\sigma \to 0\\) extrapolation**. A numerical check with the free-electron density of
states \\(D(\epsilon) = \sqrt{\epsilon}\\), filled to \\(\epsilon\_F = 1\\) (so \\(E\_0 = 2/5\\)), at
\\(\sigma = 0.08\\) gives errors of \\(+1.6\times10^{-3}\\) for \\(E\\), \\(-1.6\times10^{-3}\\) for \\(F\\) and
\\(-6\times10^{-7}\\) for their average; fitting several \\(\sigma\\) confirms the powers \\(\sigma^2\\),
\\(\sigma^2\\) and \\(\sigma^4\\).
Evaluating \\(S\\) with the Fermi–Dirac formula instead leaves an \\(\mathcal{O}(\sigma^2)\\) error in
the average (\\(-2.5\times10^{-3}\\) in the same test), a common mistake.

VASP prints this estimate as `energy(sigma->0)`, and it is the value to compare between
Gaussian-smeared calculations. The forces, however, are derivatives of \\(F\\), not of the
extrapolated energy; the VASP wiki notes this and advises converging forces and stresses with
respect to \\(\sigma\\) as well.

**Limitation:** the extrapolation assumes a smoothly varying density of states. For systems with
sharp features near \\(\epsilon\_F\\) (van Hove singularities, narrow \\(d\\)-bands), the quadratic
approximation breaks down and larger errors can persist even after extrapolation.

### Fermi–Dirac Smearing

A physically motivated alternative uses the Fermi–Dirac distribution directly:

<div>
\begin{equation}
    \boxed{f_i = \frac{1}{1 + \exp\!\left(\frac{\epsilon_i - \epsilon_F}{k_B T}\right)},}
    \label{eq:FD-occ}
\end{equation}
</div>

where \\(T\\) is interpreted as the electronic temperature and \\(\sigma = k\_BT\\) plays the same role
as the Gaussian smearing width. The advantage is physical transparency: Fermi–Dirac smearing
corresponds to the *exact* equilibrium occupation at temperature \\(T\\). The variational quantity
is the **Mermin free energy** (Mermin, 1965):

<div>
\begin{equation}
    F = E - TS,
    \label{eq:mermin}
\end{equation}
</div>

where \\(S/k\_B = -\sum w\_\mathbf{k}[f\ln f + (1-f)\ln(1-f)]\\) is the Fermi–Dirac entropy, the special
case of equation \eqref{eq:entropy} for these occupations. For genuine finite-temperature calculations — ab
initio molecular dynamics above \\(\sim 1000\\,\\)K, warm dense matter, or the electronic
contribution to free energies — Fermi–Dirac smearing is the physically correct choice.

For ground-state calculations at \\(T = 0\\), Fermi–Dirac smearing has a disadvantage: the
occupation function has exponential tails extending to \\(\pm\infty\\), meaning that states far
from \\(\epsilon\_F\\) acquire small but non-zero fractional occupations. This is physically correct
at finite \\(T\\) but gives a large \\(\mathcal{O}(\sigma^2)\\) error at \\(T = 0\\). The constant-DOS
calculation above gives \\(E - E\_0 = (\pi^2/6)\\,D\sigma^2\\), against \\(D\sigma^2/4\\) for Gaussian smearing:
about \\(6.6\\) times larger at the same \\(\sigma\\) (the free-electron test gives the same ratio). The
\\(\sigma \to 0\\) average of equation \eqref{eq:sigma-extrapolation} still cancels the \\(\sigma^2\\) term,
but Methfessel–Paxton smearing is more accurate for ground-state energy differences.

### Methfessel–Paxton Smearing

The Gaussian and Fermi–Dirac methods both introduce an \\(\mathcal{O}(\sigma^2)\\) error in the
total energy. **Methfessel–Paxton (MP) smearing** (Methfessel and Paxton, 1989) systematically
reduces this error by expanding the \\(\delta\\)-function approximation in a complete set of
Hermite polynomials, achieving \\(\mathcal{O}(\sigma^{2N+2})\\) accuracy at order \\(N\\).

The construction expands the \\(\delta\\)-function itself in Hermite functions. The Hermite
polynomials \\(H\_n(x)\\), weighted by the Gaussian \\(e^{-x^2}\\), form a complete orthogonal set on
\\((-\infty, \infty)\\), and only the even ones contribute for the even function \\(\delta(x)\\).
Truncating the expansion at order \\(N\\) gives the MP approximation to the \\(\delta\\)-function:

<div>
\begin{equation}
    \tilde{\delta}_N(x) = e^{-x^2} \sum_{n=0}^{N} A_n H_{2n}(x),
    \label{eq:MP-delta}
\end{equation}
</div>

where \\(x = (\epsilon\_i - \epsilon\_F)/\sigma\\) and the coefficients are
\\(A\_n = (-1)^n / (n!\\, 4^n\sqrt{\pi})\\). The corresponding occupation function is obtained by
integration:

<div>
\begin{equation}
    f_N(x) = \int_x^\infty \tilde{\delta}_N(t)\,dt.
    \label{eq:MP-occupation-general}
\end{equation}
</div>

**The \\(N = 0\\) case** recovers Gaussian smearing: \\(\tilde{\delta}\_0(x) = e^{-x^2}/\sqrt{\pi}\\),
\\(f\_0(x) = \frac{1}{2}\\,\mathrm{erfc}(x)\\), with error \\(\mathcal{O}(\sigma^2)\\).

**The \\(N = 1\\) case** is derived explicitly. The first Hermite polynomial correction adds
\\(A\_1 H\_2(x) = -\frac{1}{4\sqrt{\pi}}(4x^2 - 2)\\) to the \\(\delta\\)-function. Integrating gives:

<div>
\begin{equation}
    \boxed{f_1(x) = \frac{1}{2}\,\mathrm{erfc}(x) - \frac{1}{2\sqrt{\pi}}\,x\,e^{-x^2},
    \qquad x = \frac{\epsilon_i - \epsilon_F}{\sigma}.}
    \label{eq:MP-N1}
\end{equation}
</div>

Note that \\(f\_1(x)\\) is *not* monotonic and takes values outside \\([0,1]\\): \\(f\_1(-1) = 1.025\\) and
\\(f\_1(1) = -0.025\\), and the extremes are \\(1.036\\) and \\(-0.036\\). This is not a pathology for a
metal — the occupation numbers in MP smearing are *not* probabilities but mathematical weights
designed to minimise the BZ integration error. The Fermi level is still fixed so that the
total electron count \\(\sum\_i f\_i = N\\) is exact. In an insulator, however, these
unphysical occupations can give wrong results (the VASP wiki warns that phonon frequencies can
be off by more than 20%), so MP smearing is for metals only.

The generalised entropy of equation \eqref{eq:entropy} for order \\(N\\) is
\\(s\_N(x) = \tfrac{1}{2}A\_N H\_{2N}(x)\\,e^{-x^2}\\). The crucial property is that the energy error now
scales as \\(\mathcal{O}(\sigma^4)\\) rather than \\(\mathcal{O}(\sigma^2)\\). In the constant-DOS
calculation both \\(\int x\\,[f\_1 - \theta(-x)]\\,dx\\) and \\(\int s\_1\\,dx\\) vanish:

<div>
\begin{equation}
    E_{N=1}[\sigma] = E_0 + \mathcal{O}(\sigma^4).
    \label{eq:MP-N1-error}
\end{equation}
</div>

The same holds for the free energy \\(F\\), so for \\(N \geq 1\\) the raw \\(E\\), the free energy
\\(F\\) and their average all agree with \\(E\_0\\) to \\(\mathcal{O}(\sigma^4)\\). In the free-electron test at
\\(\sigma = 0.08\\) the errors are \\(1.0\times10^{-6}\\) (\\(E\\)) and \\(-3\times10^{-7}\\) (\\(F\\)), against
\\(1.6\times10^{-3}\\) for Gaussian smearing. No extrapolation is needed once the entropy term
\\(\sigma S\\) is small.

**The \\(N = 2\\) case** adds the next Hermite correction, and the error becomes
\\(\mathcal{O}(\sigma^6)\\) (confirmed by the same test). For most applications \\(N = 1\\) is sufficient.

**Why not \\(N \gt 2\\)?** Each order adds oscillations to \\(f\_N\\) and widens the range outside
\\([0,1]\\) (\\(N = 2\\) already reaches \\(1.052\\) and \\(-0.052\\)), so negative occupations become larger.
In practice \\(N = 1\\), occasionally \\(N = 2\\), is used.

### The Tetrahedron Method

All smearing methods introduce a fictitious broadening that must be controlled or corrected.
The **tetrahedron method** (Jepsen and Andersen, 1971; Blöchl, Jepsen, and Andersen, 1994)
takes a fundamentally different approach: it performs the BZ integral *exactly* for a piecewise
linear interpolation of the band energies \\(\epsilon\_i(\mathbf{k})\\), without introducing any
broadening parameter.

**Decomposition.** The BZ is partitioned into a regular \\(\mathbf{k}\\)-mesh. Each parallelepiped
of the mesh is subdivided into six tetrahedra of equal volume that share one of its main
diagonals (Blöchl et al. choose the shortest). Within each tetrahedron \\(T\\) with vertices \\(\mathbf{k}\_1,\ldots,\mathbf{k}\_4\\)
and band energies \\(\epsilon\_n = \epsilon\_i(\mathbf{k}\_n)\\) (sorted so \\(\epsilon\_1 \leq \epsilon\_2 \leq \epsilon\_3 \leq \epsilon\_4\\)), the band energy is **linearly interpolated**:

\\[
    \tilde\epsilon\_i(\mathbf{k}) = \sum\_{n=1}^{4} \alpha\_n(\mathbf{k})\\,\epsilon\_n,
    \qquad \mathbf{k} \in T,
\\]

where \\(\alpha\_n(\mathbf{k})\\) are the barycentric coordinates of \\(\mathbf{k}\\) in \\(T\\), with
\\(\sum\_n \alpha\_n = 1\\). The integration of the step function \\(\theta(\epsilon\_F - \tilde\epsilon)\\)
over the linear interpolant inside \\(T\\) is then a purely geometric problem: the level set
\\(\tilde\epsilon = \epsilon\_F\\) is a plane that cuts \\(T\\) into two polyhedra.

**Analytic weights.** Carrying out the integral analytically gives the **tetrahedron weights**
\\(w\_n(\epsilon\_F)\\), which depend on where \\(\epsilon\_F\\) sits relative to the four vertex
energies \\(\epsilon\_n\\). The filled fraction of the tetrahedron,
\\(\int\_T \theta(\epsilon\_F - \tilde\epsilon)\\,d\mathbf{k}/V\_T\\), is the building block (Blöchl et al., 1994). With
the shorthand \\(\epsilon\_{nm} = \epsilon\_n - \epsilon\_m\\):

| Regime | Occupied part of \\(T\\) | Filled fraction |
|---|---|---|
| \\(\epsilon\_F < \epsilon\_1\\) | none | \\(0\\) |
| \\(\epsilon\_1 \leq \epsilon\_F < \epsilon\_2\\) | small tetrahedron at vertex 1 | \\(\dfrac{(\epsilon\_F - \epsilon\_1)^3}{\epsilon\_{21}\epsilon\_{31}\epsilon\_{41}}\\) |
| \\(\epsilon\_2 \leq \epsilon\_F < \epsilon\_3\\) | wedge: the plane separates vertices 1, 2 from 3, 4 | \\(\dfrac{1}{\epsilon\_{31}\epsilon\_{41}}\left[\epsilon\_{21}^2 + 3\epsilon\_{21}x + 3x^2 - \dfrac{\epsilon\_{31}+\epsilon\_{42}}{\epsilon\_{32}\epsilon\_{42}}\\,x^3\right]\\), \\(x = \epsilon\_F - \epsilon\_2\\) |
| \\(\epsilon\_3 \leq \epsilon\_F < \epsilon\_4\\) | all but a small tetrahedron at vertex 4 | \\(1 - \dfrac{(\epsilon\_4 - \epsilon\_F)^3}{\epsilon\_{41}\epsilon\_{42}\epsilon\_{43}}\\) |
| \\(\epsilon\_F \geq \epsilon\_4\\) | all | \\(1\\) |

To integrate any quantity \\(A\_{i}(\mathbf{k})\\) over the occupied states, \\(A\\) is interpolated
linearly as well, \\(\tilde A = \sum\_n \alpha\_n A\_n\\). The integral over \\(T\\) then becomes
\\(\sum\_n w\_n A\_n\\), with the **integration weights**

<div>
\begin{equation}
    w_n = \frac{1}{\Omega_{\rm BZ}}\int_T \alpha_n(\mathbf{k})\,\theta\big(\epsilon_F - \tilde\epsilon(\mathbf{k})\big)\,d\mathbf{k},
    \label{eq:tet-weights}
\end{equation}
</div>

where \\(\Omega\_{\rm BZ}\\) is the volume of the Brillouin zone, as in equation \eqref{eq:BZ-integral}. The weights are closed-form piecewise
polynomials in \\(\epsilon\_F\\), listed in the appendix of Blöchl, Jepsen and Andersen (1994); their
sum over \\(n\\) is the filled fraction in the table, times \\(V\_T/\Omega\_{\rm BZ}\\). (They are *not* the
derivatives \\(\partial[\text{filled fraction}]/\partial\epsilon\_n\\), which are negative.) The total electron count is
\\(N\_{\rm el} = \sum\_{i,T}\sum\_n w\_n^{i,T}(\epsilon\_F)\\), and \\(\epsilon\_F\\) is found from
\\(N\_{\rm el}(\epsilon\_F) = N\\) by bisection. The integration is **exact** for bands and integrands
that are linear inside each tetrahedron.

**The Blöchl correction.** The linear interpolant misses the curvature of \\(\epsilon\_i(\mathbf{k})\\)
within each tetrahedron. The dominant correction is the second-derivative contribution that
arises from the Taylor expansion of the true band energy around the tetrahedron centroid.
Blöchl, Jepsen, and Andersen (1994) showed that adding the correction

\\[
    \Delta w\_n = \frac{1}{40}\sum\_T D\_T(\epsilon\_F)\\!\sum\_{m=1}^4 (\epsilon\_m - \epsilon\_n),
\\]

where the sum runs over the tetrahedra \\(T\\) that share vertex \\(n\\) and \\(D\_T(\epsilon\_F)\\) is the
density of states from tetrahedron \\(T\\) at \\(\epsilon\_F\\), removes most of this error. The
corrections sum to zero over the four vertices, so the electron count is unchanged, and they
cost almost nothing, because \\(D\_T(\epsilon\_F)\\) is already known.

How much it helps is shown in Figure 9.2. The linear method has a *systematic* error that falls
as \\(N^{-2}\\) with the number \\(N\\) of points per direction, that is as \\(N\_k^{-2/3}\\) in the total
number of points (fitted slope \\(-1.99\\)). It is the largest error in the figure, because a
linear interpolant always misses the band curvature in the same direction. The Blöchl
correction removes this term. What remains is irregular, like that of the other methods, and
between \\(30\\) and \\(10^4\\) times smaller than the linear result for \\(N \\ge 12\\), but it does not follow a clean higher power
of \\(N\\). In VASP the corrected method is `ISMEAR = -5` (the linear method is `-4`). In Quantum
ESPRESSO, Blöchl's method is `occupations = 'tetrahedra'`. The *optimised* tetrahedron method of
Kawamura et al. (2014), `'tetrahedra_opt'`, is a different correction, which QE recommends
over the linear method and which also works for phonon calculations.

<figure>
<img src="images/bz_convergence.svg" alt="Error in the band energy against k-points per direction for sharp occupations, linear and Bloechl tetrahedra, Gaussian and Methfessel-Paxton smearing, for a 3D tight-binding band" style="width:100%; max-width:640px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 9.2.** Error in the band energy of one simple-cubic tight-binding band
(\\(t = 1\\) eV, bandwidth \\(12\\) eV, 30% filled) on \\(\Gamma\\)-centred \\(N\times N\times N\\) meshes. The
linear tetrahedron method converges smoothly as \\(N^{-2}\\). Sharp occupations and Blöchl-corrected
tetrahedra converge irregularly, with the error changing sign from mesh to mesh. With
\\(\sigma = 0.4\\) eV, the smeared energies converge within \\(N \approx 16\\)–\\(24\\), each to its own
\\(\sigma\\)-dependent error: \\(5.7\\) meV for the raw Gaussian \\(E\\), \\(0.07\\) meV for Methfessel–Paxton
\\(N = 1\\), and \\(0.01\\) meV for the Gaussian \\((E+F)/2\\). The reference energy is reliable to about
\\(10^{-7}\\) eV. Computed with [`bz_convergence.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/bz_convergence.py).

</figcaption>
</figure>

**Advantages:** No smearing parameter to choose or converge, and no entropy correction. Exact
for bands and integrands that are linear within each tetrahedron, and with the Blöchl
correction the most accurate total energies of the methods in Figure 9.2 at a given mesh.

**Limitations:** The method needs a complete regular mesh from which tetrahedra can be built:
VASP asks for a \\(\Gamma\\)-centred mesh and at least four \\(\mathbf{k}\\)-points. Symmetry is still used:
only irreducible \\(\mathbf{k}\\)-points are computed and the tetrahedra are reduced by symmetry, as
part of Blöchl's scheme. More importantly, the Blöchl-corrected energy is **not variational with
respect to the occupations**, so the Hellmann–Feynman forces and the stress are not the
derivatives of the energy that is computed. The VASP wiki puts the resulting errors in metals
at up to 5–10%. In insulators all occupations are \\(0\\) or \\(1\\) and the forces are correct, as
long as the gap stays open. For geometry optimisation and molecular dynamics of metals, MP
smearing (\\(N = 1\\)) is therefore preferred.

The tetrahedron method is, however, the optimal choice for:
fixed-geometry total energy calculations, density of states (DOS) and projected DOS, optical
properties and spectral functions, and any post-processing quantity requiring accurate spectral
weight near the Fermi level.

### Practical Guidance

The choice of smearing method and width depends on both the system type and the type of
calculation. The first five rows follow the VASP wiki's recommendations; the last two are common
practice.

| Calculation type | System | Recommended method | \\(\sigma\\) |
|---|---|---|---|
| Geometry optimisation | Metal | MP \\(N=1\\) | \\(\sim 0.2\\) eV (VASP default), \\(\sigma S \lt 1\\) meV/atom |
| Geometry optimisation | Insulator | Gaussian | \\(0.03\\)–\\(0.1\\) eV |
| Accurate single-point energy | Metal | Tetrahedron (Blöchl) | — |
| Single-point energy | Insulator | Tetrahedron (Blöchl) or Gaussian | — or \\(0.03\\)–\\(0.1\\) eV |
| DOS / optical properties | Any | Tetrahedron (Blöchl) | — |
| AIMD at high electronic temperature | Metal | Fermi–Dirac | \\(k\_BT\\) |
| Phonons (DFPT) | Metal | MP \\(N=1\\) or cold smearing | \\(0.1\\)–\\(0.3\\) eV |

**Choosing \\(\sigma\\):** The smearing width must be large enough to smooth the Fermi surface
sufficiently for the given \\(\mathbf{k}\\)-mesh, but small enough that the smearing error is
acceptable. A useful diagnostic: if the entropy term \\(\sigma S\\) exceeds \\(\sim 1\\,\\)meV/atom, the
smearing is too large and either \\(\sigma\\) should be reduced or the \\(\mathbf{k}\\)-mesh should be
made denser.

**The interdependence of \\(\sigma\\) and \\(\mathbf{k}\\)-mesh:** These two parameters are not
independent. A denser \\(\mathbf{k}\\)-mesh resolves the Fermi surface better, allowing a smaller
\\(\sigma\\); conversely, a larger \\(\sigma\\) compensates for a coarser mesh. Smearing works once
\\(\sigma\\) is comparable to the change in band energy between neighbouring \\(\mathbf{k}\\)-points at
the Fermi surface, roughly \\(\hbar v\_F\\,\Delta k\\), and \\(\Delta k \propto 1/N\\). So
\\(\sigma \times N = \sigma \times N\_k^{1/3}\\) stays roughly constant for a given accuracy. In Figure 9.2,
\\(\sigma = 0.4\\) eV reaches its limiting error near \\(N = 16\\)–\\(24\\); with \\(\sigma = 0.2\\) eV the same model
needs \\(N \\approx 48\\)–\\(64\\), a mesh more than twice as dense. In practice one converges both together: fix \\(\sigma\\), increase the
\\(\mathbf{k}\\)-mesh until the energy is stable, then reduce \\(\sigma\\) and repeat.

**Marzari–Vanderbilt cold smearing** (Marzari et al., 1999) uses an asymmetric smeared
\\(\delta\\)-function, \\(\tilde\delta(x) = \pi^{-1/2}\\,e^{-(x + 1/\sqrt2)^2}\\,(2 + \sqrt2\\,x)\\). Its occupations are
never negative (they can exceed 1, up to \\(1.083\\)), which avoids the negative occupations of MP
smearing. Like MP it cancels the \\(\sigma^2\\) error; the remaining error is \\(\mathcal{O}(\sigma^3)\\), against
\\(\mathcal{O}(\sigma^4)\\) for MP \\(N = 1\\) (both confirmed by the free-electron test). It is available
in Quantum ESPRESSO (`smearing = 'cold'`) but is not among VASP's `ISMEAR` options.

<details>
<summary><b>Code Notes: VASP and Quantum ESPRESSO Parameters</b></summary>

**VASP:**

| Parameter | Controls | Values |
|---|---|---|
| `ISMEAR` | Occupation method | \\(1\\) (default): MP \\(N=1\\); \\(N \gt 0\\): MP of order \\(N\\); \\(0\\): Gaussian; \\(-1\\): Fermi–Dirac; \\(-4\\): linear tetrahedron; \\(-5\\): tetrahedron with Blöchl corrections; \\(-14\\), \\(-15\\): the same two with Fermi–Dirac smearing added |
| `SIGMA` | Smearing width \\(\sigma\\) (eV) | Default \\(0.2\\); \\(0.03\\)–\\(0.1\\) with Gaussian for insulators |

The OUTCAR gives the free energy `TOTEN` (\\(F\\)), the entropy term `EENTRO` (\\(-\sigma S\\)) and
`energy(sigma->0)`. With Gaussian smearing the last is the extrapolation of equation
\eqref{eq:sigma-extrapolation}; with MP \\(N \ge 1\\) all three agree closely once `EENTRO` is below
about \\(1\\) meV/atom, the criterion the wiki gives for choosing `SIGMA`. Forces are consistent with
\\(F\\), which for MP smearing nearly coincides with `energy(sigma->0)`.

The tetrahedron methods (`ISMEAR = -4`, `-5`) need a \\(\Gamma\\)-centred mesh and at least four
\\(\mathbf{k}\\)-points. They are not variational with respect to the occupations, so in metals forces
and stresses can be wrong by up to 5–10%; use them for DOS and accurate single-point energies,
not for relaxations of metals.

**Quantum ESPRESSO** (`&SYSTEM` namelist; defaults as of version 7.5):

| Parameter | Controls | Values |
|---|---|---|
| `occupations` | Occupation scheme | `'smearing'`; `'tetrahedra'` (Blöchl); `'tetrahedra_lin'` (linear, reference only); `'tetrahedra_opt'` (Kawamura's optimised method); `'fixed'` (insulators) |
| `smearing` | Smearing function | `'gaussian'` (default), `'methfessel-paxton'` (first order only), `'marzari-vanderbilt'` or `'cold'`, `'fermi-dirac'` |
| `degauss` | Smearing width \\(\sigma\\) (Ry) | Default \\(0\\); typical \\(0.005\\)–\\(0.02\\) Ry (\\(0.07\\)–\\(0.27\\) eV) |

Note that QE uses Rydberg units for `degauss` (\\(1\\,\\)Ry \\(= 13.606\\,\\)eV), while VASP uses eV for
`SIGMA`. A common source of error is confusing the two: `degauss = 0.02` Ry \\(\approx 0.27\\,\\)eV,
which is a reasonable smearing for metals; `SIGMA = 0.02` eV is extremely small and may cause
convergence problems on a coarse \\(\mathbf{k}\\)-mesh. QE's documentation describes Blöchl's
method as well suited to the DOS but, being non-variational, less so for forces, optimisation and
dynamics.

</details>

<details>
<summary><b>Further Reading</b></summary>

- **Methfessel–Paxton smearing:** M. Methfessel and A. T. Paxton, *High-precision sampling for
  Brillouin-zone integration in metals*, Phys. Rev. B **40**, 3616 (1989). The original paper
  deriving the Hermite polynomial expansion and the error scaling \\(\mathcal{O}(\sigma^{2N+2})\\).

- **Tetrahedron method with Blöchl correction:** P. E. Blöchl, O. Jepsen, and O. K. Andersen,
  *Improved tetrahedron method for Brillouin-zone integrations*, Phys. Rev. B **49**, 16223
  (1994). Introduces the correction for band curvature, the symmetry-reduced tetrahedra and
  the integration weights used in VASP.

- **Optimised tetrahedron method:** M. Kawamura, Y. Gohda, and S. Tsuneyuki, *Improved
  tetrahedron method for the Brillouin-zone integration applicable to response functions*,
  Phys. Rev. B **89**, 094515 (2014). The `'tetrahedra_opt'` option of Quantum ESPRESSO.

- **Monkhorst–Pack meshes:** H. J. Monkhorst and J. D. Pack, *Special points for Brillouin-zone
  integrations*, Phys. Rev. B **13**, 5188 (1976).

- **Original tetrahedron method:** O. Jepsen and O. K. Andersen, *The electronic structure of
  h.c.p. ytterbium*, Solid State Commun. **9**, 1763 (1971).

- **Marzari–Vanderbilt cold smearing:** N. Marzari, D. Vanderbilt, A. De Vita, and M. C. Payne,
  *Thermal contraction and disordering of the Al(110) surface*, Phys. Rev. Lett. **82**, 3296
  (1999). Introduces the cold smearing function with improved convergence properties for metals.

- **Mermin finite-temperature DFT:** N. D. Mermin, *Thermal properties of the inhomogeneous
  electron gas*, Phys. Rev. **137**, A1441 (1965). The formal foundation for Fermi–Dirac
  smearing as a finite-temperature variational principle.

- **Practical guidance:** the VASP wiki pages *Smearing technique* and *Number of k points and
  method for smearing* give the recommendations summarised in this chapter.

</details>

---

## Outlook

Combining the inner iterative eigensolver (Chapter 8) with Monkhorst–Pack \\(\mathbf{k}\\)-point
sampling and Fermi-surface smearing (this chapter) completes one full evaluation of the Kohn–Sham
map \\(\rho\_{\rm in} \mapsto \rho\_{\rm out} = F[\rho\_{\rm in}]\\) (here \\(F\\) denotes the map, not the
free energy), with smoothly varying occupations and a variational free energy \\(E - \sigma S\\).

With the map well defined at fixed nuclear coordinates, the remaining computational
task is to drive the non-linear fixed-point equation \\(F[\rho^\*] = \rho^\*\\) to convergence
without triggering long-wavelength charge-sloshing instabilities in metals. **Chapter 10** develops
the density-mixing machinery—linear mixing, Kerker preconditioning, Pulay/DIIS, and Broyden
updates—along with a unified SCF diagnostic toolkit and worked example tying together Chapters 8–10.
