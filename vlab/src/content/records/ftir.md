# Writing your ATR-FTIR record

Your scans, fitted bands and score go into **My record** by themselves. This guide covers what you add, and shows a worked example.

## What to add

| Section | What to write |
|---|---|
| Aim | What you will identify and measure |
| Theory | The principle in your own words. The working formulae are already printed |
| Procedure | Resolution, number of scans, the background, and what drying changed |
| Evidence | Bands present **and** bands absent, and what each rules in or out |
| Strongest alternative | The closest other molecule, and the observation that excludes it |
| Calculations | The two bands used, the calculation and its uncertainty |
| Result | Each result with your confidence in it |

A missing band counts as evidence only if the noise was low enough to have shown it.

On paper the record opens like a book. Your writing is on the right-hand pages and each graph has the facing left-hand page to itself. Sections you leave empty are printed as ruled lines, so you can finish them by hand. Your name, the list of experiments and the page numbers are on the **Index page**. Print on both sides of the paper.

## Worked example: PVP on ZnO

### Evidence

| Observation | Class | Why |
|---|---|---|
| Strong band at 1660 cm⁻¹, still there after drying | Diagnostic | Amide I. Water at 1640 cm⁻¹ would have gone |
| No band near 1580 cm⁻¹ | Diagnostic | Excludes chitosan, which also has amide I |
| No strong band near 1050 to 1100 cm⁻¹ | Supporting | Against PEG and chitosan |
| Weak C–H near 2950 cm⁻¹ | Not diagnostic | Every organic molecule has one |
| Band at 460 cm⁻¹ | Diagnostic | Within 12 cm⁻¹ of ZnO only |

**Strongest alternative:** chitosan. It would need bands at 1580 and 1050 cm⁻¹, and neither is there.

### Coverage

Both bands come from the same scan of the dried sample.

| Band | Area $A$ (cm⁻¹) | Position (cm⁻¹) | Strength $S$ |
|---|---:|---:|---:|
| PVP | 3.46 | 1660 | 11.58 |
| ZnO | 10.30 | 460 | 6.81 |

$$
\theta=\frac{3.46\times1.660/11.58}{10.30\times0.460/6.81}=0.71.
$$

The fit errors of the two areas are about 1 % each. Repeating the measurement with a fresh loading moved the result by about 0.02, so $\theta=0.71\pm0.02$ of a full layer. The true value was 0.70.

### Conclusion

ZnO nanoparticles covered with PVP, 0.71 ± 0.02 of a layer. Confidence is high for PVP (one diagnostic band and one diagnostic absence) and good for ZnO (one broad band).

## Blank template

| Band (cm⁻¹) | Width (cm⁻¹) | Area (cm⁻¹) | Assignment | Class of evidence |
|---:|---:|---:|---|---|
| | | | | |
| | | | | |
| | | | | |
| | | | | |

| Quantity | Value | Uncertainty |
|---|---:|---:|
| Surface molecule | | — |
| Oxide | | — |
| Oxide band position (cm⁻¹) | | |
| Coverage (of a layer) | | |
