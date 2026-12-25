# Non-linear ODE Lab: Pendulum, Numerical Methods and Chaos

*Three experiments on equations that have no simple solution: the large-angle pendulum, the integrators used to solve it, and the Lorenz system.*

## 1. Aim

1. Measure how the period of a pendulum grows with amplitude, and use it to measure $g$.
2. Find the order of a numerical method from how its error falls with the step size.
3. See sensitive dependence in the Lorenz system and measure the growth rate $\lambda$.

## 2. Linear and nonlinear equations

An ordinary differential equation (ODE) is **linear** when the unknown function and its derivatives appear only to the first power and are not inside functions such as $\sin$, $\exp$ or $\log$. For example $\theta''+(g/L)\theta=0$ is linear in $\theta$. A nonlinear ODE does not obey superposition: adding two solutions generally does not give another solution. Frequency, shape and stability can then depend on amplitude and initial conditions.

Newton's second law for a pendulum of length $L$ gives

$$
\theta''=-\frac{g}{L}\sin\theta,
\qquad\text{or}\qquad
\theta''+\frac{g}{L}\sin\theta=0.
$$

The negative sign is essential: gravity accelerates the bob back towards $\theta=0$. The factor is $g/L$, not $\sqrt{g/L}$; $\sqrt{g/L}$ is an angular frequency and appears only in the linear solution.

### 2.1 Why the pendulum is nonlinear

For $\theta$ in radians,

$$
\sin\theta=\theta-\frac{\theta^3}{3!}+\frac{\theta^5}{5!}-\cdots,
$$

so

$$
\theta''+\frac{g}{L}\left(\theta-\frac{\theta^3}{6}+\frac{\theta^5}{120}-\cdots\right)=0.
$$

The first term gives the small-angle model

$$
\theta''+\frac{g}{L}\theta=0,
\qquad
\omega_0=\sqrt{\frac{g}{L}},
\qquad
T_0=2\pi\sqrt{\frac{L}{g}},
$$

and the cubic and higher terms are the nonlinear corrections. A perturbative (Lindstedt–Poincaré) treatment of the cubic term gives the amplitude-dependent period

$$
T(\theta_0)\approx T_0\left(1+\frac{\theta_0^2}{16}+\frac{11\,\theta_0^4}{3072}+\cdots\right),
$$

so the frequency of a nonlinear oscillator depends on its amplitude. A linear oscillator has the same period at every amplitude (isochronism).

### 2.2 Energy, the phase portrait and the separatrix

Multiplying the equation by $\theta'$ and integrating gives conservation of energy per unit mass:

$$
E=\tfrac12 L^2\theta'^2-gL\cos\theta=\text{const}.
$$

Each value of $E$ is a closed curve in the $(\theta,\theta')$ plane. For small $E$ the curve is the ellipse of SHM; as $E$ rises it becomes distorted, and at $E=gL$ it touches the unstable equilibrium at $\theta=\pm\pi$. That curve is the **separatrix**. Inside it the pendulum oscillates (libration); outside it rotates. The period diverges logarithmically as the release angle approaches $180^\circ$, because the bob lingers near the unstable top.

### 2.3 The exact period

Separating variables in the energy integral gives a complete elliptic integral of the first kind,

$$
T(\theta_0)=4\sqrt{\frac{L}{g}}\,K\!\left(k\right),
\qquad k=\sin\frac{\theta_0}{2},
\qquad
K(k)=\int_0^{\pi/2}\frac{d\phi}{\sqrt{1-k^2\sin^2\phi}}.
$$

The arithmetic–geometric mean (AGM) evaluates $K$ in a few iterations:

$$
T(\theta_0)=\frac{2\pi\sqrt{L/g}}{\mathrm{AGM}\!\left(1,\cos\tfrac{\theta_0}{2}\right)}.
$$

This is the **reference answer**. For $L=1$ m, $g=9.81$ m s⁻² ($T_0=2.0061$ s):

| $\theta_0$ | $T$ (s) | $T/T_0-1$ |
|---:|---:|---:|
| $5^\circ$ | 2.0070 | $+0.05\,\%$ |
| $45^\circ$ | 2.0863 | $+4.0\,\%$ |
| $90^\circ$ | 2.3678 | $+18.0\,\%$ |
| $150^\circ$ | 3.5351 | $+76.2\,\%$ |

## 3. Numerical methods

Write the pendulum as two first-order equations, $\dot y=f(y)$ with $y=(\theta,\dot\theta)$, and advance by steps $h$.

| Method | One step | Global error |
|---|---|---|
| Euler | $y_{n+1}=y_n+hf(y_n)$ | $O(h)$ |
| Midpoint (RK2) | $k_1=f(y_n)$, $y_{n+1}=y_n+hf(y_n+\tfrac h2k_1)$ | $O(h^2)$ |
| Runge–Kutta 4 | $y_{n+1}=y_n+\tfrac h6(k_1+2k_2+2k_3+k_4)$ | $O(h^4)$ |

For a method of order $p$ the error is $\varepsilon\approx Ch^p$, so $\log\varepsilon=\log C+p\log h$: a straight line of slope $p$. The lab takes the largest difference from a very fine Runge–Kutta solution during the first 5 s.

The frictionless pendulum conserves energy. A numerical method need not: Euler's method adds energy at every step, and with a large step the bob can go over the top, which the real pendulum never does.

## 4. The Lorenz system

### 4.1 Origin and equations

The Lorenz model is a three-mode truncation of Rayleigh–Bénard convection in a fluid layer heated from below:

$$
\dot x=\sigma(y-x),\qquad
\dot y=x(\rho-z)-y,\qquad
\dot z=xy-\beta z.
$$

Here $x$ measures the rate of convective overturning, $y$ the horizontal temperature difference, $z$ the distortion of the vertical temperature profile; $\sigma$ is the Prandtl number, $\rho$ the scaled Rayleigh number and $\beta$ a geometric factor. The classic values are $\sigma=10$, $\rho=28$, $\beta=8/3$.

### 4.2 Fixed points and their stability

Setting the right-hand side to zero gives the origin and, for $\rho>1$, two further fixed points

$$
C_\pm=\left(\pm\sqrt{\beta(\rho-1)},\ \pm\sqrt{\beta(\rho-1)},\ \rho-1\right).
$$

Linearising about each point gives the stability:

- **Origin:** stable for $\rho<1$; a saddle for $\rho>1$. It has an unstable direction and a stable plane.
- **$C_\pm$:** stable for $1<\rho<\rho_H$, where

$$
\rho_H=\frac{\sigma(\sigma+\beta+3)}{\sigma-\beta-1}\approx24.74\quad(\sigma=10,\ \beta=8/3).
$$

Beyond $\rho_H$ a **subcritical Hopf bifurcation** removes the stability of $C_\pm$ and the motion becomes a chaotic strange attractor. Between about $24.06$ and $24.74$ the system is bistable: a trajectory may settle at a fixed point or be chaotic depending on the start.

### 4.3 What you see as $\rho$ is swept

| $\rho$ | Behaviour | What to look for |
|---:|---|---|
| 10 | Spirals quickly into $C_+$ or $C_-$ (the linearised eigenvalues are complex for $\rho\gtrsim1.35$) | Short, strongly damped oscillation; the twin converges onto the main orbit |
| 20 | Spirals slowly into $C_\pm$ (weakly damped) | Long oscillatory transient before settling; separation still decays |
| 28 | Chaotic strange attractor | Two-lobed butterfly, twin separation grows to the attractor size |
| 35 | Chaotic, larger attractor | Faster excursions, stronger growth |

### 4.4 Dissipation and the attractor

The divergence of the flow is constant,

$$
\nabla\!\cdot\mathbf F=-(\sigma+1+\beta)\approx-13.67,
$$

so phase-space volume contracts as $e^{-13.67\,t}$. The long-time motion therefore lies on a set of zero volume, which turns out to be a **fractal** of dimension about $2.06$. Trajectories on it never repeat and never cross, yet they remain bounded.

### 4.5 Sensitive dependence and the Lyapunov exponent

Two trajectories starting a distance $\delta_0$ apart separate on average as

$$
\delta(t)\approx\delta_0\,e^{\lambda_1 t},
$$

where $\lambda_1$ is the largest **Lyapunov exponent**. For the classic parameters $\lambda_1\approx0.906\ \mathrm{s^{-1}}$. A positive $\lambda_1$ is the usual definition of chaos. It sets a **predictability horizon**: if the initial error is $\delta_0$ and you tolerate an error $\Delta$,

$$
t_{\text{pred}}\approx\frac{1}{\lambda_1}\ln\frac{\Delta}{\delta_0}.
$$

With $\delta_0=10^{-5}$ and $\Delta=1$ this is about $13$ s. Improving the initial measurement by a factor of 1000 buys only $\ln(10^3)/\lambda_1\approx7.6$ s more.

### 4.6 Measuring the growth rate

The lab follows two orbits that start a distance $\delta_0$ apart and plots $\ln\delta(t)$. Where this is a straight line its slope is $\lambda$. Mark that part yourself. Leave out the beginning, and the end, where the separation cannot grow beyond the size of the attractor. One pair of orbits gives a scattered estimate, so average several runs.

## 5. Writing the solvers yourself

The **Python** tab has two tasks. Your program runs in the browser and is tested there.

### 5.1 The pendulum as a boundary-value problem

Released from rest at $\theta_0$, the pendulum reaches $\theta=0$ after a quarter period $\tau=T/4$. Here the two conditions sit at different times, and the length of the interval is itself unknown. Put $s=t/\tau$, so that the interval is always $0\le s\le1$:

$$
\frac{d^2\theta}{ds^2}+\tau^2\frac gL\sin\theta=0,\qquad
\theta(0)=\theta_0,\quad \theta'(0)=0,\quad \theta(1)=0 .
$$

There are three conditions for a second-order equation. The extra one fixes $\tau$.

**Difference equations.** With $s_i=ih$, $h=1/N$ and $c=g/L$, for $i=0,\dots,N-1$:

$$
F_i=\frac{\theta_{i-1}-2\theta_i+\theta_{i+1}}{h^2}+\tau^2c\sin\theta_i=0 .
$$

At $i=0$ the point $\theta_{-1}$ lies outside. The central difference for $\theta'(0)=0$ gives $\theta_{-1}=\theta_1$. A one-sided difference would also work, but its error is of order $h$ and spoils the whole solution. Add the equation $\theta_0-\theta_0^{\text{release}}=0$ and set $\theta_N=0$. This makes $N+1$ equations for the $N+1$ unknowns $\theta_0,\dots,\theta_{N-1},\tau$.

**Newton's method.** Solve $J\,d=-F$ and add $d$ to the unknowns until it is tiny. The derivatives are

$$
\frac{\partial F_i}{\partial\theta_i}=-\frac2{h^2}+\tau^2c\cos\theta_i,\qquad
\frac{\partial F_i}{\partial\theta_{i\pm1}}=\frac1{h^2},\qquad
\frac{\partial F_i}{\partial\tau}=2\tau c\sin\theta_i .
$$

**First guess.** Newton's method finds the solution nearest to its start. The pendulum also passes $\theta=0$ at $3T/4,\ 5T/4,\dots$, and a poor guess can lead there. Start from the small-angle solution.

**Test.** The error is of order $h^2$, so doubling $N$ must divide it by 4. The checks test this too: a program can give a good value and still be wrong.

### 5.2 The growth rate of the Lorenz system

One pair of orbits can only be followed until the separation is as large as the attractor. To average over a long time, keep the separation small (Benettin's method): advance both orbits for a short time, note $\ln(d/d_0)$, and move the second orbit back to the distance $d_0$ along the same direction. After $n$ corrections, a time $t$ later,

$$
\lambda=\frac1t\sum_{k=1}^{n}\ln\frac{d_k}{d_0}.
$$

For $\rho<1$ every orbit falls into the origin, and $\lambda$ is the largest eigenvalue there, which is negative. A program that works only for the chaotic case fails this check.

## 6. Procedure

1. **Pendulum.** Press **Run** at small, medium and large angles and record each period. Compare $T/T_0$ with the exact curve.
2. **Numerical method.** Choose a method, run it with several step sizes, record the error each time, and read the order from the slope. Watch the energy.
3. **Lorenz.** Run with $\rho=28$, click the start and end of the straight part, record $\lambda$, and repeat. Then try $\rho=10$.
4. **Unknown case.** Each experiment has one: an unknown $g$, an unnamed solver, or a hidden $\rho$.
5. **Python.** Write the two solvers of Section 5, run the checks, and add each program to your Record Book.

## 7. Check your understanding

1. Why does the period of a pendulum grow with amplitude? What happens as $\theta_0\to180^\circ$?
2. Halving the step reduces a method's error 16 times. What is its order?
3. Why can a numerical orbit of a chaotic system not be trusted for long, and why is $\lambda$ still meaningful?
4. With $\lambda=0.9$ s⁻¹, how much longer can you predict if the initial error is 1000 times smaller?

## Further reading

- S. H. Strogatz, *Nonlinear Dynamics and Chaos* (Westview Press).
- E. N. Lorenz, "Deterministic nonperiodic flow", *J. Atmos. Sci.* **20**, 130 (1963).
