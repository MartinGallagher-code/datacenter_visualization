# The gallery: realistic sample layouts

Seven layouts of the kinds of facility people actually look for, from a
hyperscale hall down to the one rack in an office cupboard. Each is modelled
on how such a place is really built: plausible rack counts and heights,
real device roles, the power and cooling equipment where it would stand,
aisle containment, and networks at real speeds in real topologies. **Every
name in them is fictional**: they follow published design patterns, not any
one site.

| Sample | What it is | Size | Results |
|---|---|---|---|
| [`hyperscale/`](hyperscale/) | One hall of a cloud provider's building: six pods, leaf, spine and super-spine fabric, fan walls, A and B power | 6,243 elements, 7,996 cables | inlet, rack power, fan walls |
| [`ai-cluster/`](ai-cluster/) | A 1,024-GPU training cluster: liquid-cooled racks, CDUs, a rail-optimised fabric apart from the front end | 306 elements, 2,681 cables | GPU temperature, rack power, CDUs, link errors |
| [`hpc/`](hpc/) | A university's research cluster: 512 nodes on an InfiniBand fat tree, rear-door coolers, a parallel file system | 630 elements, 1,604 cables | CPU temperature, health checks |
| [`colocation/`](colocation/) | A colocation hall: customers' cages, single cabinets, space to let, and the meet-me room | 1,086 elements, 1,460 cables | rack draw, circuit load, carrier optics |
| [`enterprise/`](enterprise/) | A head office's server room: sixteen racks, CRACs, 2N UPS, a SAN, virtualisation hosts | 123 elements, 311 cables | inlet, rack power, UPS load, CRACs |
| [`edge/`](edge/) | A regional office's comms room: three racks, two internet lines, a floor-standing UPS | 123 elements, 50 cables | — |
| [`single-rack/`](single-rack/) | A small office's whole IT in one 42U rack, every U accounted for | 40 elements, 22 cables | — |

Every layout opens with a comment saying what it is, what it is modelled on
and what to look at in the viewer. Each directory's `README.md` says the
same at more length, and, where there is a results file, what it finds.

## Opening one

From the repository root:

```sh
python3 -m http.server 8000
# then open, for example:
#   http://localhost:8000/?layout=examples/gallery/hyperscale/hall.dc&results=examples/gallery/hyperscale/results.tsv&view=plan
```

or, with the Python package installed, which ships every example:

```sh
dcviz serve --layout examples/gallery/ai-cluster/hall.dc --results examples/gallery/ai-cluster/results.tsv
```

All but the single rack are drawn to scale from above: add `&view=plan` to
the address, or press **P** in the viewer.

## The results files

Each results file is written by the `make-results.py` beside it, from a
fixed seed, so the file comes out the same every time:

```sh
cd examples/gallery/hpc && python3 make-results.py > results.tsv
```

The readings are made up, but plausible for the kind of place, and each file
has a fault or two planted in it that the overlays make plain. Every reading
lands on an element of its layout: none is unresolved, and none could go to
two places.

## What the other examples are for

The layouts in `examples/` itself, outside this directory, each show one
feature of the `.dc` format (`three-rows.dc`, `cells.dc`, `splice.dc`,
`hostnames.dc`, `labels.dc`), go with one tool (`fabric/`, `fabric-links/`,
`iperf/`, `mx/`, `live/`), or are the viewer's scale test (`mega.dc`). The
tests and the README's sections lean on them, so they stay where they are.
