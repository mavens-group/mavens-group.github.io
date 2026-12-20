# Quantum ESPRESSO

*The runs on this page are real Quantum ESPRESSO 7.5 calculations, done in advance and played back. To run the program yourself, use the Google Colab notebook.*

> For density-functional theory itself, see the **[DFT Class Notes](https://mavens-group.github.io/dft-notes/)**.

## 1. Objective

See how a DFT calculation reaches self-consistency, and test when its result no longer depends on the numerical settings. The four systems are a semiconductor (Si), a magnetic metal (Fe) and two molecules (benzene and ammonia).

## 2. Kohn–Sham calculation

Kohn–Sham density-functional theory replaces the interacting-electron problem by one-electron equations

$$
\left[-\frac{1}{2}\nabla^2+V_{\mathrm{ion}}(\mathbf r)+V_H[n](\mathbf r)+V_{\mathrm{xc}}[n](\mathbf r)\right]\psi_i(\mathbf r)
=\varepsilon_i\psi_i(\mathbf r).
$$

The electron density is reconstructed for a closed-shell system as

$$n(\mathbf r)=2\sum_{i=1}^{N_e/2}|\psi_i(\mathbf r)|^2.$$

Because $V_H$ and $V_{\mathrm{xc}}$ depend on $n$, the equations are solved self-consistently:

1. choose an initial density $n^{(0)}$;
2. construct the Kohn–Sham potential;
3. solve for $\psi_i$ and $\varepsilon_i$;
4. form an output density $n_{\mathrm{out}}$;
5. mix input and output densities; and
6. repeat until the residual and energy meet `conv_thr`.

The graph under the structure plays back the estimated error of a real run, one iteration at a time.

## 3. Plane waves, cutoffs, and pseudopotentials

Under periodic boundary conditions, each orbital is expanded in plane waves,

$$\psi_i(\mathbf r)=\sum_{\mathbf G}c_{i\mathbf G}e^{i\mathbf G\cdot\mathbf r},$$

retaining terms whose kinetic energy satisfies

$$\frac{1}{2}|\mathbf G|^2\le E_{\mathrm{cut}}^{\mathrm{wfc}}.$$

Increasing `ecutwfc` enlarges the basis. `ecutrho` controls the charge-density grid; these PAW inputs use $E_{\mathrm{cut}}^{\mathrm{rho}}=8E_{\mathrm{cut}}^{\mathrm{wfc}}$. A cutoff is acceptable only when the quantity you want, not merely the job, has stopped changing. Pseudopotentials must match the exchange–correlation functional.

## 4. Crystals: k-points

In a crystal the states depend on the wave vector $\mathbf k$, and the energy is an average over the Brillouin zone. The program replaces this average by a sum over an $n\times n\times n$ mesh. A larger mesh is more accurate and slower. Metals such as iron usually need a denser mesh than semiconductors, because some bands are only partly filled, and they also need a small **smearing** of the occupations.

## 5. Molecules: cell size

Quantum ESPRESSO always repeats the cell. To imitate a single molecule, place it in a box large enough that it does not feel its copies. One k-point ($\Gamma$) is then enough. Ammonia has a dipole moment, so its copies interact over longer distances than those of benzene.

## 6. What the results mean

- **Silicon:** the gap is about 0.6 eV, while experiment gives about 1.1 eV. PBE is known to underestimate gaps.
- **Iron:** the spin-up and spin-down densities of states are shifted against each other. The difference in filling gives a moment of about 2.2 μB per atom, close to experiment.
- **Benzene and ammonia:** the HOMO–LUMO gap is a difference of Kohn–Sham levels. It is not the ionisation energy minus the electron affinity, nor the optical gap.

A converged result is free of numerical error, not of the error of the functional.

## 7. Procedure

1. Choose a system and press **Run**. Watch the SCF error fall.
2. Keep the k-points (or box size) fixed and run all five cutoffs. At which one does the energy stop changing by more than about 1 mRy per atom? Does the gap or moment converge sooner?
3. Keep the cutoff fixed, change the k-points or the box size, and draw the graph against it.
4. Look at the density of states.
5. Press **Open in Google Colab**, choose **Runtime → Run all**, and compare your energy with the stored one.

## 8. Check your understanding

1. Why does the total energy need a higher cutoff than the gap?
2. Why do molecules need only the $\Gamma$ point?
3. How can you tell from its density of states that iron is a metal and is magnetic?
4. Your silicon gap is converged to 0.01 eV. Why does it still disagree with experiment?

## Further reading

- P. Giannozzi *et al.*, *J. Phys.: Condens. Matter* **21**, 395502 (2009) and **29**, 465901 (2017).
