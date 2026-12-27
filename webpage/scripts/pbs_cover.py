"""Draws the picture on the PBS card of the Lectures & Courses page.

An aisle between two rows of supercomputer cabinets, in one-point perspective. Blue marks the
nodes given to one job. Colours come from the site's stylesheet (.mv-cover), not from here.

Run from the webpage folder: python3 scripts/pbs_cover.py > assets/media/lectures/pbs.svg
"""

WIDTH, HEIGHT = 320, 180
FOCAL, EYE, HALF_AISLE = 150, 1.15, 1.0
CABINETS, FIRST, DEPTH, GAP, TALL = 7, 0.86, 0.62, 0.05, 2.1
DETAILED = 4  # nearer cabinets show every node; the ones behind show half as many

# (side, cabinet) -> nodes of the job, counted from the floor
JOB = {(-1, 1): range(3, 8), (-1, 2): range(3, 8), (1, 1): range(5, 9), (1, 2): range(5, 9)}


def project(x, y, z):
    return WIDTH / 2 + FOCAL * x / z, 84 - FOCAL * (y - EYE) / z


def path(role, points, closed=True):
    d = "L".join("{:.1f} {:.1f}".format(*project(*p)) for p in points)
    return f'<path data-role="{role}" d="M{d}{"Z" if closed else ""}"/>'


def panel(role, x, y0, y1, z0, z1):
    return path(role, [(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)])


def draw():
    pitch = DEPTH + GAP
    end = FIRST + CABINETS * pitch
    for k in range(CABINETS + 1):
        z = FIRST + k * pitch
        yield path("node", [(-HALF_AISLE, 0, z), (HALF_AISLE, 0, z)], closed=False)
    for x in (-0.5, 0, 0.5):
        yield path("node", [(x, 0, FIRST), (x, 0, end)], closed=False)
    for side in (-1, 1):
        for k in reversed(range(CABINETS)):  # far to near, so that near cabinets cover far ones
            x, z = side * HALF_AISLE, FIRST + k * pitch
            yield panel("body", x, 0, TALL, z, z + DEPTH)
            nodes = 10 if k < DETAILED else 5
            step = (TALL - 0.24) / nodes
            for i in range(nodes):
                role = "lit" if i in JOB.get((side, k), ()) else "node"
                y = 0.12 + i * step
                yield panel(role, x, y, y + 0.72 * step, z + 0.06, z + DEPTH - 0.06)


print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}"><!-- Made by scripts/pbs_cover.py -->')
print("\n".join(draw()))
print("</svg>")
