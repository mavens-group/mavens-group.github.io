# UV-Vis Absorption Spectroscopy: Band Gap and Particle Size

*You scan nanoparticle films from 250 to 800 nm on a virtual
spectrophotometer, correct them with a blank, and find the type of gap,
its energy and the particle radius.*

## 1. The absorption edge and the Tauc relation

For a semiconducting thin film measured against a matched blank
substrate, the recorded intensity signal $I(\lambda)$ falls away sharply
once the photon energy $h\nu = 1240/\lambda\,(\text{nm, eV})$ exceeds the
material's optical band gap $E_g$. Near the edge, the absorption
coefficient follows a power law in excess energy — the **Tauc
relation**:

$$
(I h\nu)^n = B (h\nu - E_g)
$$

$n$ depends on the joint density of states / momentum-conservation
requirements of the transition: $n = 2$ for an allowed **direct**
transition, $n = 1/2$ for an allowed **indirect** (phonon-assisted)
transition. (Forbidden transitions give $n = 2/3$ or $n = 1/3$, and are
not modeled here.)

![Direct vs indirect band-gap transition](/diagrams/uvvis-transition-diagram.svg)

*Figure 1 — A direct transition (left) conserves crystal momentum,
$\Delta k = 0$, so only a photon is needed. An indirect transition
(right) requires a phonon to bridge the momentum mismatch between the
valence-band maximum and conduction-band minimum, which is why its
absorption onset is weaker and more gradual — reflected in the smaller
exponent, $n = 1/2$.*

Plotting $(Ih\nu)^n$ against $h\nu$ and extrapolating the linear region
to $(Ih\nu)^n = 0$ gives $E_g$ directly. The intensity signal used here
is a stand-in for the absorption coefficient $\alpha$; the two are only
strictly proportional if film thickness and reflection losses are held
constant across the series being compared — formally $\alpha =
2.303\,A/t$ for a film of thickness $t$ and absorbance $A$, and it is
$\alpha$ (not the raw instrument signal) that the Tauc relation is
derived for.

## 2. Choosing n — a diagnostic, not an assumption

Whether a given oxide is "direct" or "indirect" is not always settled in
the literature — anatase TiO₂ is a well-known case where both
assignments have been argued, depending on sample quality and
measurement technique. The defensible approach is to plot $(Ih\nu)^n$
for **both** candidate values of $n$ over the same fit window and keep
whichever gives the more linear result (higher $R^2$); reporting a band
gap without stating the $n$ used, and without justifying it via
linearity, is one of the most common mistakes in the
applied-photocatalysis literature (Makuła, Pacia & Macyk, 2018).

The fit window itself is a second, often under-reported, source of
subjectivity: including points too close to $E_g$ (where noise dominates
the small $(Ih\nu)^n$ values) or too far above it (where the power-law
approximation breaks down) both bias the extrapolated intercept. A fit
window of roughly 0.2–0.6 eV above the apparent edge is a reasonable
default; wider windows should be checked for curvature before trusting
the result.

Real spectra also show a sub-gap **Urbach tail** — an exponential
absorption edge below $E_g$ caused by structural disorder, phonon
broadening, and defect/trap states — which is not modeled in this
simulation. The spread of particle sizes in the film rounds the foot of the
edge in a similar way, so start the fit above the rounded part.

## 3. What the instrument really reads

The measured absorbance contains more than the film:

$$
A_{meas}=A_{film}+A_{substrate}+A_{reflection}+\text{fringes}+\text{noise}.
$$

**Substrate.** It absorbs strongly near 250 nm. A scan of the blank substrate, taken with the same slit, removes it.

**Reflection.** The film reflects a few per cent of the light, which the blank does not. This leaves a small constant. Set the spectrum to zero at a wavelength where the film is clear, far below the gap. An indirect plot is very sensitive to this, because $\sqrt{A\,h\nu}$ magnifies small values.

**Stray light.** About 0.1 % of the light reaching the detector never passed through the film, so no reading can go above $A=3$:

$$
A_{meas}=-\log_{10}\frac{10^{-A}+s}{1+s},\qquad s=0.001 .
$$

Readings above about 2 are already bent and noisy. Choose the film so that the part you fit stays below that.

**Film thickness.** A direct edge rises steeply and saturates in a thick film. An indirect edge is weak and needs a thick one.

**Slit and averaging.** A wide slit and more scans lower the noise. A wide slit also blurs the edge.

**Thin-film interference fringes.** In the clear region, light reflected
from the two faces of the film interferes.

![Thin-film interference schematic](/diagrams/uvvis-interference-diagram.svg)

*Figure 2 — Ray 1 reflects immediately at the top surface; ray 2 makes a
round trip through the film before exiting. Their path-length difference
is approximately $2nt$ (index $n$, thickness $t$), so constructive
interference occurs at $2nt = m\lambda$ for integer $m$ — a ripple whose
spacing shrinks toward shorter wavelength. This is a real, deterministic
optical effect, not noise, and it fades once the film absorbs strongly.*

## 4. Quantum confinement and particle size

As crystallite size approaches the exciton Bohr radius, quantum
confinement raises the effective gap above the bulk value (Efros &
Efros, 1982; Brus, 1984). The full effective-mass (Brus) treatment is:

$$
\Delta E_g(R) = \frac{\hbar^2 \pi^2}{2R^2}\left(\frac{1}{m_e^*} +
\frac{1}{m_h^*}\right) \;-\; \frac{1.8\,e^2}{4\pi\varepsilon_0
\varepsilon_r R}
$$

— a confinement term ($\propto 1/R^2$) and a Coulomb correlation term
($\propto 1/R$) that partly offsets it. **This simulation retains only
the confinement term:**

$$
\Delta E_g(R) = \frac{h^2}{8R^2}\left(\frac{1}{m_e^*} +
\frac{1}{m_h^*}\right), \qquad K_0 = \frac{h^2}{8m_0} \approx
0.377\ \text{eV·nm}^2
$$

a deliberate simplification. It keeps the size ↔ $\Delta E_g$ relation
single-valued and monotonic (no quadratic root selection to
disambiguate), at the cost of somewhat overestimating $R$ relative to
the full Brus equation — particularly at small $R$ and/or low dielectric
constant, where the Coulomb term is proportionally larger.

The effective masses used are **isotropic, bulk, single-band** values;
real oxide band structures are anisotropic and often multi-valley, and
the parabolic-band approximation underlying the effective-mass method
itself breaks down for $R$ below roughly 1–2 nm, where a nanocrystal is
closer to a molecular cluster than a confined bulk band structure.
Tight-binding, $k\cdot p$, or empirical pseudopotential calculations are
the appropriate tools in that regime.

The film holds a **distribution of sizes** (4 to 12 % wide), and each
particle absorbs in proportion to its volume. The edge is therefore
rounded, and the radius you find is the *volume-weighted mean*.

## 5. Using this lab

![UV-Vis analysis workflow](/diagrams/uvvis-workflow-diagram.svg)

*Figure 3 — The full analysis pipeline this lab walks you through: from
raw spectrum, to a diagnostic Tauc fit, to a band gap, to a particle
size via the confinement shift.*

1. **Known sample.** Set a particle radius and learn how the film, the slit and the corrections change the result.
2. **Unknown sample.** You are given the bulk gap and the effective masses of an unnamed oxide. Find the transition type, the gap and the radius.
3. Put the **blank substrate** in the beam, press **Run**, then **Record scan**. Do the same for the films. If you stop a run early, only its whole sweeps are kept. Only recorded scans can be analysed.
4. Subtract the blank, and set the spectrum to zero where the film is clear.
5. Compare both Tauc plots. Over a window about 0.4 eV wide, only the right one is straight.
6. Mark the straight part, and press **Save fit to record**. Repeat with a shifted window and another film.
7. Calculate $\Delta E_g$ and $R$ with uncertainties, and submit.

Your scans, fits and score are kept in **Record Book → My record**.

## 6. Uncertainty and error analysis

### 6.1 Uncertainty of the Tauc intercept

A Tauc line $y=mx+b$ (with $y=(I h\nu)^n$, $x=h\nu$) is extrapolated to $y=0$, giving $E_g=-b/m$. The slope and intercept of a least-squares line are *correlated*, so the uncertainty cannot be obtained from $u_m$ and $u_b$ separately:

$$
u^2(E_g)=\left(\frac{u_b}{m}\right)^2+\left(\frac{b\,u_m}{m^2}\right)^2-\frac{2b}{m^3}\,\mathrm{cov}(m,b).
$$

The correlation is removed by fitting about the centre of the window, $y=\bar y+m(x-\bar x)$. The mean $\bar y$ and the slope are then uncorrelated and

$$
E_g=\bar x-\frac{\bar y}{m},
\qquad
u^2(E_g)=\left(\frac{u_{\bar y}}{m}\right)^2+\left(\frac{\bar y\,u_m}{m^2}\right)^2,
\qquad
u_{\bar y}=\frac{s}{\sqrt n}.
$$

Because the intercept is a long extrapolation, $u(E_g)$ **grows as the window narrows or moves further from $E_g$**. A window that is far from the edge gives a small $R^2$ penalty and a large intercept uncertainty.

### 6.2 The fit window is a systematic uncertainty

The regression error assumes that the data are truly linear over the window. In reality the Tauc plot curves at both ends: the lower end is rounded by the Urbach tail and noise, the upper end by band non-parabolicity and by absorption from other transitions. Moving the window changes $E_g$ by an amount that is not captured by any fit statistic. A defensible procedure is:

1. choose a primary window on the straightest part of the edge;
2. refit with the window shifted by $\pm0.1$ eV and with a narrower window;
3. report the spread of the resulting $E_g$ values as a separate contribution;
4. combine it with the regression error in quadrature.

The regression error is often only a few thousandths of an eV, while the film, the zero and the window can move the gap by 0.01 to 0.03 eV: *those dominate*. A high $R^2$ is not a substitute.

### 6.3 Noise and the choice of $n$

Raising the signal to the power $n$ amplifies relative noise: for $n=2$ the relative noise on $(I h\nu)^2$ is twice that on $I$, and the noise is largest where the signal is smallest, near the edge. This is one reason why a fit that includes the lowest part of the edge is unreliable. The choice between $n=2$ and $n=1/2$ should rest on the linearity of the plot over a window wider than 0.2 eV and on the physics of the material, not on the larger $R^2$ alone: a short window will often give a high $R^2$ for either transform.

### 6.4 Propagation to particle size

With $R=\sqrt{K_0(1/m_e^*+1/m_h^*)/\Delta E}$ and $\Delta E=E_g-E_g^{\mathrm{bulk}}$:

$$
\frac{u_R}{R}=\frac12\sqrt{\left(\frac{u(\Delta E)}{\Delta E}\right)^2+\left(\frac{u_\Sigma}{\Sigma}\right)^2},
\qquad
u(\Delta E)=\sqrt{u^2(E_g)+u^2(E_g^{\mathrm{bulk}})},
$$

where $\Sigma=1/m_e^*+1/m_h^*$ and $u_\Sigma$ is its uncertainty from the effective masses (a 10 % error in both masses gives a 10 % error in $\Sigma$, hence 5 % in $R$).

Three observations:

- **The exponent $-1/2$ halves relative errors**, which helps.
- **$\Delta E$ is a difference.** When the shift is small (large particles), the relative uncertainty of $\Delta E$ diverges and $R$ becomes useless. Size estimates from the optical gap are only meaningful when the shift is several times $u(\Delta E)$.
- **The bulk gap has its own uncertainty.** Literature values for ZnO span a few hundredths of an eV, which dominates $u(\Delta E)$ for a small shift. State the bulk value used and its source.

### 6.5 Systematic model errors

The confinement model drops the Coulomb term, uses isotropic bulk masses and assumes one size. These are errors of the *model*, not of the measurement; they cannot be reduced by a better fit. State their direction (the omitted Coulomb term makes $R$ too large) and whether the result is meant as an estimate or a measurement.

### 6.6 Cross-checking against PXRD

If a PXRD crystallite diameter $D_{\mathrm{XRD}}$ is available, compare $R_{\mathrm{opt}}$ with $D_{\mathrm{XRD}}/2$ using the combined uncertainty,

$$
\frac{\big|R_{\mathrm{opt}}-D_{\mathrm{XRD}}/2\big|}{\sqrt{u_{R}^2+u_{D}^2/4}}.
$$

A value below about 2 means the two are consistent. A larger value is not an error in either technique: it can arise from a size distribution (the two techniques weight the sizes differently), from polycrystalline grains, or from the model errors above.

## 7. Check your understanding

1. Derive $E_g=-b/m$ from the Tauc relation. Which of $u_b$ and $u_m$ is more important when the window is far from $E_g$?
2. Explain why fitting about the window centre removes the covariance between slope and intercept.
3. A student narrows the Tauc window from 0.4 eV to 0.1 eV and $R^2$ rises from 0.990 to 0.999. Has the fit improved? What happens to $u(E_g)$?
4. Why does the noise on $(I h\nu)^2$ exceed that on $I$, and where is the amplification largest?
5. You obtain $E_g=3.742\pm0.019$ eV for ZnO (bulk 3.37 eV, $u=0.03$ eV). Compute $\Delta E$, $u(\Delta E)$ and the relative uncertainty of the radius. Check your result against the worked example in the Record Book guide.
6. Why does the optical size become unreliable for large particles, even if the Tauc fit is excellent?
7. The Tauc plot for $n=2$ is straight over 0.15 eV and the one for $n=1/2$ over 0.35 eV. Which transform would you choose, and what further evidence would you seek?
8. Name two reasons why $R_{\mathrm{opt}}$ and $D_{\mathrm{XRD}}/2$ need not agree even for a perfect experiment.
9. Interference fringes from a thin film modulate the signal. How would they bias a Tauc fit that includes a fringe maximum?

## 8. Limitations of this simulation (state these in any report)

- The edge follows the ideal Tauc law for each particle size. No Urbach tail, excitons or defect absorption are modelled.
- The Coulomb term of the Brus equation is left out, and the masses are isotropic bulk values.
- The refractive index, and so the fringe spacing, is the same for every film.
- The reflection loss is taken as constant with wavelength.
- The gap of Fe₃O₄ is an apparent optical gap of charge-transfer origin, included for comparison only.
- Band gaps and masses are typical teaching values. Check a primary source before quoting them.

## Further reading

- J. Tauc, R. Grigorovici, A. Vancu, *Phys. Status Solidi* 15 (1966)
  627–637.
- Al. L. Efros & A. L. Efros, *Sov. Phys. Semicond.* 16 (1982) 772–775.
- L. E. Brus, *J. Chem. Phys.* 80 (1984) 4403–4409.
- L. E. Brus, *J. Phys. Chem.* 90 (1986) 2555–2560.
- P. Makuła, M. Pacia, W. Macyk, *J. Phys. Chem. Lett.* 9 (2018)
  6814–6817 (on correctly reading a Tauc plot).
- P. Kubelka & F. Munk, *Z. Tech. Phys.* 12 (1931) 593–601
  (diffuse-reflectance alternative to transmission Tauc analysis).
- P. Y. Yu & M. Cardona, *Fundamentals of Semiconductors*, 4th ed.,
  Springer.
