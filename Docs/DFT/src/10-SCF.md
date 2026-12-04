# SCF Convergence and Density Mixing

Chapters 8 and 9 assembled the internal Kohn–Sham machinery within a single iteration:
iterative subspace diagonalisation (Chapter 8) produces the eigenpairs at each
\\(\mathbf{k}\\)-point for a fixed effective potential, and Brillouin zone integration and
smearing (Chapter 9) assign occupations across the Fermi surface to form the output density
\\(\rho\_{\rm out}(\mathbf{r})\\). Together, they define one complete pass of the Kohn–Sham map
\\(\rho\_{\rm in} \mapsto \rho\_{\rm out} = \mathcal{M}[\rho\_{\rm in}]\\) introduced in Chapter 3
(Section 3.4). This chapter addresses the **middle loop** that wraps around both steps: the
**density update** — how the output density from one KS cycle is combined with the input
density to produce the next iterate, and under what conditions this non-linear fixed-point
iteration converges.

Consider a concrete example: a spin-polarised calculation on a \\(4 \times 4 \times 4\\) supercell
of conventional bcc Fe cells (\\(128\\) atoms, edge \\(11.5\\) Å). The estimate in the worked example
at the end of this chapter shows that the longest-wavelength density error in this cell comes
back from one Kohn–Sham cycle about \\(50\\) times larger and with the opposite sign. Feeding the
output density straight back in therefore diverges, whatever the patience of the user. Kerker
preconditioning removes this amplification and Pulay mixing then accelerates what is left; with
both, such calculations usually converge in a few tens of iterations. The difference is
qualitative, from divergence to convergence, and it comes from the dielectric response of the
electron gas.

We begin by recasting the SCF cycle as a fixed-point problem and deriving the convergence
condition from the Jacobian of the KS map. The charge-sloshing instability in metals emerges
naturally from the Lindhard dielectric function. With the problem precisely formulated, we
derive the main mixing schemes — linear, Kerker-preconditioned, Pulay/DIIS, and Broyden — as
progressively more sophisticated strategies for reaching the fixed point. The chapter concludes
with the unified electronic SCF **convergence diagnostics toolkit** and a **worked example on
ferromagnetic bcc Fe** that ties together all of Chapters 8–10.


## The Self-Consistency Problem Revisited

### The Fixed-Point Formulation

The SCF cycle of Chapter 3 (Section 3.4) consists of three computational steps: constructing
\\(V\_{\rm eff}[\rho]\\) in the Kohn–Sham equations, diagonalising
\\(\hat{h}\_{\rm KS}\\), and assembling
\\(\rho\_{\rm out} = \sum\_i f\_i |\phi\_i|^2\\). We now recast this cycle as a **fixed-point
problem** whose convergence properties can be analysed rigorously. Define the map \\(\mathcal{M}\\) that takes
an input density \\(\rho\_{\rm in}\\) and returns the output density obtained by one full KS cycle:

<div>
\begin{equation}
    \rho_{\rm in} \;\xrightarrow{V_{\rm eff}[\rho_{\rm in}]}\;
    \hat{h}_{\rm KS} \;\xrightarrow{\text{diagonalise}}\;
    \{\phi_i, \epsilon_i\} \;\xrightarrow{\sum_i f_i|\phi_i|^2}\;
    \rho_{\rm out} = \mathcal{M}[\rho_{\rm in}].
    \label{eq:F-map}
\end{equation}
</div>

Self-consistency means finding the density \\(\rho^\*\\) that is a fixed point of \\(\mathcal{M}\\):

<div>
\begin{equation}
    \boxed{\mathcal{M}[\rho^*] = \rho^*.}
    \label{eq:fixed-point}
\end{equation}
</div>

The **residual** at iteration \\(n\\) measures the distance from self-consistency:

<div>
\begin{equation}
    R^{(n)} = \mathcal{M}[\rho_{\rm in}^{(n)}] - \rho_{\rm in}^{(n)} = \rho_{\rm out}^{(n)} - \rho_{\rm in}^{(n)}.
    \label{eq:residual}
\end{equation}
</div>

All mixing schemes can be understood as strategies to drive \\(\\|R^{(n)}\\| \to 0\\) as efficiently
as possible. The simplest strategy — feeding the output density directly back as the next
input, \\(\rho\_{\rm in}^{(n+1)} = \rho\_{\rm out}^{(n)}\\) — corresponds to a naive fixed-point
iteration. Whether this converges depends on the properties of \\(\mathcal{M}\\).

### The Jacobian and Convergence Conditions

Linearising \\(\mathcal{M}\\) around the fixed point \\(\rho^\*\\), the residual evolves as:

<div>
\begin{equation}
    R^{(n+1)} \approx J \cdot R^{(n)}, \qquad J_{ij} = \left.\frac{\delta \mathcal{M}[\rho]_i}{\delta \rho_j}\right|_{\rho = \rho^*},
    \label{eq:jacobian}
\end{equation}
</div>

where \\(J\\) is the **Jacobian** of the map \\(\mathcal{M}\\), and the indices \\(i, j\\) run over the
discretisation of the density (e.g., plane-wave coefficients \\(\rho(\mathbf{G})\\)). The iteration
converges if and only if the **spectral radius** of \\(J\\) is less than unity:

<div>
\begin{equation}
    \boxed{|\lambda_{\rm max}(J)| \lt 1,}
    \label{eq:convergence-condition}
\end{equation}
</div>

where \\(\lambda\_{\rm max}\\) is the eigenvalue of \\(J\\) with the largest absolute value. When this
condition is violated, the iteration diverges: small perturbations in the density are amplified
rather than damped by successive KS cycles.

### Charge Sloshing: Why Metals Are Difficult

The physical content of the Jacobian becomes transparent in reciprocal space. Suppose the input
density is perturbed by \\(\delta\rho\_{\rm in}(\mathbf{G})\\). This changes the Hartree potential by
\\(\delta V = v\_c(G)\\,\delta\rho\_{\rm in}\\), with \\(v\_c(G) = 4\pi e^2/G^2\\), and the Kohn–Sham
electrons respond with \\(\delta\rho\_{\rm out} = \chi\_0(\mathbf{G})\\,\delta V\\), where \\(\chi\_0 \lt 0\\)
is the non-interacting density–density response function. (We neglect the smaller
exchange-correlation contribution and treat the system as homogeneous.) The **Lindhard
dielectric function** is

<div>
\begin{equation}
    \varepsilon(\mathbf{G}) = 1 - \frac{4\pi e^2}{G^2}\chi_0(\mathbf{G}),
    \label{eq:lindhard}
\end{equation}
</div>

so that \\(\delta\rho\_{\rm out} = (1-\varepsilon)\\,\delta\rho\_{\rm in}\\), and the Jacobian is

<div>
\begin{equation}
    J(\mathbf{G}) \approx v_c(G)\,\chi_0(\mathbf{G}) = 1 - \varepsilon(\mathbf{G}).
    \label{eq:J-dielectric}
\end{equation}
</div>

Since \\(\varepsilon \ge 1\\), every eigenvalue of \\(J\\) is zero or **negative**: the output density
over-corrects, with the opposite sign to the input error. Naive iteration converges only if
\\(|J| \lt 1\\), that is \\(\varepsilon \lt 2\\).

For a metal, the density of states at the Fermi level is finite, so
\\(\chi\_0(\mathbf{G}) \to -N(\epsilon\_F)\\) as \\(G \to 0\\), and the dielectric function diverges:

<div>
\begin{equation}
    \varepsilon(\mathbf{G}) \approx 1 + \frac{k_{\rm TF}^2}{G^2}, \qquad G \to 0,
    \label{eq:eps-metal}
\end{equation}
</div>

where \\(k\_{\rm TF} = \sqrt{4\pi e^2 N(\epsilon\_F)}\\) is the **Thomas–Fermi screening wavevector**, with
\\(N(\epsilon\_F)\\) here the density of states per unit volume.
Therefore

<div>
\begin{equation}
    J(\mathbf{G}) \approx -\frac{k_{\rm TF}^2}{G^2} \to -\infty \quad \text{as} \quad G \to 0 \quad \text{(metals)}.
    \label{eq:charge-sloshing}
\end{equation}
</div>

A long-wavelength error is not merely slow to decay: it is **amplified** and changes sign at
every iteration. This is the **charge-sloshing instability**, the dominant convergence problem
in metallic DFT calculations. Physically, a small long-wavelength charge imbalance produces a
large Coulomb potential (\\(\propto 1/G^2\\)), and the mobile electrons move far enough in response to
overshoot. The larger the cell, the smaller the smallest \\(G\\), and the worse the problem.

An insulator has no states at the Fermi level: \\(\chi\_0 \propto G^2\\) at small \\(G\\), so
\\(\varepsilon\\) tends to a finite constant. The instability does not grow with cell size, although
naive iteration still fails if that constant exceeds 2, so some damping is needed.

**Spin and exchange–correlation.** Restoring the exchange–correlation kernel
\\(f\_{\rm xc} = \delta V\_{\rm xc}/\delta\rho\\) gives \\(J = \chi\_0\\,(v\_c + f\_{\rm xc})\\). For the total
density \\(v\_c\\) dominates at small \\(G\\) and the picture above holds. For the magnetisation density
there is no Coulomb term, and the exchange kernel is negative, so \\(J\\) is *positive*: in a
system near the Stoner instability it approaches \\(+1\\). Such a mode is not over-corrected but
corrected too little, and it is removed only slowly, by many small steps in the same direction.
For a single mode with eigenvalue \\(\lambda\\), linear mixing (next section) removes the error in
one step when \\(\alpha = 1/(1-\lambda)\\); for \\(\lambda = 3/4\\) this is \\(\alpha = 4\\), larger than one.
Codes therefore mix the magnetisation with its own, larger parameter. VASP's defaults for
spin-polarised runs, `AMIX = 0.4` and `AMIX_MAG = 1.6`, differ by exactly this factor of four,
which the VASP wiki describes as an initial spin enhancement factor of 4.

The key insight is that the convergence difficulty is *wavevector-dependent*: small-\\(G\\)
components of the metallic density are strongly over-corrected, while large-\\(G\\) components
(where \\(\varepsilon \approx 1\\)) are barely affected. An effective mixing scheme must therefore
treat different Fourier components differently.


## Density Mixing Schemes

With the fixed-point problem and its convergence difficulties established, we now derive the
main mixing strategies used in practice. Each can be understood as a progressively more
sophisticated approach to the same problem: find the fixed point \\(\rho^\* = \mathcal{M}[\rho^\*]\\) given
a sequence of input–output pairs \\((\rho\_{\rm in}^{(n)}, \rho\_{\rm out}^{(n)})\\).

### Simple (Linear) Mixing

The simplest improvement over naive iteration is to mix the input and output densities:

<div>
\begin{equation}
    \boxed{\rho_{\rm in}^{(n+1)} = \rho_{\rm in}^{(n)} + \alpha\, R^{(n)},}
    \label{eq:linear-mixing}
\end{equation}
</div>

where \\(\alpha \gt 0\\) is the **mixing parameter** (for the charge density almost always
\\(\alpha \le 1\\)) and \\(R^{(n)} = \rho\_{\rm out}^{(n)} - \rho\_{\rm in}^{(n)}\\) is the residual. Setting
\\(\alpha = 1\\) recovers naive iteration; smaller \\(\alpha\\) damps the update.

Linearising around the fixed point, the residual evolves as:

<div>
\begin{equation}
    R^{(n+1)} = [1 - \alpha(1 - J)]\,R^{(n)}.
    \label{eq:linear-residual}
\end{equation}
</div>

The effective iteration matrix is \\(M = 1 - \alpha(1 - J)\\), with eigenvalues
\\(\mu = 1 - \alpha(1 - \lambda)\\) where \\(\lambda\\) is an eigenvalue of \\(J\\). Convergence requires
\\(|\mu| \lt 1\\) for all eigenvalues. For real \\(\lambda \lt 1\\) this gives the condition:

<div>
\begin{equation}
    0 \lt \alpha \lt \frac{2}{1 - \lambda_{\rm min}} = \frac{2}{\varepsilon_{\rm max}},
    \label{eq:alpha-bound}
\end{equation}
</div>

where \\(\lambda\_{\rm min}\\) is the most negative eigenvalue of \\(J\\) and
\\(\varepsilon\_{\rm max} = 1 - \lambda\_{\rm min}\\). A small enough \\(\alpha\\) therefore always converges
in this model, but at a price. The slowest mode sets the rate, so the best \\(\alpha\\) minimises
\\(\max|1 - \alpha\varepsilon|\\) over \\([\varepsilon\_{\rm min}, \varepsilon\_{\rm max}]\\). The two ends must
then be equal and opposite, \\(1 - \alpha\varepsilon\_{\rm min} = -(1 - \alpha\varepsilon\_{\rm max})\\);
any other \\(\alpha\\) makes one of them larger. This gives
\\(\alpha = 2/(\varepsilon\_{\rm min} + \varepsilon\_{\rm max})\\), which
shrinks the error per iteration by the factor \\((\kappa - 1)/(\kappa + 1)\\), where
\\(\kappa = \varepsilon\_{\rm max}/\varepsilon\_{\rm min}\\), and \\(\varepsilon\_{\rm min} \approx 1\\) comes from the
shortest wavelengths.

**An estimate for aluminium** (\\(k\_{\rm TF} \approx 2.05\\) Å\\(^{-1}\\), the free-electron value for
\\(r\_s = 2.07\\) from \\(k\_{\rm TF}^2 = 4k\_F/\pi a\_0\\)). In the conventional cubic cell
(\\(a = 4.05\\) Å) the smallest \\(G = 2\pi/a\\) gives \\(\varepsilon\_{\rm max} \approx 2.7\\): optimal linear
mixing gains a factor \\(10^6\\) in under \\(20\\) iterations. In a cell \\(40\\) Å long,
\\(\varepsilon\_{\rm max} \approx 170\\): stability requires \\(\alpha \lt 0.012\\), and the same reduction
takes about \\(1200\\) iterations. Convergence is possible but *extremely slow*. (These numbers use
the Thomas–Fermi form \eqref{eq:eps-metal}; Figure 10.2 repeats the test with the full Lindhard
function.)

**Typical values:** \\(\alpha \sim 0.01\\)–\\(0.1\\) for metals and magnetic systems with plain linear
mixing. Larger values (\\(0.3\\)–\\(0.7\\)) are common for insulators, but they rely on the history-based
schemes below to remain stable.

### Kerker Preconditioning

The analysis of charge sloshing reveals that the convergence problem is concentrated at small
\\(\mathbf{G}\\): long-wavelength components of the residual are strongly over-corrected,
while short-wavelength components converge quickly. The **Kerker preconditioner** (Kerker, 1981)
addresses this by applying a \\(\mathbf{G}\\)-dependent damping to the residual before mixing.

The idea is to approximate the inverse dielectric function and use it to precondition the
residual. From equation \eqref{eq:eps-metal}, the metallic dielectric function at small \\(G\\) is
dominated by the Thomas–Fermi screening term \\(k\_{\rm TF}^2/G^2\\). The Kerker preconditioner
multiplies the residual in reciprocal space by a filter that suppresses the problematic
small-\\(G\\) components:

<div>
\begin{equation}
    \boxed{\tilde{R}^{(n)}(\mathbf{G}) = \frac{G^2}{G^2 + k_0^2}\,R^{(n)}(\mathbf{G}),}
    \label{eq:kerker}
\end{equation}
</div>

where \\(k\_0\\) is a parameter with dimensions of inverse length, typically chosen close to
\\(k\_{\rm TF}\\). The preconditioned residual \\(\tilde{R}\\) is then used in place of \\(R\\) in the
mixing formula:

<div>
\begin{equation}
    \rho_{\rm in}^{(n+1)} = \rho_{\rm in}^{(n)} + \alpha\,\tilde{R}^{(n)}.
    \label{eq:kerker-mixing}
\end{equation}
</div>

The physical interpretation is immediate: the factor \\(G^2/(G^2 + k\_0^2)\\) vanishes as \\(G \to 0\\)
and approaches unity for \\(G \gg k\_0\\). It therefore suppresses the long-wavelength charge
sloshing modes while leaving the well-behaved short-wavelength modes unchanged. At intermediate
wavelengths (\\(G \sim k\_0\\)), the suppression is partial — the preconditioner interpolates
smoothly between complete damping and no damping.

This is equivalent to multiplying the residual by an approximate inverse dielectric function.
With \\(k\_0 = k\_{\rm TF}\\) the inverse is exact for the Thomas–Fermi model: from
\eqref{eq:eps-metal}, \\(\varepsilon(G) = (G^2 + k\_{\rm TF}^2)/G^2\\), so the factor
\\(G^2/(G^2 + k\_{\rm TF}^2)\\) is precisely \\(1/\varepsilon(G)\\). Each mode of the preconditioned linear
iteration is then multiplied by \\(1 - \alpha\\), the same at every wavevector, and in this model
\\(\alpha = 1\\) would converge in a single step. The real dielectric function is not exactly
Thomas–Fermi. For the Lindhard function of aluminium in a \\(40\\) Å cell, the product
\\(K(G)\\,\varepsilon(G)\\), with \\(K(G) = G^2/(G^2 + k\_{\rm TF}^2)\\), lies between \\(0.86\\) and \\(1.00\\) for every \\(G\\) (computed with the model of
Figure 10.2), so the spread of rates that made linear mixing need \\(1200\\) iterations is gone.

Computationally, the Kerker preconditioner is very cheap: one forward FFT to go to reciprocal
space, a pointwise multiplication by \\(G^2/(G^2 + k\_0^2)\\), and one inverse FFT to return to
real space. No additional KS cycles or matrix operations are required.

<figure>
<img src="images/kerker_filter.svg" alt="Reciprocal-space Kerker preconditioner K(G) = G^2 / (G^2 + k_0^2) showing suppression of small-G metallic charge sloshing" style="width:100%; max-width:640px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 10.1.** The Kerker reciprocal-space filter \\(K(G) = G^2/(G^2 + k\_0^2)\\). Long-wavelength charge-sloshing components (\\(G \lt k\_0\\)), where the metallic dielectric response \\(\varepsilon(G) \propto k\_{\rm TF}^2/G^2\\) diverges, are strongly damped, while short-wavelength density updates (\\(G \gg k\_0\\)) pass through near unity.

</figcaption>
</figure>

**Limitation:** Kerker preconditioning is designed for metallic screening and can *slow down*
convergence in insulators, where the long-wavelength response is already well-behaved. For
insulators, the factor \\(G^2/(G^2 + k\_0^2)\\) unnecessarily suppresses the update at small \\(G\\),
requiring more iterations to reach self-consistency. Codes therefore make it adjustable. Quantum
ESPRESSO applies screening only on request; VASP applies it by default, and a very small `BMIX`
turns it off.

### Pulay/DIIS Mixing

Linear mixing, even with Kerker preconditioning, uses only information from the *current*
iteration to construct the update. This is wasteful: by iteration \\(n\\), the SCF cycle has
accumulated \\(n\\) input–output pairs, each containing information about the map \\(\mathcal{M}\\) near the
fixed point. **Pulay mixing** (Pulay, 1980), also known as **Direct Inversion in the Iterative
Subspace (DIIS)**, exploits this history by applying the same constrained residual-minimisation
principle used for single-band orbitals in RMM-DIIS (Chapter 8) to the global charge-density
residual \\(R^{(n)} = \rho\_{\rm out}^{(n)} - \rho\_{\rm in}^{(n)}\\).

The idea is to form a linear combination of the \\(m\\) most recent input densities and find the
coefficients that minimise the norm of the corresponding residual. Suppose we have stored the
last \\(m\\) residuals \\(\\{R^{(n)}, R^{(n-1)}, \ldots, R^{(n-m+1)}\\}\\) and the corresponding input
densities \\(\\{\rho\_{\rm in}^{(n)}, \ldots, \rho\_{\rm in}^{(n-m+1)}\\}\\). Construct a trial
input density as:

<div>
\begin{equation}
    \bar{\rho}_{\rm in} = \sum_{i=1}^{m} c_i\, \rho_{\rm in}^{(n-m+i)},
    \label{eq:pulay-trial}
\end{equation}
</div>

with the constraint \\(\sum\_i c\_i = 1\\) (so that \\(\bar{\rho}\\) integrates to \\(N\\) electrons). If
the map \\(\mathcal{M}\\) is approximately linear near the fixed point, the residual of this trial density
is approximately:

<div>
\begin{equation}
    \bar{R} \approx \sum_{i=1}^{m} c_i\, R^{(n-m+i)}.
    \label{eq:pulay-residual}
\end{equation}
</div>

Labelling the stored residuals \\(R^{(1)}, \ldots, R^{(m)}\\) for brevity, DIIS minimises
\\(\\|\bar{R}\\|^2 = \sum\_{ij} c\_i c\_j \langle R^{(i)} | R^{(j)} \rangle\\) subject
to the constraint \\(\sum\_i c\_i = 1\\). With a Lagrange multiplier \\(\mu\\), the function to make
stationary is \\(\mathcal{L} = \tfrac12\sum\_{ij} c\_i c\_j B\_{ij} - \mu\left(\sum\_i c\_i - 1\right)\\), with
\\(B\_{ij}\\) defined in equation \eqref{eq:DIIS-matrix} below. Since \\(B\\) is symmetric,
\\(\partial\mathcal{L}/\partial c\_i = \sum\_j B\_{ij}c\_j - \mu = 0\\). Together with the constraint this is the
\\((m+1) \times (m+1)\\) linear system:

<div>
\begin{equation}
    \begin{pmatrix}
        B_{11} & B_{12} & \cdots & B_{1m} & 1 \\
        B_{21} & B_{22} & \cdots & B_{2m} & 1 \\
        \vdots & \vdots & \ddots & \vdots & \vdots \\
        B_{m1} & B_{m2} & \cdots & B_{mm} & 1 \\
        1 & 1 & \cdots & 1 & 0
    \end{pmatrix}
    \begin{pmatrix} c_1 \\ c_2 \\ \vdots \\ c_m \\ -\mu \end{pmatrix}
    =
    \begin{pmatrix} 0 \\ 0 \\ \vdots \\ 0 \\ 1 \end{pmatrix},
    \label{eq:DIIS-system}
\end{equation}
</div>

where the **DIIS matrix** is:

<div>
\begin{equation}
    \boxed{B_{ij} = \langle R^{(i)} | R^{(j)} \rangle = \int R^{(i)}(\mathbf{r})\, R^{(j)}(\mathbf{r})\, d\mathbf{r}.}
    \label{eq:DIIS-matrix}
\end{equation}
</div>

Multiplying the first \\(m\\) rows by \\(c\_i\\) and summing gives a useful check:
\\(\\|\bar R\\|^2 = \sum\_{ij}c\_iB\_{ij}c\_j = \mu\sum\_i c\_i = \mu\\), so the multiplier is the predicted
squared residual of the extrapolated density. This is a small system and trivially cheap to
solve. The history length \\(m\\) is a trade-off. Too
short a history carries too little information about \\(\mathcal{M}\\). Too long a history keeps old
residuals from far-off densities, where the linear model no longer holds, and residuals that are
nearly linearly dependent, so that \\(B\_{ij}\\) becomes ill-conditioned and the coefficients \\(c\_i\\)
grow large and erratic. Defaults differ widely between codes: Quantum ESPRESSO keeps \\(8\\) steps,
while VASP stores up to \\(45\\) and resets the history at each ionic step.
The optimal coefficients \\(\\{c\_i\\}\\) are then used to form the next input density:

<div>
\begin{equation}
    \rho_{\rm in}^{(n+1)} = \sum_{i=1}^{m} c_i \left[\rho_{\rm in}^{(n-m+i)} + \alpha\, R^{(n-m+i)}\right],
    \label{eq:pulay-update}
\end{equation}
</div>

where the mixing parameter \\(\alpha\\) is still present but its precise value is much less
critical than in simple mixing — the DIIS extrapolation handles the difficult modes.

**Physical interpretation:** DIIS extrapolates from the sequence of residuals to estimate where
the residual would vanish. For a linear map and unlimited history, Pulay mixing (known in
numerical analysis as Anderson acceleration) is essentially equivalent to the GMRES method for
linear systems (Walker and Ni, 2011). It then reaches the fixed point, in exact arithmetic, in
no more steps than \\(J\\) has distinct eigenvalues, plus one. With a short history and a nonlinear
map, convergence is in general only linear, but at a far better rate than linear mixing,
because the history removes the slow modes that limit the single-step scheme.

**Practical note:** Broyden/Pulay mixing with a Kerker-shaped initial step is VASP's default
(`IMIX = 4` with `AMIX` and `BMIX`). Quantum ESPRESSO's default is Broyden mixing without
screening (`mixing_mode = 'plain'`); Thomas–Fermi screening must be requested. The Kerker filter
equalises the wavevector-dependent rates, and the history removes what remains. Figure 10.2
shows how the two combine.

### Broyden Mixing

An alternative to DIIS is to build an approximate inverse Jacobian from the accumulated
input–output history, then use it to compute a quasi-Newton update. This is **Broyden mixing**
(Broyden, 1965; adapted for DFT by Vanderbilt and Louie, 1984, and Johnson, 1988).

The Newton step for the fixed-point equation \\(\rho - \mathcal{M}[\rho] = 0\\) would be:

<div>
\begin{equation}
    \rho^{(n+1)} = \rho^{(n)} + (1 - J)^{-1} R^{(n)} = \rho^{(n)} - \mathcal{G}\, R^{(n)},
    \label{eq:newton-step}
\end{equation}
</div>

where \\(\mathcal{G} = -(1 - J)^{-1}\\) is the inverse of the residual Jacobian
\\(\partial R/\partial\rho = J - 1\\). Computing \\(\mathcal{G}\\)
exactly would require the full Jacobian \\(J\\), which is an \\(N\_{\rm PW} \times N\_{\rm PW}\\) matrix
— completely intractable. The Broyden method builds an *approximation* \\(\mathcal{G}\_n\\) to \\(\mathcal{G}\\) by
requiring it to satisfy the **secant condition**: the approximate inverse Jacobian must
reproduce the last observed input–residual relationship exactly.

Define the changes between successive iterations:

<div>
\begin{equation}
    \Delta\rho^{(n)} = \rho_{\rm in}^{(n)} - \rho_{\rm in}^{(n-1)}, \qquad
    \Delta R^{(n)} = R^{(n)} - R^{(n-1)}.
    \label{eq:broyden-deltas}
\end{equation}
</div>

The secant condition requires \\(\mathcal{G}\_n \Delta R^{(n)} = \Delta\rho^{(n)}\\). Among all matrices
satisfying this condition, **Broyden's second method** chooses the one closest to \\(\mathcal{G}\_{n-1}\\)
in the Frobenius norm, which gives a rank-1 update of the inverse Jacobian:

<div>
\begin{equation}
    \boxed{\mathcal{G}_n = \mathcal{G}_{n-1} + \frac{(\Delta\rho^{(n)} - \mathcal{G}_{n-1}\,\Delta R^{(n)})\,(\Delta R^{(n)})^T}{(\Delta R^{(n)})^T \Delta R^{(n)}}.}
    \label{eq:broyden-update}
\end{equation}
</div>

The secant condition is easy to check. Acting on \\(\Delta R^{(n)}\\), the factor
\\((\Delta R^{(n)})^T\Delta R^{(n)}\\) in the numerator cancels the denominator, so the correction term
gives \\(\Delta\rho^{(n)} - \mathcal{G}\_{n-1}\Delta R^{(n)}\\) and
\\(\mathcal{G}\_n\Delta R^{(n)} = \mathcal{G}\_{n-1}\Delta R^{(n)} + \Delta\rho^{(n)} - \mathcal{G}\_{n-1}\Delta R^{(n)} = \Delta\rho^{(n)}\\).
On any vector orthogonal to \\(\Delta R^{(n)}\\) the update vanishes, so \\(\mathcal{G}\_n\\) agrees with
\\(\mathcal{G}\_{n-1}\\) there; this is what "closest" means.

This is a rank-1 correction to the previous approximate Jacobian inverse. Starting from an
initial guess \\(\mathcal{G}\_0 = -\alpha\\, \mathbf{1}\\) (equivalent to simple mixing), each iteration adds
one rank-1 correction. After \\(n\\) iterations, \\(\mathcal{G}\_n - \mathcal{G}\_0\\) has rank at most \\(n\\), and the update
step is:

<div>
\begin{equation}
    \rho_{\rm in}^{(n+1)} = \rho_{\rm in}^{(n)} - \mathcal{G}_n\, R^{(n)}.
    \label{eq:broyden-step}
\end{equation}
</div>

**Storage:** The rank-1 structure means that \\(\mathcal{G}\_n\\) never needs to be stored as a full matrix.
Instead, one stores the \\(n\\) vectors \\(\\{\Delta\rho^{(k)}, \Delta R^{(k)}\\}\\) and applies \\(\mathcal{G}\_n\\)
via a sequence of inner products and vector additions. For \\(m\\) stored iterations, this requires
\\(\mathcal{O}(m \cdot N\_{\rm PW})\\) storage and \\(\mathcal{O}(m \cdot N\_{\rm PW})\\) operations per
update — negligible compared to the KS diagonalisation.

**Broyden's first method** (often called the "good" Broyden method in numerical analysis) instead
makes the smallest change to the Jacobian \\(\mathcal{G}\_{n-1}^{-1}\\) itself. Applying the Sherman–Morrison
formula gives the corresponding update of the inverse:

<div>
\begin{equation}
    \mathcal{G}_n = \mathcal{G}_{n-1} + \frac{(\Delta\rho^{(n)} - \mathcal{G}_{n-1}\,\Delta R^{(n)})\,(\Delta\rho^{(n)})^T \mathcal{G}_{n-1}}{(\Delta\rho^{(n)})^T \mathcal{G}_{n-1}\,\Delta R^{(n)}}.
    \label{eq:broyden2}
\end{equation}
</div>

Both satisfy the same secant condition and neither update preserves symmetry in general. Density
mixing usually builds on the second method. When the secant condition is imposed for all stored
steps at once, rather than only the last, the second method gives the same update as Pulay
mixing (Eyert, 1996; Fang and Saad, 2009); VASP's `IMIX = 4` offers both forms.

**Modified Broyden with metric:** The inner products in the update need not be the plain
\\(\int R^{(i)} R^{(j)}\\,d\mathbf{r}\\). Johnson's modified Broyden method (1988) weights them, and in
plane-wave codes the weight is usually a function \\(w(G)\\) that emphasises the long
wavelengths, where sloshing lives, over the short ones. In VASP the metric is selected with
`MIXPRE`.

**Convergence:** With full history, Broyden's methods converge superlinearly near the solution, a
standard result for quasi-Newton methods. With the limited history used in practice the
guarantee is lost, and Broyden and Pulay mixing behave alike: linear convergence, but much faster
than simple mixing. Which of the two is faster for a given system is an empirical question.

### Comparing the Schemes on a Model Metal

The schemes can be compared exactly on a linear model. Take the residual iteration
\\(R \mapsto (J - 1)\\,e\\) with \\(J(G) = 1 - \varepsilon(G)\\) and the full Lindhard \\(\varepsilon(G)\\) of
aluminium, in a cubic cell of edge \\(40\\) Å containing all \\(2162\\) distinct \\(|\mathbf{G}|\\) up to
\\(8\\) Å\\(^{-1}\\). Then \\(\varepsilon\\) runs from \\(1.004\\) to \\(172\\). Starting from a random error, each scheme
is iterated until the residual falls by \\(10^6\\).

<figure>
<img src="images/scf_mixing_model.svg" alt="Residual norm against SCF iteration for linear, Pulay, Kerker and Pulay plus Kerker mixing in a linearised Lindhard model of aluminium" style="width:100%; max-width:640px; height:auto; display:block; margin:1.5em auto;"/>
<figcaption style="text-align:center; font-size:0.9em; color:#555;">

**Figure 10.2.** Residual against iteration for a linearised Lindhard model of Al in a \\(40\\) Å
cubic cell. Linear mixing at its optimal \\(\alpha = 2/(\varepsilon\_{\rm min} + \varepsilon\_{\rm max})\\) needs
about \\(1150\\) iterations, as the estimate above predicts. Pulay mixing (\\(m = 8\\)) reaches the same
point in about \\(85\\) iterations, Kerker preconditioning alone (\\(k\_0 = k\_{\rm TF}\\)) in \\(11\\), and the
two together in \\(5\\). Plain iteration (\\(\alpha = 1\\)) diverges and is not shown. A linear model has
no nonlinearity and no spin, so real calculations need more iterations than this; the ranking
is what the figure shows. Computed with [`scf_mixing_model.py`](https://github.com/mavens-group/mavens-group.github.io/blob/main/Docs/DFT/scripts/scf_mixing_model.py).

</figcaption>
</figure>

Two lessons follow. The history in Pulay mixing can rescue a badly conditioned problem, but slowly;
Kerker preconditioning fixes the conditioning itself. The schemes are complementary, which is why
codes combine them.

### Practical Guidance

The choice of mixing scheme depends on the system type. The table gives starting points. They are
rules of thumb consistent with the analysis above, not benchmarks, and the iteration counts
are only orders of magnitude.

| System type | Scheme | Starting parameters | Order of SCF iterations |
|---|---|---|---|
| Simple insulator (Si, NaCl) | Pulay/Broyden | \\(\alpha = 0.4\\)–\\(0.7\\); no Kerker needed | \\(10\\)–\\(20\\) |
| Semiconductor with narrow gap | Pulay + mild Kerker | \\(\alpha = 0.2\\)–\\(0.4\\); \\(k\_0 \lesssim 1\\) Å\\(^{-1}\\) | \\(15\\)–\\(30\\) |
| Simple metal (Al, Cu) | Pulay + Kerker | \\(\alpha = 0.05\\)–\\(0.4\\); \\(k\_0 \sim 1\\)–\\(2\\) Å\\(^{-1}\\) | \\(15\\)–\\(30\\) |
| Magnetic metal (Fe, Ni) | Pulay + Kerker; separate, larger magnetisation \\(\alpha\\) | \\(\alpha = 0.05\\)–\\(0.4\\) | \\(20\\)–\\(60\\) |
| Antiferromagnetic insulator (NiO, often with \\(+U\\)) | Pulay, little or no Kerker (insulator); or direct minimisation | correct initial moments; \\(\alpha = 0.1\\)–\\(0.4\\) | \\(30\\)–\\(80\\) |
| Slab / surface (metal) | Pulay + Kerker | small \\(\alpha\\); longer history; non-self-consistent start | \\(30\\)–\\(80\\) |
| Charged defect in large cell | Pulay + Kerker | \\(\alpha = 0.02\\)–\\(0.2\\); non-self-consistent start | \\(30\\)–\\(80\\) |

The "non-self-consistent start" keeps the initial Hamiltonian (from superposed atomic densities)
fixed for the first few steps, so that the wavefunctions are reasonable before mixing begins.

<details>
<summary><b>Code Notes: VASP and Quantum ESPRESSO Mixing Parameters</b></summary>

**VASP:**

| Parameter | Controls | Default and range |
|---|---|---|
| `IMIX` | Mixing scheme: \\(0\\) none, \\(1\\) Kerker, \\(2\\) Tchebycheff, \\(4\\) Broyden's second method / Pulay | Default \\(4\\) |
| `AMIX` | Linear mixing parameter \\(\alpha\\) for the charge density | Default \\(0.4\\) (PAW); \\(0.8\\) for non-spin-polarised ultrasoft. Metals often need less, e.g. \\(0.02\\)–\\(0.1\\) |
| `BMIX` | Cutoff wavevector \\(k\_0\\) in the Kerker factor \\(\alpha\\,G^2/(G^2 + k\_0^2)\\) | Default \\(1.0\\); the wiki does not state the units |
| `AMIX_MAG` | Linear mixing parameter for the magnetisation density | Default \\(1.6\\) |
| `BMIX_MAG` | Kerker cutoff for the magnetisation density | Default \\(1.0\\) |
| `MAXMIX` | Maximum number of steps stored in the Broyden/Pulay mixer | Default \\(-45\\); about three times the electronic steps of the first ionic step |
| `NELMDL` | Number of initial non-self-consistent steps (Hamiltonian kept fixed) | Default \\(-5\\); \\(-12\\) for a random start with RMM-DIIS; \\(0\\) when a `WAVECAR` is read |

The sign of `MAXMIX` does not select the method. A negative value resets the mixer after each
ionic step (or when the electronic steps exceed \\(|\\)`MAXMIX`\\(|\\)); a positive value keeps the
history across ionic steps, at a considerable cost in memory. Similarly, a negative `NELMDL`
applies the non-self-consistent delay only at the first ionic step, a positive one after every
ionic step. The choice between Broyden and Pulay within `IMIX = 4` is made by `WC`.

The VASP wiki suggests, for slabs, magnetic systems and insulators that converge slowly, the
set `AMIX = 0.2`, `BMIX = 0.0001`, `AMIX_MAG = 0.8`, `BMIX_MAG = 0.0001`. A tiny `BMIX` switches
the Kerker damping off (the wiki warns that exactly \\(0\\) can crash some versions), leaving the
Broyden/Pulay history to handle the long wavelengths. `BMIX` itself can be tuned: at each
electronic step VASP writes the eigenvalues of the preconditioned dielectric matrix to `OUTCAR`
(search for `eigenvalues of (default mixing * dielectric matrix)`). Mixing is optimal when their
mean is \\(1\\) and their spread is smallest; the wiki says to decrease `BMIX` if the mean is larger
than one and increase it if smaller. These eigenvalues correspond to the
\\(\alpha K(G)\\,\varepsilon(G)\\) of the analysis above.

**Note on `ALGO`:** `ALGO` selects the electronic minimiser (Chapter 8) and decides whether a
density mixer is used at all. The default, `ALGO = Normal`, is blocked Davidson inside the
self-consistency cycle with density mixing. `Fast` uses Davidson in the initial phase and
then RMM-DIIS; `VeryFast` uses RMM-DIIS throughout. `ALGO = All` (synonym `Conjugate`) and
`Damped` are *direct minimisers*: they update all orbitals together and compute the density
from them, so the mixing tags above have no effect. The VASP wiki recommends `All` for
magnetic systems, DFT\\(+U\\), meta-GGAs and hybrid functionals, and the mixing algorithms
(`Normal`, `Fast`) for elongated cells, slabs and systems with vacuum.

**Quantum ESPRESSO** (`&ELECTRONS` namelist; defaults as of version 7.5):

| Parameter | Controls | Default and range |
|---|---|---|
| `mixing_beta` | Mixing parameter \\(\alpha\\) | Default \\(0.7\\); \\(0.1\\)–\\(0.3\\) for difficult metals |
| `mixing_mode` | `'plain'` (Broyden), `'TF'` (with Thomas–Fermi screening), `'local-TF'` (with local-density-dependent screening) | Default `'plain'` |
| `mixing_ndim` | Number of previous iterations used in mixing | Default \\(8\\); reduce to \\(4\\) if memory is tight |
| `electron_maxstep` | Maximum number of SCF iterations | Default \\(100\\) |

The QE documentation recommends `'TF'` for "highly homogeneous systems" (such as bulk metals)
and `'local-TF'` for "highly inhomogeneous systems" (such as surfaces, slabs and interfaces). Both play the role of
the Kerker preconditioner.

</details>

---

## Convergence Diagnostics and Practical Workflow

### Reading the SCF Output

A converging SCF calculation produces a characteristic pattern in its output: the total energy
settles towards a limiting value, the energy change per iteration
\\(\Delta E^{(n)} = E^{(n)} - E^{(n-1)}\\) decreases geometrically, and the density residual norm
\\(\\|R^{(n)}\\|\\) decreases in parallel. Understanding what each output quantity means is essential
for diagnosing problems.

**Total energy.** Two energy expressions are in common use, and they behave differently away
from self-consistency.

- The **Kohn–Sham functional** evaluated with the output orbitals,
  \\(E\_{\rm KS}[\\{\phi\_i^{\rm out}\\}]\\) (kinetic, external, Hartree and XC terms all from
  \\(\rho\_{\rm out}\\)), is an energy of a legitimate set of orthonormal orbitals. By the variational
  principle it is never below the self-consistent KS energy (with smearing, the same holds for
  the Mermin free energy of Chapter 9).
- The **Harris–Foulkes functional** uses only the input density: the band energy
  \\(\sum\_i f\_i\epsilon\_i\\) from the diagonalisation with \\(V\_{\rm eff}[\rho\_{\rm in}]\\), with
  the double-counting terms evaluated at \\(\rho\_{\rm in}\\). It is *stationary* at the
  self-consistent density, so its error is second order in \\(\rho\_{\rm in} - \rho^\*\\)
  (Harris, 1985; Foulkes and Haydock, 1989), but it is not variational: nothing guarantees that
  it stays above the converged value.

Both errors are second order in the density error, so both approach the converged energy
quickly, and the gap between them is a useful measure of non-self-consistency. Which energy a
code prints at each step, and whether it mixes the two, is code-specific. The printed
\\(E^{(n)}\\) therefore need not decrease monotonically, particularly in the first steps; a
sustained rise after the first \\(\sim 10\\) iterations is a sign of divergence.

**Energy change \\(\Delta E\\).** This is the usual convergence criterion (VASP's `EDIFF`; QE's
`conv_thr` is an *estimated* energy error). In a healthy Pulay/Broyden run \\(|\Delta E|\\) falls
by about an order of magnitude every few iterations. If it stalls at a plateau or oscillates,
see "Common Failure Modes and Remedies" below.

**Density residual.** Codes also report the norm of the density residual
\\(\\|R^{(n)}\\| = \\|\rho\_{\rm out}^{(n)} - \rho\_{\rm in}^{(n)}\\|\\) or the RMS change in the charge
density. Because energy errors are second order in the density error and the residual is first
order, \\(\Delta E\\) can already be tiny while \\(\\|R\\|\\) is still appreciable. The residual is the
more honest measure of self-consistency, and it is what matters for forces (Failure 5 below).

### Convergence Thresholds

The required SCF convergence depends on the property being computed. The thresholds below are
common rules of thumb for the total energy of a cell of a few tens of atoms (both `EDIFF` and
`conv_thr` are per cell, not per atom). They are not derived limits. The reason they tighten
down the table is the order argument above: the energy error is second order in the density
error, but forces and stresses are first order, so they need a smaller density error and
hence a much smaller \\(\Delta E\\).

| Target property | Typical energy threshold | Rationale |
|---|---|---|
| Qualitative band structure | \\(10^{-4}\\) eV | Band positions change by \\(\leq 10\\) meV |
| Total energy differences | \\(10^{-6}\\) eV | Formation energies accurate to \\(\sim 1\\) meV/atom |
| Magnetic moments | \\(10^{-6}\\) eV | Moment stable to \\(\leq 0.01\\,\mu\_B\\) |
| Forces (geometry optimisation) | \\(10^{-7}\\) eV | Forces accurate to \\(\sim 1\\) meV/Å |
| Stress tensor / elastic constants | \\(10^{-8}\\) eV | Stress accurate to \\(\sim 0.1\\) kbar |
| Phonons (DFPT / finite differences) | \\(10^{-8}\\) eV | Force constants require tight force convergence |

**Why tighter is not always better.** Beyond a certain point, tightening the SCF threshold does
not improve results because other sources of error dominate: finite \\(\mathbf{k}\\)-mesh,
finite \\(E\_{\rm cut}\\), pseudopotential transferability, and the XC functional approximation
itself. A calculation converged to \\(10^{-10}\\) eV is not more accurate than one converged to
\\(10^{-7}\\) eV if the \\(\mathbf{k}\\)-mesh introduces \\(1\\,\\)meV/atom errors. Additionally,
double-precision arithmetic (relative precision \\(\sim 10^{-16}\\)) sets a floor near \\(10^{-16}\\)
times the total energy, about \\(10^{-12}\\) eV for a cell whose total energy is \\(10^4\\) eV; in
practice noise from the FFT grids and iterative solvers usually appears before that.

### Common Failure Modes and Remedies

Here we catalogue the most important SCF and eigensolver failure modes with their underlying causes and systematic remedies.

**Failure 1: Total energy oscillates without decreasing.**
The density is sloshing between iterations — the mixing parameter \\(\alpha\\) is too large for
the system's dielectric response (see "Charge Sloshing: Why Metals Are Difficult" above). Reduce \\(\alpha\\) by
a factor of \\(2\\)–\\(5\\). If Kerker preconditioning is not active, enable it. If the system is a
metal or small-gap semiconductor, ensure that an appropriate smearing is used (Chapter 9) — sharp
occupations exacerbate charge sloshing by making the density response discontinuous.

**Failure 2: SCF converges slowly then stalls.**
The DIIS/Broyden history is contaminated by poor early iterates. Start with a few steps that do
not feed the history: a fixed initial Hamiltonian (VASP's `NELMDL`) or a few simple-mixing
steps with small \\(\alpha\\), so that the wavefunctions and density are reasonable before the
extrapolation takes over. Alternatively, lengthen the history, or clear it and restart the
mixing from the current density.

**Failure 3: Spin channels oscillate out of phase.**
In spin-polarised calculations, the up and down densities can trade magnitude between
iterations, producing an apparent antiferromagnetic oscillation that prevents convergence.
This usually indicates either an incorrect initial magnetic configuration or a genuine
competition between ferromagnetic and antiferromagnetic solutions. Fix the initial moments
to match the expected ground state. Mix the magnetisation with its own parameter (see "Spin and
exchange–correlation" above). Use a more robust minimiser (Davidson rather than RMM-DIIS,
Chapter 8, or direct minimisation such as VASP's `ALGO = All`). If both FM and AFM solutions
converge, compare their total energies to determine the ground state.

**Failure 4: Eigenvalue solver converges to wrong states.**
RMM-DIIS (Chapter 8) has lost track of one or more bands due to subspace collapse. The symptom is a
sudden jump in the total energy mid-SCF, often accompanied by a change in the number of occupied
states or the magnetic moment. Switch to Davidson for the problematic calculation. If the
problem persists, increase the number of bands to provide a larger buffer between occupied and
unoccupied states.

**Failure 5: Energy converged but forces are noisy.**
The SCF threshold is too loose for the force accuracy required. The Hellmann–Feynman force is
computed from the density, so its error is first order in the density error, whereas the
energy error is second order: a density error that changes the energy by \\(10^{-6}\\) eV can still
change the forces noticeably. Tighten the energy convergence by one to two orders of magnitude.
Also check the occupation scheme: the tetrahedron method with Blöchl corrections is not
variational, so its forces are not consistent with its energies (Chapter 9).

### Worked Example: SCF Convergence for bcc Fe

To tie Part II's electronic chapters together, consider the SCF convergence of ferromagnetic bcc Fe
— a system that exercises every piece of machinery developed across Chapters 8–10.

The example sets up the calculation, estimates how severe charge sloshing is, and then runs
the charge channel through the linearised model of Figure 10.2 to compare the mixing schemes.
These are model iteration counts, not the output of a DFT run.

**System:** bcc Fe, \\(a = 2.87\\,\\)Å, ferromagnetic, initial moment larger than the expected one
(for example \\(3\\,\mu\_B\\)), \\(E\_{\rm cut} = 500\\,\\)eV, \\(12 \times 12 \times 12\\) \\(\mathbf{k}\\)-mesh. The
measured moment is about \\(2.2\\,\mu\_B\\) per atom, and spin-polarised GGA gives a value close
to it.

**Step 1: how bad is charge sloshing?** Use the Thomas–Fermi estimate
\\(k\_{\rm TF}^2 = 4\pi e^2 N(\epsilon\_F)/\Omega\\), with \\(N(\epsilon\_F)\\) the density of states per atom
(both spins) and \\(\Omega = a^3/2 = 11.8\\) Å\\(^3\\) the volume per atom. Take
\\(N(\epsilon\_F) \approx 1\\) state/eV/atom as an *illustrative* value for the order of magnitude.
With \\(e^2 = 14.40\\) eV Å this gives \\(k\_{\rm TF} \approx 3.9\\) Å\\(^{-1}\\). Then, from
\eqref{eq:eps-metal} and \eqref{eq:alpha-bound}:

| Cell | Smallest \\(G\\) (Å\\(^{-1}\\)) | \\(\varepsilon\_{\rm max} = 1 + k\_{\rm TF}^2/G^2\\) | Stable linear \\(\alpha \lt 2/\varepsilon\_{\rm max}\\) |
|---|---|---|---|
| 1-atom primitive cell | \\(2\pi\sqrt{2}/a = 3.10\\) | \\(2.6\\) | \\(0.77\\) |
| \\(4\times4\times4\\) conventional supercell (128 atoms) | \\(2\pi/4a = 0.55\\) | \\(52\\) | \\(0.038\\) |

(The shortest reciprocal-lattice vector of bcc is that of an fcc lattice, of length
\\(2\pi\sqrt{2}/a\\).) In the primitive cell charge sloshing is mild: plain iteration would just
fail (\\(\varepsilon\_{\rm max} \gt 2\\)) but any \\(\alpha \lt 0.77\\) is stable. In the supercell it is the
dominant problem, and this is the factor of \\(50\\) quoted in the introduction.

To see what this means for the iteration count, the same Thomas–Fermi \\(\varepsilon(G)\\) can be
iterated over every reciprocal-lattice vector of each cell up to \\(8\\) Å\\(^{-1}\\), as was done for
aluminium in Figure 10.2. The Kerker cutoff is set to \\(k\_0 = 2\\) Å\\(^{-1}\\), deliberately not
\\(k\_{\rm TF}\\): in this model \\(k\_0 = k\_{\rm TF}\\) would make \\(K\varepsilon = 1\\) exactly, which no real
metal allows. Iterations needed to reduce the residual by \\(10^6\\):

| Scheme | 1-atom cell | 128-atom cell |
|---|---|---|
| Linear, optimal \\(\alpha\\) (\\(0.52\\) and \\(0.038\\)) | \\(13\\) | \\(266\\) |
| Pulay, \\(m = 8\\), \\(\alpha = 0.8\\,\alpha\_{\rm opt}\\) | \\(7\\) | \\(39\\) |
| Kerker, \\(\alpha = 0.4\\) | \\(21\\) | \\(21\\) |
| Pulay + Kerker, \\(\alpha = 0.4\\) | \\(7\\) | \\(11\\) |

Linear mixing slows by a factor of \\(20\\) as the cell grows, close to the ratio of the two
\\(\kappa\\) values. Kerker preconditioning makes the count independent of cell size, and Pulay
removes most of what is left. In the primitive cell Kerker alone is slower than optimal linear
mixing, because \\(\alpha = 0.4\\) is not tuned, but with Pulay it does no harm. (The primitive cell
has only six distinct \\(|G|\\) below the cutoff, so Pulay there has very few modes to remove; the
counts are computed by the same script as Figure 10.2.)

**Step 2: the magnetisation.** In the primitive cell the slow mode is the magnetisation, not the
charge. Its Jacobian eigenvalue is positive (see "Spin and exchange–correlation"), so it needs
a *larger* mixing parameter than the charge, not a smaller one. VASP's spin-polarised defaults
(`AMIX = 0.4`, `AMIX_MAG = 1.6`, `BMIX = BMIX_MAG = 1.0`) already reflect this and are the right
starting point. QE's `pw.x` has no separate magnetisation mixing parameter, only
`mixing_beta` (default \\(0.7\\)), which is often reduced to \\(0.2\\)–\\(0.3\\) for magnetic metals.

**Step 3: smearing (Chapter 9).** Methfessel–Paxton \\(N = 1\\) with \\(\sigma \approx 0.1\\)–\\(0.2\\) eV.
Smooth occupations keep the density response continuous (see Failure 1 above). Check afterwards
that the entropy term \\(\sigma S\\) (VASP prints \\(-\sigma S\\) as `EENTRO`) is below about \\(1\\) meV/atom.

**Step 4: the minimiser (Chapter 8).** The default (`ALGO = Normal` in VASP, `'david'` in QE) is
robust. If spin channels oscillate, the VASP wiki recommends direct minimisation
(`ALGO = All`) for magnetic systems; it bypasses the density mixer altogether.

**What to watch.** \\(\Delta E\\) and the residual should fall together, by roughly an order of
magnitude every few iterations, and the moment should settle near \\(2.2\\,\mu\_B\\). A moment that
collapses towards zero or swaps sign between steps points to the magnetisation channel
(Failure 3), not to charge sloshing. An oscillating \\(\Delta E\\) in the supercell, but not in the
primitive cell, points to charge sloshing (Failure 1), exactly as the table predicts.

<details>
<summary><b>Code Notes: Other VASP and Quantum ESPRESSO SCF Parameters</b></summary>

**VASP — other SCF parameters** (the mixing tags are in the Code Notes under Practical Guidance):

| Parameter | Controls | Recommended | Notes |
|---|---|---|---|
| `ALGO` | Electronic minimiser | `Normal` (default) | `Fast` for large cells; `All` for magnetic, \\(+U\\), hybrids (no mixer) |
| `NELM` | Max SCF iterations | \\(60\\)–\\(200\\) | Increase for slabs, defects |
| `NELMIN` | Min SCF iterations | \\(2\\)–\\(6\\) | Prevents premature exit |
| `EDIFF` | Energy convergence (eV) | \\(10^{-6}\\)–\\(10^{-8}\\) | Match to target property |
| `ISMEAR`, `SIGMA` | Occupations and smearing | MP \\(N = 1\\), \\(0.1\\)–\\(0.2\\) eV for metals | Full table in Chapter 9 |
| `NBANDS` | Number of bands | Auto + padding | Increase for metals |
| `LREAL` | Real-space projection | `.FALSE.` (default) | `Auto` for more than about \\(30\\) atoms |

**Quantum ESPRESSO — other SCF parameters** (mixing variables as above):

| Parameter | Controls | Recommended | Notes |
|---|---|---|---|
| `diagonalization` | Algorithm | `'david'` (default) | `'cg'`: much slower, less memory (Chapter 8) |
| `conv_thr` | Estimated energy error (Ry, per cell) | default \\(10^{-6}\\); \\(10^{-8}\\)–\\(10^{-10}\\) for forces | Extensive, like the total energy |
| `occupations`, `smearing`, `degauss` | Occupations and smearing | `'smearing'`, `'methfessel-paxton'` or `'cold'`, \\(0.005\\)–\\(0.02\\) Ry for metals | Full table in Chapter 9 |
| `nbnd` | Number of bands | Auto (metals: 20% more) | |
| `diago_david_ndim` | Davidson workspace | default \\(2\\) | \\(4\\) if memory allows |

</details>

<details>
<summary><b>Further Reading</b></summary>

- **Pulay mixing (DIIS):** P. Pulay, *Convergence acceleration of iterative sequences. The case
  of SCF iteration*, Chem. Phys. Lett. **73**, 393 (1980). The paper that introduced the DIIS
  method in the context of Hartree–Fock calculations; the adaptation to DFT density mixing is
  straightforward.

- **Kerker preconditioning:** G. P. Kerker, *Efficient iteration scheme for self-consistent
  pseudopotential calculations*, Phys. Rev. B **23**, 3082 (1981). Derives the \\(G^2/(G^2+k\_0^2)\\)
  preconditioner from the Thomas–Fermi dielectric function.

- **Broyden mixing:** C. G. Broyden, *A class of methods for solving nonlinear simultaneous
  equations*, Math. Comp. **19**, 577 (1965). The general quasi-Newton framework. The adaptation
  to DFT is described in: D. D. Johnson, *Modified Broyden's method for accelerating convergence
  in self-consistent calculations*, Phys. Rev. B **38**, 12807 (1988).

- **Vanderbilt–Louie scheme:** D. Vanderbilt and S. G. Louie, *Total energies of diamond (111)
  surface reconstructions by a linear combination of bulk bands*, Phys. Rev. B **30**, 6118
  (1984). Early application of Broyden-type mixing to plane-wave DFT.

- **Pulay, Anderson and Broyden compared:** V. Eyert, *A comparative study on methods for
  convergence acceleration of iterative vector sequences*, J. Comput. Phys. **124**, 271
  (1996); H. Fang and Y. Saad, *Two classes of multisecant methods for nonlinear acceleration*,
  Numer. Linear Algebra Appl. **16**, 197 (2009); H. F. Walker and P. Ni, *Anderson acceleration
  for fixed-point iterations*, SIAM J. Numer. Anal. **49**, 1715 (2011), which shows the
  equivalence with GMRES for linear problems.

- **Harris–Foulkes functional:** J. Harris, Phys. Rev. B **31**, 1770 (1985); W. M. C. Foulkes
  and R. Haydock, *Tight-binding models and density-functional theory*, Phys. Rev. B **39**,
  12520 (1989).

- **VASP implementation details:** G. Kresse and J. Furthmüller, *Efficient iterative schemes
  for ab initio total-energy calculations using a plane-wave basis set*, Phys. Rev. B **54**,
  11169 (1996). Sections III–IV describe the mixing and diagonalisation machinery used in VASP.

- **General review of SCF convergence:** The treatment in R. M. Martin, *Electronic Structure:
  Basic Theory and Practical Methods* (Cambridge, 2004), Chapter 9, gives an accessible overview.
  A more mathematical treatment is in E. Cancès, *SCF algorithms for Hartree–Fock electronic
  calculations*, Lecture Notes in Chemistry **74**, 17 (2000).

</details>


## Outlook

Chapters 8–10 together complete the numerical machinery for solving the Kohn–Sham equations at
fixed atomic positions and lattice geometry: iterative subspace diagonalisation solves the inner
eigenvalue problem at each \\(\mathbf{k}\\)-point (Chapter 8), Brillouin-zone sampling and
smearing regularise the occupations and assemble the output density (Chapter 9), and Kerker-preconditioned
Pulay/Broyden mixing drives the electronic SCF cycle to a self-consistent fixed point (this chapter).

With a converged, self-consistent ground-state density in hand, the next step is to evolve the
nuclear coordinates and simulation cell themselves. The **Hellmann–Feynman theorem** and **Cauchy
stress tensor** turn the converged electronic ground state into energy gradients with respect to
atomic positions and lattice strain—requiring careful control of basis-set **Pulay forces** and
**Pulay stress**—and power **structural optimisation** (finding equilibrium geometries under
fixed or variable-cell constraints) and **ab initio molecular dynamics** (following nuclear
trajectories at finite temperature). These topics form the outermost simulation loop; chapters
on them are in preparation.
