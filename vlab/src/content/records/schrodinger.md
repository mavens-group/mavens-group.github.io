# Writing your Schrödinger record

The levels you record, your saved fits and your score go into **My record** by themselves. This guide covers what you add, and shows a worked example.

## What to add

| Section | What to write |
|---|---|
| Aim | The system you solved and what you wanted to find out |
| Theory | The Schrödinger equation for this potential, and its boundary conditions |
| Procedure | What you set, varied and recorded |
| Calculations | How the energy depends on $n$, and what the slope of the straight plot means |
| Wavefunctions | Nodes, symmetry, and where the electron is most likely to be |
| Comparison and uncertainty | Your values against the exact ones or the formula |
| Result | The value with its uncertainty, and what it shows |

On paper the record opens like a book. Your writing is on the right-hand pages and each graph has the facing left-hand page to itself. Sections you leave empty are printed as ruled lines, so you can finish them by hand. Your name, the list of experiments and the page numbers are on the **Index page**. Print on both sides of the paper.

## Worked example: infinite well, $L=1$ nm

| $n$ | $E_n$ (eV) | $E_n/E_1$ | Nodes |
|---:|---:|---:|---:|
| 1 | 0.376 | 1 | 0 |
| 2 | 1.504 | 4 | 1 |
| 3 | 3.384 | 9 | 2 |
| 4 | 6.017 | 16 | 3 |

$E_n/E_1=n^2$, so $E$ plotted against $n^2$ is a straight line through the origin. Its slope is $E_1=0.376$ eV.

**Photon for $1\to2$:** $1.504-0.376=1.128$ eV, a wavelength of $1240/1.128=1099$ nm, in the infrared.

## Worked example: an unknown system

Measured levels: 0.589, 2.344, 5.301 and 9.378 eV.

1. The spacings grow: 1.76, 2.96 and 4.08 eV. An oscillator would have equal spacings, and an atom shrinking negative ones. It is an infinite well.
2. $E$ against $n^2$ is straight with slope $0.587\pm0.001$ eV.
3. $L=\sqrt{0.3760/0.587}=0.800$ nm. The relative error of $L$ is half that of the slope, so $u_L=0.001$ nm.

**Result:** an infinite well with $L=0.800\pm0.001$ nm.

## Worked example: an unknown double well

Seven splittings between $V_0=8$ and 24 eV, each uncertain by 4 %.

1. $\ln(\Delta E/V_0^{3/4})$ against $\sqrt{V_0}$ has the slope $-2.31\pm0.02$ per $\sqrt{\text{eV}}$.
2. $a=2.31/6.83=0.338$ nm. The fit adds 0.003 nm to the uncertainty.
3. The formula itself is good to about 3 %, or 0.010 nm. This is the larger part.

**Result:** $a=0.338\pm0.010$ nm. Using $\ln\Delta E$ alone would have given 0.28 nm, far outside this range.

## Blank template

System: ____________________ $\;$ Size ($L$, $\hbar\omega$ or $Z$): ____________

| $n$ | Calculated $E_n$ (eV) | Exact $E_n$ (eV) | Nodes | Most likely position |
|---:|---:|---:|---:|---|
| | | | | |
| | | | | |
| | | | | |
| | | | | |

| Plot | Straight? | Slope (eV) |
|---|---|---:|
| $E$ against $n$ | | |
| $E$ against $n^2$ | | |
| $E$ against $1/n^2$ | | |

| $V_0$ (eV) | $\Delta E$ (meV) | $\sqrt{V_0}$ | $\ln(\Delta E/V_0^{3/4})$ |
|---:|---:|---:|---:|
| | | | |
| | | | |
| | | | |
