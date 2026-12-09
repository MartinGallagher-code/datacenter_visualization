#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Write results.tsv for cluster.dc: python3 make-results.py > results.tsv

What the cluster's monitoring says during a full-machine benchmark: each
compute node's CPU package temperature, and the verdict of the node health
check the scheduler runs before it gives a node a job. The numbers are made
up, from a fixed seed, so the file is the same every time it is written;
what they show is planted on purpose and explained in README.md.
"""

import random

rng = random.Random(512)
NODES = 512
PER_RACK = 32

# Rack C07 (nodes cn0193 to cn0224): its rear-door heat exchanger's valve
# has stuck nearly shut, so the door takes little heat out and the nodes
# breathe their own exhaust. They run hot, and throttle.
HOT_RACK = 7
# Three nodes the health check has a verdict on that is not PASS.
VERDICTS = {
    'cn0099': 'DRAIN',   # taken out of service by an administrator
    'cn0341': 'FAIL',    # a memory module failing its check
    'cn0342': 'FAIL',    # and its neighbour, which shares a chassis fan
}


def main():
    out = [
        '# Results for examples/gallery/hpc/cluster.dc: the cluster during a',
        '# full-machine benchmark. Written by make-results.py; see README.md for',
        '# what it shows.',
        '',
        '!test\tcpu_temp_c\tunit=C\thigher=bad\tmin=40\tmax=95\tagg=max\tdecimals=0\tshort=CPU\tlabel="CPU temperature"',
        '!test\tnhc\tshort=NHC\tlabel="Node health check"',
        '',
    ]
    for n in range(1, NODES + 1):
        rack = (n - 1) // PER_RACK + 1
        name = f'cn{n:04d}'
        # Nodes higher in a rack run a little warmer.
        slot = (n - 1) % PER_RACK
        temp = 63 + slot * 0.12 + rng.uniform(-3, 3)
        if rack == HOT_RACK:
            temp += 17 + slot * 0.15
        out.append(f'cpu_temp_c\t{name}\t{round(temp)}')
        out.append(f'nhc\t{name}\t{VERDICTS.get(name, "PASS")}')
    print('\n'.join(out))


if __name__ == '__main__':
    main()
