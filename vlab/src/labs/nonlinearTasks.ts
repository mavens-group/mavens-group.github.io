import type { CodeTask } from "../framework/types";
import pendulumChecks from "./python/pendulum.py?raw";
import pendulumTemplate from "./python/pendulum_template.py?raw";
import lorenzChecks from "./python/lorenz.py?raw";
import lorenzTemplate from "./python/lorenz_template.py?raw";

export const NONLINEAR_TASKS: CodeTask[] = [
  {
    id: "pendulum-bvp",
    title: "Pendulum as a boundary-value problem",
    goal: [
      "Release the pendulum from rest at θ_0. It reaches θ = 0 after a quarter period τ, which you do not know. Find θ and τ together, with finite differences and Newton's method.",
      "Section 5 of the Theory page derives the equations. The checks look at the value of τ and at how its error falls when N doubles, so a formula for the period does not pass.",
    ],
    entry: "quarter_period",
    template: pendulumTemplate,
    checks: pendulumChecks,
    seconds: 30,
  },
  {
    id: "lorenz-lyapunov",
    title: "Growth rate of the Lorenz system",
    goal: [
      "Follow two orbits that start very close together, pull the second one back towards the first at regular intervals, and average the growth of ln(separation).",
      "A result for one orbit settles slowly: follow it for at least 100 s. Plain numbers are faster here than numpy arrays.",
    ],
    entry: "lyapunov",
    template: lorenzTemplate,
    checks: lorenzChecks,
    seconds: 60,
  },
];
