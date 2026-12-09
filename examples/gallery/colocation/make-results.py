#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Write results.tsv for floor.dc: python3 make-results.py > results.tsv

One snapshot of what the operator measures: each occupied rack's draw, the
same as a share of one of its two circuits, and the optical level each
carrier circuit is received at in the meet-me room. The numbers are made up,
from a fixed seed, so the file is the same every time it is written; what
they show is planted on purpose and explained in README.md.
"""

import random

rng = random.Random(1501)

# Each rack has an A and a B circuit, 32 A at 230 V: 7.36 kW each. Either
# must carry the whole rack if the other fails, and a breaker is not run
# above 80% for long, so a rack should draw no more than 5.9 kW.
CIRCUIT_KW = 32 * 230 / 1000

# cage: (racks, typical kW per rack, spread)
CAGES = {
    'C101': (['E03', 'E04', 'E05', 'E06', 'E07', 'E08', 'H03', 'H04', 'H05', 'H06', 'H07', 'H08'], 3.9, 0.5),
    # The cache cage's racks are full of dense servers: every one is over
    # the 80% line, which the cage's contract (60 kW for 8 racks) allows on
    # paper and the circuits do not.
    'C102': (['E11', 'E12', 'E13', 'E14', 'H11', 'H12', 'H13', 'H14'], 6.4, 0.25),
    'C103': (['E17', 'E18', 'H17', 'H18'], 2.6, 0.4),
    'RC1': (['E21', 'E22', 'E23', 'E24', 'E25', 'E26', 'E27', 'E28'], 1.8, 0.6),
    'C104': (['M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12',
              'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10', 'P11', 'P12'], 3.1, 0.4),
    'C105': (['M15', 'M16', 'M17', 'M18', 'M19', 'M20', 'M21', 'M22',
              'P15', 'P16', 'P17', 'P18', 'P19', 'P20', 'P21', 'P22'], 2.2, 0.5),
}

# The receive level at each carrier's demarcation point, in dBm. A 10 km
# single-mode link is normally received at -3 to -8 dBm and fails at about
# -14. Carrier B's is low: a dirty connector or a tight bend on the way in.
RX = {
    'CAR-A/demarc': -4.1,
    'CAR-B/demarc': -12.9,
    'CAR-C/demarc': -6.3,
    'IX/ixsw': -3.8,
    'CLOUD/onramp1': -5.2,
    'CLOUD/onramp2': -5.0,
}


def main():
    out = [
        '# Results for examples/gallery/colocation/floor.dc: one snapshot of the',
        "# operator's power and optical monitoring. Written by make-results.py;",
        '# see README.md for what it shows.',
        '',
        '!test\tkw\tunit=kW\thigher=bad\tmin=0\tmax=8\tagg=sum\tdecimals=1\tshort=KW\tlabel="Rack draw"',
        '!test\tcircuit_pct\tunit=%\thigher=bad\tmin=0\tmax=100\tagg=max\tdecimals=0\tshort=CCT\tlabel="Draw, % of one circuit"',
        '!test\trx_dbm\tunit=dBm\thigher=good\tmin=-15\tmax=0\tdecimals=1\tshort=RX\tlabel="Carrier receive level"',
        '',
    ]
    for cage, (racks, kw, spread) in CAGES.items():
        out.append(f'# ---- {cage}')
        for rack in racks:
            draw = round(max(0.3, kw + rng.uniform(-spread, spread)), 2)
            out.append(f'kw\t{rack}\t{draw}')
            out.append(f'circuit_pct\t{rack}\t{round(100 * draw / CIRCUIT_KW, 1)}')
    out.append('')
    out.append('# ---- the meet-me room')
    for target, dbm in RX.items():
        out.append(f'rx_dbm\t{target}\t{round(dbm + rng.uniform(-0.2, 0.2), 1)}')
    print('\n'.join(out))


if __name__ == '__main__':
    main()
