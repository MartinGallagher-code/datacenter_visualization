# Device models {#device-models-a-datasheet-written-once ix="device models; datasheets"}

A `model`{.ix} line defines a device once, and every element with `model=`{.ix} its
name takes its settings and tags — `u=`, `+switch`, `gbps=`, `pps=`,
`buffer=`, `latency=`, `ports=`, `breakout=` and anything else — wherever it
does not set its own. The `model=` may be on the element's own line or come
from an `apply` rule that picks it, so `apply kind=node,id=leaf*
model=7050DX4-32S` gives every leaf its datasheet at once (see [Settings by
selector](#settings-by-selector-apply)). Names match in any case; a `model=` no `model` line
defines is kept as a note, and one a letter off a defined name is named as
a typo.[]{.ix t="warnings!`model=`!a letter off"} The two [Arista]{.ix t="Arista switches"} switches, from their datasheets:

```dc
model 7050DX4-32S u=1 +switch gbps=12800 pps=5300000000 buffer=132MB latency=900ns ports=32x400,2x10,1x1 breakout=400:32,200:64,100:128,50:144,40:64,25:128,10:130
model 7060DX5-64S u=2 +switch gbps=25600 pps=10600000000 buffer=114MB latency=825ns ports=64x400,2x10,1x1 breakout=400:64,200:128,100:256,50:256,25:256,10:258

node leaf[1..8]  model=7050DX4-32S
node spine[1..4] model=7060DX5-64S
node leaf9 model=7050DX4-32S buffer=64MB      # its own setting wins
```

- []{.ix t="`gbps=`!on a model"}**`gbps=` is one direction**: what the ports add up to, 32 × 400G = 12.8T.
  Datasheets also quote the two directions added (25.6 and 51.2 Tbps);
  that is not the figure. These two are non-blocking, so `gbps=` never
  binds; it is there for one that is oversubscribed.
- []{.ix t="`pps=`!forwarding rate"}**`pps=` is the forwarding rate** — 5.3 and 10.6 billion packets a second.
  Both are rated with packets averaging over about 295 bytes: from there up
  they forward at line rate, and below it packets, not bits, are the limit.
  5.3 billion 64-byte requests a second, with framing, are about 5.5 Tb/s:
  a matrix run of small packets fills a 7050DX4-32S's packet rate at under
  half its bandwidth (see [How full a switch is](#how-full-a-switch-is)).
- **`ports=`{.ix}** is what the device has, so many of so many Gb/s (`1x1` is
  the management port, for a `gbps=1` mgmt net). Its cables are checked
  against it: each takes a port at least as fast, and a fast port breaks out
  into several slower cables — a 400G port is four 100G cables, two 200G or
  eight 50G. **`breakout=`{.ix}** is the datasheet's most ports of each speed,
  which is a limit of the chip as much as of the cages: a 7050DX4-32S breaks
  out to 128 × 100G but 144 × 50G, not 256. Too many cables, a cable faster
  than any port, or more of a speed than `breakout=` allows is a [warning]{.ix t="warnings!`ports=`!too many cables for"} on
  the device's line, once however many devices the line made.
- **`buffer=`**[]{.ix t="`buffer=`!on a model"} is the shared packet buffer bursts queue in (see
  [Contention](#contention-a-full-cable-shares-itself-out)), and **`latency=`** the switch's own time per packet (see
  [Between picks](#between-picks-only-their-flows-and-a-test-flow)).

[]{.ix t="`model`!pattern names"}**A model's name may be a pattern**. `*` stands for any run of
characters and `?` for exactly one, as in a [selector](#networks), and the
model is then the model of every `model=` its name matches. A family of rack
types says once what its members share, the floor they cover above all:

```dc
model A_HC_*   footprint=600x1200mm
model A_HC_8?  footprint=800x1200mm

room HC42 layout=tiles tile=600mm
  row R facing=south
    rack R154 u=48 grid=R154 model=A_HC_45   # 600 x 1200 mm
    rack R156 u=48 grid=R156 model=A_HC_65   # 600 x 1200 mm
    rack R158 u=48 grid=R158 model=A_HC_80   # 800 x 1200 mm: A_HC_8? is nearer
```

- []{.ix t="`model`!nearest name wins"}**The nearest name wins.** A model defined by exactly that name wins over
  every pattern. Of two patterns that match, the one with more of the name
  written out (characters that are not `*` or `?`) wins, so `A_HC_8?` takes
  A_HC_80 from `A_HC_*`; of two as long, the later line. An element takes one
  model line, never two: what the model it takes does not say, another that
  also matches does not fill in.
- An element's own line wins over its model, and a model's
  `footprint=` over a row's or a room's (it is the rack's own).
- Matching ignores case. A `model=` a pattern
  matches is no typo; one nothing matches is still kept as a note, and the
  warning may name a pattern it was a letter off.
- []{.ix t="warnings!`model`!pattern that gives nothing"}**A pattern that gives nothing its settings is reported**, once, on its
  own line: no `model=` matches it, or every one it matches takes a model
  whose name is nearer.
- []{.ix t="Inspector!model line"}**The inspector says which line it was**, `model  A_HC_*, line 1: a
  pattern model=A_HC_45 matches`, and in a tile room which footprint it took,
  `covers  Q154 to R154 · … · footprint=600x1200mm from model A_HC_*` (a
  model of the exact name too). Edit layout's highlight of a pattern's line is
  every element it gave its settings to.

[]{.ix t="NICs!as a model"}A server's NICs are specified the same way, on the server: `ports=`,
`gbps=` each way, `pps=` each way and `latency=`. A Broadcom **[BCM57508]{.ix t="Broadcom BCM57508"}**
card in its 2 × 100G form (P2100G; 1 × 200G as the P1200G) sits on a PCIe
4.0 x16 slot, about 250 Gb/s each way before overhead — enough for its 200G.
Broadcom's DPDK reports measure it at about 106 million 64-byte packets a
second with no loss across both ports, which is the card's ceiling; a
kernel network stack is well below it, so measure your own servers for
`pps=` where the matrix runs use sockets:

```dc
model P2100G ports=2x100 gbps=200 pps=106000000
node s[1..16] role=server model=P2100G
```

A server with two such cards has twice each figure: `ports=4x100
gbps=400 pps=212000000`, or a card a net if they are cabled apart.

A server is more than its NICs, and two of its own limits usually set what
a test reaches well before they do:

- **`stream=`{.ix}** — the most one connection carries, in Gb/s. On a kernel
  stack a TCP stream is mostly one core's work, and tops out around 30–50
  Gb/s however empty the cables. It holds at either end, and a flow carries
  at most its connections (the routing box's *connections per flow*) times
  it: `stream=40` and four connections is 160.
- **`cpugbps=`{.ix}** — what its CPU can send and receive together, in Gb/s:
  one budget for both directions, since the same cores do both. A server
  with `cpugbps=310` sends its 200 alone, but sending and receiving at once
  it manages 155 each way. **`rxcost=`{.ix}** says how many times more receiving
  costs than sending (1 unless set): at `rxcost=1.3` it is about 135 each
  way.
  (`cpu=` stays free to name the part, `cpu=epyc-9654`, as layouts already
  use it.)
- **`cores=`{.ix}** — how many cores it gives the network, `cores=32`. Each
  carries one connection at its `stream=`, so a server sends and receives
  at most cores × `stream=` together (receiving at its `rxcost=`, as
  below) — whichever of that and its `cpugbps=` is less. `stream=8.5
  cores=16` is 136 Gb/s in all: 68 each way, or all of it one way. With no
  `stream=` there is nothing for a core to carry, and it sets no ceiling.
- **`busy=`{.ix}** — the share of its CPU other work takes, `busy=20%` (or a
  bare `busy=20`), off its `cpugbps=` (or its cores): `cpugbps=310 busy=20%` leaves 248 for
  the network. Write the idle figure once on the model and `busy=` on the
  servers or lines that are loaded. With no `cpugbps=` it has nothing to
  take from, and the tooltip says so. Measured is better than written:
  with servers that have a `cpugbps=`, the routing box offers **CPU busy
  elsewhere**[]{.ix t="CPU busy elsewhere"}, and choosing a loaded per-server CPU metric there — in per
  cent (`unit=%`), or unitless and named for the CPU (`cpu_util`,
  `busy`) with readings as shares — reads each server's share from it in
  place of its `busy=`. The metric must be ticked to count.

The routing box shows *connections a flow* whenever a server has a
`stream=`, packet spraying included: it sets what a flow may carry. The
**Load generator** has the same setting, always shown — **connections a
flow**[]{.ix t="connections a flow!in the Load generator"}, counted for each pair of hosts, not each server: a server holds
that many for every peer it sends to and every one sending to it. When
`stream=` holds generated flows below what they were asked, it says how
many, what one flow can carry at the connections set, and how many would
carry every flow in full, with a **Use N** button: 50 Gb/s from each server
over five peers is 10 Gb/s a flow, which `stream=8.5` holds to 8.5 with one
connection (42.5 from each server) and two carry whole. It is what the run
files write as iperf's `-P`, mx's `--streams` and netmesh's `flows=`.

Beside it, **[cores per server]{.ix}** says how many cores the run may use on
each — blank for what each server's `cores=` says, or no limit. It caps
`cores=`, never raises it, and holds the way `cores=` does: cores ×
`stream=` for sending and receiving together. The generator says how many
cores the busiest server needs for what it sends and takes in — that
50 Gb/s each way at `stream=8.5` is twelve — and, when servers have fewer,
how many, with a **Use N** button. The run files give it to mx as
`--workers N`, one process a core.

So the three numbers are:

| Setting | Counted per | Holds | Run files |
|---|---|---|---|
| connections a flow | pair of hosts | `stream=` each | iperf `-P`, mx `--streams`, netmesh `flows=` |
| cores per server (or `cores=`) | server | cores × `stream=`, send and receive together | mx `--workers` |
| `cpugbps=` | server | the CPU's own budget, send and receive together | — |

[]{.ix t="contention!CPU and stream limits"}Both hold flows back in [contention](#contention-a-full-cable-shares-itself-out)
just as a full cable does; hovering a server says which it is at, and the
headline counts *hosts out of CPU* and *hosts at their stream=*. Telling the
two apart is one test: an iperf run with `-P 1`, `-P 4` and `-P 8` gains with
each extra connection only where the limit is per connection.

```dc
model P2100Gx2 ports=4x100 gbps=400 pps=212000000 stream=40 cpugbps=310
```

[]{.ix t="device models!what is not modelled"}What the datasheets also give and the viewer does not model: power draw,
fans and power supplies, memory, table sizes (128-way ECMP, routes, MACs),
queues per port and QoS (PFC, ECN), MACsec, and the load-balancing features
the 7060X5 adds — dynamic load balancing is close to **adaptive routing**,
and Cluster Load Balancing places RDMA flows with a view of both leaf and
spine. Write any of them as attributes for the inspector.
