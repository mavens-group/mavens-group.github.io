import numpy as np

g = 9.81  # m/s^2


def quarter_period(theta0_deg, L, N):
    """Time (s) for a pendulum of length L (m), released from rest at theta0_deg, to reach theta = 0.

    With s = t/tau the equation is theta'' = -tau^2 (g/L) sin(theta) on 0 <= s <= 1, with
    theta(0) = theta0, theta'(0) = 0 and theta(1) = 0. Use N equal steps in s.
    """
    theta0 = np.radians(theta0_deg)
    s = np.linspace(0, 1, N + 1)

    # A first guess: the small-angle solution
    theta = theta0 * np.cos(np.pi / 2 * s)
    tau = np.pi / 2 * np.sqrt(L / g)

    # Unknowns: theta[0] ... theta[N-1] and tau.
    # 1. Write the residuals F of the difference equations.
    # 2. Write the matrix J of their derivatives.
    # 3. Repeat: solve J d = -F and add d, until d is tiny.

    raise NotImplementedError("write the solver here")
    return tau
