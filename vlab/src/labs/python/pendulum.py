# Checks for quarter_period(theta0_deg, L, N). Each yields (what is tested, value found, value expected, passed).
import math

G = 9.81


def exact(theta0_deg, L):
    a, b = 1.0, math.cos(math.radians(theta0_deg) / 2)
    while abs(a - b) > 1e-15:
        a, b = (a + b) / 2, math.sqrt(a * b)
    return math.pi / 2 * math.sqrt(L / G) / a


def checks(f):
    for angle, length in ((10, 1.0), (60, 1.0), (150, 1.0), (60, 0.25)):
        found, right = float(f(angle, length, 200)), exact(angle, length)
        yield f"Quarter period from {angle}°, L = {length:g} m, N = 200", f"{found:.6f} s", f"{right:.6f} s within 0.1%", abs(found / right - 1) < 1e-3
    errors = [abs(float(f(60, 1.0, n)) / exact(60, 1.0) - 1) for n in (40, 80, 160)]
    if min(errors) < 1e-12:
        yield "Order of the method", "no error at any N", "between 1.8 and 2.2", False
        return
    for (coarse, fine), label in zip(zip(errors, errors[1:]), ("N = 40 to 80", "N = 80 to 160")):
        order = math.log2(coarse / fine)
        yield f"Order of the method, {label}", f"{order:.2f}", "between 1.8 and 2.2", 1.8 < order < 2.2
