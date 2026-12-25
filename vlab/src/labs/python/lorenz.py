# Checks for lyapunov(sigma, rho, beta). Each yields (what is tested, value found, value expected, passed).
# References: 0.906 at rho = 28 (Sprott), and for rho = 0.5 the largest eigenvalue at the origin.
import math


def checks(f):
    found = float(f(10.0, 28.0, 8 / 3))
    yield "Chaotic case, ρ = 28", f"{found:.3f} per s", "0.906 within 10%", abs(found - 0.906) < 0.0906
    stable = (-11 + math.sqrt(121 - 4 * 10 * (1 - 0.5))) / 2
    found = float(f(10.0, 0.5, 8 / 3))
    yield "Everything dies away, ρ = 0.5", f"{found:.3f} per s", f"{stable:.3f} within 0.05", abs(found - stable) < 0.05
