# Writing your UV-Vis record

Your recorded scans, saved fits and score go into **My record** by themselves. This guide covers what you add, and shows a worked example.

## What to add

| Section | What to write |
|---|---|
| Aim | What you will determine from the film |
| Theory | The principle in your own words. The working formulae are already printed |
| Procedure | Why this thickness, slit and averaging, and which scan is the blank |
| Direct or indirect | How straight each Tauc plot is, and over how wide a window |
| Calculations | Gap from the fit, then the shift and the radius |
| Uncertainty | Fit error, window, film and zero, carried through to $R$ |
| Result | Each result as value ± uncertainty, and what the model leaves out |

Save more than one fit. The spread between reasonable fits is your real uncertainty.

On paper the record opens like a book. Your writing is on the right-hand pages and each graph has the facing left-hand page to itself. Sections you leave empty are printed as ruled lines, so you can finish them by hand. Your name, the list of experiments and the page numbers are on the **Index page**. Print on both sides of the paper.

## Worked example: ZnO nanoparticles

Bulk gap 3.37 eV, $m_e^*=0.24$, $m_h^*=0.45$.

### Fit

The direct plot was straight from 3.85 to 4.25 eV. The indirect plot was curved over the same window, so the transition is **direct**.

| Quantity | Value |
|---|---:|
| Slope $m$ | 1.910 |
| Intercept $b$ | −7.147 |
| $E_g=-b/m$ | 3.742 eV |

### Radius

$$
\Delta E=3.742-3.370=0.372\ \text{eV},\qquad
R=\sqrt{\frac{0.376\,(1/0.24+1/0.45)}{0.372}}=2.54\ \text{nm}.
$$

### Uncertainty

| Source | $u(E_g)$ (eV) | How it was found |
|---|---:|---|
| Fit | 0.003 | Standard error of the crossing point |
| Window | 0.010 | Window shifted by ±0.1 eV |
| Film and zero | 0.012 | Thin film compared with the medium film |
| **Combined** | **0.016** | In quadrature |

Because $R\propto\Delta E^{-1/2}$, the relative error is halved:

$$
\frac{u_R}{R}=\frac12\,\frac{0.016}{0.372}=2.2\ \%,\qquad u_R=0.05\ \text{nm}.
$$

**Result:** direct gap, $E_g=3.742\pm0.016$ eV, $R=2.54\pm0.05$ nm.

The bulk gap is taken as exact here. With a literature value you would add its uncertainty to $u(\Delta E)$. Leaving out the Coulomb term makes $R$ too large, and no better fit can correct that.

## Blank template

| Scan | Specimen | Slit (nm) | Averaged | Used as |
|---|---|---:|---:|---|
| 1 | Blank substrate | | | blank |
| 2 | | | | |
| 3 | | | | |

| Fit | Film | Power | Window (eV) | $E_g$ (eV) | $R^2$ |
|---|---|---|---|---:|---:|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

| Quantity | Value | Uncertainty |
|---|---:|---:|
| Transition | | — |
| $E_g$ (eV) | | |
| $\Delta E$ (eV) | | |
| $R$ (nm) | | |
