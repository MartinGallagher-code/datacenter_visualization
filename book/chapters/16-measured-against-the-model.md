# Measured against the model {#measured-against-the-model ix="Measured against the model"}

Load a run's results — `mx-run.tsv`, or `expected.tsv` and the tool's export
side by side — and **Measured against the model**, under Findings, sets
what was measured beside what the model said that load would do. It
appears whenever a rate is loaded, per flow (`peer=`: `iperf_mbps_out`,
`mx_peer_pps`) or per host (`mx_egress_gbps`), and compares it against
the `expected.tsv` loaded with it, or the load generator as it is set now
when there is none.

```text
43Gb/s measured, of the 50Gb/s the model expects on the same flows: 86%
30 flows, within 15%: 20 as modeled, 5 short of it, 5 not measured
6 hosts: 4 as modeled, 1 short, 0 over, 1 with nothing measured
Where to look: what the short flows have in common
  r1h1 sending: 5 of its 5 flows short
1 host off the model by more than 15%
  r1h1 sent 3Gb/s of 10Gb/s (30%) · 5 of its 5 flows, every one
1 host with nothing measured
  r2h2
```

- **Flow by flow**, within the [tolerance]{.ix t="tolerance (Measured against the model)"} either side of the model (15%
  unless changed) is *[as modeled]{.ix}*, below it *short*, above it *beat it*; a
  flow the model has and the run does not is *not measured*, one the run
  has and the model does not *not in the model*. A bit rate is compared in
  Gb/s; requests a second (`mx_peer_pps`) in requests a second — or, against
  a model in Gb/s, as bits at the size the run says its packets were.
- []{.ix t="As the model said"}**Against the model, not against what was asked.** A flow the model
  expects to be held back at a full cable, measured so, is as modeled, and
  listed under **As the model said** with where it was held. What falls
  short of *that* is the surprise.
- **[Where to look]{.ix}**: what the short flows have in common that the flows
  that kept up do not. A *place* — a server, a rack, a row — nearly every
  flow out of (or into) fell short: one slow server names the server, four
  racks at half rate name the four racks. A *switch* or a *cable* most
  short flows cross and almost no good one does: a rack's uplink, when what
  leaves the rack falls short and what stays inside it does not. The widest
  place is kept over everything inside it — a rack, not its ToR, its
  uplinks and its sixteen servers. Each side is routed one flow a pair, so
  below the layer where routes fork it is as exact as the layout; above it,
  as good as the model's guess of which way each flow hashed. Hosts are
  named as the run named them where that name is theirs alone.
- **Hosts**: one that is off the model as a whole is one line, not a line
  per flow; one the model has sending and the run has nothing from is
  listed apart — usually a host that never ran its part.
- []{.ix t="loss"}**Loss**: with a loss metric per flow loaded too (`mx_peer_loss`,
  netmesh's `loss`), flows losing more than 1% are counted, and those
  where the model has room called out by pair: loss the load does not
  explain.
- []{.ix t="round trips; RTT"}**Round trips** — netmesh's `rtt_p50` and `rtt_p99`, or any per-pair
  metric in a time unit (`ns`, `us`, `ms`, `s`) whose name says round trip,
  RTT or latency — are set against the fabric's own round trip for each
  pair: there and back, 64-byte probes, every switch's `latency=` and every
  cable's time to send. That needs no load and no `expected.tsv` — the
  layout alone says it, so **Against** offers *the layout* — and netmesh's
  `expected.tsv` from **Run it for real** carries it too, as
  `model_rtt_us` (and `model_rtt_load_us`, with the generator's queues).
  A measured round trip is mostly the hosts' stacks and the prober, much
  the same for every pair, and rarely in the model; so that part is found,
  not assumed: the median of what each pair measured beyond the fabric is
  **[common to every pair]{.ix t="round trips!common part"}**, added to each pair's expectation, and a pair
  more than the tolerance past it is *slower* — a path, not the hosts. The
  panel says what to put in the model for the common part, a `latency=`
  on the servers (a quarter of it: a round trip crosses each end's stack
  twice). **Measured under the load** sets it against the fabric with the
  generator's queues, for a netmesh run beside an mx one.
- []{.ix t="path MTU"}**Path MTU**: with netmesh's `path_mtu` loaded, the pairs whose path
  carries less than the fabric's MTU (the one in Run it for real, or
  `expected.tsv`'s `model_path_mtu`) are listed, with where to look — a
  port, a switch or a tunnel set lower. Its `loss` is listed as a rate
  tool's is.
- []{.ix t="requests and replies!measured"}**Requests alone.** With replies on, what a host sends is its requests
  and the replies it owes the hosts that call it. mx's `mx_request_gbps`
  counts the requests alone, so it is set against the model's requests —
  `expected.tsv` carries them as `model_request_gbps` when there are
  replies — and the panel says so; `mx_egress_gbps` is the figure with the
  replies.
- []{.ix t="mx!agent at its ceiling"}**An agent at its ceiling.** With the run's `mx_agent_cpu` (or netmesh's
  `agent_cpu`) loaded, the hosts that fell short with their agent at 90% of
  a core or more are named, in amber, above the rest: mx's agent is Python,
  a core a worker, and short for want of CPU looks just like short for want
  of a cable. More workers (`mx start --workers`), more `--streams`, or
  bigger packets.
- **Show on the floor plan** loads the comparison as overlays of its own —
  `vs_model_pct`{.ix}, each host's sending as a share of what the model expects,
  red to blue around 100%; `vs_model_flow_pct`, each flow's; and
  `vs_model_verdict` — and **[Save vs-model.tsv]{.ix}** keeps them as a file to
  load again later, its summary and suspects in its header.

## Hovering a cable {ix="cables!hovering; tooltips!of a cable"}

The pointer on a cable outlines it, and its tooltip says:

- its net and its two ends — `TOR to spine: R01/tora ↔ SP1/spine1`;
- what it can carry — `1 cable · 100G`, or for parallel cables drawn as one,
  `4 cables · 100G each, 400G in all`;
- with load on the cables: what it carries each way, and how full it is the
  busier way — or, comparing, now against before;
- and, once the pointer rests on it a moment, **[the flows that cross it]{.ix t="flows!crossing a cable"}**,
  biggest first, with how much of each: routed exactly as the drawing was,
  so they add up to the load shown. A test flow is marked as one.

Where several cables are drawn as one line — the stub out of a ToR carries
every cable it has, a rack's lane every server's — the pointer is on all of
them, and the tooltip says so: `NIC a: R01/tora ↔ 4 spliced (s1…s4), …`, in
and out of the ToR. Inside a device's own box, the device is what is shown
unless the pointer is right on a cable.

Every cable is [full duplex]{.ix t="full duplex!in a tooltip"}, and its load is told each way: a NIC carrying
88 Gb/s out and 88 Gb/s in is 88% full, not 176%. A flow listed over a
cable shows the part of it that crosses that cable — under an even split
over two NICs, half of it each.

## The headline {ix="headline (Cable load panel)"}

At the top of the Cable load panel, one number: what the hosts deliver to
each other in all — with contention, of what they offered — and over how
many flows. Under it, each net's load, both ways, against what its cables
that carry any of it can carry: `plane-1 57.6Tb/s of 115.2T · 50%` says how
much crosses the superspines. The nets are not added up, since a flow
between two rows crosses NICs, uplinks and planes and is counted on each.

## Hovering a server {ix="servers!hovering; tooltips!of a server"}

With load on the cables, a server's tooltip says what it sends and receives
in all, and how full that is of its cables' capacity, the busier way —
`sending 25Gb/s · receiving 25Gb/s — 50% of its 50G` — then each of its
cables, out and in, and how many of the flows start and end there. Shared
out, it also says what it offered where a full cable held it back, and how
many of its flows were: an incast target reads `receiving 50Gb/s, of
775Gb/s offered — 100% of its 50G … 31 held back by a full cable`. A switch
says how much it switches instead (see [How full a switch is](#how-full-a-switch-is)).

## Per-host totals: an estimate {ix="per-host totals; load the cables (estimated)"}

A metric measured per host, with no `peer=` — `mx_egress_gbps`, or any
`egress_gbps <host> 30` — says how much each host sent but not to whom. Its
card offers **load the cables (estimated)**: each host's total is sent to the
other hosts measured, then routed like flows.

- **to each host by its own total** (the default) sends more to the hosts
  that are busy themselves — the *[gravity model]{.ix}*, the standard first guess at
  a traffic matrix from per-host volumes. A host sending 10 among hosts
  totalling 10 and 20 sends them a third and two thirds.
- **evenly to every other host** sends each the same share.
- []{.ix t="per-host totals!to the test's peers"}**to its peers, as the test paired them** sends each server's total to
  its random peers instead, in the layers set under it — the same setup
  explaining uses: × peers, within or outside its own rack (row, room, …),
  and a share for each layer. A few flows a server rather than one to
  every other, so it shares out and its replies come back however many
  servers there are. It is taken by itself where every pair would be too
  many flows to share out — a thousand servers are a million pairs — and
  the panel says so.
- Every host still sends exactly its total; what is a guess is only where it
  goes. The panel says the load is estimated and from how many hosts, and an
  estimate is always shared as a fluid — hashed or adaptive routes it as an
  even split, since one path per guessed flow would read as a measurement.
- Only devices count as hosts: a reading on a rack or a room is left out,
  and the panel says how many were.
- The metric must be a rate (`unit=Gb/s`, `pps`, …, or a name like
  `mx_egress_gbps`). A temperature or a bare count is not offered.
- **[treat as duplex]{.ix}** reads each total as both directions added — what
  `iperf --bidir` reports — so half of it is what the host sent and half
  what it received. It is ticked by itself when the metric's name says
  `duplex` or `bidir`, or its `!test` line says `duplex=yes`{.ix t="`duplex=`"} (`duplex=no`
  says it is not). It is offered unticked when hosts read past what their
  cables carry one way — a measured 309 Gb/s from a server with two 100G
  NICs cannot be what it sent, and the panel says so in red, naming the
  worst. Ticked or unticked by hand, it stays as set for that metric. The
  same box sits in the load generator when it reads the metric.

`examples/dual-plane-hosts.tsv`{.ix} gives each server of `examples/dual-plane.dc`
a total: a busy rack, and one hot server in a quiet one.

## Explaining the results by the network {ix="explain these results by the network"}

The estimate above asks *where would these totals go?* Ticking **explain
these results by the network**, under the same per-host load, asks the
question the other way round: if every server tried to do exactly the same
thing and the network is what stopped them, *what would the network have to
look like to produce these results?*

- []{.ix t="explain these results by the network!what every server tried"}**What every server tried** is set in the panel itself, to match how
  the test was run, at **the best server's result**:
  - **the pattern** — random peers (the default, one each), all-to-all, a
    ring, a shift;
  - **× peers** for random peers: how many each server sent to;
  - **where** — anywhere, *within its own* rack (row, room, …) or
    *outside its own* — the same choices as the Load generator's **to
    hosts**. A test run rack by rack is *within its own rack*: left at
    *anywhere*, every server is assumed to have sent across the whole
    floor, over the superspines.
  - []{.ix t="layers (explaining results)"}**+ layer** adds another set on top, with **% of it** — the share of
    each server's traffic that layer carried. Two tests run at once, iperf
    to 4 peers inside the rack and mx to 8 anywhere, are two layers; each
    draws its own peers. "to 4 random peers within its own rack (25%) + to
    8 random peers (75%)" says what was assumed.
  - **New peers** draws every layer's peers again; **From the Load
    generator** starts from its settings as one layer.

  The setup matters: explaining two-layer results as one layer anywhere
  finds the right cable at the wrong speed and reproduces fewer servers. Change the pattern there, and
  the routing (packet spraying, hashed, …) in the routing box, to match the
  test that was run.
- Each server that fell short of that is a server the network has to
  explain. The search looks for the cables those servers share, and for
  each one the capacity that holds every server crossing it back to what it
  measured — running the same max-min contention as the load itself, so a
  cable shared with a fast server is not blamed for a slow one.
- A cable that comes out under its `gbps=` is **[degraded]{.ix t="degraded cables"}** — a lane down, a
  bad optic, a speed mis-negotiated — and says what it runs at: "runs at
  30G of its 100G · 8 servers". One that only needs to be full at its rating
  is **full**: simply more offered than it carries. Click either to select
  its sending end; hover for the servers it explains.
- A server no shared cable explains is **[held back by itself]{.ix}** — its NIC,
  CPU or stack — and is named as such rather than blamed on a cable.
- []{.ix t="As the layout already has it"}**As the layout already has it**: a short server that the layout as it
  stands already holds to its result — cables full at their `gbps=`, or
  its own `stream=`, `cpugbps=` less what it was busy with — is named as
  such, with how busy it was, and no cable is changed for it.
- A packet rate with its packets sized (mx's) is read in bits: each
  server's requests and the replies it sends back.
- The cables in **explained by the network** carry the load as the
  explanation shares it out, so none reads past its capacity but a suspect,
  against what the results give it.
- []{.ix t="servers!limits of their own"}**The servers themselves**: when most of them stop at the same result,
  and the network as the layout has it would carry more of the same load,
  the limit is theirs — "32 of 32 servers stop at about 155Gb/s, where the
  network would carry 200Gb/s". It gives the `stream=` (the result over
  each server's flows and connections) or `cpugbps=` (sending and receiving
  the result at once) that would reproduce it; write either on the servers
  and the panel has nothing left to explain. Where cables explain the
  results too, it is offered as the other answer, after them.
- When even the best server sits on a degraded path (all-to-all, where every
  server crosses the bad cable), the best result is not what was tried: the
  search tries higher targets and says so — "above the best result of 31G:
  even the best was held back".
- The panel ends with how well it fits: how closely the model, with those
  cables changed, reproduces every server's result, and how many come out
  within 5%. A poor fit is in red — the pattern, peers or routing likely do
  not match the test.
- The cable view gains **[explained by the network]{.ix}**: the load as it would
  be, with each suspect cable's share read against the capacity the results
  give it.
- It is worked out in turns, the page answering between them, and on
  thousands of servers stops after twenty seconds with the cables it was
  surest of — the panel says when it did.

[]{.ix t="explain these results by the network!an inference"}It is an inference, not a measurement: it finds the *fewest* cables that
explain the results, and a different set may explain them as well. Switch
counters, below, are what settle it.

## Switch counters: measured, on the cable {ix="switch counters; port counters"}

Interface counters say what each cable actually carried. Write one sample per
switch port, naming the neighbour the port faces with `link=`{.ix t="`link=`!on a sample"}:

```{.tsv .fragment}
!test port_gbps unit=Gb/s label="Switch port counters"
port_gbps  R01/torb  200  link=SP1/spine1  net=fabric            # sent towards spine1
port_gbps  R01/torb   40  link=R01/s3      net=nicb    dir=in    # received from s3
```

- The value is what the device **sent** towards that neighbour; `dir=in`
  makes it what it **received** from it.
- `net=`{.ix t="`net=`!on a sample"} picks the net when two cables of different nets join the same two
  elements (a server's data and mgmt to one ToR). Parallel cables of one net —
  four uplinks to the same spine — share the port's value in proportion to
  their capacity.
- []{.ix t="switch counters!both ends reporting"}Both ends of a cable often report it, one as sent and one as received:
  those are two readings of the same traffic, and are averaged, not added.
- Samples over time reduce by the card's aggregation, as everywhere.
- A counter naming two elements with no cable between them is listed in the
  panel rather than drawn somewhere wrong.
- From a switch's own numbers: [`dcfabric`](#dcfabric--switches-and-cables-from-a-neighbour-table)
  writes these samples from a table of per-port rates, and the cables
  themselves from an LLDP neighbour table, adding up each switch's ports
  towards one neighbour first.

The card offers **[draw on the cables]{.ix}**: the counters, measured rather than
routed, drawn in the same colours and widths as the model — with no `gbps=`,
each cable [by its own value](#each-cable-by-its-own-value), on the card's
palette or by z-score against the other cables. With a routed
metric loaded too, the panel's **Show** choice offers the model, the
counters, and **[measured − model]{.ix}**: each cable coloured by how far the
measurement is from what the model said — red where it carried more, blue
where less, as a share of the cable's capacity — with the biggest
disagreements listed. That is where hashing put more than its share, or where
traffic runs that the flow metric never mentioned.

`examples/dual-plane-counters.tsv`{.ix} is the counters for the run in
`examples/dual-plane-flows.tsv`, as ECMP hashing really placed it plus two
flows the flows file does not know about: one R01 uplink carries 200 Gb/s
where the model has 80.

## What-if: take something out {ix="what-if; Take out"}

Select an element and press **Take out** in the inspector, or press the ✕ on
a cable in the panel's lists, and it is out of service:

- A cable taken out carries nothing; an element taken out carries nothing
  and neither does anything inside it — take out a rack and its servers'
  flows go with it, listed as *taken out*.
- The model routes round what is left, and the **Show** choice switches to
  **[change since taking out]{.ix}**: every cable coloured by how its load moved —
  red where it took more, blue where it lost it — with the biggest changes
  listed. The panel says how many flows lost their route and how many cables
  are now past full against before.
- []{.ix t="what-if!how it is marked"}What is out stays on the floor, marked: an element crossed through, a cable
  as a dashed red line between its two ends. Routes between picks go round it
  too.
- Each is a chip in the panel's what-if box; click one to put it back, or
  **[Put all back]{.ix}**. Taken-out cables and elements are remembered by name, so
  editing the layout keeps the what-if.
