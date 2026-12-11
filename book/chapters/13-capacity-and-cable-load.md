# Capacity and cable load

## Capacity: what a cable carries {ix="capacity; `gbps=`!on a net or a link rule"}

`gbps=`{.ix} says how much a cable can carry, in Gb/s. On a `net` line it covers
every cable in the net; on a `link` rule it covers that rule's cables and wins
over the net's:

```{.dc .fragment}
net nica    gbps=25                            # 25G NICs
net fabric  gbps=100                           # 100G above
net mgmt    gbps=1 traffic=no                  # drawn, but carries no load
link nica   role=server role=tor scope=rack splice=4
link fabric role=tor role=spine
link fabric role=tor role=spine,model=new* gbps=400   # these uplinks are 400G
```

- Fractions are fine: a 100 Mb/s console port is `gbps=0.1`. A value that is
  not a number from 0.001 to 1,000,000 is reported and ignored.
- A cable with no `gbps=` from its rule or its net has **[no capacity]{.ix t="capacity!none"}**, which
  is not zero: the views below say so rather than painting it full.
- A splice is a breakout: four 25G cables into one marker are a 100G trunk.
- []{.ix t="parallel cables"}Parallel cables are rules written twice (as in `examples/dual-plane.dc`,
  four cables from every spine to every superspine); each carries its own
  `gbps=`, and they add up.

Where the capacity shows:

- []{.ix t="Networks panel!speeds"}**The Networks panel** puts each net's speed beside its name (`25G`, or
  `25G–400G` where rules differ), and marks a `traffic=no` net.
- **The inspector** gives every element's cables with what they carry: a
  server's `nica ×1 · 25G each`; a rack's `nica ×8 (all internal) · 200G
  inside` against `fabric ×4 (all leaving) · 400G leaving` — its
  [oversubscription]{.ix}, at a glance.
- **Between picks**, each route says the most the two could move over it —
  the capacity of its narrowest hop, all that hop's cables together (`data: 4
  hops · up to 25Gb/s` for two servers; a rack's uplinks for two racks).
- **[width by capacity]{.ix}** in the Networks panel draws every cable as wide as
  what it carries, on a scale where each step of port speed — 1G, 10G, 25G,
  100G, 400G — is one step wider, with a key of the speeds in the layout. A
  lane beside a rack is as wide as the fastest cable in it.

## Cable load: where a flow metric lands {ix="cable load; flow metrics; load the cables"}

A flow metric (samples tagged `peer=`{.ix} — what `iperf_orchestrator`, `mx export
--peers`, any `a -> b` table and any table with a [peer
column](#a-table-you-already-have) write) says how much one host sent to
another. Tick **load the cables** on its card and the viewer works out which
cables that traffic crossed and draws each one by what it carries. Any flow
metric can go on the cables, whatever its unit: one that does not add up
along a path — a latency, a loss rate — is
[averaged](#any-metric-on-the-cables-added-up-or-averaged) on each cable
instead.

- []{.ix t="cable load!width"}**Width** is the traffic through that piece of cable. A rack's lane
  thickens on its way to the ToR, as it gathers its servers' cables.
- []{.ix t="cable load!colour"}**Colour** is how full the fullest cable at that point is: its busier
  direction against its `gbps=`, green through yellow to red, and **[magenta]{.ix t="magenta (full cable)"}
  for a full cable** — one holding back the flows that cross it (see
  [Contention](#contention-a-full-cable-shares-itself-out)). Cables carrying
  traffic with no `gbps=` are grey; idle ones stay, faint, in their net's
  colour. With no capacity anywhere, or a load that is not in bits (`pps`,
  a count, a number with no unit), or with the card set to z-score, each
  cable is coloured by [its own value](#each-cable-by-its-own-value) on the
  card's colours instead.
- []{.ix t="Cable load panel; busiest cables"}**The panel** names the busiest cables (`R02/torb → R02/s5 25G/25G · 100%
  · 8 held`; click one to go to it) — **Show more** lists more of them, 25 at
  a time, and **Show all** every one (up to 10,000; past that it says so) —
  and the busiest switches, how many flows were routed, and any
  that could not be and why. **The inspector** gives the selected element's
  traffic out and in against its capacity, per net — for a rack, over its
  uplinks — and its busiest cables.
- **[values on the cables]{.ix}**, in the panel, prints each cable's figure on it:
  what it carries the busier way (`19G`, `12.3k pps`), an average the
  higher way, or — comparing — the change, signed (`+40G`); with the card on
  **values as z-score**, its z-score against the other cables (`+1.64σ`). A figure goes
  where it fits along its cable at the zoom, the biggest first, and none on
  top of another, so zooming in shows more of them; the status line counts
  them. Hovering a cable still gives both ways and the flows behind it.
- **[Expected]{.ix t="Expected (Inspector)"}**, ticked in the inspector's Cable load, shows in place of the
  selected element's own figures the average of every element of its class
  that sits where it does, in every rack, row, room … (the kinds of
  container it is in; the box says how many each finds): the tor b of the
  first rack of every row, the third server of every rack. One draw of
  random peers can give a ToR 400 or 600 where one like it carries 587 on
  average; this is that average. Only the report changes — the load and how
  it is routed are as set. Of one class means the same kind and `role=`, or
  the same `model=` where roles are named per room.

![The Cable load panel for `examples/dual-plane-flows.tsv`: the routing, the colour key and the busiest cables.](figures/cable-load-panel)

[]{.ix t="routing"}How a flow is routed, which is a model, not a measurement — the measurement
is end to end, and only switch counters see the cables themselves:

- Each flow takes the **[shortest routes]{.ix}**, in hops, from the sample's target
  to its peer: the target is the sender — unless the metric is of what the
  target **received**, a [downlink]{.ix t="downlinks"}: `dir=in` on its `!test` line, or a name
  that says so (`downlink`, `download`, `rx`, `recv`, `received`,
  `inbound`, `ingress`, `incoming`), runs it from the peer to the target.
  `dir=out` says the opposite where the name misleads. Bare `in` and `out`
  in a name are not read: `iperf_mbps_in` loads as it always has. Over `examples/dual-plane.dc` that is
  NIC, ToR, spine, plane and back down.
- []{.ix t="`+switch`!only switches forward"}**Only switches forward.** A server with two NICs is not a path between its
  two ToRs. Switches are the elements tagged `+switch`; a layout that tags
  nothing that way forwards through everything, and the panel says which. A
  flow with no way through switches — between servers cabled only to each
  other in a ring — is listed as not routed; tag the hosts that do forward
  `+switch` and it goes.
- **`traffic=no`{.ix t="`traffic=`"}** on a net keeps it out: out-of-band mgmt beside the data
  fabric would otherwise take an equal share of every flow it ties with.
- Where several cables continue a shortest route the flow is **shared**, by
  the panel's choice. The model tries to do what a real fabric does, so the
  choices are what real switches are set to do, and the default is what
  nearly every Ethernet fabric does out of the box:
  - []{.ix t="ECMP"}**ECMP: hashed per connection** (the default) — each connection takes
    *one* cable at every fork, picked by a hash of its 5-tuple with a seed
    of each switch's own, as Arista, Cisco, Juniper and SONiC switches do. A
    handful of big flows can land on one uplink and overload it while its
    neighbour idles. **[Re-roll]{.ix}** hashes again with another seed: the spread
    between rolls is the luck of the hash.
  - []{.ix t="ECMP!polarized; polarization"}**ECMP, hashed alike at every tier (polarized)** — the same hash at
    every switch, as switches left on one factory seed (or one config
    copied to every tier) do: flows that collide on a ToR's uplink collide
    again on the spine's, so the hot spots line up tier after tier. A
    misconfiguration to test for, and one of the first things to suspect
    when superspines flood while the average looks fine.
  - []{.ix t="adaptive routing"}**adaptive routing (per packet)** — InfiniBand adaptive routing,
    Spectrum-X, a switch's dynamic load balancing: each packet goes out of
    the emptier port, so every switch leans on its emptier cables until its
    choices are about as full as each other. A switch sees only its own
    cables, though: congestion further on is avoided only where an earlier
    choice leads round it, so with a ToR's uplink out the spine left
    carrying its traffic is no better off than under an even split. With
    one uplink degraded to 40G in `examples/dual-plane.dc`, all-to-all at
    40% fills the busiest uplink to 44% where an even split fills it to 77%.
    A host does not route adaptively: a bonded one still hashes.
  - []{.ix t="WCMP"}**weighted by capacity (WCMP)** — shares in proportion to `gbps=`, as
    weighted ECMP (UCMP, the BGP link-bandwidth community) spreads over
    unequal links;
  - []{.ix t="packet spraying; even split"}**packet spraying (even split)** — every flow's packets sprayed evenly
    over every shortest route, round-robin or at random, whatever the load:
    what a leaf that sprays does, its spines and superspines keeping to the
    route each packet was given. It needs NICs that put packets back in order,
    as RDMA NICs do. It is also the long-run average of hashing with endless
    connections, and the best any balancing could do on an even fabric: if a
    cable is full here, nothing will save it. Where spines also move traffic
    off a busy route, adaptive routing is the closer model; where they move
    it off a dead one, take that out with the what-if.
- **[connections a flow]{.ix}**, beside the routing, is how many connections each
  flow between two hosts is made of — `iperf -P`, a test's parallel streams,
  an RDMA job's queue pairs — **1 by default**. Each is hashed on its own,
  so this is the biggest single thing a hashed fabric's outcome turns on:
  in `examples/dual-plane.dc`, every server sending half its NICs to the
  one sixteen places on (the **shift** pattern) fills the busiest uplink to
  125% at one connection a flow, 75% at four, 63% at thirty-two, and 50%
  split evenly. Under contention each connection is its own share of a full
  cable, as TCP shares it: a flow of eight beside a flow of one gets eight
  shares, and a flow is held back only on the connections whose own path is
  full. One connection a flow is also what a hash on the IP addresses alone
  does, however many connections there are.
- **`weight=`{.ix}** on a link rule scales its cables' share in every mode —
  `weight=3` takes three times what a weight-1 cable beside it does.
- **`count=`{.ix}** on a link rule makes that many cables between each pair — a
  bundle's members: `link plane1 role=spine role=superspine count=6
  gbps=400` is six 400G members per pair, drawn as one heavier line. Hashed,
  a flow lands on one member, so one 400G member can be full while the
  bundle reads 60% — what one 2.4T cable cannot show.
- **`bond=`{.ix}** on nets bonds a host's cables on them: `net nica gbps=100
  bond=nic` and `net nicb gbps=100 bond=nic` make every server's NIC a and
  NIC b one bond, run as [LACP]{.ix t="LACP; bonds"} with the layer3+4 hash: **each connection
  keeps to one NIC**, picked by its own hash in proportion to the NICs'
  capacity — under hashed and adaptive routing alike, since a host's bond
  hashes whatever its switches do. With one connection a flow two NICs can
  come out a flow or so apart; with many they even out, and under the ideal
  even split every flow is shared over the bond exactly. A connection
  arrives on the same side it left, NIC a to NIC a, so in one rack it never
  leaves the ToR. **`balance=even`{.ix t="`balance=`"}** on the bond's nets (`net nica gbps=100
  bond=nic balance=even`) shares every flow over the bond by capacity instead,
  under every routing — for a bond whose NICs carry the same whatever the
  connections, as round-robin bonding and some NIC drivers do; `balance=hash`
  is the default. Take a ToR or a NIC's cable out and the rest of the bond
  carries everything. Only hosts bond: a switch's cables on the same nets
  are what the hosts hang off. A host with cables in two bonds uses the
  bigger.
- A pair's samples are reduced by the card's own aggregation (the mean of a
  run's passes, by default). The metric must be a rate (`unit=Gb/s`, `Mb/s`,
  `MB/s`, `pps`, … — or a name like `iperf_mbps_out`) or a volume; a bit or
  byte rate is set against capacity, anything else loads without one. A
  percentage or a latency does not add up along a path, and is averaged
  (below).
- Loads are kept per direction: a cable is [full duplex]{.ix}, so 20 Gb/s each way
  on a 25G cable is 80%, not 160%.

`examples/dual-plane-flows.tsv`{.ix} loads `examples/dual-plane.dc`{.ix}: one rack's
servers sending 40 Gb/s each across the planes — 80% of their NICs and their
rack's uplinks — and an incast of eight servers into one, 160% of the two
NICs it lands on. Hashed, each 40 Gb/s flow takes one NIC, not two; under
the even split it is shared over both.

![`examples/dual-plane.dc` with the flows of `examples/dual-plane-flows.tsv` loaded onto its cables: the incast fills the two NICs it lands on, drawn in magenta.](figures/cable-load)

## Each cable by its own value {ix="cables!coloured by their own value"}

Where nothing says how full a cable is — no `gbps=` on any cable, or a
metric that is not a bit rate — each cable drawn from a card (**load the
cables**, or **draw on the cables** for counters) is coloured by **its own
value**: its busier direction, set against the other cables, in the colours
the card gives its switches.

- []{.ix t="palettes!on the cables"}**On the card's palette, from the lowest cable to the highest.** The key
  prints the two ends (`2Gb/s` … `60Gb/s`). The card's own range is not used:
  it is set by the switches' totals, and a switch's total is many cables'.
  `higher=bad` (green to red) keeps its direction on the cables, and
  `higher=good` turns it round, as on the switches. Change the card's palette
  and the cables follow it at once.
- **A cable's colour is its own**, whatever lane it runs along: a quiet
  cable beside nine busy ones is as quiet as it is alone. Where several are
  drawn as one — a lane, a ToR's stub — the piece takes its highest cable.
  **Width** is unchanged: what the piece carries, all its cables together,
  against the busiest piece.
- []{.ix t="z-score!on the cables"}**Colour by z-score** on the card colours each cable by how far its value
  sits from **the mean of the cables**, in their own standard deviations —
  not the card's, which are its switches'. The ends are the card's ±σ, or
  the panel's **one scale** while it shares one (its palette and spread); a
  cable at the mean is the middle. A piece of several cables takes the one
  furthest from the mean either way, and a counter that read zero is a value
  like any other: below the mean, coloured, at the narrowest width. Past the
  ends a cable clamps to the end colour, and the key counts them (`4 cables
  past ±1σ, the furthest at +1.64σ`); widen the σ range to tell them apart.
  Cables that all carry the same are all the middle colour, and the key says
  so. **values as z-score** prints each cable's σ on it, and hovering a cable
  says how unusual it is.
- **With `gbps=`**, how full (green to red against the capacity, magenta past
  it) stays the default. Setting the card to z-score colours the cables by
  z-score instead, and the key says how to get how full back.

The comparison views, the what-if's change, the averages below and the
explanation are coloured as they were.

## Any metric on the cables: added up or averaged {ix="cable load!averaged metrics; averages on the cables"}

Any flow metric loads the cables, whatever its unit, and its card says how
the flows that cross one cable make its figure — **on a cable: add up the
flows** or **average the flows**:

- **Added up**, as traffic does: a rate (`Gb/s`, `MB/s`, `pps`), a volume, a
  count, or a number with no unit at all. This is everything above.
- **Averaged**, for what does not add up along a path: a percentage, a
  latency (`us`, `ms`), any other unit. Each cable shows the average of the
  flows that cross it, each way, every flow counted by the share of it that
  crosses — half of a flow split over two uplinks counts half on each. A
  slow pair's round trips then show on the cables its traffic ran over, and
  a cable that only slow flows cross stands out from one they share with
  fast ones.
- The unit picks; **`cable=sum`{.ix t="`cable=`"}** or **`cable=mean`** on the metric's
  `!test` line says otherwise in the file, and the card's choice says it on
  the page (kept while the file reloads).

An average is drawn differently from a load, because it is not one:

- **Colour** is the average, the higher way, from the lowest anywhere (the
  key prints it) to the highest. **Width** is how many flows cross — that
  adds up along a lane, where an average does not.
- Nothing is set against `gbps=`, nothing is shared out, and no switch
  gauge fills. The panel gives the flows' own average and the **Highest
  averages**[]{.ix t="Highest averages"}; hovering a cable gives the average each way and each flow
  across it, its own value and how much of it crosses there. The
  inspector gives an element no total, since averages do not add up over
  its cables.
- Nothing adds to an average: while one is on the cables, the load
  generator and a test flow are not drawn, and the panel says so. Set the
  metric to add up, or take it off the cables, to see them.

`examples/dual-plane-peers.tsv`{.ix} beside `examples/dual-plane.dc` has both
kinds: `uplink/s` and `downlink/s` add up (and, both ends reporting, land on
the same cables the same way round), and `rtt (us)` is averaged, with one
slow pair.

## Contention: a full cable shares itself out {ix="contention"}

A cable cannot carry more than its line rate. What the flows *offer* — what
their senders want — can add up to more, and what happens then is what
happens on a real fabric: the cable's queue fills, packets are dropped (or
marked, with ECN), and every TCP sender crossing it slows down until they
share it. **contention: full cables share out**, on by default, models that
steady state:

- Every flow is raised from nothing at the same pace until it has all it
  asked for, or a cable on its way is full; there it stops, at its share of
  that cable. This is **[max-min fairness]{.ix}**, the textbook idealization of TCP
  flows sharing a bottleneck: no flow can get more without taking it from
  one that has less.
- A flow held back at one full cable **carries less on every other cable
  along its path too**. In `examples/dual-plane-flows.tsv`, eight servers
  sending 10 Gb/s each into one server's two 25G NICs each get 6.25 Gb/s,
  and that is all that crosses their own cables and the uplinks on the way —
  not the 10 they offered.
- []{.ix t="magenta (full cable); held back flows"}**Full cables are magenta**, and say how many flows they hold back
  (`25G/25G · 100% · 8 held`). The panel gives what contention cost:
  `contention: 2 cables full, holding back 8 of 17 flows · 385Gb/s carried
  of 415Gb/s offered (93%)`. Hovering a cable gives what it carries each way
  *of* what was offered, and each flow over it, held back or not.
- []{.ix t="contention!and the split"}The **split** matters more with contention. **Even** shares every flow
  over every route, so a flow is held to its slowest one; **hashed** puts
  each connection on one path, as ECMP does with TCP, so only the
  connections hashed onto a full cable slow down — and two big flows hashed
  onto one uplink can leave its neighbour idle.

Untick it to see [what the flows offer]{.ix t="offered load"}: then a cable can read past 100%, in
magenta, which says how oversubscribed it is rather than what it carries.

[]{.ix t="bursts"}**bursts of × … for … µs** says how bursty the load is. The model is a
steady average, and real traffic comes in clumps — a synchronised start, an
incast all answering at once — that last microseconds and overflow a
cable while the second's average looks easy. Above 1, the panel counts the
cables a burst that many times the average would overflow, and what becomes
of each:

- What a cable cannot take at once **queues at the switch sending onto it**,
  in its shared packet buffer, `buffer=`{.ix} (`buffer=132MB`). Every port
  overflowing at that switch shares it as a switch's dynamic threshold
  shares it: with one port congested it may fill half the buffer, with n of
  them 1/(n+1) each. A burst whose excess over its length fits that share is
  **absorbed**; one that does not **drops**.
- All-to-all at 50% over `examples/dual-plane.dc` with `buffer=2MB` on the
  ToRs, in 2.5× bursts: each 25G NIC is 6.25 Gb/s over for the burst, 78 KB
  in 100 µs, against the 222 KB its ToR gives each of its eight overflowing
  ports — `64 absorbed by their switch’s buffer`. At 1000 µs it is 781 KB,
  and `64 drop — more than their switch’s buffer holds`.
- A switch with no `buffer=` is counted apart (`at switches with no buffer=
  to say`), and a host sending more than its NIC takes queues in the host,
  dropping nothing on the wire.
- A cable's tooltip says what the burst would need of it, how much queues
  where, of how much: `78.1 KB queued at R03/tora, of the 222.2 KB its
  buffer gives this port: absorbed`.
- []{.ix t="bursts!drops"}**What drops is lost**: the excess past the port's share, out of what the
  burst sends onto the cable while it lasts. The panel and the headline give
  it in all — the same load in 1000 µs bursts reads `a 2.5× burst for 1000
  µs drops 35.8 MB on 64 cables — 7% of what they carry while it lasts` —
  and a dropping cable's tooltip gives its own. It is a loss per burst, not
  a rate: how often bursts come is the traffic's, and TCP backs off after
  each, which the steady average does not see.

The buffer is the one figure that tells an incast a switch rides through
from one that loses packets; real switches add per-queue reserves and
priority queues the model leaves out, so read it as which bursts are close.

Sharing out costs in proportion to the cables every flow crosses, added up
over the flows. Flows that leave the same switches for the same server share
that part of the work, and the page shares out up to twenty million
crossings: a thousand servers each sending to 150 random peers over a
four-plane fabric is about nine million (fourteen with bonded NICs), and
takes a few seconds. Past that
the panel says **[too many flows to share out here]{.ix t="contention!limits of"}**, and draws what the flows
offer, as if contention were unticked.

[]{.ix t="contention!what the model leaves out"}The model is the steady state, and real fabrics are rougher. TCP favours
flows with shorter round trips; an incast of many senders can lose packets
all at once and collapse well below the fair share while senders wait out
their timeouts; UDP does not back off at all, so its excess is simply dropped
at the full queue, after it has crossed the cables before it; and a lossless
RoCE fabric drops nothing but pauses the senders upstream, which can spread
the congestion to flows that never crossed the full cable.

## How full a switch is {ix="switches!how full; gauge (switch)"}

With load on the cables, every element tagged `+switch` has a **gauge**
along the foot of its box: filled as far as it is busy, in the colour a cable
that full would be, magenta when it is full and holding flows back. Its
tooltip, the inspector and the panel's **Busiest switches** say how much
passes through it against what it can pass:

- With nothing more said, a switch can pass what its **ports** carry, one
  way — `switching 132.8Gb/s of the 500G its ports carry (27%)` — and it is
  full only where its ports are; the tooltip counts its full ports.
- []{.ix t="`gbps=`!on a switch"}**`gbps=` on a switch** is its own forwarding capacity, as switches are
  rated: 64 ports of 800G is `gbps=51200`. Where that is less than its ports
  add up to, the switch is oversubscribed — the tooltip says by how much —
  and contention shares it out like a cable: `switching 150Gb/s of the 150G
  it can forward (100%) · full — holding back 326 flows itself`.

```dc
node spine1 role=spine +switch gbps=12800
```

- **`pps=`{.ix t="`pps=`!on a switch"} on a switch** is the packets a second it can forward. Small
  packets fill a switch long before its bandwidth — what a matrix test of
  small requests does to a fabric — and with a load that knows its packets
  (a packet rate with a size, mx's own or the generator's) contention holds
  flows back there too. Over `examples/dual-plane.dc` with its spines at
  `pps=2000000`, every server sending a million 64-byte requests a second
  out of its rack reads `passing 2 Mpps of the 2 Mpps it can (100%), of 13.3
  Mpps offered · out of packets — holding back 640 flows itself` with the
  spine's bandwidth all but idle. The busiest switches say `· 100% of its
  pps`, and the gauge fills by whichever is fuller.

```dc
node superspine role=superspine +switch gbps=51200 pps=8000000000
```

- []{.ix t="`pps=`!on a server"}**`pps=` on a server** (or any host) is the packets a second it can send,
  and separately take in — what its NICs and network stack manage, which is
  often the real limit on a test of small packets. Contention holds its own
  flows back at that rate each way, before any switch is involved. Over
  `examples/dual-plane.dc` with `pps=500000` on every server and the same
  million 64-byte requests a second, a server's tooltip reads `packets:
  sending 500,000 pps, receiving 500,000 pps of the 500,000 pps it can each
  way (100%)` and `out of packets — holding back 48 flows itself`, and the
  panel's contention line says `32 hosts out of packets`. Like a switch's,
  it needs a load that knows its packets; one in bits alone leaves it be.

```dc
node s[1..16] role=server pps=20000000
```

- []{.ix t="`gbps=`!on a server"}**`gbps=` on a server** is what its NICs can move each way, whatever its
  cables add up to — a card in a PCIe slot narrower than its ports, two cards
  sharing one. Contention holds its own flows back there, as at a full
  cable, and its tooltip says `its NICs: 100% of the 20G they can move each
  way — full, holding back 62 flows itself`; the panel counts `N hosts full`.

A `gbps=` on a rack or a room is not passed down to what is in it.

## Findings: what went wrong, and whether the load explains it {ix="Findings; loss the load does not explain"}

The **Findings** box under the cable load lists, by kind, every server
something went wrong on, and marks each on the floor plan with a corner — red
for the critical, amber for drops, magenta for contention. Its tooltip and
the inspector say what was found. Two sides feed it:

- **The files.** Any per-server metric that reports trouble: **drops**
  (`rx_drop_per_s`, `tcp_retrans_pct`, `loss_pct`, …), **soft lockups or hung
  tasks** (`soft_lockups`, `hung_tasks`), **kernel errors** (`edac_errors`,
  `mce_count`, `oom_kills`, …) and **failed checks** — any text metric reading
  `FAIL`, `CRITICAL`, `WARN` or `NO-DATA`, as `reckon_verdict` does. The kind
  is read from the metric's name; `finding=`{.ix} on its `!test` line says it
  outright, or `finding=no` that a metric is not one. A zero, or an `OK`, is
  not a finding.
- []{.ix t="Findings!from the load"}**The load.** With load on the cables: servers **held back by
  contention** — sending less than they offer, or receiving less than is
  offered to them, an incast when many send to one — and **flows with no
  route**. With contention unticked, a server offered more than its NICs carry.

Side by side they answer the question binnacle's `reckon` asks with
`LOSS_BELOW_CAPACITY`{.ix}: **is a server dropping packets because the load says it
must, or with room to spare?** A drop on a server whose traffic is held back is
*explained* — that is what a full cable does. A drop on a server whose cables
the load leaves short of full is *loss the load does not explain*, the one to
go and look at, and the box counts those first.

`examples/dual-plane-health.tsv`{.ix} beside `examples/dual-plane-flows.tsv` shows
both: the incast target drops packets and the load explains it, one other
server drops with room, and two log soft lockups — one of them an EDAC error
and a failed check too. With the load generator, the same: run a load, and
the findings say which of the servers' troubles that load accounts for.

## Between picks: only their flows, and a test flow {ix="picks!flows between; test flow"}

Picking two or more elements decides which cables are drawn — the routes
between them — but not which traffic is counted on those cables: every flow
in the metric that crosses them still adds to their width. With two or more
picks the picks box offers two things more:

- **[count only the flows between the picks]{.ix}** loads the cables with just the
  metric's flows that start in one pick and end in another (either way; a
  rack picked holds everything in it). The panel says how many of the
  metric's flows that is. For per-host totals it keeps only the host pairs
  between the picks, each at the share it has in the whole estimate.
- **test flow [N] [unit] 1 → 2 · Send** routes N from the first pick to the
  second and draws it like any metric — with nothing loaded, on its own and
  in Gb/s, Mb/s or pps; with a metric loaded, on top of it and in its unit,
  so you can see whether one more flow fits. A rack picked sends (or
  receives) it shared evenly over its devices. **Stop**, Esc or Clear ends
  it.

A single test flow, hashed as the page routes it by default, takes one
uplink, so every cable from server to server is drawn the same width; the
even split (packet spraying) shares it over every uplink — four spines, a quarter each.

Between two devices the picks box also gives the **[latency]{.ix t="latency!between picks"}** floor of one
packet's trip, at 64 and 1500 bytes, over every shortest route: each
switch's `latency=`{.ix}, and each cable's time to send the packet — once for a
run of cut-through hops, and again wherever a switch must hold the whole
packet first because the cable out is faster than the cable in. Over
`examples/dual-plane.dc` with `latency=900ns` on its switches, two servers
in one rack are `942 ns at 64 B, 1.4 µs at 1500 B · 1 switch`; in two racks,
`2.78 µs at 64 B, 3.7 µs at 1500 B · 3 switches` — the ToR stores each packet
where 25G steps up to 100G. A `latency=` on either host — its NIC and
stack — is added too. Not counted: the cables' length (about 5 ns a metre);
a switch with no `latency=` is counted as none, and said so.

[]{.ix t="latency!under load; queueing"}With a load on the cables, a second line gives the trip **under this
load**: each cable's queue added. A cable a fraction ρ full holds a packet
about ρ/(1−ρ) of the load's packet times — the single queue's textbook
figure, 9 at 90% and 99 at 99% — and a full one as long as its port's share
of the sending switch's `buffer=` takes to drain, which is also the most
any queue can hold it. The load's packets are its own size where it says
one, else IMIX. Over the dual-plane fabric with `buffer=2MB` on its ToRs,
two racks apart, a load of 150% shared out fills the ToR's downlink, and a
1500-byte packet takes about 75 µs where it took 3.7 — 71 of them waiting
for 222 KB to drain at 25G. A full cable at a switch with no `buffer=` is
said to have no ceiling known, and a host's own full NIC queues in the host,
which is not counted.
