# An HPC cluster

A university's research computing machine: 512 two-socket compute nodes and
eight GPU nodes on an InfiniBand fat tree, with login and management nodes
and a parallel file system, in one machine room. Every name is fictional;
the design is the usual research-cluster one.

| File | What it is |
|---|---|
| `cluster.dc` | the machine room: 22 racks, 630 elements, 1,604 cables |
| `results.tsv` | a full-machine benchmark: each node's CPU temperature and its health check |
| `make-results.py` | writes `results.tsv`, from a fixed seed |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/hpc/cluster.dc&results=examples/gallery/hpc/results.tsv&view=plan
```

## How it is built

- **Compute racks** C01 to C16 hold 32 1U nodes each (cn0001 to cn0512),
  with an InfiniBand leaf switch at the top and a 1G management switch
  under it. Two GPU racks hold four 4U eight-GPU nodes each.
- **The fabric** is a two-level fat tree of 64-port 400G switches, tapered
  at the leaves as many university clusters are: each compute leaf has 32
  nodes down and 24 links up, three to each of the eight spines (4:3), which
  saves a third of the spines. The services leaf has four links to each
  spine and each storage leaf two, so a spine uses 62 of its 64 ports.
- **Services.** Rack S2 holds the four login nodes users reach from the
  campus network, the two management nodes that run the scheduler, and the
  aggregation switch for every rack's management network.
- **The file system** is a metadata server and four object storage servers
  in each of the two storage racks, each server with its own 84-disk
  enclosure on SAS. The nodes read and write it over the same InfiniBand
  fabric they exchange messages on.
- **Cooling.** The room is air-cooled, but every compute and GPU rack has a
  rear-door heat exchanger, fed with chilled water by the two coolant
  distribution units (CDUs) at the row ends, so the racks put little heat
  into the room. The two rows face each other across a cold aisle.
- **Power.** Floor PDUs at both ends of each row, one on each feed.

The switch and node datasheets are `model` lines, so the viewer checks every
device's port count against the cables the rules make.

## What to look at

- **The plan view** (`&view=plan`, or **P**): two rows facing a cold aisle,
  the spine, service, GPU and storage racks at the row ends, the CDUs and
  floor PDUs, the doors.
- **The fat tree.** Tick only *InfiniBand* in Networks. Every node goes to
  the leaf in its rack, and every leaf to every spine. Pick two nodes in
  different racks: the route between them is node, leaf, spine, leaf, node.

## What the results show

| Look at | On | What you should see |
|---|---|---|
| CPU temperature (CPU) | rack C07, nodes cn0193 to cn0224 | **79 to 91 °C**, against 60 to 70 °C for every other node. The valve on that rack's rear-door heat exchanger has stuck nearly shut, so the door takes little heat out and the nodes breathe their own exhaust. Near the top of the rack they are throttling, and a benchmark across the whole machine runs at the pace of its slowest nodes |
| Node health check (NHC) | cn0099 | **DRAIN**: an administrator has taken it out of service |
| Node health check (NHC) | cn0341 and cn0342 | **FAIL**: a memory module failing its check, and the neighbour that shares its chassis fan |

Collapse the racks (**Collapse racks** under Structure): the CPU overlay takes
the hottest node of each rack, so C07 stays red from across the room, and the
health check takes the worst verdict, so the two racks holding a FAIL or a
DRAIN still say so.

## Regenerating the results

```sh
cd examples/gallery/hpc && python3 make-results.py > results.tsv
```
