#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Write results.tsv for hall.dc: python3 make-results.py > results.tsv

What the cluster's telemetry says on the third day of a training run: the
hottest GPU in each server, the power each GPU rack draws, the temperature
of the coolant each CDU sends out, and the uncorrectable errors each
server's compute NICs have counted since the job started. The numbers are
made up, from a fixed seed, so the file is the same every time it is
written; what they show is planted on purpose and explained in README.md.
"""

import random

rng = random.Random(1024)

# Rows in the order hall.dc declares them, each one scalable unit of 32
# servers in eight racks.
ROWS = ['E', 'H', 'M', 'P']
RACKS = ['04', '05', '06', '07', '09', '10', '11', '12']
PER_RACK = 4

# CDU 2 of SU 3: a pump has failed and the standby has not taken over, so it
# sends coolant out warm. Both CDUs of a row feed every rack in it, so the
# whole row runs hotter, not just the racks nearest it.
WARM_CDU = 'CDU-M2'
WARM_ROW = 'M'
# gpu042: a 400G transceiver on its rail 5 NIC is failing. The job counted
# its errors until the scheduler drained the server, so its rack draws
# 13 kW less than its neighbours.
BAD_NIC = 'gpu042'


def main():
    out = [
        '# Results for examples/gallery/ai-cluster/hall.dc: day 3 of a training',
        '# run. Written by make-results.py; see README.md for what it shows.',
        '',
        '!test\tgpu_temp_c\tunit=C\thigher=bad\tmin=40\tmax=90\tagg=max\tdecimals=0\tshort=GPU\tlabel="Hottest GPU"',
        '!test\track_kw\tunit=kW\thigher=bad\tmin=0\tmax=60\tagg=sum\tdecimals=1\tshort=kW\tlabel="Rack power"',
        '!test\tcdu_supply_c\tunit=C\thigher=bad\tmin=20\tmax=35\tdecimals=1\tshort=SUP\tlabel="CDU supply temperature"',
        '!test\tnic_errors\thigher=bad\tmin=0\tagg=sum\tdecimals=0\tshort=ERR\tlabel="Uncorrectable link errors"',
        '',
    ]
    gpu = 0
    for row in ROWS:
        for rack in RACKS:
            kw = 0.0
            for _ in range(PER_RACK):
                gpu += 1
                name = f'gpu{gpu:03d}'
                temp = 69 + rng.uniform(-2.5, 2.5)
                if row == WARM_ROW:
                    temp += 9 + rng.uniform(-1, 1)
                errors = 0 if rng.random() < 0.85 else rng.randint(1, 4)
                if name == BAD_NIC:
                    errors = 18734
                    temp = 38 + rng.uniform(-1, 1)   # drained: idle
                    kw += 0.9
                else:
                    kw += 13.2 + rng.uniform(-0.3, 0.3)
                out.append(f'gpu_temp_c\t{name}\t{round(temp)}')
                out.append(f'nic_errors\t{name}\t{errors}')
            out.append(f'rack_kw\t{row}{rack}\t{kw + 1.1:.1f}')
        for cdu in (1, 2):
            name = f'CDU-{row}{cdu}'
            supply = 31.8 if name == WARM_CDU else 25 + rng.uniform(-0.3, 0.3)
            out.append(f'cdu_supply_c\t{name}\t{supply:.1f}')
    print('\n'.join(out))


if __name__ == '__main__':
    main()
