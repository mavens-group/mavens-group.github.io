# Writing your Non-linear ODE record

Recorded results, saved fits and your score go into **My record** by themselves. Add your reasoning.

## What to add

| Section | What to write |
|---|---|
| Aim | Which experiment and what you wanted to find |
| Theory | The principle in your own words. The working formulae are already printed |
| Procedure | What you varied and how you measured it |
| Calculations | Your plot, and what its shape or slope means |
| Uncertainty | Timing scatter, fit error or run-to-run spread |
| Result | The result with its uncertainty, compared with theory |

On paper the record opens like a book. Your writing is on the right-hand pages and each graph has the facing left-hand page to itself. Sections you leave empty are printed as ruled lines, so you can finish them by hand. Your name, the list of experiments and the page numbers are on the **Index page**. Print on both sides of the paper.

A program from the **Python** page is stored as a run of its own, with the result of each check. Explain in your own words how it works, and what the order check shows.

## Worked example: measuring $g$

A pendulum with $L=1.0$ m released from $40^\circ$ gives $T=2.069$ s. With $\theta_0=0.698$ rad,

$$
\frac{T}{T_0}\approx1+\frac{\theta_0^2}{16}+\frac{11\theta_0^4}{3072}=1.0313,\qquad T_0=2.006\ \text{s},\qquad g=\frac{4\pi^2L}{T_0^2}=9.81\ \text{m s}^{-2}.
$$

Forgetting the amplitude correction would give 9.22 m s⁻², 6 % low.

## Blank template

| $\theta_0$ (°) | $T$ (s) | $T_0$ (s) | $g$ (m s⁻²) |
|---:|---:|---:|---:|
| | | | |
| | | | |
| | | | |

| Step $h$ (s) | Error | $\log_{10}h$ | $\log_{10}$ error |
|---:|---:|---:|---:|
| | | | |
| | | | |
| | | | |

| Run | Window (s) | $\lambda$ (s⁻¹) |
|---:|---|---:|
| 1 | | |
| 2 | | |
| 3 | | |
