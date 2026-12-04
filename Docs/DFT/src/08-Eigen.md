# Eigenvalue Solvers

Take a cell of \\(50\\) silicon atoms and a plane-wave cutoff of \\(500\\) eV, an ordinary calculation.
The Kohn–Sham Hamiltonian is then a matrix with about \\(25\\,000\\) rows and columns. Stored in full, it
needs \\(10\\) GB of memory, and diagonalising it takes some \\(10^{13}\\) operations, at every
\\(\mathbf{k}\\)-point and in every step of the self-consistency cycle. Yet a calculation needs only
the lowest \\(100\\) or so eigenvectors, fewer than one in two hundred, and while the potential is
still changing from step to step it does not even need those exactly. The \\(100\\) orbitals fit
in \\(40\\) MB. Every plane-wave code therefore never builds the matrix at all. It improves a set of
trial orbitals using only the action of \\(\hat h\_{\rm KS}\\) on a vector, which fast Fourier
transforms make cheap.

This chapter opens Part II, which follows one self-consistent calculation from the innermost
loop outward (Chapter 3, Section "The Self-Consistent Field (SCF) Cycle"). Here the effective
potential is fixed, and the task is to find the lowest \\(N\_{\rm bands}\\) eigenpairs at each
\\(\mathbf{k}\\)-point. Chapter 9 turns them into a density by integrating over the Brillouin
zone, and Chapter 10 mixes that density with the previous one until the two agree. We first see
why direct diagonalisation is out of reach and how \\(\hat h\_{\rm KS}|\phi\rangle\\) is computed,
then derive the three families of iterative solvers used in practice: block Davidson,
RMM-DIIS and conjugate-gradient minimisation. A plane-wave model of silicon, small enough to
diagonalise exactly, shows how they converge, and runs of VASP compare them in a real code. The
chapter ends with how the work is distributed over many processors.

## Why Not Diagonalise?

### The Size of the Problem

At fixed effective potential, each \\(\mathbf{k}\\)-point poses the eigenvalue problem

<div>
\begin{equation}
    \hat{h}_{\rm KS} |\phi_i\rangle = \epsilon_i |\phi_i\rangle,
    \qquad
    \hat{h}_{\rm KS} = -\frac{1}{2}\nabla^2 + V_{\rm eff}(\mathbf{r}),
    \label{eq:KS-eigen}
\end{equation}
</div>

for the lowest \\(N\_{\rm bands}\\) eigenpairs. (With non-local pseudopotentials or PAW,
\\(\hat h\_{\rm KS}\\) also contains a non-local part and the problem becomes
\\(\hat h|\phi\rangle = \epsilon \hat S|\phi\rangle\\) with an overlap operator \\(\hat S\\), Chapter 5.
The methods below carry over with \\(\hat S\\) in the inner products; we write them for
\\(\hat S = 1\\).) In a plane-wave basis \\(\hat h\_{\rm KS}\\) is a matrix whose dimension is the number of
plane waves inside the cutoff sphere \\(\tfrac12|\mathbf{k}+\mathbf{G}|^2 \le E\_{\rm cut}\\). Each
reciprocal-lattice vector occupies a volume \\((2\pi)^3/\Omega\\) of reciprocal space, so

<div>
\begin{equation}
    N_{\rm PW} \approx \frac{\Omega}{(2\pi)^3}\,\frac{4\pi}{3}\,k_c^3 = \frac{\Omega\, k_c^3}{6\pi^2},
    \qquad k_c = \sqrt{2E_{\rm cut}} .
    \label{eq:npw}
\end{equation}
</div>

For \\(E\_{\rm cut} = 500\\) eV, \\(k\_c = 11.5\\) Å\\(^{-1}\\) and there are \\(25\\) plane waves per Å\\(^3\\).
Fifty silicon atoms occupy \\(1000\\) Å\\(^3\\), so \\(N\_{\rm PW} \approx 25\\,000\\); \\(200\\) atoms give
\\(100\\,000\\). Since \\(N\_{\rm PW}\\) grows as \\(E\_{\rm cut}^{3/2}\\), doubling the cutoff nearly triples it.

A dense complex Hermitian matrix of dimension \\(25\\,000\\) occupies \\(25\\,000^2 \times 16\\) bytes
\\(= 10\\) GB, and full diagonalisation costs of order \\(N\_{\rm PW}^3 \approx 1.6 \times 10^{13}\\)
operations. This has to be repeated for every \\(\mathbf{k}\\)-point in every one of the
\\(20\\)–\\(50\\) self-consistency steps. The \\(50\\)-atom cell has \\(200\\) valence electrons and so
\\(100\\) occupied bands, 0.4% of the spectrum; stored as plane-wave coefficients, they need
\\(100 \times 25\\,000 \times 16\\) bytes \\(= 40\\) MB.

### Applying the Hamiltonian Without the Matrix

Iterative methods need \\(\hat h\_{\rm KS}\\) only through its action on a vector, and this action is
cheap because each term of \\(\hat h\_{\rm KS}\\) is diagonal in either reciprocal or real space. For
an orbital with coefficients \\(c\_{\mathbf{G}}\\):

1. The **kinetic energy** is diagonal in reciprocal space:
   \\((\hat T\phi)\_{\mathbf{G}} = \tfrac12|\mathbf{k}+\mathbf{G}|^2 c\_{\mathbf{G}}\\). Cost:
   \\(N\_{\rm PW}\\) operations.
2. The **local potential** is diagonal in real space. A fast Fourier transform takes
   \\(c\_{\mathbf{G}}\\) to \\(\phi(\mathbf{r})\\) on a grid, the product \\(V\_{\rm eff}(\mathbf{r})\phi(\mathbf{r})\\)
   is formed point by point, and a second FFT takes it back. Cost:
   \\(\mathcal{O}(N\_{\rm PW}\log N\_{\rm PW})\\), instead of \\(N\_{\rm PW}^2\\) for the convolution
   \\(\sum\_{\mathbf{G}\'} V(\mathbf{G}-\mathbf{G}\')\\,c\_{\mathbf{G}\'}\\).
3. The **non-local pseudopotential** is a sum of separable projectors,
   \\(\sum\_{ij} |\beta\_i\rangle D\_{ij}\langle\beta\_j|\\), applied with \\(\mathcal{O}(N\_{\rm PW} N\_{\rm proj})\\)
   operations in reciprocal space, or fewer with real-space projectors.

The FFT grid must hold the product of an orbital and the potential without aliasing, which is
why it extends to twice the cutoff wavevector of the orbitals. One application of
\\(\hat h\_{\rm KS}\\) to all bands costs \\(\mathcal{O}(N\_{\rm bands} N\_{\rm PW}\log N\_{\rm PW})\\). The
remaining work of an iterative solver lies in linear algebra among the bands, such as
orthogonalisation, which costs \\(\mathcal{O}(N\_{\rm bands}^2 N\_{\rm PW})\\) and dominates for large
cells.

### Approximate Eigenvectors Are Enough

There is a second reason to avoid exact diagonalisation. Until self-consistency is reached, the
potential \\(V\_{\rm eff}\\) is itself only an approximation, and it changes after every step of the
cycle. Exact eigenvectors of an approximate Hamiltonian are wasted work. An iterative solver
starts from the orbitals of the previous step, which are already close, and improves them by a
few iterations. Codes tighten the eigenvalue tolerance as the density converges: Quantum
ESPRESSO starts at \\(10^{-2}\\) Ry when starting from atomic orbitals and reduces it automatically
during the cycle, and VASP performs at most `NRMM` \\(= 4\\) improvement steps per band in each
self-consistency step.

### A Model to Test the Methods On

To see how the solvers behave we use a real plane-wave Hamiltonian that is small enough to
diagonalise exactly: the empirical pseudopotential of Cohen and Bergstresser (1966) for silicon.
Its local potential has only three Fourier components,

<div>
\begin{equation}
    V(\mathbf{G}) = V_S(|\mathbf{G}|^2)\cos(\mathbf{G}\cdot\boldsymbol{\tau}),
    \qquad V_S = -0.21,\ 0.04,\ 0.08\ \text{Ry for } |\mathbf{G}|^2 = 3,\ 8,\ 11\ (2\pi/a)^2,
    \label{eq:epm}
\end{equation}
</div>

with the two atoms of the primitive cell at \\(\pm\boldsymbol{\tau}\\), \\(\boldsymbol{\tau} = \tfrac{a}{8}(1,1,1)\\), and
\\(a = 5.43\\) Å. We put \\(64\\) atoms in a \\(2\times2\times2\\) supercell of the cubic cell and work at the
\\(\Gamma\\) point, so there are \\(128\\) occupied bands; at a cutoff of \\(7\\) Ry the basis has \\(2721\\) plane
waves. Exact diagonalisation gives a valence band width of \\(12.7\\) eV, close to the measured
\\(12.5\\) eV, and the eigenvalues serve as the reference for every method below. Each solver
computes \\(136\\) bands (\\(128\\) occupied plus \\(8\\) empty, as codes add a few) from random starting
vectors at fixed potential, and we count its work in applications of \\(\hat h\\) per band, the
quantity that dominates in a real code. The script is
[`eigensolver_demo.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/eigensolver_demo.py).

## Subspace Methods

### The Rayleigh–Ritz Step

All the methods in this chapter share one step. Given \\(m\\) orthonormal vectors
\\(|v\_1\rangle, \ldots, |v\_m\rangle\\) spanning a subspace \\(\mathcal{V}\\), the best approximations to
the eigenpairs that \\(\mathcal{V}\\) contains come from diagonalising the small projected matrix

<div>
\begin{equation}
    H^{\rm sub}_{ij} = \langle v_i | \hat{h}_{\rm KS} | v_j \rangle, \qquad
    \mathbf{H}^{\rm sub}\mathbf{c}_i = \theta_i\,\mathbf{c}_i, \qquad
    |\tilde\phi_i\rangle = \sum_j (\mathbf{c}_i)_j |v_j\rangle .
    \label{eq:rayleigh-ritz}
\end{equation}
</div>

The \\(\theta\_i\\) are the **Ritz values** and the \\(|\tilde\phi\_i\rangle\\) the **Ritz vectors**. Each
Ritz value is a Rayleigh quotient,
\\(\theta\_i = \langle\tilde\phi\_i|\hat h|\tilde\phi\_i\rangle\\), and by the min–max principle it is an
upper bound to the corresponding exact eigenvalue, \\(\theta\_i \ge \epsilon\_i\\). Enlarging the subspace
can only lower them. The quality of a Ritz pair is measured by its **residual**

<div>
\begin{equation}
    |r_i\rangle = (\hat{h}_{\rm KS} - \theta_i)|\tilde\phi_i\rangle ,
    \label{eq:residual}
\end{equation}
</div>

which vanishes only for an exact eigenpair. Two bounds connect the residual to the error. Some
exact eigenvalue lies within \\(\\|r\_i\\|\\) of \\(\theta\_i\\); and if the rest of the spectrum is at
least a distance \\(\delta\\) away, the error is quadratic in the residual (the Kato–Temple bound):

<div>
\begin{equation}
    |\theta_i - \epsilon_i| \le \|r_i\|, \qquad
    |\theta_i - \epsilon_i| \le \frac{\|r_i\|^2}{\delta} .
    \label{eq:residual-bounds}
\end{equation}
</div>

This is why eigenvalues, and with them the band energy, converge much faster than the orbitals
themselves. In the model, when the residual of the lowest band had fallen to \\(2.5\times10^{-3}\\) Ry, its
eigenvalue was already correct to \\(2\times10^{-6}\\) Ry, inside the bound
\\(\\|r\\|^2/\delta = 7\times10^{-5}\\) Ry and far inside \\(\\|r\\|\\).

Rayleigh–Ritz in a subspace of dimension \\(m\\) costs \\(m\\) applications of \\(\hat h\\),
\\(\mathcal{O}(m^2 N\_{\rm PW})\\) operations to form \\(\mathbf{H}^{\rm sub}\\), and \\(\mathcal{O}(m^3)\\) to diagonalise
it. The methods differ in how they build the subspace.

### The Davidson Algorithm

The **Davidson algorithm** (Davidson, 1975), adapted to plane waves by Wood and Zunger (1985), is
the default solver of both VASP (`ALGO = Normal`) and Quantum ESPRESSO
(`diagonalization = 'david'`). Starting from the orbitals of the previous step, or random vectors
at the very start, it repeats four steps (Figure 8.1):

1. **Rayleigh–Ritz** in the current subspace, equation \eqref{eq:rayleigh-ritz}, giving
   \\((\theta\_i, |\tilde\phi\_i\rangle)\\).
2. **Residuals** \\(|r\_i\rangle\\), equation \eqref{eq:residual}. Stop when all are small enough.
3. **Correction vectors** \\(|t\_i\rangle = \hat K\_i|r\_i\rangle\\), with a preconditioner
   \\(\hat K\_i\\) derived below.
4. **Expansion**: orthogonalise the \\(|t\_i\rangle\\) against the subspace and add them. When the
   subspace is full, **restart** from the current Ritz vectors.

<figure>
<img src="images/davidson_subspace.svg" alt="The block Davidson cycle: Rayleigh-Ritz in the subspace, residuals, preconditioned correction vectors, orthogonalisation and expansion, with a restart when the subspace is full" style="width:100%; max-width:680px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 8.1.** One block-Davidson cycle at fixed potential, with the cost of each step. Only
the \\(m \times m\\) projected matrix is ever diagonalised; \\(\hat h\\) enters through its action on
vectors. RMM-DIIS replaces steps 3 and 4 by a per-band update and does the Rayleigh–Ritz step once
per self-consistency step.

</figcaption>
</figure>

**Where the correction comes from.** We look for a correction \\(|\delta\rangle\\) such that
\\(|\tilde\phi\_i\rangle + |\delta\rangle\\) is an exact eigenvector. To first order, with the eigenvalue
approximated by \\(\theta\_i\\),

<div>
\begin{equation}
    (\hat h - \theta_i)\,|\delta\rangle \approx -|r_i\rangle .
    \label{eq:correction}
\end{equation}
</div>

Solving this exactly is no use: since \\((\hat h - \theta\_i)|\tilde\phi\_i\rangle = |r\_i\rangle\\), the
solution is \\(|\delta\rangle = -|\tilde\phi\_i\rangle\\), a vector already in the subspace. Davidson's
choice is to solve it *approximately*, replacing \\(\hat h\\) by its diagonal. In plane waves the
diagonal is dominated by the kinetic energy, so

<div>
\begin{equation}
    \boxed{\,t_i(\mathbf{G}) = K_i(\mathbf{G})\, r_i(\mathbf{G}), \qquad
    K_i(\mathbf{G}) \approx \frac{1}{\tfrac{1}{2}|\mathbf{k}+\mathbf{G}|^2 + \bar V - \theta_i}\,}
    \label{eq:preconditioner}
\end{equation}
</div>

with \\(\bar V\\) the average potential. (The overall sign does not matter, because only the
direction is added to the subspace.) The approximation succeeds precisely because it is not
exact. Jacobi–Davidson methods (Sleijpen and van der Vorst, 1996) solve
equation \eqref{eq:correction} in the space orthogonal to \\(|\tilde\phi\_i\rangle\\) instead, which
removes the paradox.

**Why the preconditioner is essential.** Suppose the error of a Ritz vector has a component
\\(e\_{\mathbf{G}}\\) at large \\(|\mathbf{G}|\\), where \\(\hat h\\) is almost diagonal. That component appears in
the residual multiplied by \\(\tfrac12|\mathbf{k}+\mathbf{G}|^2 - \theta\_i\\), which reaches \\(E\_{\rm cut}\\) at the
edge of the basis. An unpreconditioned residual is therefore dominated by the high-energy plane
waves, while the errors that matter, at low \\(|\mathbf{G}|\\), are hidden in it with weights of order the
band gap. The number of iterations then grows with the ratio of the two, and so with the cutoff.
Dividing by \\(\tfrac12|\mathbf{k}+\mathbf{G}|^2 - \theta\_i\\) restores the balance. Figure 8.2b shows the effect
in the model: without a preconditioner, block Davidson needed \\(66\\) applications
of \\(\hat h\\) per band at \\(7\\) Ry (\\(2721\\) plane waves) and \\(231\\) at \\(28\\) Ry (\\(21\\,631\\) plane waves); with
either preconditioner it needed between \\(21\\) and \\(24\\) at every cutoff.

**Regularisation.** The denominator in equation \eqref{eq:preconditioner} vanishes near
\\(\tfrac12|\mathbf{k}+\mathbf{G}|^2 = \theta\_i\\), so it is replaced by a smooth function that equals it when it is
large and stays positive when it is small. One choice, with \\(x\\) the denominator in Ry,

<div>
\begin{equation}
    d(x) = \tfrac12\left(1 + x + \sqrt{1 + (x-1)^2}\right),
    \label{eq:regularised}
\end{equation}
</div>

tends to \\(x\\) for \\(x \gg 1\\) and to \\(1\\) for \\(x \ll 1\\). The widely used **Teter–Payne–Allan**
preconditioner (1989), which VASP uses, has no eigenvalue in it at all:

<div>
\begin{equation}
    K(\mathbf{G}) = \frac{27 + 18x + 12x^2 + 8x^3}{27 + 18x + 12x^2 + 8x^3 + 16x^4},
    \qquad x = \frac{\tfrac12|\mathbf{k}+\mathbf{G}|^2}{1.5\,E_{\rm kin}} ,
    \label{eq:tpa}
\end{equation}
</div>

where \\(E\_{\rm kin}\\) is a kinetic-energy scale of the band. \\(K \to 1\\) for small \\(x\\), and
\\(K \to 1/(2x)\\), proportional to \\(1/|\mathbf{k}+\mathbf{G}|^2\\), for large \\(x\\): it is the kinetic
preconditioner with a smooth cap. The scale matters. VASP's documentation takes the kinetic energy
of the residual; in the model, taking that of the band kept the iteration count independent of
the cutoff, while taking that of the residual let it grow from \\(42\\) to \\(98\\) applications per band
between \\(7\\) and \\(28\\) Ry.

**Block Davidson.** All bands are treated together, or in blocks, so that \\(\hat h\\) is applied to many
vectors at once and the linear algebra runs as matrix–matrix products, which are several times
faster per operation than matrix–vector products. VASP works on blocks of \\(2\times\\)`NSIM` bands
(`NSIM` \\(= 4\\) by default), lets the subspace grow to at most four times the block (`NRMM` \\(= 4\\)
steps), and finishes with a Rayleigh–Ritz step over all bands. Quantum ESPRESSO lets the subspace
grow to `diago_david_ndim` times the number of bands (default \\(2\\); \\(4\\) is suggested when memory
allows).

**Convergence.** Davidson converges *linearly*: each iteration reduces the residual by roughly a
constant factor, set by how well \\(\hat K\\) approximates \\((\hat h - \theta)^{-1}\\) on the error. It does
not converge quadratically, which would square the residual at each iteration. In the model
with the TPA preconditioner, each iteration in the final stage reduced the largest residual by a
factor of about \\(0.4\\), the same from \\(10^{-3}\\) Ry down to \\(10^{-8}\\) Ry (Figure 8.2a). Inside a self-consistency cycle a few steps per band are enough,
because the potential changes anyway.

### RMM-DIIS

The **residual minimisation method with direct inversion in the iterative subspace**
(RMM-DIIS; Pulay, 1980; Wood and Zunger, 1985; Kresse and Furthmüller, 1996) works on one band
at a time and never orthogonalises inside its iterations. For a band \\(|\phi\rangle\\) it uses the
Rayleigh quotient \\(\epsilon\_{\rm app} = \langle\phi|\hat h|\phi\rangle / \langle\phi|\phi\rangle\\) and the
residual \\(|r\rangle = (\hat h - \epsilon\_{\rm app})|\phi\rangle\\), and proceeds as follows.

**First step.** A trial step along the preconditioned residual,

<div>
\begin{equation}
    |\phi^{(1)}\rangle = |\phi^{(0)}\rangle - \lambda\,\hat K|r^{(0)}\rangle ,
    \label{eq:rmm-first}
\end{equation}
</div>

with \\(\lambda > 0\\) chosen to minimise the Rayleigh quotient along that direction. The minus sign
matters: \\(\hat K\\) is positive, and \\(|r\rangle\\) is (half) the gradient of the Rayleigh quotient, so the
step must go against it. (VASP writes \\(+\lambda\\) and finds \\(\lambda < 0\\); in the model the optimal
\\(\lambda\\) was negative in that convention for every band.) The same \\(\lambda\\) is then kept for that band.

**DIIS steps.** After \\(n\\) steps the band has a history \\(|\phi^{(k)}\rangle\\) with residuals
\\(|r^{(k)}\rangle\\). Near an eigenpair the residual depends almost linearly on the orbital, so an
affine combination

<div>
\begin{equation}
    |\bar\phi\rangle = \sum_{k} c_k |\phi^{(k)}\rangle, \qquad
    |\bar r\rangle \approx \sum_{k} c_k |r^{(k)}\rangle, \qquad \sum_k c_k = 1,
    \label{eq:rmm-trial}
\end{equation}
</div>

has, to that order, the combined residual. The coefficients minimise
\\(\langle\bar r|\bar r\rangle = \sum\_{jk} c\_j^\* B\_{jk} c\_k\\), with \\(B\_{jk} = \langle r^{(j)}|r^{(k)}\rangle\\), under
the constraint. Setting the derivative of
\\(\sum\_{jk} c\_j^\* B\_{jk} c\_k - \mu\left(\sum\_k c\_k - 1\right)\\) to zero gives the bordered linear system

<div>
\begin{equation}
    \begin{pmatrix} \mathbf{B} & \mathbf{1} \\ \mathbf{1}^{T} & 0 \end{pmatrix}
    \begin{pmatrix} \mathbf{c} \\ -\mu/2 \end{pmatrix}
    = \begin{pmatrix} \mathbf{0} \\ 1 \end{pmatrix},
    \label{eq:diis-system}
\end{equation}
</div>

of dimension one more than the history. It is the same construction that Pulay mixing applies to
the density in Chapter 10. The next orbital is

<div>
\begin{equation}
    |\phi^{(n+1)}\rangle = |\bar\phi\rangle - \lambda\,\hat K|\bar r\rangle .
    \label{eq:rmm-update}
\end{equation}
</div>

VASP performs at most `NRMM` \\(= 4\\) such steps per band in each self-consistency step and then
orthonormalises all bands and does one Rayleigh–Ritz step (a "subspace rotation").

**Why it is faster.** Each band costs only its own applications of \\(\hat h\\) and \\(\mathcal{O}(N\_{\rm PW})\\)
work per DIIS step; the \\(\mathcal{O}(N\_{\rm bands}^2 N\_{\rm PW})\\) orthogonalisation and subspace rotation are
done once per self-consistency step instead of in every iteration. The bands are also independent,
which suits parallel computers. The VASP documentation puts RMM-DIIS at about \\(1.5\\)–\\(2\\) times
faster than blocked Davidson.

**Why it is less robust.** The residual norm is zero at *every* eigenvector, not only at the
lowest ones, so residual minimisation is attracted to whichever eigenvector is nearest. Nothing
in the per-band iteration keeps two bands apart; only the orthonormalisation does. In the model,
\\(12\\) bands iterated from random vectors *without* orthonormalisation all converged to the same
state, the lowest. With the orthonormalisation and Rayleigh–Ritz step after each sweep, all \\(128\\)
occupied states were found, even from random vectors, and even from a start in which the lowest
state was almost absent. In a real calculation the potential also changes between steps, and the
VASP documentation warns that RMM-DIIS "always converges toward the eigenstates which are closest
to the initial trial orbitals", so states can be missed if the start is poor. That is why VASP
begins with non-self-consistent steps at fixed potential (`NELMDL`, \\(-12\\) for a random start with
`ALGO = VeryFast`) or uses Davidson for the initial phase (`ALGO = Fast`). Quantum ESPRESSO
alternates RMM-DIIS with Davidson (`diagonalization = 'rmm-davidson'`) for the same reason.

### Conjugate Gradients and Direct Minimisation

Conjugate-gradient methods treat the eigenvalue problem as a minimisation. They come in two forms
that are easy to confuse.

**Band-by-band CG at fixed potential** (Teter, Payne and Allan, 1989; Payne et al., 1992). The
lowest eigenvector minimises the Rayleigh quotient, and the \\(i\\)-th minimises it among vectors
orthogonal to the first \\(i-1\\). Each band in turn is improved along a preconditioned gradient,
projected orthogonal to all other bands, and made conjugate to the previous direction
\\(|d\rangle\\). Because the orbital must stay normalised, the line search is a rotation on the unit
sphere, \\(|\phi(\alpha)\rangle = \cos\alpha\\,|\phi\rangle + \sin\alpha\\,|\hat d\rangle\\), with
\\(\langle\phi|\hat d\rangle = 0\\). The energy along it,

<div>
\begin{equation}
    \epsilon(\alpha) = a\cos^2\alpha + 2b\sin\alpha\cos\alpha + c\sin^2\alpha, \qquad
    a = \langle\phi|\hat h|\phi\rangle,\ b = \langle\phi|\hat h|\hat d\rangle,\ c = \langle\hat d|\hat h|\hat d\rangle,
    \label{eq:cg-line}
\end{equation}
</div>

is stationary where \\(\tan 2\alpha = 2b/(a - c)\\), so the exact minimum costs a single application
of \\(\hat h\\) to \\(|\hat d\rangle\\). This is Quantum ESPRESSO's `diagonalization = 'cg'`, which its
documentation calls much slower than Davidson but lighter on memory and a little more robust.

**Direct minimisation of the total energy.** Instead of solving the eigenvalue problem at fixed
potential and mixing densities (Chapter 10), one can minimise the Kohn–Sham energy directly as a
function of all orbitals,

<div>
\begin{equation}
    E[\{\phi_i\}] = \sum_i f_i \langle\phi_i|\hat{h}_{\rm KS}|\phi_i\rangle - E_{\rm H}[\rho] - \int V_{\rm xc}(\mathbf{r})\rho(\mathbf{r})\,d\mathbf{r} + E_{\rm xc}[\rho],
    \label{eq:CG-functional}
\end{equation}
</div>

under orthonormality, updating the potential from the orbitals at every step. (The two subtracted
terms remove the Hartree double counting and the exchange–correlation potential energy contained in
the band energy, as in Chapter 3.) Every step lowers the energy, there is no density mixing to
diverge, and no band can be lost. This is VASP's `ALGO = All` (synonym `Conjugate`), an all-band
conjugate-gradient method, and `ALGO = Damped`, which follows damped equations of motion for the
orbitals. Chapter 10 recommends them for magnetic systems, DFT+\\(U\\) and hybrid functionals, where
density mixing struggles.

### What the Model Shows

<figure>
<img src="images/eigensolver_convergence.svg" alt="Left: largest residual against applications of the Hamiltonian per band for Davidson with and without preconditioner, RMM-DIIS and band-by-band CG. Right: applications per band to converge against the number of plane waves for three preconditioners" style="width:100%; max-width:720px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 8.2.** Iterative solvers on the silicon model (\\(64\\) atoms, \\(136\\) bands, random start, fixed
potential). (a) Largest residual of the \\(128\\) occupied bands at \\(14\\) Ry. (b) Applications of
\\(\hat h\\) per band needed by block Davidson to reach a residual of \\(10^{-8}\\) Ry, against basis size
(cutoffs \\(7\\)–\\(28\\) Ry). Without a preconditioner the cost grows with the cutoff; with either
preconditioner it does not. TPA here uses the kinetic energy of the band. Computed with
[`eigensolver_demo.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/eigensolver_demo.py).

</figcaption>
</figure>

Figure 8.2a compares the four approaches at \\(14\\) Ry (\\(7689\\) plane waves), all from the same
random start and all converging to the same \\(128\\) eigenvalues. Counted in applications of
\\(\hat h\\) per band, preconditioned Davidson is the cheapest (\\(22\\)), followed by band-by-band CG
(\\(44\\)) and RMM-DIIS (\\(62\\)); Davidson without a preconditioner needs \\(123\\). The steps in the
RMM-DIIS curve are its sweeps, each ended by a Rayleigh–Ritz step.

By this count RMM-DIIS looks worst, yet in VASP it is the faster solver per step. The two facts
are consistent, because the count leaves out the linear algebra among the bands. Each Davidson
iteration orthogonalises the new vectors against a subspace of several times \\(N\_{\rm bands}\\) vectors
and diagonalises the projected matrix, at \\(\mathcal{O}(N\_{\rm bands}^2 N\_{\rm PW})\\) and
\\(\mathcal{O}(N\_{\rm bands}^3)\\) cost. RMM-DIIS does this once per sweep and works on each band alone in
between. In large cells this linear algebra outweighs the FFTs, and fewer of it per
application of \\(\hat h\\) matters more than the number of applications. The model does show what all
methods need: with a good preconditioner the cost per band hardly depends on the basis size, and
the solvers converge linearly, so the tolerance set inside the self-consistency cycle decides how
many iterations they make.

### The Methods in a Real Code

The model works at fixed potential. In a real calculation the solver is called inside the
self-consistency cycle, and its speed per step and its effect on the number of steps both count.
We ran VASP 5.4.4 with each of the four common settings of `ALGO` on two systems. **Si64** is a
\\(64\\)-atom cubic supercell of silicon (PBE, \\(400\\) eV, \\(\Gamma\\)-centred \\(2\times2\times2\\) mesh, \\(4\\)
irreducible \\(\mathbf{k}\\)-points, \\(162\\) bands). **Fe16** is a \\(16\\)-atom ferromagnetic bcc iron cell
(spin-polarised, \\(4\times4\times4\\) mesh, \\(10\\) irreducible \\(\mathbf{k}\\)-points, \\(100\\) bands). Both start from
random orbitals and converge the energy to \\(10^{-6}\\) eV, on \\(8\\) cores of one workstation.

| `ALGO` | Si64 steps | Si64 s/step | Si64 total (s) | Fe16 steps | Fe16 s/step | Fe16 total (s) |
|---|---|---|---|---|---|---|
| `Normal` (Davidson) | \\(14\\) | \\(17.1\\) | \\(269\\) | \\(17\\) | \\(3.24\\) | \\(63\\) |
| `Fast` (Davidson, then RMM-DIIS) | \\(14\\) | \\(13.3\\) | \\(214\\) | \\(17\\) | \\(2.83\\) | \\(56\\) |
| `VeryFast` (RMM-DIIS) | \\(21\\) | \\(12.4\\) | \\(300\\) | \\(24\\) | \\(2.31\\) | \\(63\\) |
| `All` (direct minimisation) | \\(15\\) | \\(11.3\\) | \\(219\\) | \\(26\\) | \\(2.89\\) | \\(84\\) |

All four give the same energy to \\(10^{-5}\\) eV, and for iron the same moment,
\\(2.24\\,\mu\_B\\) per atom. The steps include the non-self-consistent start (`NELMDL`): \\(5\\) steps,
or \\(12\\) for `VeryFast`. Three things stand out.

1. **RMM-DIIS is cheaper per step**, by a factor of \\(1.4\\) against Davidson in both systems, close
   to the \\(1.5\\)–\\(2\\) of the VASP documentation.
2. **Cheaper steps are not a faster calculation.** `VeryFast` needs the longer non-self-consistent
   start and more steps in total, and ends up no faster than `Normal`. `Fast`, which uses Davidson
   where the orbitals are poor and RMM-DIIS where they are good, was the fastest for both systems,
   by 20% and 11%.
3. **Direct minimisation depends on the system.** For the insulator `All` was as fast as `Fast`.
   For the metal it took the most steps and the longest time.

These are small cells, and the timings depend on the machine; the per-step advantage of RMM-DIIS
grows with the number of bands, because it avoids the \\(\mathcal{O}(N\_{\rm bands}^2 N\_{\rm PW})\\) work
inside its iterations. The ranking is the one to remember: `Normal` is the robust default,
`Fast` usually saves time once a system is known to behave, `VeryFast` is worth trying for large
cells with good starting orbitals, as in molecular dynamics, and `All` is the fallback when density
mixing fails.

## Parallelisation

The solver is where a plane-wave calculation spends most of its time, so its parallelisation
decides how far the calculation scales. Codes distribute the work on four levels, in roughly the
order in which they should be used as the number of processes grows.

**1. \\(\mathbf{k}\\)-points.** At fixed potential the \\(\mathbf{k}\\)-points are independent; they communicate
only when the density is summed. This is the most efficient level, but limited by the number of
irreducible \\(\mathbf{k}\\)-points and by memory, since each group holds the full set of plane waves. VASP:
`KPAR` groups (default \\(1\\)), which should divide the number of processes. Quantum ESPRESSO: pools,
`-nk` (`-npools`).

**2. Bands.** The bands of one \\(\mathbf{k}\\)-point are shared among band groups. Orthogonalisation and
Rayleigh–Ritz then need communication between the groups. In VASP the processes of each
\\(\mathbf{k}\\)-group form `NPAR` band groups of `NCORE` processes each, so
\\(\texttt{NPAR} \times \texttt{NCORE}\\) = processes / `KPAR`. One sets `NCORE`, not both. Quantum ESPRESSO
has band groups, `-nb` (`-nband`), which mainly pay off for hybrid functionals.

**3. Plane waves and FFTs.** The coefficients of one band, and its FFTs, are shared among several
processes. In VASP these are the `NCORE` processes of a band group (default \\(1\\)); the
documentation suggests a value between \\(2\\) and the number of cores per node, for example \\(4\\) for
about \\(100\\) atoms and \\(12\\)–\\(16\\) above \\(400\\), and a divisor of the cores per node. In Quantum
ESPRESSO, distributing plane waves and FFT grids within a pool is the default; task groups
(`-nt`) let groups of processes each transform several bands at once when the plane-wave
distribution alone stops scaling.

**4. Subspace diagonalisation.** The dense \\(N\_{\rm bands} \times N\_{\rm bands}\\) Rayleigh–Ritz matrix costs
\\(\mathcal{O}(N\_{\rm bands}^3)\\) and becomes a bottleneck beyond about a thousand bands. It is distributed
with ScaLAPACK or ELPA. VASP uses ScaLAPACK when it is compiled in (`LSCALAPACK`); Quantum ESPRESSO
uses a linear-algebra group of \\(n^2\\) processes on a square grid (`-nd`), by default the largest
square not exceeding the processes of a pool.

**An example.** A \\(200\\)-atom cell with \\(8\\) irreducible \\(\mathbf{k}\\)-points and \\(600\\) bands on
\\(256\\) cores: `KPAR = 8` gives \\(32\\) processes per \\(\mathbf{k}\\)-point; `NCORE = 4` gives
`NPAR` \\(= 8\\) band groups of \\(75\\) bands each, with each band's FFTs shared by \\(4\\) processes. In
Quantum ESPRESSO a similar layout is `mpirun -np 256 pw.x -nk 8 -nd 16`, with the
\\(4\times4\\) linear-algebra grid inside each pool of \\(32\\). The best values depend on the machine and
are found by short test runs.

### Computational Scaling

| Operation | Cost per iteration | Dominates for |
|---|---|---|
| \\(\hat h\_{\rm KS}\\) on all bands (FFTs) | \\(\mathcal{O}(N\_{\rm bands} N\_{\rm PW} \log N\_{\rm PW})\\) | small cells |
| Non-local projectors | \\(\mathcal{O}(N\_{\rm bands} N\_{\rm PW} N\_{\rm proj})\\) | medium cells, if done in reciprocal space |
| Orthogonalisation, forming \\(\mathbf{H}^{\rm sub}\\) | \\(\mathcal{O}(N\_{\rm bands}^2 N\_{\rm PW})\\) | large cells |
| Diagonalising \\(\mathbf{H}^{\rm sub}\\) | \\(\mathcal{O}(N\_{\rm bands}^3)\\) | very large cells (\\(\gtrsim 1000\\) bands) |

Since \\(N\_{\rm bands}\\), \\(N\_{\rm PW}\\) and \\(N\_{\rm proj}\\) all grow in proportion to the number of atoms
\\(N\\), the last three rows scale as \\(N^3\\). This cubic wall is the basic limit of conventional
Kohn–Sham DFT and the motivation for linear-scaling methods, which exploit the locality of the
density matrix in insulators and work with localised orbitals rather than plane waves (Goedecker,
1999).

<details>
<summary><b>Code Notes: VASP and Quantum ESPRESSO</b></summary>

**VASP** (defaults from the VASP wiki):

| Tag | Meaning | Default and advice |
|---|---|---|
| `ALGO` | electronic minimiser | `Normal` (blocked Davidson, default); `Fast` (Davidson first, then RMM-DIIS); `VeryFast` (RMM-DIIS; not for hybrids); `All` = `Conjugate` (all-band CG, direct minimisation, no density mixing); `Damped`; `Exact` (full diagonalisation) |
| `NBANDS` | bands per \\(\mathbf{k}\\)-point | about \\(N\_{\rm elec}/2 + N\_{\rm ions}/2\\) (at least \\(0.6\\,N\_{\rm elec}\\)), more if spin-polarised, doubled if non-collinear; rounded up for parallelisation |
| `NRMM` | Davidson or RMM-DIIS steps per band per SCF step | \\(4\\) |
| `NSIM` | bands treated together | \\(4\\) (blocked Davidson works on \\(2 \times\\) `NSIM`) |
| `NELMDL` | initial non-self-consistent steps | \\(-5\\); \\(-12\\) for a random start with RMM-DIIS; \\(0\\) when a `WAVECAR` is read. Negative: only in the first ionic step |
| `NELM`, `NELMIN` | maximum and minimum SCF steps | \\(60\\) and \\(2\\); `NELMIN` \\(4\\)–\\(8\\) in relaxations and MD |
| `KPAR` | \\(\mathbf{k}\\)-point groups | \\(1\\) |
| `NCORE` | processes per band (FFT sharing) | \\(1\\); \\(2\\) up to the cores per node on clusters |
| `NPAR` | band groups | legacy; set `NCORE` instead |

**Quantum ESPRESSO** (`pw.x` 7.5, `&ELECTRONS` unless noted):

| Variable | Meaning | Default and advice |
|---|---|---|
| `diagonalization` | solver | `'david'` (default); `'cg'` (band by band, slower, less memory); `'paro'`; `'rmm-davidson'`, `'rmm-paro'` (RMM-DIIS alternated with Davidson or ParO); `'ppcg'` (support ended in 2024) |
| `diago_david_ndim` | Davidson workspace, in units of the number of bands | \\(2\\); \\(4\\) if memory allows |
| `diago_thr_init` | initial eigenvalue threshold | \\(10^{-2}\\) Ry from atomic orbitals, \\(10^{-5}\\) from a density; reduced automatically during the SCF |
| `diago_full_acc` | converge empty states as tightly as occupied ones | `.false.` |
| `diago_rmm_ndim` | RMM-DIIS history | \\(4\\) |
| `nbnd` (`&SYSTEM`) | number of bands | insulators: valence bands; metals: 20% more (at least \\(4\\) more) |
| `electron_maxstep` | maximum SCF steps | \\(100\\) |

Command-line parallelisation: `-nk` (pools of \\(\mathbf{k}\\)-points), `-nb` (band groups), `-nt` (task
groups), `-nd` (linear-algebra group, a square number).

</details>

<details>
<summary><b>Further Reading</b></summary>

- **Davidson:** E. R. Davidson, J. Comput. Phys. **17**, 87 (1975). The original algorithm.
- **Plane waves:** D. M. Wood and A. Zunger, J. Phys. A **18**, 1343 (1985). Davidson and residual
  minimisation for large plane-wave Hamiltonians.
- **DIIS:** P. Pulay, Chem. Phys. Lett. **73**, 393 (1980).
- **VASP:** G. Kresse and J. Furthmüller, Phys. Rev. B **54**, 11169 (1996). Blocked Davidson,
  RMM-DIIS and density mixing as implemented in VASP; the best single reference for this chapter.
- **Preconditioning and CG:** M. P. Teter, M. C. Payne and D. C. Allan, Phys. Rev. B **40**,
  12255 (1989); M. C. Payne, M. P. Teter, D. C. Allan, T. A. Arias and J. D. Joannopoulos,
  Rev. Mod. Phys. **64**, 1045 (1992).
- **Jacobi–Davidson:** G. L. G. Sleijpen and H. A. van der Vorst, SIAM J. Matrix Anal. Appl.
  **17**, 401 (1996).
- **Numerical background:** Y. Saad, *Numerical Methods for Large Eigenvalue Problems*, 2nd ed.
  (SIAM, 2011); B. N. Parlett, *The Symmetric Eigenvalue Problem* (SIAM, 1998), for the residual
  bounds.
- **The model:** M. L. Cohen and T. K. Bergstresser, Phys. Rev. **141**, 789 (1966).
- **Linear scaling:** S. Goedecker, Rev. Mod. Phys. **71**, 1085 (1999).

</details>

---

## Outlook

The solvers of this chapter deliver, for any trial potential, the lowest eigenpairs
\\((\epsilon\_{i\mathbf{k}}, |\phi\_{i\mathbf{k}}\rangle)\\) at each \\(\mathbf{k}\\)-point without ever forming
the Hamiltonian matrix. To build a density from them, the occupations \\(f\_{i\mathbf{k}}\\) must be fixed
and the sum over the Brillouin zone carried out, which for metals requires smearing or
tetrahedra: the subject of **Chapter 9**. Chapters 8 and 9 together then define one evaluation of
the Kohn–Sham map \\(\rho\_{\rm in} \mapsto \rho\_{\rm out}\\), and **Chapter 10** shows how to iterate it
to self-consistency.
