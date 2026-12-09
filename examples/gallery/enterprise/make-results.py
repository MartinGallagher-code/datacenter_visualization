#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Write results.tsv for server-room.dc: python3 make-results.py > results.tsv

A day of readings from the room's monitoring, every four hours: the inlet
temperature at the top of each rack, what each rack draws, each UPS's load,
and each CRAC's supply and return air. The numbers are made up, from a
fixed seed, so the file is the same every time it is written; what they
show is planted on purpose and explained in README.md.
"""

import random

rng = random.Random(43)
HOURS = [0, 4, 8, 12, 16, 20]

# What each rack draws, in kW, at the busiest hour of the day.
RACKS = {
    'R101': 2.4, 'R102': 3.6, 'R103': 1.9,
    'R108': 4.6, 'R109': 4.4, 'R110': 4.7, 'R111': 4.5, 'R112': 4.3,
    'R205': 4.6, 'R206': 8.8, 'R207': 1.1, 'R208': 0.2,
    'R209': 0.0, 'R210': 0.0, 'R211': 0.0, 'R212': 0.0,
}
# The inlet at the top of each rack: about 22 C in a contained cold aisle.
# R206 has its 4U database servers in a rack with no blanking panels, so
# its own exhaust comes round inside it and its top inlet runs hot.
INLET = {name: 21.6 for name in RACKS}
INLET['R206'] = 29.4
# R112 is at the end of the aisle, next to the containment door, which is
# propped open: warm air from the hot aisle spills over the top.
INLET['R112'] = 25.9


def load_at(hour):
    """Office hours load the hosts; the night is the backup window."""
    if 8 <= hour <= 16:
        return 1.0
    return 0.72


def main():
    out = []
    out.append('# Results for examples/gallery/enterprise/server-room.dc: a day of the')
    out.append('# room\'s monitoring, every four hours. Written by make-results.py; see')
    out.append('# README.md for what it shows.')
    out.append('')
    out.append('!test\tinlet_c\tunit=C\thigher=bad\tmin=18\tmax=32\tagg=max\tshort=IN\tlabel="Inlet, top of rack"')
    out.append('!test\track_kw\tunit=kW\thigher=bad\tmin=0\tmax=10\tagg=max\tshort=KW\tlabel="Rack power"')
    out.append('!test\tups_load_pct\tunit=%\thigher=bad\tmin=0\tmax=100\tagg=max\tshort=UPS\tlabel="UPS load"')
    out.append('!test\tsupply_c\tunit=C\tmin=14\tmax=24\tshort=SUP\tlabel="CRAC supply air"')
    out.append('!test\treturn_c\tunit=C\tmin=24\tmax=40\tshort=RET\tlabel="CRAC return air"')
    for hour in HOURS:
        run = f'time={hour:02d}:00'
        out.append('')
        out.append(f'# ---- {hour:02d}:00')
        busy = load_at(hour)
        total = {'a': 0.0, 'b': 0.0}
        for name, kw in RACKS.items():
            draw = round(kw * (busy if kw > 1.5 else 1.0) * rng.uniform(0.97, 1.03), 2)
            heat = (draw - 3.0) * 0.25 if name not in ('R206', 'R112') else 0
            inlet = round(INLET[name] + heat * 0.4 + rng.uniform(-0.4, 0.4), 1)
            out.append(f'inlet_c\t{name}\t{inlet}\t{run}')
            out.append(f'rack_kw\t{name}\t{draw}\t{run}')
            # Every rack is on both feeds, each carrying half.
            total['a'] += draw / 2
            total['b'] += draw / 2
        # 80 kVA at 0.9 is 72 kW each; the cooling is not on the UPS.
        for feed in ('a', 'b'):
            pct = round(100 * total[feed] / 72 * rng.uniform(0.98, 1.02), 1)
            out.append(f'ups_load_pct\tUPS-{feed.upper()}\t{pct}\t{run}')
        for crac in ('CRAC-1', 'CRAC-2'):
            out.append(f'supply_c\t{crac}\t{round(17.8 + rng.uniform(-0.3, 0.3), 1)}\t{run}')
            out.append(f'return_c\t{crac}\t{round(29.5 + 2.0 * busy + rng.uniform(-0.6, 0.6), 1)}\t{run}')
    print('\n'.join(out))


if __name__ == '__main__':
    main()
