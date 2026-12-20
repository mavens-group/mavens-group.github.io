# Writing your Schrödinger record

The levels you record, your saved fits and your score go into **My record** by themselves. This guide covers what you add, and shows a worked example.

## What to add

| Section | What to write |
|---|---|
| Aim | The system you solved and what you wanted to find out |
| The equation | The Schrödinger equation for this potential, and its boundary conditions |
| Energy levels | How the energy depends on $n$, and what the slope of the straight plot means |
| Wavefunctions | Nodes, symmetry, and where the electron is most likely to be |
| Comparison | Calculated against exact energies |
| Conclusion | What sets the spacing of the levels |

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
