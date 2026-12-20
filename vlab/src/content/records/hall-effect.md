# Writing your Hall-effect record

Your readings, saved fits and score go into **My record** by themselves. This guide covers what you have to add, and gives a blank template for working on paper.

## What a good record contains

| Section | What to write |
|---|---|
| Aim | The quantities you will determine and the uncertainty you aim for |
| Choice of settings | Why you chose each current, field and temperature |
| Readings | Filled in for you. Exclude a bad reading with a reason; never ignore it silently |
| Fits | Press **Save fit to record** for the fits you use |
| Calculation | One full calculation for each quantity, with units |
| Uncertainty | A budget showing which term dominates |
| Discussion | The extrinsic and intrinsic regions, and any change of sign |
| Conclusion | Each result as value ± uncertainty |

## Before you start

1. Which sign changes separate the Hall voltage from the misalignment and thermal offsets?
2. In which temperature range do you find the doping, and in which the band gap?
3. How will you check that the current is not heating the sample?

## Blank template

### Four-polarity set

$T=$ ______ K, $\;I=$ ______ mA, $\;B=$ ______ T

| | $+I,+B$ | $+I,-B$ | $-I,+B$ | $-I,-B$ | Combined |
|---|---:|---:|---:|---:|---:|
| $V_H$ (mV) | | | | | |
| $V_L$ (mV) | | | | | |

### Results

| Quantity | Formula | Value | Uncertainty |
|---|---|---:|---:|
| $R_H$ at 80 K (m³ C⁻¹) | slope × $t$ | | |
| Doping type | sign of $R_H$ at 80 K | | — |
| $N$ (m⁻³) | $1/(e\lvert R_H\rvert)$ | | |
| $\rho$ at 80 K (Ω m) | $(V_L/I)(wt/L)$ | | |
| $\mu_H$ at 80 K (m² V⁻¹ s⁻¹) | $\lvert R_H\rvert/\rho$ | | |
| $E_g$ (eV) | $2000\,k_B$ × slope | | |

### Uncertainty budget for $N$

| Source | Relative uncertainty |
|---|---:|
| Slope of the fit | |
| Thickness $t$ | |
| Field calibration | |
| **Combined** | |

## Questions for the discussion

1. Compare your material with literature values of $E_g$ and mobility. Do they agree within $2u$?
2. How much does $E_g$ change if you start the fit 30 K higher? What does that tell you?
3. What would you have concluded from a single reading, without reversing anything?
