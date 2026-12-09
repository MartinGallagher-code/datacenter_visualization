#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Write results.tsv for hall.dc: python3 make-results.py > results.tsv

What the hall's building management system says at the afternoon peak: the
air temperature at the front of every rack, the power every rack draws, and
how hard each fan wall unit is running. The numbers are made up, from a
fixed seed, so the file is the same every time it is written; what they show
is planted on purpose and explained in README.md.
"""

import random

rng = random.Random(2002)

# Pods in the order hall.dc declares them: (rows, first and last tile of
# the row, the network rack's tile, which half).
WEST = (range(5, 31), 30)
EAST = (range(35, 61), 35)
PODS = [
    (('C', 'H'), WEST), (('K', 'P'), WEST), (('S', 'X'), WEST),
    (('C', 'H'), EAST), (('K', 'P'), EAST), (('S', 'X'), EAST),
]
STORAGE = set(range(5, 9)) | set(range(57, 61))
NETWORK_ROW = {27: 3.3, 28: 3.2, 29: 3.3, 30: 3.1, 35: 4.6, 36: 4.4}

# The door at the west end of pod 2's hot aisle has been propped open, so
# hot air spills out into the cold side there: the racks at that end of rows
# K and P take some of it in, and fan walls W3 and W4, which face that end,
# speed up to make up for it.
OPEN_DOOR_ROWS = ('K', 'P')
OPEN_DOOR_RACKS = range(5, 13)      # tiles 05 to 12, west half
# Rack H50 has had its servers taken out to be replaced; only its rack
# switch is on.
EMPTIED = 'H50'


def inlet(row, n, west):
    temp = 23.8 + rng.uniform(-0.7, 0.7)
    # A little warmer towards the walkway, furthest from the fan walls.
    reach = (n - 5) if west else (60 - n)
    temp += reach * 0.03
    if west and row in OPEN_DOOR_ROWS and n in OPEN_DOOR_RACKS:
        temp += 8.5 - (n - 5) * 1.1 + rng.uniform(-0.4, 0.4)
    return temp


def main():
    out = [
        '# Results for examples/gallery/hyperscale/hall.dc: the afternoon peak.',
        '# Written by make-results.py; see README.md for what it shows.',
        '',
        '!test\tinlet_c\tunit=C\thigher=bad\tmin=18\tmax=35\tagg=max\tdecimals=1\tshort=IN\tlabel="Rack inlet temperature"',
        '!test\track_kw\tunit=kW\thigher=bad\tmin=0\tmax=15\tagg=sum\tdecimals=1\tshort=kW\tlabel="Rack power"',
        '!test\tfan_pct\tunit=%\thigher=bad\tmin=0\tmax=100\tdecimals=0\tshort=FAN\tlabel="Fan wall speed"',
        '',
    ]
    for rows, (tiles, net) in PODS:
        west = net == 30
        for row in rows:
            for n in tiles:
                rack = f'{row}{n:02d}'
                if n == net:
                    kw = 1.6 + rng.uniform(-0.1, 0.1)
                elif n in STORAGE:
                    kw = 5.2 + rng.uniform(-0.4, 0.4)
                elif rack == EMPTIED:
                    kw = 0.3
                else:
                    kw = 11.2 + rng.uniform(-0.7, 0.7)
                out.append(f'inlet_c\t{rack}\t{inlet(row, n, west):.1f}')
                out.append(f'rack_kw\t{rack}\t{kw:.1f}')
    for n, kw in NETWORK_ROW.items():
        out.append(f'inlet_c\tAA{n}\t{23.6 + rng.uniform(-0.5, 0.5):.1f}')
        out.append(f'rack_kw\tAA{n}\t{kw:.1f}')
    for side in ('W', 'E'):
        for unit in range(1, 8):
            pct = 58 + rng.uniform(-4, 4)
            if side == 'W' and unit in (3, 4):
                pct = 91 + rng.uniform(-2, 2)
            out.append(f'fan_pct\tFW-{side}{unit}\t{round(pct)}')
    print('\n'.join(out))


if __name__ == '__main__':
    main()
