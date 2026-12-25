# One-Dimensional Schrödinger Equation with the Numerov Method

*The lab solves the Schrödinger equation for an electron in the three standard systems of a first course: the infinite square well, the harmonic oscillator and the hydrogen atom. Every energy and wavefunction is calculated numerically and shown beside the exact result. A second experiment follows an electron that tunnels between two wells.*

| System | Exact energy | Lowest state |
|---|---|---|
| Infinite well of width $L$ | $E_n=\dfrac{n^2\pi^2\hbar^2}{2mL^2}=\dfrac{0.376\,n^2}{L^2}$ eV ($L$ in nm) | $n=1$ |
| Harmonic oscillator | $E_n=\hbar\omega\,(n+\tfrac12)$ | $n=0$ |
| Hydrogen atom (charge $Z$) | $E_n=-\dfrac{13.6\,Z^2}{n^2}$ eV | $n=1$ |

## 1. Aim

The numerical task is to find the special energies for which a solution of the time-independent Schrödinger equation satisfies both boundary conditions:

$$
-\frac{\hbar^2}{2m}\frac{d^2\psi}{dx^2}+V(x)\psi(x)=E\psi(x).
$$

Rearranging gives

$$
\psi''(x)=q(x;E)\psi(x),
\qquad
q(x;E)=\frac{2m}{\hbar^2}[V(x)-E].
$$

The formulas below use dimensionless units. The page converts the results to eV and nm

$$
\hbar=1,\qquad m=1,
$$

so the equation solved by the program is

$$
\boxed{\psi''(x)=2[V(x)-E]\psi(x)}
\qquad\text{or}\qquad
\boxed{q(x;E)=2[V(x)-E]}.
$$

An arbitrary trial energy normally produces a solution that misses the far boundary or diverges. An eigenvalue is located when the boundary residual vanishes.

---

## 2. Derivation of the Numerov formula

### 2.1 Uniform spatial grid

Divide the domain into equally spaced points

$$
x_i=x_0+ih,\qquad h=x_{i+1}-x_i,
$$

and write

$$
\psi_i=\psi(x_i),\qquad q_i=q(x_i;E).
$$

Taylor expansion about $x_i$ gives

$$
\psi_{i+1}
=\psi_i+h\psi_i'
+\frac{h^2}{2}\psi_i''
+\frac{h^3}{6}\psi_i'''
+\frac{h^4}{24}\psi_i^{(4)}
+\frac{h^5}{120}\psi_i^{(5)}
+O(h^6),
$$

and

$$
\psi_{i-1}
=\psi_i-h\psi_i'
+\frac{h^2}{2}\psi_i''
-\frac{h^3}{6}\psi_i'''
+\frac{h^4}{24}\psi_i^{(4)}
-\frac{h^5}{120}\psi_i^{(5)}
+O(h^6).
$$

Adding the two expansions removes the odd derivatives:

$$
\psi_{i+1}-2\psi_i+\psi_{i-1}
=h^2\psi_i''
+\frac{h^4}{12}\psi_i^{(4)}
+O(h^6).
$$

### 2.2 Eliminate the fourth derivative

Because $\psi''=q\psi$,

$$
\psi^{(4)}=(q\psi)''.
$$

A centered second difference for $q\psi$ is

$$
(q\psi)_i''
=\frac{q_{i+1}\psi_{i+1}-2q_i\psi_i+q_{i-1}\psi_{i-1}}{h^2}
+O(h^2).
$$

Substituting this into the Taylor result gives

$$
\psi_{i+1}-2\psi_i+\psi_{i-1}
=h^2q_i\psi_i
+\frac{h^2}{12}
\left(q_{i+1}\psi_{i+1}-2q_i\psi_i+q_{i-1}\psi_{i-1}\right)
+O(h^6).
$$

Collecting the terms at $i-1$, $i$, and $i+1$:

$$
\left(1-\frac{h^2q_{i+1}}{12}\right)\psi_{i+1}
-2\left(1+\frac{5h^2q_i}{12}\right)\psi_i
+\left(1-\frac{h^2q_{i-1}}{12}\right)\psi_{i-1}
=O(h^6).
$$

Solving for the next wavefunction value produces the recurrence used in the lab:

$$
\boxed{
\psi_{i+1}
=
\frac{
2\left(1+\frac{5h^2q_i}{12}\right)\psi_i
-\left(1-\frac{h^2q_{i-1}}{12}\right)\psi_{i-1}
}{
1-\frac{h^2q_{i+1}}{12}
}
}.
$$

Numerov is efficient for the Schrödinger equation because there is no first-derivative term. For smooth $q(x)$, the recurrence has sixth-order accuracy in the grid spacing.

### 2.3 Why two starting values are required

The recurrence calculates $\psi_{i+1}$ from $\psi_i$ and $\psi_{i-1}$, so both $\psi_0$ and $\psi_1$ must be supplied. Only their ratio matters before normalization: multiplying both by a constant multiplies the entire solution by that constant without changing the eigenvalue.

The second starting value is obtained from a Taylor expansion consistent with the selected boundary condition. The exact starting series used for each system is derived below.

---

## 3. Complete Numerov eigenvalue algorithm

### 3.1 Inputs and outputs

**Inputs:** potential $V(x)$; requested state index $n$; spatial interval $[x_0,x_N]$; number of intervals $N$; energy search interval $[E_{\min},E_{\max}]$; and the boundary or parity condition.

**Outputs:** numerical eigenvalue $E_n$; normalized grid values $\{\psi_i\}_{i=0}^{N}$; boundary residual; and interior-node count.

The calculation has three nested parts: `SHOOT(E)` propagates one trial wavefunction, the energy search repeatedly calls `SHOOT(E)` to locate a zero of its boundary residual, and post-processing constructs and normalizes the final state.

### 3.2 Trial-energy propagation: `SHOOT(E)`

For each trial energy, carry out the following steps:

1. Construct the uniform grid

   $$x_i=x_0+ih,\qquad h=\frac{x_N-x_0}{N}.$$

2. Evaluate

   $$V_i=V(x_i),\qquad q_i=2(V_i-E)$$

   at every grid point.
3. Set $\psi_0$ and $\psi_1$ from the appropriate starting series:
   - left-wall Dirichlet series for the infinite well;
   - even-parity origin series for even oscillator states; or
   - odd-parity origin series for odd oscillator states.
4. For $i=1,2,\ldots,N-1$, propagate

   $$
   \psi_{i+1}
   =
   \frac{
   2\left(1+\frac{5h^2q_i}{12}\right)\psi_i
   -\left(1-\frac{h^2q_{i-1}}{12}\right)\psi_{i-1}
   }{
   1-\frac{h^2q_{i+1}}{12}
   }.
   $$

5. Return the complete trial array and the far-boundary residual

   $$R(E)=\psi_N.$$

The trial amplitude is arbitrary. Therefore only the zero and sign of $R(E)$ are relevant during the energy search; its raw magnitude depends on the selected starting amplitude.

### 3.3 Bracket an eigenvalue

Divide $[E_{\min},E_{\max}]$ into $M=240$ equal energy subintervals. Evaluate `SHOOT(E)` successively and store every adjacent pair $(E_j,E_{j+1})$ satisfying

$$R(E_j)R(E_{j+1})<0.$$

Each sign change brackets a zero of the shooting residual. The lab does not use the exact energies in its search. It counts nodes instead: the trial wave at energy $E$ has as many nodes as there are levels below $E$, so level $n$ is the energy at which the next node appears.

### 3.4 Refine the root by bisection

Let $a$ and $b$ be the selected bracket and let $R_a=R(a)$. Repeat:

1. Set

   $$c=\frac{a+b}{2}$$

   and calculate $R_c=R(c)$ with a complete Numerov propagation.
2. If $R_aR_c\le0$, the root lies in $[a,c]$, so set $b\leftarrow c$.
3. Otherwise, the root lies in $[c,b]$, so set $a\leftarrow c$ and $R_a\leftarrow R_c$.
4. Stop when $b-a<10^{-14}$ or after 90 bisection iterations.
5. Take

   $$E_n=\frac{a+b}{2}$$

   and call `SHOOT(E_n)` once more to generate the final unnormalized state.

Bisection is used because the residual can vary steeply and even diverge away from an eigenvalue, whereas a valid sign-changing bracket makes bisection robust.

### 3.5 Reconstruct, normalize, and validate

For the well, the propagated array already spans the complete domain. For the oscillator, reflect the positive-half array using the required parity before normalization. Evaluate the norm with the composite trapezoidal rule:

$$
I
\approx
\sum_{i=1}^{N}
\frac{x_i-x_{i-1}}{2}
\left(\psi_{i-1}^2+\psi_i^2\right),
\qquad
\psi_i^{(\mathrm{norm})}=\frac{\psi_i}{\sqrt{I}}.
$$

Choose an overall phase convention if desired; multiplying an eigenfunction by $-1$ does not change the physical state. Finally verify:

- $|R(E_n)|$ is small;
- the wavefunction obeys its wall condition or parity;
- the well state has $n-1$ interior nodes, or oscillator state $n$ has $n$ nodes; and
- refining the spatial grid does not materially change $E_n$.

### 3.6 Pseudocode

```text
NUMEROV_EIGENSTATE(V, state n, domain, N, energy_range, boundary_type)
    h  ← (x_end - x_start) / N
    xᵢ ← x_start + i h                         for i = 0 ... N

    function SHOOT(E)
        qᵢ ← 2 [V(xᵢ) - E]                    for i = 0 ... N
        (ψ₀, ψ₁) ← START_VALUES(E, h, boundary_type)

        for i ← 1 ... N - 1
            A ← 1 - h² qᵢ₋₁ / 12
            B ← 2 (1 + 5 h² qᵢ / 12)
            C ← 1 - h² qᵢ₊₁ / 12
            ψᵢ₊₁ ← (B ψᵢ - A ψᵢ₋₁) / C
        end for

        return (ψ, R = ψ_N)
    end function

    brackets ← empty list
    split energy_range into M = 240 adjacent intervals
    for each adjacent pair (Eⱼ, Eⱼ₊₁)
        if SHOOT(Eⱼ).R × SHOOT(Eⱼ₊₁).R < 0
            append (Eⱼ, Eⱼ₊₁) to brackets
        end if
    end for

    (a, b) ← bracket corresponding to state n
    Rₐ ← SHOOT(a).R

    repeat at most 90 times
        c  ← (a + b) / 2
        R꜀ ← SHOOT(c).R
        if Rₐ R꜀ ≤ 0 then b ← c
        else a ← c; Rₐ ← R꜀
    until b - a < 10⁻¹⁴

    Eₙ ← (a + b) / 2
    ψ  ← SHOOT(Eₙ).ψ
    if half-domain shooting then reflect ψ with parity (-1)ⁿ
    ψ  ← ψ / sqrt(TRAPEZOIDAL_INTEGRAL(|ψ|²))
    verify residual, boundary/parity, node count, and grid convergence
    return (Eₙ, ψ)
END
```

This pseudocode separates the differential-equation propagation from the eigenvalue search. That distinction is essential: Numerov computes $\psi(x)$ for a supplied $E$; the shooting-and-bisection loop is what determines the allowed energy.

---

## 4. Application I: infinite square well

### 4.1 Potential and boundary conditions

For a well of width $L$ centered at the origin,

$$
V(x)=
\begin{cases}
0, & |x|<L/2,\\
\infty, & |x|\ge L/2.
\end{cases}
$$

An infinite potential forces the wavefunction to vanish at both walls:

$$
\boxed{\psi(-L/2)=0,\qquad \psi(L/2)=0}.
$$

The numerical domain contains the interior of the well:

$$
x_i=-\frac{L}{2}+ih,
\qquad
h=\frac{L}{N}.
$$

Inside the well, $V=0$, and therefore

$$
q_i=-2E.
$$

### 4.2 Well-specific Numerov recurrence

Since $q$ is constant, substituting $q=-2E$ into the general formula gives

$$
\boxed{
\psi_{i+1}
=
\frac{
2\left(1-\frac{5Eh^2}{6}\right)\psi_i
-\left(1+\frac{Eh^2}{6}\right)\psi_{i-1}
}{
1+\frac{Eh^2}{6}
}
}.
$$

This is the formula propagated from the left wall to the right wall.

### 4.3 Starting values at the left wall

Set

$$
\psi_0=\psi(-L/2)=0.
$$

The initial slope is arbitrary, so choose $\psi'(-L/2)=1$. Close to the wall, the equation is $\psi''=-2E\psi$. Expanding about the wall gives

$$
\psi(h)
=h-\frac{E}{3}h^3+\frac{E^2}{30}h^5+O(h^7).
$$

Thus the implementation starts with

$$
\boxed{
\psi_0=0,\qquad
\psi_1=h-\frac{E}{3}h^3+\frac{E^2}{30}h^5
}.
$$

### 4.4 Shooting condition and eigenvalues

For every trial energy, Numerov propagation returns the right-wall residual

$$
R_{\mathrm{well}}(E)=\psi(L/2;E).
$$

The eigenvalue condition is

$$
\boxed{R_{\mathrm{well}}(E_n)=0}.
$$

The known neighboring energy levels supply a safe bracket, which is scanned and bisected. The analytic reference is

$$
\boxed{
E_n^{(\mathrm{exact})}
=\frac{n^2\pi^2}{2L^2},
\qquad n=1,2,3,\ldots
}.
$$

The numerical result is not replaced by this expression: the final plotted wavefunction is propagated at the root found from $R_{\mathrm{well}}(E)$.

### 4.5 Physical checks

The exact normalized solution is

$$
\psi_n(x)
=\sqrt{\frac{2}{L}}
\sin\left[
\frac{n\pi}{L}\left(x+\frac{L}{2}\right)
\right].
$$

It provides three useful checks:

- the $n$th state has $n-1$ interior nodes;
- $E_n/E_1=n^2$;
- changing the width produces $E_n\propto L^{-2}$.

---

## 5. Application II: one-dimensional harmonic oscillator

### 5.1 Potential and differential equation

The potential is

$$
V(x)=\frac{1}{2}\omega^2x^2.
$$

Consequently,

$$
q(x;E)=2\left(\frac{1}{2}\omega^2x^2-E\right)
=\omega^2x^2-2E,
$$

and the equation propagated by Numerov is

$$
\boxed{
\psi''(x)=\left(\omega^2x^2-2E\right)\psi(x)
}.
$$

Substitution into the general recurrence gives

$$
\boxed{
\psi_{i+1}
=
\frac{
2\left[1+\frac{5h^2}{12}(\omega^2x_i^2-2E)\right]\psi_i
-\left[1-\frac{h^2}{12}(\omega^2x_{i-1}^2-2E)\right]\psi_{i-1}
}{
1-\frac{h^2}{12}(\omega^2x_{i+1}^2-2E)
}
}.
$$

### 5.2 Finite domain and parity

The physical boundary condition is

$$
\psi(x)\rightarrow0\qquad\text{as}\qquad |x|\rightarrow\infty.
$$

A calculation must use a finite endpoint. A good choice for low states is

$$
X_{\max}=\frac{7}{\sqrt{\omega}}.
$$

 The $1/\sqrt{\omega}$ scaling keeps the boundary far from the classically important region as the oscillator width changes.

Because $V(x)$ is even, eigenfunctions have definite parity:

$$
\psi_n(-x)=(-1)^n\psi_n(x).
$$

This allows stable half-domain shooting from the origin.

### 5.3 Even-state initialization

For even $n$,

$$
\psi(0)=1,\qquad \psi'(0)=0.
$$

Writing an even series $\psi(x)=a_0+a_2x^2+a_4x^4+\cdots$ and substituting it into

$$
\psi''=(\omega^2x^2-2E)\psi
$$

gives

$$
a_0=1,\qquad
a_2=-E,\qquad
a_4=\frac{\omega^2+2E^2}{12}.
$$

Therefore the two Numerov starting values are

$$
\boxed{
\psi_0=1,\qquad
\psi_1
=1-Eh^2+\frac{\omega^2+2E^2}{12}h^4
}
$$

### 5.4 Odd-state initialization

For odd $n$,

$$
\psi(0)=0,\qquad \psi'(0)=1,
$$

where the slope is again an arbitrary pre-normalization choice. Using the odd series $\psi(x)=x+a_3x^3+a_5x^5+\cdots$ gives

$$
a_3=-\frac{E}{3},
\qquad
a_5=\frac{\omega^2}{20}+\frac{E^2}{30}.
$$

Thus

$$
\boxed{
\psi_0=0,\qquad
\psi_1
=h-\frac{E}{3}h^3
+\left(\frac{\omega^2}{20}+\frac{E^2}{30}\right)h^5
}
$$

### 5.5 Shooting condition and reflection

For each trial energy, the half-domain residual is

$$
R_{\mathrm{HO}}(E)=\psi(X_{\max};E).
$$

The finite-domain approximation to the bound-state condition is

$$
\boxed{R_{\mathrm{HO}}(E_n)=0}.
$$

Bisect until the residual vanishes. After convergence, the positive-half solution is reflected:

$$
\psi(-x)=
\begin{cases}
\phantom{-}\psi(x), & n\ \text{even},\\
-\psi(x), & n\ \text{odd}.
\end{cases}
$$

The full wavefunction is then normalized over $[-X_{\max},X_{\max}]$.

The analytic reference spectrum is

$$
\boxed{
E_n^{(\mathrm{exact})}
=\omega\left(n+\frac{1}{2}\right),
\qquad n=0,1,2,\ldots
}.
$$

The ground state has the nonzero zero-point energy $E_0=\omega/2$, adjacent levels are separated by $\omega$, and state $n$ has exactly $n$ nodes.

---

## 6. Application III: the hydrogen atom

### 6.1 The radial equation

The potential depends only on the distance $r$ from the nucleus, so $\psi=R(r)\,Y_{lm}(\theta,\phi)$. With $u(r)=r\,R(r)$ the problem becomes one-dimensional. In atomic units,

$$
\boxed{u''(r)=\left[\frac{l(l+1)}{r^2}-\frac{2Z}{r}-2E\right]u(r)},\qquad u(0)=0,\quad u(\infty)=0.
$$

The first term is the centrifugal barrier. It keeps electrons with $l>0$ away from the nucleus.

### 6.2 A grid that suits the atom

The wave changes quickly near the nucleus and slowly far away. With $r=e^{t}$ and $u=\sqrt r\,y$,

$$
y''(t)=\left[(l+\tfrac12)^2+2r^2\left(-\frac Zr-E\right)\right]y(t),
$$

which has no singularity and again suits Numerov's method.

### 6.3 Energies and nodes

$$
\boxed{E_n=-\frac{13.6\ \text{eV}\;Z^2}{n^2}},\qquad n=1,2,3,\ldots,\qquad l=0,1,\ldots,n-1.
$$

- The energy does not depend on $l$. Solve $l=0$ and then $l=1$ and compare: $E_2$ is the same in both.
- $u(r)$ has $n-l-1$ nodes between the nucleus and infinity.
- $u^2(r)$ is the probability of finding the electron per unit distance from the nucleus. For the ground state it peaks at the Bohr radius, $a_0=0.0529$ nm.
- The levels crowd together towards $E=0$. Above that the electron is free.

## 7. Application IV: the double well and tunnelling

### 7.1 Two wells and a barrier

The second experiment of the lab puts one electron in the potential

$$
V(x)=V_0\left(\frac{x^2}{a^2}-1\right)^2 .
$$

It has two equal wells at $x=\pm a$ and a barrier of height $V_0$ between them. There is no simple exact solution, so here the numerical method is needed.

The potential is symmetric, so every state is even or odd. The two lowest states look almost the same inside the wells. The even one, $\psi_0$, has the same sign in both, and the odd one, $\psi_1$, changes sign in the middle. Their energies differ by a small **splitting** $\Delta E=E_1-E_0$.

### 7.2 The swing from well to well

An electron released in the left well is in neither state. It is in the sum $(\psi_0+\psi_1)/\sqrt2$, whose two parts run out of step. The probability of finding it on the left is

$$
P_{\text{left}}(t)\approx\tfrac12+\tfrac12\cos\frac{\Delta E\,t}{\hbar},
$$

so it crosses the barrier and comes back in the time $T=h/\Delta E$, although its energy is below $V_0$. Measuring $T$ gives $\Delta E$. The ammonia molecule does the same: its nitrogen atom tunnels through the plane of the hydrogens.

### 7.3 How the splitting depends on the barrier

The wave decays inside the barrier. The semiclassical (WKB) exponent is

$$
S=\frac1\hbar\int_{-a}^{a}\sqrt{2mV(x)}\,dx=\frac{4a\sqrt{2mV_0}}{3\hbar}=6.83\,a\sqrt{V_0}\qquad(a\text{ in nm},\ V_0\text{ in eV}),
$$

and the splitting for a high barrier is

$$
\Delta E\approx2\hbar\omega\sqrt{\frac{6S}{\pi}}\;e^{-S},\qquad \omega=\sqrt{\frac{8V_0}{ma^2}} .
$$

Since $\omega\propto\sqrt{V_0}$ and $\sqrt S\propto V_0^{1/4}$,

$$
\boxed{\ \ln\frac{\Delta E}{V_0^{3/4}}=\text{const}-6.83\,a\sqrt{V_0}\ }
$$

Plotted against $\sqrt{V_0}$ this is a straight line whose slope gives $a$. A plot of $\ln\Delta E$ alone also looks straight, but its slope contains the slow growth of $V_0^{3/4}$ and gives an $a$ that is about 15 to 22 % too small. **A straight line does not prove that the model behind it is right.**

The formula leaves out terms of relative size $1/S$. In the range of this lab the slope then gives $a$ to about 3 %, always slightly too small. Include this in your uncertainty: it does not shrink when you take more readings.

## 8. Reading the pictures

- **All energy levels** draws the potential and each wavefunction at the height of its energy. The waves are scaled to fit between the levels, so compare their shapes there, not their heights.
- **Wavefunction $\psi$** shows one state, normalised, with the exact wave as a broad band underneath. If the calculation is right, the line runs along the middle of the band.
- **Probability $|\psi|^2$** is what an experiment would find. Its total area is 1. The sign of $\psi$ has no direct meaning.

For hydrogen the curves are $rR(r)$ and $(rR)^2$.

| System | Nodes of state $n$ | Spacing between levels |
|---|---|---|
| Infinite well | $n-1$ | grows with $n$ |
| Harmonic oscillator | $n$ | always $\hbar\omega$ |
| Hydrogen atom | $n-l-1$ | shrinks with $n$ |

**Why the spacings differ.** A state with higher energy has a shorter wavelength but may also have more room. In the well the room is fixed. In the oscillator it grows just fast enough to keep the spacing equal. In the atom it grows much faster, so the levels crowd together.

## 9. Using this lab

1. Choose a system, set its size and the **highest n**, and press **Run**. The levels are solved one after another.
2. Compare the calculated and exact energies of each state, and count its nodes.
3. Look at $\psi$ and $|\psi|^2$ for the lowest and the highest state. For large $n$ in the well, $|\psi|^2$ is spread almost evenly, as for a classical particle.
4. Press **Record levels**, then plot $E$ against $n$, $n^2$ and $1/n^2$. Only one is straight.
5. Change the size of the system and see how the energies respond: $1/L^2$, $\hbar\omega$ or $Z^2$.
6. Switch to an **unknown system**. Measure its levels, decide which of the three it is, and find its $L$, $\hbar\omega$ or $Z$ from the slope.
7. Choose **Tunnelling**. Run the double well at several barrier heights from 8 to 24 eV, record each splitting, and compare the two plots with the known $a$.
8. Switch to an **unknown double well** and find its $a$ with an honest uncertainty.

## 10. Numerical limitations

- The oscillator and the atom are cut off at a large but finite distance.
- Integrating outwards through a forbidden region lets the growing solution creep in. The lab therefore comes in from both ends and joins the two pieces inside the well.
- Calculated energies agree with the exact ones to better than 0.01 %.
- Spin, relativity and the motion of the nucleus are left out.

---

## 11. Convergence, error scaling and uncertainty

### 11.1 Expected order

Eliminating the fourth-derivative term in Section 2 leaves a local truncation error of order $h^6$ per step. Accumulated over $N\sim1/h$ steps this gives a global error of order $h^4$, and an eigenvalue error of the same order:

$$
\epsilon_E(h)\approx C\,h^4,
\qquad
\frac{\epsilon_E(h)}{\epsilon_E(h/2)}\approx2^4=16.
$$

A convergence check is the only way to know that the code actually achieves this. Agreement with an analytic eigenvalue at *one* grid shows that the answer is close; agreement with the correct *rate* shows that the method is implemented correctly.

### 11.2 Measured convergence

Relative energy error $\epsilon_E$ against the number of grid intervals $N$, obtained with a Numerov solver on the unit-width well ($L=1$) and on the oscillator ($\omega=1$):

| Problem | $N=25$ | $N=50$ | $N=100$ | $N=200$ | $N=400$ |
|---|---:|---:|---:|---:|---:|
| Well, $n=1$ | $1.0\times10^{-6}$ | $6.5\times10^{-8}$ | $4.1\times10^{-9}$ | $2.6\times10^{-10}$ | $1.4\times10^{-11}$ |
| Well, $n=6$ | $1.4\times10^{-3}$ | $8.5\times10^{-5}$ | $5.3\times10^{-6}$ | $3.3\times10^{-7}$ | $2.1\times10^{-8}$ |

| Problem | $N=50$ | $N=100$ | $N=200$ | $N=400$ | $N=800$ |
|---|---:|---:|---:|---:|---:|
| Oscillator, $n=3$ | $2.7\times10^{-5}$ | $1.7\times10^{-6}$ | $1.1\times10^{-7}$ | $6.6\times10^{-9}$ | $4.1\times10^{-10}$ |
| Oscillator, $n=0$ | $1.4\times10^{-7}$ | $8.9\times10^{-8}$ | $8.6\times10^{-9}$ | $6.4\times10^{-10}$ | $4.2\times10^{-11}$ |

Observations to be able to explain:

1. **The ratio of successive errors is 16** for the well and for oscillator $n=3$, confirming $O(h^4)$.
2. **Higher states need finer grids.** For $n=6$ the wavefunction has 5 nodes, so a given $h$ resolves fewer points per wavelength; at $N=25$ the error is a thousand times that of $n=1$. For the well the *absolute* error grows roughly as $n^{6}$ and the *relative* error as $n^{4}$ (the table shows a factor of about 1300 between $n=1$ and $n=6$, close to $6^4=1296$), because the neglected terms scale with the sixth derivative, $\psi^{(6)}\propto n^6$, while $E_n\propto n^2$.
3. **The $n=0$ oscillator ratio is about 1.6 and then 10 and 14 before reaching 15.** At coarse grids a second, non-$h^4$ error is present. This is consistent with the finite domain and the finite tolerance of the root search, though the lab did not isolate which. It is a reminder not to read one run, or one ratio, as proof.
### 11.3 Other error sources

| Source | Effect | How to test |
|---|---|---|
| Finite boundary $X_{\max}$ (oscillator) | forces $\psi(X_{\max})=0$ instead of decay; the error shrinks very rapidly as $X_{\max}$ grows | repeat with a larger $X_{\max}$ and see whether $E$ changes |
| Root-search tolerance | limits $E$ regardless of the grid | tighten the bisection tolerance |
| Outward-shooting instability | the growing solution contaminates the tail in the forbidden region | compare with shooting from both ends and matching at a turning point |
| Round-off | negligible at these grids, but grows if $h$ is made extremely small | not an issue for $N\lesssim10^{5}$ |

### 11.4 Richardson extrapolation

Because the error has the known form $Ch^4$, two runs give an improved estimate and an error bar without any analytic value. With $E(h)$ and $E(h/2)$,

$$
E_{\mathrm{extrap}}=\frac{16\,E(h/2)-E(h)}{15},
\qquad
\epsilon\big(E(h/2)\big)\approx\frac{E(h)-E(h/2)}{15}.
$$

This matters in practice: for a general potential there is no analytic answer, and the difference between two grids is the *only* uncertainty estimate available.

### 11.5 Reporting

Quote a result as $E_n = \ldots \pm \ldots$ where the uncertainty is the Richardson estimate (or the difference between the two finest grids), and state the grid, the domain and the bisection tolerance. A relative error against an analytic value is a validation of the code, not an uncertainty on a result you could not otherwise compute.

---

## 12. Check your understanding

1. In the lab's units, show that the well energies obey $E_n/E_1=n^2$ and that doubling $L$ divides every energy by 4. Check both with the lab.
2. The harmonic-oscillator level spacing is $\omega$ for every pair of adjacent states, but the well spacing grows with $n$. What does this say about how each potential confines the particle?
3. The measured error ratio between $N=100$ and $N=200$ is 16. What would you conclude if it were 4? If it were 1?
4. For the well, the relative error scales as $n^{4}h^{4}$. How many more grid points does $n=6$ need than $n=1$ to reach the same relative error? Check your answer against the table.
5. Why does the boundary residual go to zero only at an eigenvalue? What does the *sign* of the residual tell the bisection algorithm?
6. Explain why outward shooting becomes unreliable if you push $X_{\max}$ far into the forbidden region.
7. For the $n=3$ oscillator you obtain $E(h)=3.499\,905$ (at $N=50$) and $E(h/2)=3.499\,994$ (at $N=100$). Use Richardson extrapolation to estimate the converged energy and the error in $E(h/2)$. Compare with the exact value 3.5.
8. The oscillator ground state has $\langle x^2\rangle=1/(2\omega)$. Describe how you would verify this numerically from the lab's normalised $\psi$, and which numerical error in the integral you would expect to dominate.
9. A node is a sign change of $\psi$. Why is the node count, rather than the energy, used to *identify* which eigenstate the root-finder has converged to?
10. Why does the oscillator have a lowest energy of $\hbar\omega/2$ and not zero? Does the infinite well also have a zero-point energy?
11. An electron in a well has $E_1=0.376$ eV. How wide is the well, and what photon energy takes the electron from $n=1$ to $n=2$?
12. Calculate the photon energy for $n=3\to2$ in hydrogen from your recorded levels. Is this light visible?
13. In the double well, by what factor does the time for one swing change when the barrier rises from 8 to 16 eV at $a=0.36$ nm? Predict it from the formula, then check it with the lab.
14. A proton is 1836 times heavier than an electron. What does that do to $S$, and why does tunnelling matter much less for atoms than for electrons?
