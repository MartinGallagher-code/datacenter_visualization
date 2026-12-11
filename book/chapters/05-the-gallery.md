# The gallery

The folder `examples/gallery/` holds seven layouts of the kinds of place
people look after, from a hall in a cloud provider's building down to the
one rack in an office cupboard. Each is modelled on how such a place is
really built: plausible rack counts and heights, real device roles, the
power and cooling equipment where it would stand, aisle containment, and
networks at real speeds in real topologies. **Every name in them is
fictional.** They follow published design patterns, not any one site.

They show what a layout of a real size looks like written out. Five come
with a results file that finds something: readings made up but plausible
for the place, with a fault or two planted in them for the overlays to make
plain.

| Layout | What it is | Elements | Cables | Results |
|---|---|---|---|---|
| `hyperscale/hall.dc` | one hall of a cloud provider's building | 6,243 | 7,996 | inlet, rack power, fan walls |
| `ai-cluster/hall.dc` | a training cluster of 1,024 GPUs | 306 | 2,681 | GPU temperature, rack power, coolant, link errors |
| `hpc/cluster.dc` | a university's research cluster | 630 | 1,604 | CPU temperature, health checks |
| `colocation/floor.dc` | a colocation hall and its meet-me room | 1,086 | 1,460 | rack draw, circuit load, carrier optics |
| `enterprise/server-room.dc` | a head office's server room | 123 | 311 | inlet, rack power, UPS load, CRACs |
| `edge/comms-room.dc` | a regional office's comms room | 123 | 50 | none |
| `single-rack/rack.dc` | a small office's whole IT in one rack | 40 | 22 | none |

## Opening a gallery layout {ix="gallery!opening; Open an example"}

The quickest way in is **Open an example** on the empty viewer. Its list
begins with these seven, and opens each by its address, with its results
where it has them and, for all but the single rack, seen from above. Each
section below ends with that address, to put after
`http://localhost:8000/`. With the Python package, which carries the
gallery, `dcviz serve` opens one directly, and **P** then shows it from
above:

```sh
dcviz serve --layout examples/gallery/hpc/cluster.dc --results examples/gallery/hpc/results.tsv
```

All but the single rack are drawn to scale on their floor tiles, so
`&view=plan`, or **P**, shows them as a floor plan ([From
above](#from-above-the-plan-view)). Each layout opens with a comment saying
what it is, what it is modelled on and what to look at, and each folder's
`README.md` says the same at more length.

**A results file is loaded with its overlays unticked.** Tick one in the
**Overlays** panel to paint it, as [Loading results](#loading-results)
describes. Each results file is written by the `make-results.py`{.ix}
beside it, from a fixed seed, so it comes out the same each time it is
made again:

```sh
cd examples/gallery/hpc && python3 make-results.py > results.tsv
```

Every reading in these files lands on exactly one element of its layout:
none is unmatched, and none is ambiguous.

## A hyperscale cloud hall {ix="gallery!hyperscale hall; hyperscale hall"}

`hyperscale/hall.dc` is data hall 2 of a cloud provider's building: six
pods of 52 racks, three each side of a walkway, and a network row along
the bottom wall. Its 318 racks hold 5,040 compute servers, twenty to a
rack, and 48 racks of storage: about 3 MW of IT load. The design follows
what the largest cloud operators and the Open Compute Project have
published about how they build.

**How it is built.** The racks are 48U, 600 by 1200 mm, two tiles deep.
The network is a [Clos fabric]{.ix} in three tiers. Every rack switch has
four 100G uplinks, one to each of its pod's four fabric switches, which
stand two to a rack at the walkway end of the pod's rows. Fabric switch *n*
of every pod goes to the four spine switches of plane *n*, and to no other
plane; every spine switch goes to all four edge routers. The backs of each
pod's two rows face each other across a closed-in hot aisle ([hot-aisle
containment]{.ix}), and the rest of the hall is the cold side, fed by fan
walls along both end walls. Every rack has an A and a B feed from the
power panels at the end of its row. The switch and server datasheets are
written once, as `model` lines ([Device
models](#device-models-a-datasheet-written-once)), and the viewer checks
each device's ports against the cables the rules give it.

**What to look at.** From above, each pod is a box round its two rows, with
its contained aisle between them. In the **Networks** panel, press **Hide
all** and tick only **Rack to fabric, 100G**; click a rack switch and tick
**show only this element's cables** in the Inspector, and there are its
four uplinks. With only **Fabric to spine, 400G** ticked, each pod's
plane-1 switch runs to the plane-1 rack in the network row, and so on.

**What the results show.** `results.tsv` is the afternoon peak: each
rack's inlet temperature and power, and how hard each fan wall is working.
With **Rack inlet temperature** ticked:

![The hyperscale hall from above with Rack inlet temperature ticked: three pods each side of the walkway, the fan walls along the two end walls and the network row at the bottom; the middle pod on the left has a red band along its top, and the racks at its left-hand end are the warmest in the hall.](figures/gallery-hyperscale)

- **The west end of pod 2 is hot.** Racks K05 to K09 and P05 to P09 take
  in air at 27.7 to 33.2 °C, against about 23 to 25 °C everywhere else,
  and ASHRAE's recommended limit is 27 °C. The door at that end of pod 2's
  hot aisle has been propped open, so hot air spills into the cold side.
  The overlay combines racks by taking the highest, so pod 2's box carries
  its hottest rack along its top edge and is red from across the hall.
- **Fan wall speed** puts W3 and W4, the two facing that end of pod 2, at
  93 and 91%, against 54 to 62% for the other twelve: they are working to
  make up for the leak. Fans running hard in one place are often the first
  sign of a containment problem.
- **Rack power** shows rack H50, in pod 4, at 0.3 kW against about 11 kW
  for the compute racks round it. Its servers have been taken out to be
  replaced, and only its rack switch is on.

```text
?layout=examples/gallery/hyperscale/hall.dc&results=examples/gallery/hyperscale/results.tsv&view=plan
```

## An AI training cluster {ix="gallery!AI training cluster; AI training cluster"}

`ai-cluster/hall.dc` is one hall built for training large models: 1,024
GPUs in 128 servers of eight, liquid-cooled, in 32 GPU racks drawing about
1.7 MW. It follows the scalable-unit, [rail-optimised]{.ix
t="rail-optimised fabric"} design widely published for clusters of this
kind. It has no picture here, because the picture in [A tour of the
window](#a-tour-of-the-window) is this hall, from the front with the tiles
off and **Hottest GPU** ticked.

**How it is built.** There are four scalable units, each a row of eight GPU
racks with a network rack in the middle and a coolant distribution unit
(CDU) at each end. A GPU rack draws about 54 kW, far beyond what air can
take away, so its GPUs are cooled by liquid piped from the row's two CDUs.
Each server has eight 400G network cards, one per GPU. Card 1 of every
server in a unit goes to that unit's rail 1 leaf, card 2 to rail 2, and so
on, so GPUs of the same rank in different servers are one switch apart.
Each leaf has 32 ports down and 32 up to the 16 spines, so the fabric is
non-blocking, and the `model` lines let the viewer check that every port
count fits. A separate front-end network joins the servers to the storage
and the border routers, so training traffic never shares a link with it.

**What to look at.** From above: each unit with its network rack in the
middle and a CDU at each end, and the core row along the bottom. Hide every
network but **Compute fabric, 400G**, click a GPU server and show only its
cables: eight, to the eight rail leaves of its own row. Shift-click two
servers in different rows to pick them, and only the routes between them
are drawn, each up through a spine. **Liquid cooling** draws each CDU's
pipework.

**What the results show.** `results.tsv` is day 3 of a training run.

- **CDU supply temperature**: CDU-M2, the second CDU of the third unit,
  sends its coolant out at 31.8 °C, against about 25 °C for the other
  seven. One of its pumps has failed and the standby has not taken over.
- **Hottest GPU**: every server in the third unit, gpu065 to gpu096, runs
  at 75 to 81 °C, against 67 to 71 °C elsewhere. Both of a row's CDUs feed
  every rack in it, so one warm CDU warms the whole row. The GPUs are still
  below the point where they slow themselves down, which is why nobody has
  noticed.
- **Uncorrectable link errors**: gpu042, in rack H06, has 18,734, against
  0 to 4 for every other server: a 400G transceiver on its rail 5 card is
  failing. The scheduler drained the server, so its GPUs idle at 38 °C and
  **Rack power** shows H06 at 41 kW against 53 to 55 kW for the others.

The errors are the finding worth knowing. One failing link in a
rail-optimised fabric slows every collective operation of the job, on all
1,024 GPUs, to the pace of that link.

```text
?layout=examples/gallery/ai-cluster/hall.dc&results=examples/gallery/ai-cluster/results.tsv&view=plan
```

## A research HPC cluster {ix="gallery!HPC cluster; HPC cluster"}

`hpc/cluster.dc` is a university's research computing machine: 512
two-socket compute nodes and eight GPU nodes on an [InfiniBand]{.ix} fat
tree, with login and management nodes and a parallel file system. Its 22
racks stand in two rows facing each other across a cold aisle, with a
cable tray for the fabric round the walls.

**How it is built.** Compute racks C01 to C16 hold 32 1U nodes each,
cn0001 to cn0512, under an InfiniBand leaf switch. The fabric is a
two-level [fat tree]{.ix} of 64-port 400G switches, tapered at the leaves
as many university clusters are: each compute leaf has 32 nodes down and
24 links up, three to each of the eight spines, which saves a third of the
spines. Two storage racks hold the file system, which the nodes reach over the
same fabric. The room is air-cooled, but every compute and GPU rack has a
[rear-door heat exchanger]{.ix}, fed with chilled water by the two CDUs at
the row ends, so the racks put little heat into the room.

**What to look at.** From above: the two rows, the spine, service, GPU and
storage racks at the row ends, the CDUs, the floor PDUs and the doors. Hide
every network but **InfiniBand, 400G**: every node goes to the leaf in its
rack, and every leaf to every spine. Shift-click two nodes in different
racks, and the routes between them run node, leaf, spine, leaf, node.

**What the results show.** `results.tsv` is a benchmark run across the
whole machine: each node's CPU temperature, and its health check. With
**CPU temperature** ticked:

![The HPC cluster from above with CPU temperature ticked: every compute rack painted with its hottest node, 68 to 70 in all but one; the seventh rack of row 1 reads 91 and is red, and row 1, the room and the site carry 91 along their tops.](figures/gallery-hpc)

- **Rack C07**, nodes cn0193 to cn0224, runs at 79 to 91 °C, against 60
  to 70 °C for every other node. The valve on its rear-door heat exchanger
  has stuck nearly shut, so the nodes breathe their own exhaust. Near the
  top of the rack they are throttling, and a benchmark across the whole
  machine runs at the pace of its slowest nodes.
- **Node health check** reads `DRAIN` on cn0099, which an administrator
  has taken out of service, and `FAIL` on cn0341 and cn0342: a failing
  memory module, and the neighbour that shares its chassis fan.

Press **Collapse racks** above the Structure tree and each rack becomes
one block. The CPU overlay takes the hottest node of each, so C07 stays
red. The health check takes the worst verdict, so rack C11, which holds the
two failures, reads `FAIL`. `DRAIN` is not a word the viewer ranks as bad,
though, so rack C04, which holds cn0099, reads the verdict most common in
it, `PASS`: the drained node shows only with its rack open.

```text
?layout=examples/gallery/hpc/cluster.dc&results=examples/gallery/hpc/results.tsv&view=plan
```

## A colocation hall {ix="gallery!colocation hall; colocation"}

`colocation/floor.dc` is one hall of a multi-tenant data centre, and its
meet-me room. The operator provides the floor, power, cooling and
security; each customer rents a cage of racks, or a single locked cabinet,
and fills it with its own equipment. The customers are named only by what
they do, as an operator's plan for visitors would name them. There are 96
racks in all.

**How it is built.** The hall's racks stand in rows that face each other
across cold aisles, with hot aisles between their backs. Five CRAH
units line the top wall, and a loading bay ramp in one corner is kept
clear. A [cage]{.ix t="cages"} holds whole rows on both sides of a cold
aisle, and is drawn as a box round them, its `label=` saying what its
customer does: a regional bank, a video streaming company's cache nodes, an
insurer's disaster recovery site. `cage` is not one of the viewer's own
kinds: any other word at the start of a line makes a container
([Kinds](#kinds)). Each cage is cabled inside as its customer would cable
it, and there is a suite of single cabinets and a suite of space to let.

Nothing in one cage is cabled to another directly. Every connection leaves
through the panel at the top of a rack for the [meet-me room]{.ix}, where it
is patched to a carrier, the internet exchange, a cloud on-ramp or another
customer. The 68 [cross-connects]{.ix} would cover the hall, so their
network line says `show=no` and they start hidden.

![The colocation hall from above, and its meet-me room to the right: five CRAH units along the top wall, the cages' rows facing in pairs across two cold aisles with the hot aisle between them, the cross-connect tray round the walls, and the loading bay ramp in the bottom corner hatched off.](figures/gallery-colocation)

**What to look at.** From above: the cages, the single cabinets, the space
to let, and the meet-me room drawn as a room of its own. Tick
**Cross-connects to the MMR** in the Networks panel and the hall fills
with them, each from a rack's panel to one of the meet-me room's frames;
**MMR frames to carriers** runs on from there.

**What the results show.** `results.tsv` is one snapshot of the operator's
monitoring. Each rack has an A and a B circuit of 32 A at 230 V, 7.36 kW
each. Either must be able to carry the whole rack if the other fails, and
a breaker is not run above 80% for long, so a rack should draw no more
than 5.9 kW.

- **Draw, % of one circuit** puts every rack of cage C102, the video
  streaming cache, at 85 to 90%, against at most 58% anywhere else. The
  cage draws 52 kW of the 60 kW its contract allows, so on paper it is
  fine; but every rack is over the 80% line, and if one circuit trips the
  other takes the whole load and trips too.
- **Rack draw** adds up to 219 kW across 68 occupied racks. Click a cage
  to set its total against `customer_kw=`, the figure its customer
  contracted for, which the Inspector lists among its attributes.
- **Carrier receive level** reads −13.0 dBm on CAR-B, against −3.9 to
  −6.4 dBm for the other five circuits. A single-mode link like this stops
  working at about −14 dBm: a dirty connector or a tight bend, to be fixed
  before it fails.

```text
?layout=examples/gallery/colocation/floor.dc&results=examples/gallery/colocation/results.tsv&view=plan
```

## An enterprise server room {ix="gallery!enterprise server room; server room"}

`enterprise/server-room.dc` is the server room at a manufacturer's head
office, for about 1,500 people: sixteen 42U racks on a raised floor, in
the classic design. Twelve of them hold thirty-six virtualisation hosts on
a Fibre Channel SAN with two fabrics, database servers, the core and WAN
equipment, backup, and the building's security systems; the other four are
still empty.

**How it is built.** The two rows face each other across a contained cold
aisle of perforated tiles. Two downflow CRAC units on the left wall blow
cold air under the floor and take the warm air back from the hot aisles
along the walls. Power is [2N]{.ix t="2N power"}: two UPS systems, each
with its own batteries, each feeding one of the two floor PDUs at the ends
of each row, so either can be taken down without dropping anything. Gas
suppression cylinders stand in a corner, a strip in front of the UPS
line-up is kept clear for servicing, and cable trays run round the walls,
one overhead and one under the floor ([Cable trays round the
walls](#cable-trays-round-the-walls-perimeter)).

![The enterprise server room from above: two rows facing across a contained cold aisle, the two CRACs on the left wall, the UPS and battery line-up on the right behind a strip kept clear, floor PDUs at the ends of each row, the gas cylinders in a corner, and the data ladder and the underfloor power tray round the walls.](figures/gallery-enterprise)

**What to look at.** Hide every network but **Fibre Channel SAN, 32G**,
and every host and the storage array go to both FC switches, one per
fabric. **Power, A and B** runs from the batteries through each UPS and
its floor PDUs to every rack.

**What the results show.** `results.tsv` is a day of the room's
monitoring, every four hours. The inlet, power and UPS overlays take the
highest reading of the day, so the busiest hours show.

- **Inlet, top of rack** reads 29.7 °C on R206, the database rack, against
  21 to 22 °C on nearly every other. Its rack has no blanking panels, so
  the servers' exhaust comes round inside it to the top intake. ASHRAE
  recommends no more than 27 °C. R112, at the end of the aisle, reads
  26.0 °C: the containment door beside it is propped open.
- **Rack power** shows R206 at 8.9 kW at the peak, nearly double any other
  rack, which is why its missing panels matter.
- **UPS load** is about 32% on each UPS at the busiest hour. In a 2N system
  each must stay under 50%, so that either can carry the room alone.
- **CRAC supply air** is about 17.7 °C and **CRAC return air** about 31 °C,
  a difference that says the containment is mostly doing its job.

```text
?layout=examples/gallery/enterprise/server-room.dc&results=examples/gallery/enterprise/results.tsv&view=plan
```

## An edge comms room {ix="gallery!edge comms room; comms room"}

`edge/comms-room.dc` is the room a 150-person regional office keeps its
network and its few servers in. It has no results file.

**How it is built.** Rack R1 holds the routers of two internet lines, a
fibre service and a cellular backup; a pair of firewalls; two core
switches; and the fibre panel to the floor closets. R2 holds the
servers: two switches, three virtualisation hosts, a small storage array on
iSCSI and a backup appliance. R3 is the desk patching: three 48-port patch
panels, each with its access switch directly under it, so each desk's lead
is a short jumper. Every U is accounted for: what is not equipment is a
blanking panel or a cable manager. The racks stand side by side on 600 mm
tiles, facing a working space kept clear in front of them. Cooling is two
wall-mounted split units, named on the floor where they hang with
`#~label` lines ([Labels](#labels-words-of-your-own-on-the-drawing)), and
a 10 kVA UPS stands beside the racks.

![The edge comms room from above: three racks side by side with the working space kept clear in front of them, the UPS on the floor beside them, the two split air-conditioning units named where they hang, and the door.](figures/gallery-edge)

**What to look at.** From above, the room to scale; from the front, each
rack's devices in their slots, and R3's panels interleaved with its
switches. `&colorby=role` colours every device by what it does ([Colour
by](#colour-by-each-device-by-its-group)).

```text
?layout=examples/gallery/edge/comms-room.dc&view=plan
```

## A single rack {ix="gallery!single rack; single rack"}

`single-rack/rack.dc` is the one rack a 30-person office, or a
well-equipped home lab, keeps in a cupboard. It is the one gallery layout
with no floor tiles, and is meant to be seen from the front.

**How it is built**, from the bottom up, in the usual small-business
order. Power is at the bottom, where the weight is: a 3 kVA UPS and its
battery pack. The two vertical PDUs take no U, so they are written as an
attribute, `pdu=`, on the rack's own line. Above the UPS are a NAS, two
virtualisation hosts, a backup server and a console drawer; then fifteen U
of blanking panels, room to grow; then the network at the top, where the
cables from the desks come in: the provider's fibre terminal, two patch
panels either side of the access switch, and the firewall and the
provider's router at the very top.

![The single rack from the front, every one of its 42 U taken by something named, from the ISP router at the top to the UPS battery pack at the bottom.](figures/gallery-single-rack)

**What to look at.** Every U from 1 to 42, with its name. `&colorby=role`
shows the network, compute, storage and power layers. Click a
virtualisation host and the Inspector gives its model, its cores and
memory, and its cables: the office LAN, 10G storage to the NAS, its
management port, and its power from the UPS.

```text
?layout=examples/gallery/single-rack/rack.dc
```

## From a gallery layout to your own {ix="gallery!as a starting point"}

A gallery layout is a fair place to start one of your own. Open it, press
**Edit layout**, and the editor holds its text. Every change redraws the
floor plan as you type, and nothing is written back to the file. Rename
the site and the rooms, change the ranges to your own rack counts, and
take out what you do not have; **Download .dc** saves the result as a new
file.
