# Writing your PXRD record

Your recorded peaks, saved analysis and score go into **My record** by themselves. This guide covers what you add, and shows a worked example.

## What to add

| Section | What to write |
|---|---|
| Aim | What you will determine from the sample |
| Theory | The principle in your own words. The working formulae are already printed |
| Procedure | Why you chose the step, count time and slit, and how you calibrated |
| Indexing | Which card matches, which were ruled out, and what any leftover peaks mean |
| Calculations | One Scherrer size in full, then size and strain from your Williamson–Hall fit |
| Uncertainty | Standard errors, degrees of freedom, the matching $t$ factor, and the effect of $K$ |
| Result | Each result as value ± uncertainty, and the limit on phase purity |

Exclude a bad peak with a reason. Never leave it out silently.

On paper the record opens like a book. Your writing is on the right-hand pages and each graph has the facing left-hand page to itself. Sections you leave empty are printed as ruled lines, so you can finish them by hand. Your name, the list of experiments and the page numbers are on the **Index page**. Print on both sides of the paper.

## Worked example: an unknown that turns out to be ZnO

You can reproduce every derived value below from the measured widths.

### Settings

| Setting | Choice | Reason |
|---|---|---|
| Step | 0.04° (1500 steps) | About 20 points across a 0.8° wide peak |
| Count time | 2 s per step (50 min) | $\sqrt2$ better signal-to-noise than 1 s |
| Slit | ½° | Enough intensity, and an instrumental width far below the peak width |
| Calibration | LaB₆, same slit | Gives the instrumental width at each angle |

### Indexing

The peaks at 31.77°, 34.42°, 36.25° and 47.54° match hexagonal ZnO within 0.02°. They rule out CeO₂ (first line 28.55°), anatase TiO₂ (25.28°) and Fe₃O₄ (30.09°). No peaks are left over.

### Peak widths

The instrumental width from the LaB₆ calibration is removed in quadrature, $\beta=\sqrt{\beta_{meas}^2-\beta_{inst}^2}$, with $K=0.9$.

| # | hkl | 2θ (°) | FWHM measured (°) | FWHM instrument (°) | FWHM corrected (°) | Scherrer D (nm) |
|---|---|---:|---:|---:|---:|---:|
| 1 | (100) | 31.77 | 0.795 | 0.076 | 0.791 | 10.4 |
| 2 | (002) | 34.42 | 0.809 | 0.076 | 0.805 | 10.3 |
| 3 | (101) | 36.25 | 0.829 | 0.076 | 0.826 | 10.1 |
| 4 | (102) | 47.54 | 0.923 | 0.077 | 0.920 | 9.4 |

For peak 1, $\beta=0.791^\circ=0.01381$ rad, so $D=K\lambda/(\beta\cos\theta)=(0.9\times0.15406)/(0.01381\times\cos15.885^\circ)=10.4$ nm.

The size falls steadily with angle (mean 10.1 nm, spread 0.4 nm). One size cannot explain that, so strain must be present.

### Williamson–Hall fit

| # | $4\sin\theta$ | $\beta\cos\theta$ (rad) |
|---|---:|---:|
| 1 | 1.0948 | 0.01328 |
| 2 | 1.1835 | 0.01343 |
| 3 | 1.2444 | 0.01369 |
| 4 | 1.6123 | 0.01469 |

| Quantity | Value | Standard error |
|---|---:|---:|
| Slope ($=\varepsilon$) | 0.00278 | 0.00015 |
| Intercept ($=K\lambda/D$) | 0.01020 | 0.00019 |
| $R^2$ | 0.995 | |

This gives $D=13.6$ nm and $\varepsilon=0.28$ %.

### Uncertainty

Four peaks leave only 2 degrees of freedom, so the 95 % interval uses $t=4.30$, not 2:

- $D=13.6\pm1.1$ nm
- $\varepsilon=0.28\pm0.06$ %

In the answer form, enter the standard error (1σ) instead. Give the 95 % interval in your written record.

More peaks would narrow both. The Scherrer constant adds a systematic error that the fit cannot show, because $D\propto K$.

The Scherrer sizes (about 10 nm) are smaller than the Williamson–Hall size because Scherrer counts strain broadening as size broadening.

### Conclusion

The sample is ZnO with $D=13.6\pm1.1$ nm and $\varepsilon=0.28\pm0.06$ % (95 %). No second phase was seen, but a few per cent could be present below the detection limit. The true values were 14 nm and 0.30 %, inside both intervals.

## Blank template

| # | hkl | 2θ (°) | FWHM measured (°) | FWHM corrected (°) | Scherrer D (nm) |
|---|---|---:|---:|---:|---:|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |

| Quantity | Value | Uncertainty |
|---|---:|---:|
| Primary phase | | — |
| Impurity | | — |
| $D$ (nm) | | |
| $\varepsilon$ (%) | | |
| $a$ (Å) | | |
| $c$ (Å) | | |
