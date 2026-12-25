import math


def rates(u, sigma, rho, beta):
    x, y, z = u
    return sigma * (y - x), x * (rho - z) - y, x * y - beta * z


def lyapunov(sigma, rho, beta):
    """Largest Lyapunov exponent (1/s) of the Lorenz system."""
    dt = 0.01      # s, for Runge-Kutta 4
    d0 = 1e-8      # separation of the two orbits after each correction

    # 1. Write one Runge-Kutta 4 step.
    # 2. Let one orbit run for about 20 s, so that it reaches the attractor.
    # 3. Start a second orbit a distance d0 away and advance both.
    # 4. Every 10 steps: measure the separation d, add ln(d/d0) to a sum,
    #    and move the second orbit back to a distance d0 along the same direction.
    # 5. Return the sum divided by the time.

    raise NotImplementedError("write the calculation here")
