# The load generator and real runs {#the-load-generator-a-load-with-no-file ix="Load generator"}

The **Load generator** box under the Networks panel puts a made-up load on
the cables — nothing to measure first, nothing to load. **[Run]{.ix t="Load generator!Run"}** routes it and
draws it like a metric; **Stop**, or **Off** in the cable load panel, takes it
off.

![The Load generator on `examples/dual-plane.dc` after Run: every server sending to every other.](figures/load-generator)

- []{.ix t="Load generator!patterns"}**The pattern:**
  - **[all-to-all]{.ix}** — every host sends to every other host, an equal share
    each;
  - **[to random hosts]{.ix t="random peers"}** — every host sends to `×N` hosts picked at random,
    an equal share each, **and is sent to by exactly N**: the peers are drawn
    as N random pairings, each one in which every host sends to one host and
    receives from one, so no host is picked more often than another and every
    server's own cables carry the same. It is the way to load a fabric too
    big for all-to-all — a few thousand servers at 16 or 64 peers each — and
    the panel says how many peers fit when all-to-all is too many. The same
    seed picks the same peers; **New peers** draws them again. One draw
    can land a server's peers inside its own rack or not, so a switch's
    figures move from draw to draw: the inspector's **expected** shows what
    one like it carries on average (see [Cable load](#cable-load-where-a-flow-metric-lands));
  - []{.ix t="incast"}**incast: all to one** — every host sends to one target, the first pick
    or else the selection: many to one, the pattern that fills a single
    server's cable. A rack as the target shares it over the rack's devices;
  - **[one to many]{.ix}** — the target sends to every other host, as a storage
    server feeding its clients: its own cables fill outward;
  - []{.ix t="hotspot"}**hotspot: a share to one** — every host sends a share of its load to
    the target (20% unless set) and the rest to ×N random peers: a few
    servers everyone calls, over a background;
  - []{.ix t="shift pattern"}**shift: each to one, k on** — every host sends everything to the host
    k places on, in the layout's order, and is sent to by one. With k empty,
    half the hosts on, so every flow crosses the middle of the fabric: the
    classic worst case for ECMP;
  - []{.ix t="ring pattern"}**ring: each to the next** — shift by one, the last to the first: how an
    all-reduce passes its data round.
- []{.ix t="Load generator!each sends"}**each sends** how much every host sends in all: in Gb/s, Mb/s or pps, or
  **% of its NICs** — a share of what the host's own cables can carry, their
  `gbps=` added up, which is what it can send one way — which is the
  default once the cables have a `gbps=`. 50% of two 25G NICs is 25 Gb/s,
  so 50% and 25 Gb/s are the same load; the box says what the share comes
  to from each host.
- []{.ix t="Load generator!in all or to each peer"}**in all** or **to each peer** — who that amount is for:
  - **in all**, the default, makes it the host's total, whatever the
    pattern: **more random peers spread the same load thinner** — at ×8
    each flow is an eighth of it, at ×150 a 150th — so the cables carry much
    the same at any count, and only the number of flows changes;
  - **to each peer** (**to each other host** for all-to-all, **to each
    target device** for incast) gives every flow the whole amount, so a host
    sends it times its peers and **every peer adds load**: 1 Gb/s to each of
    150 peers is 150 Gb/s from every server, past two 25G NICs, and
    contention shows where it gives. A share of the NICs works the same way:
    1% to each of 150 peers is 150% of them.

  Read off a metric, the amount is always the host's total: a reading is
  what the server sent in all.
- []{.ix t="packet size; requests and replies"}**requests of … B, replies of … B** — in pps, the packets' size: a made-up
  matrix_orchestrator run. Each host sends its packet rate as requests of
  that payload (plus 66 bytes of framing on the wire), and every request is
  answered by a reply of its own size, the other way. The load is then a bit
  rate — set against `gbps=`, shared out where full — and the headline gives
  the packets beside the bits. Over `examples/dual-plane.dc`, all-to-all at
  1,000,000 pps of 500 B requests and 4096 B replies is 32 Mpps each way and
  fills every server's NICs to 76%, almost all of it the replies coming back.
  Choosing pps starts at **[IMIX]{.ix}** requests and no replies: 316 B of payload,
  the average of the standard 7:4:1 mix of 64, 594 and 1518-byte frames.
  Real datacentre traffic is two-humped — small acks and requests beside
  full-size data — and averages a few hundred bytes, and switches are rated
  for their packet rate at about this size; 1500 B would make a packet-rate
  limit look harmless. One average size is exact here: bits and packets both
  add up linearly, so a mix and its mean load the cables the same. **64 B ·
  IMIX · 1500 B** beside the box set each at a click, here and on a measured
  packet rate's own row. With the request size emptied, pps is plain
  packets, drawn by load alone.
- []{.ix t="Load generator!to hosts"}**to hosts** — **anywhere**; **within its own rack** (row, pod, room —
  the kinds in your layout), where every rack is a load of its own, its
  servers sending to each other in the pattern as if it were the whole
  floor — a test run rack by rack, or row by row — and nothing goes above
  that level; or **outside its own rack**, the other way round: every flow
  leaves the sender's rack, which loads the uplinks and nothing inside a
  rack. Explaining results uses the same choice, so set it to how the test
  ran.
- []{.ix t="Load generator!hosts filter"}**hosts** — which devices send and receive, as a [filter](#the-viewer):
  `role=server`, `+gpu`, `role=server in:A[01..04]`, or several sections at
  once, `role=server (in:A01 or in:B[03..05])`; the box counts the hosts it
  takes as you type. Empty means every device with cables
  that is not tagged `+switch`, and a filter only narrows those: naming a
  rack takes its servers, never its ToRs. A layout that tags nothing
  `+switch` cannot tell a server from a switch, so the box says so and
  every device with cables counts.
- []{.ix t="Load generator!split"}**split** — the hosts as groups that share none, and what they are for:
  peers only within each, and host lists to save. Splitting them:

  | Split | Groups |
  |---|---|
  | **each** rack (row, pod, …) | a container each |
  | **each pick** | each Ctrl-click pick: a rack, a row, a server |
  | **each rule** | a filter each, one a line or `;` apart: `in:A01 ; in:A02 ; rack=R[05..08]` |
  | **into blocks** of N | N runs of neighbours, in the layout's order |
  | **groups of** N | runs of N neighbours, the last what is left |
  | **interleaved** N | dealt a host at a time, so every group spans every rack |
  | **at random** N | dealt at random; **Reshuffle** deals again |
  | **by attribute** | a group for each value of one: `model`, `plane`, … |

  No host is ever in two groups: picks or rules that overlap — a server
  inside a picked rack, two rules that both hold `r1h1` — are refused,
  naming where, rather than one of them quietly winning, and nothing runs
  until they are fixed. Hosts no pick or rule holds are counted, and send
  nothing. The row says what the split comes to ("3 groups: g1 2 · g2 2 ·
  g3 2").
  - **[peers only within each group]{.ix}** — each group a load of its own, its
    hosts sending to each other in the pattern (all, random peers, shift,
    ring) as if it were the whole floor: the disjoint sets of a test that
    runs several at once. *Within its own rack* is the same thing with the
    racks for groups; this is any groups. **to hosts**, outside its own
    rack, still holds inside a group.
  - **[Save host lists]{.ix}** — `hosts-lists.tar`: a `hosts-<group>.txt` a group,
    a host a line as the load tools take one (`name`, or `name=addr`), and
    all of them in `hosts-grouped.txt` with a `[group]` header each — the
    grouped `hosts.txt` model_network's autopilot, iperf2 mesh and topology
    discovery read. Taken-out hosts are left out. Each list goes as it is to
    `--servers`, or into binnacle's `muster add` to be handed out a batch at
    a time.
  - **An area each** — every group an area of its own (below), with this
    area's settings and the group's hosts as its filter: a container's
    `in:/D/A/r1`, a pick's, a rule's, an attribute's `plane=2`, or the hosts
    themselves by path, `path=[D/A/r1/h1,D/A/r2/h1]`.
- []{.ix t="areas (Load generator)"}**area** — several loads at once, each with settings of its own on hosts
  of its own: an all-to-all at 20 Gb/s in one pod while another runs an
  incast of 64-byte packets. **+ area** adds one like the area shown, with
  no hosts yet; the tabs show each, a name box names it (its files are
  named for it), and **Remove** takes it away. **Run** runs every area;
  the cables carry them all, shared out together, and the panel says what
  each sends ("A: 3 of 3 hosts send · 6 flows · 60G").

  **No host is in two areas — unless you say so.** Two areas whose filters
  take a host — including an area with no filter, which takes every host
  — are refused, naming the areas and a host they share, and nothing runs
  until each has hosts of its own. An incast's or outcast's target is the
  first pick (or the selection) inside its area and in no other, so no
  area reaches into another's hosts. Connections a flow and cores per
  server are the whole run's.

  **[areas may share hosts]{.ix t="areas (Load generator)!sharing hosts"}** lets them: two things running on some hosts
  at once — a storage load on every server while one rack also takes an
  incast. A host in two areas runs both, and the model shares its CPU and
  NICs between them as it does any two flows; the row says how many hosts
  are shared. What the tools need for it is ports of their own and stopping
  only their own, so with hosts shared each area's run listens a hundred
  ports on from the one before (mx 5300, 5400, …; netmesh 5310, 5410, …;
  iperf 5001, 5101, …), the notes list them to open, and the Host status
  pane's preflight checks them all. mx's workers share a port by
  `SO_REUSEPORT`, so two mx runs on one port would quietly take each
  other's packets. []{.ix t="mx!stopping only its own agents"}Stopping by pid is the other half: **mx 1.11.2** and
  netmesh from the binnacle after 0.8.0 stop only their own agents, where
  older ones also kill every other agent on the host when they stop.
  iperf-orchestrator already stops its servers by port.

  The run files make each area a run of its own, all started at once, so
  no run reads, writes or cleans up after another — the tools' own
  options for runs side by side, nothing new on the hosts:

  | Tool | Each area's own |
  |---|---|
  | mx | `matrix-A.csv`, `--remote-dir /var/tmp/mx-A`, `--reports reports-A`, `mx_results-A.tsv` |
  | iperf-orchestrator | `iperf_plan-A.conf` (`remote_dir=` in it), `--run-id dcviz-A`, `iperf_results-A.tsv` |
  | netmesh | `mesh-A.csv`, `--remote-dir /var/tmp/netmesh-A`, `--reports reports-A`, `netmesh_results-A.tsv` |

  Each area has its own `expected-A.tsv`, and its run file, `mx-run-A.tsv`,
  carries the layout and says which area it was (`#~run area A`): load
  them together and they land side by side. The script checks every area,
  starts every area's run in the background, each to its own log
  (`mx-run-A.log`), waits for them all, and then exports and collects
  each.

- **[Take out at random]{.ix}** — servers, racks and switches, each by a
  number or **% of the** ones there are, and each among all of its kind or
  those a filter names (`role=tor`, `role=compute`, `ht11r[01..04]*`); the
  row says what it comes to ("→ 41"). **Take out** draws them into the
  what-if beside anything taken out by hand — their cables carry nothing,
  the load goes round them, and the panel says what it cost — and the what-if
  shows them as one chip, "41 at random". **Draw again** takes out a fresh
  set in their place, and **Put them back** returns them, leaving what was
  taken out by hand. A rack is any rack with a cabled device in it, the
  switches' racks included; a server inside a drawn rack still counts as a
  server drawn only if it was drawn itself.
- []{.ix t="Load generator!from a metric"}**from** — an amount of the generator's own, or **what a metric says**:
  pretend the servers make the load they measured. Any per-host metric that
  is loaded and ticked can be picked: a rate (`egress_gbps`, `tx_mbps`) is
  read as what each server sends, a percentage (`unit=%`, a NIC
  utilization, say) as that share of the server's own NICs. **each sends**
  is then a share of the reading — 100% as measured, 200% for twice it — and
  the pattern still says where it goes. Servers with no reading send
  nothing, and are counted. (**load the cables (estimated)** on a rate
  metric's card is the other way to the same idea: every host's total sent to
  the others by the gravity model.)

With a metric loaded onto the cables, the generated load goes on top of it,
in a unit that adds up with the metric's (a share of the NICs only where the
metric is a bit rate). A test flow between picks goes on top of either.

Every pattern is routed like any flow metric, by the panel's split. Over
`examples/dual-plane.dc`, all-to-all at 50% fills every server's NICs to 50%
and the ToR uplinks to 39%; outside its own rack, every flow takes an uplink
and they fill to 50%. Generating is
quick, routing is the cost: every destination is a walk over the whole
fabric, so a load [too big to route]{.ix t="Load generator!limits of"} in the page is refused with why. That
walk is shared by every server behind the same switches, so it is done once
per ToR (or ToR pair), not once per server: random peers over four thousand
servers route in about a second. All-to-all grows with the square of the
servers — a thousand of them is a million flows, past what the page will
route — so above a few hundred, send to random hosts instead, with as many
peers as the panel says fit, or narrow the hosts.

## Run it for real: the files and the commands {ix="Run it for real; run files"}

Under a running load, **Run it for real** hands over what each load tool
needs to make that same load on the real servers — its input files, to save,
and the commands that run it and export what it measured for this viewer.
Nothing is run from the page. Set how long the run lasts (60 s unless
changed) and the fabric's MTU (1500 or 9000), pick a tool, and save its
files into one directory:

| Tool | Files | What it is given |
|---|---|---|
| **[iperf-orchestrator]{.ix t="iperf_orchestrator!run files for"}** ([iperf_orchestrator](https://github.com/MartinGallagher-code/iperf_orchestrator)) | `iperf_plan.conf` (one per rate), `hosts.map` | a pair grid of who sends to whom, `-b` each stream's share of the pair's payload, `-P` the routing box's *connections a flow* |
| **[mx]{.ix t="mx!run files for"}** ([matrix_orchestrator](https://github.com/MartinGallagher-code/matrix_orchestrator)) | `matrix.csv` | each pair's requests a second; a sized load's request and reply sizes as they are, a bit rate as full frames at the MTU — 1472-byte requests at 1500, 8972 at 9000, a sixth of the packets — answered by mx's smallest reply, 32 B; `--streams` the connections |
| **[netmesh]{.ix t="netmesh!run files for"}** ([binnacle](https://github.com/MartinGallagher-code/binnacle)) | `mesh.csv` | the load's pairs, probed ten times a second for latency, jitter, loss and path MTU |

The commands come with them, ready to copy — for mx, say:

```sh
mx check --matrix matrix.csv            # what each host will send and take in
mx run --matrix matrix.csv --for 60 --streams 1
mx export --matrix matrix.csv --peers -o mx_results.tsv
```

**[Save run-mx.tar]{.ix t="Save run-mx.tar"}** puts all of it — the tool's files, `expected.tsv`,
the layout as `model.dc`{.ix} and the script — in one archive, a folder of its
own, the script executable:

```sh
tar -xf run-mx.tar && cd run-mx && ./run-mx.sh
```

One download rather than four, so a browser cannot quietly save a second
run's matrix as `matrix (1).csv` beside the first one's `matrix.csv`.
**[Save run-mx.sh]{.ix}** saves the script alone: every note
a comment, every command as it is, and a check that its files are beside
it before anything starts. Save it with the files, change what you like —
`--for`, `--user root`, a line commented out — and run `bash run-mx.sh`.
For iperf at more than one rate its runs go together, in the background,
each into its own log, and are waited for before the export; for netmesh
the run under the load is there commented, to swap in for the idle one.
Each tool's export lands back on the floor plan, because **the hosts go
into the files by the layout's own names**: load `mx_results.tsv`,
`iperf_results.tsv` or `netmesh_results.tsv` (made by `dcimport`) beside the
layout, and compare what ran with what the model said.

- []{.ix t="NIC to load"}**The NIC to load** goes in the box beside the MTU, as mx's and iperf's
  `--bind` take it: an interface name (`eth1`, `mlx5`) or part of an
  address (`10.20.`), matched against `ip -o -4 addr show` on each host,
  for a fleet reached over a management NIC whose traffic should ride
  another. It goes into the files — iperf's plans as `bind=`, which every
  command run against the plan reads; mx's and netmesh's runs as
  `--bind`, the mx run under netmesh too — and is kept for next time, so
  the files need no editing. netmesh reads it as a NIC from the binnacle
  after 0.8.0, which also points each host's probes at its peers' matching
  addresses; an older netmesh took only a whole address and refused a
  name (`cannot bind data:5310 -- Name or service not known`). Empty, there is none. A pattern a shell would
  expand (`eth[12]`) goes quoted; one with a space, a quote or shell syntax
  in it is refused, and the box says why.
- **A host the tools cannot reach by its name** gets an `addr=`{.ix} — the
  address they reach it at, `node s7 role=server addr=10.1.7.15`, or one
  per server from the line that makes them, `addr=10.1.{rack}.{id}`. An
  address is one device's own, so a rack's `addr=` is not its servers'.
  mx and netmesh take it as `name=address`; iperf tests the address, and
  `hosts.map` turns it back into the name for the export.
- []{.ix t="`name=`!telling hosts apart; host names!unique"}**Names must tell the hosts apart**, and be letters, digits, `.`, `_`
  and `-`: a layout whose racks all hold an `s1` cannot say which `s1` a
  result is for, so the panel asks for names first. It says where the
  hosts that share a name are, and the fewest levels whose ids tell them
  apart in that layout: `name={rack}{id}` where every rack has an id of its
  own, `name={room}{row}{rack}{id}` where racks are numbered again in every
  row and every hall. A `-` between them reads more easily, and lets
  **Compact** find the pattern again where a row's id is letters alone:
  `examples/small.dc` writes `name={room}-{row}-{rack}-{id}`, so
  `DH1-A-R01-u05`. Every example whose servers have names a tool can take
  gives each its own, so it can be loaded and run.
- []{.ix t="payload and framing"}**The cables carry exactly what the model shows.** iperf paces and reports
  TCP *payload*, and every packet also carries 52 bytes of TCP/IP headers
  (timestamps on, as Linux sends them) and 38 of Ethernet framing — 1448
  bytes of payload in every 1538 on the wire at MTU 1500. So `-b` asks for
  that share of the model's rate: 941.5m for each 1 Gb/s on the cable at
  1500 (94.1%), 990m at 9000 (99.0%). The comparison knows it: an iperf
  metric is set against the model's payload, which `expected.tsv` carries
  as `model_payload_gbps`, so a run that did as asked reads 100%. A stream
  slower than about 100 Mb/s is written 10 ms at a time (`length=`, iperf's
  `-l`): iperf2's own 128 KiB writes are refused under about 1 Mb/s, and
  overshoot a short run above it. mx needs
  no such allowance: its packets are counted with their framing on both
  sides.
- []{.ix t="iperf_orchestrator!one rate a run"}**iperf's `-b` is one rate a run.** A load where every pair sends the
  same — all-to-all, random peers, a ring at one amount — is one plan. Pairs
  at different rates make a plan per rate (up to eight; more are binned),
  each on its own port so they run at once in separate terminals, and their
  exports go into one `iperf_results.tsv`. Runs at once each keep a remote
  directory of their own (`remote_dir=/tmp/iperf_orchestrator-dcviz-2` in
  the plan): iperf-orchestrator ends a run by removing its `--remote-dir` on
  every host, and a host in two rates' runs would otherwise lose the files
  of the one still running. iperf sends TCP, so a sized load's replies go
  back as TCP the other way at their own bit rate.
- []{.ix t="mx!workers"}**mx's workers are sized to the load, or to the cores.** A pair's
  connections are mx's `--streams` — its rate split over that many
  sockets — but what does the work on each host is `--workers`, separate
  processes, one a core, that each sustain about 200k packets a second of
  request and reply. With **cores per server** set, that is the number:
  the run line says `--workers N` (even at 8 or fewer, since `auto` takes
  whatever the box has), and the notes say if the load would want more.
  Without it, the files size them as `mx hints` does — twice the busiest
  host's requests a second (out, or in, which it answers) over 200k, plus
  one, and never fewer than the connections a flow — capped at the fewest
  `cores=` among the run's hosts, since mx runs one number everywhere; the
  notes say when the cap cut it. `--workers auto` runs one a core and stops
  at 8, which a full-frame load at tens of Gb/s outruns (50 Gb/s of
  1472-byte requests is 4 million a second), so past 8 the run line says
  `--workers N`, the mx run under netmesh too. iperf has no cores setting:
  `-P` is threads within each iperf and the kernel spreads them, so its
  notes count the connections the busiest host holds against the cores it
  has — fewer connections than cores leaves cores idle, and the notes say
  to raise connections a flow. netmesh is one light agent process a host,
  whatever the cores; they go to the mx run under it.
- []{.ix t="netmesh!makes no load"}**netmesh makes no load.** It measures the network: run alone it probes
  the idle network; `netmesh run --mesh mesh.csv --baseline 20 -- mx run …`
  probes 20 s idle and then under the load, which is the latency the
  model's queues predict. Of the generator's settings it takes only **which
  hosts talk to which** (the pattern, the hosts, the peers), **how long**,
  and **the connections**, as probe flows a pair (`flows=`). Every pair gets
  ten 64-byte probes a second whatever the load's rate: the rate, its unit
  and the request and reply sizes go only to the mx run under it. Nor is
  the MTU given to it — it finds each path's MTU itself — and the MTU box is
  what the model expects it to find. Its notes and `mesh.csv` say exactly
  this, rather than describing the load as if netmesh sent it.
- Flows to or from anything taken out are left out — nothing runs there —
  and the panel says how many.
- **`expected.tsv`{.ix}** goes with every tool's files: the model's own figures
  for this load — what it expects each flow to carry (`model_gbps`, and
  `model_pps` for a packet tool), what each was asked to send
  (`model_offered_gbps`), where it holds one back (`model_held`), and what
  each host sends and takes in. The last command collects the run with it,
  stamped with when the run began and ended, the host it ran from and the
  tool's own `--version`:

  ```sh
  {
    cat expected.tsv
    echo "#~ran started ${started:-unknown}"      # set as the script begins
    echo "#~ran finished $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "#~ran host $(hostname 2>/dev/null || uname -n)"
    echo "#~ran mx $(mx --version 2>&1 | head -n 1)"
    cat mx_results.tsv
  } > mx-run.tsv                                  # one file: the run and its model
  ```

## The run carries its layout {ix="run files!layout carried in; `#~run`; `#~ran`; `#~model`"}

A run is only as good as knowing what it was run against, so **the layout
goes with it**. The tar holds it as `model.dc` (kept with the run, never
needed to run it: the script does not wait for it), and `expected.tsv` —
so every `mx-run.tsv` made from it — carries it whole, as `#~` lines that
every reader of a results file skips as comments, with its sha256 and how
the load was set up:

```text
#~run made 2026-10-28T14:02:11Z
#~run viewer datacenter_visualization 1.42.0
#~run tool mx
#~run layout floor.dc
#~run load the random pattern to 1 peer, 1000 pps from each host
#~run seconds 60
#~run connections 1
#~run mtu 1500
#~run bind eth1
#~run out DC1/A/r3
#~model sha256=9f2c… lines=212 name=floor.dc
#~ dc DC1
#~   row A
…
#~end model
#~ran started 2026-10-28T14:03:00Z
#~ran finished 2026-10-28T14:04:05Z
#~ran host jumpbox
#~ran mx mx 1.11.1
```

The [sha256]{.ix} is `sha256sum model.dc`'s, so a layout file on disk can be
checked against a run without the viewer.

[]{.ix t="run files!loading"}**Load a run file and its layout comes with it.** Into an empty viewer it
simply loads. Over the very same layout nothing changes, and the report
says it matched. Over a different one the viewer **asks first** — the
layout there now, and any edit not saved, would go — and **Cancel** keeps
it and loads the readings onto it, with a warning that they may land on
elements other than the ones they were measured on. A layout loaded in
the same drop as the run file is your choice and stays. A carried layout
that no longer matches its sha256, or was cut short, is not loaded, and
the report says why. The report also gives each stamped file's line: made
when and by which version, ran when, where, and with which tool.
