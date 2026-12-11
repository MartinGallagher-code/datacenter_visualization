# Results from other tools {ix="results!from other tools"}

## `mx export` — matrix_orchestrator writes this format itself {ix="`mx export`; matrix_orchestrator; mx"}

[`matrix_orchestrator`](https://github.com/MartinGallagher-code/matrix_orchestrator)
needs no importer: it exports overlay samples directly, so there is nothing
in between to guess at its reports.

```sh
mx run --for 120                       # measure
mx export --window 120 >> results.tsv  # colour the floor plan with it
```

The numbers are the ones `mx summarize` prints, reduced by the run's own
rules — a [blank cell]{.ix t="blank cells"} is *not measured* and never zero, a layered run's rates
come from the host rows, latency is the worst peer's rather than a
percentile of percentiles. Those rules are not visible from outside a
`reports/` directory, which is why this direction is an export and not an
import.

### What arrives on the floor plan {ix="`mx export`!overlays"}

One sample per host per run, targeted at the host's name. Every overlay
carries its own units and palette direction, so the first render is already
readable.

| Overlay | Unit | What it is |
|---|---|---|
| `mx_pps` | pps | requests this host sent |
| `mx_rep_pps` | pps | replies it got back |
| `mx_served_pps` | pps | requests that *arrived* here from its peers — the receiver-side truth a sender cannot see |
| `mx_request_gbps`{.ix} | Gb/s | its own requests on the wire, Ethernet/IP/UDP framing included |
| `mx_egress_gbps`{.ix} | Gb/s | everything it puts on the wire: those requests plus the replies it owes the hosts that call it |
| `mx_rel_median`{.ix} | % | its packet rate against the fleet's own median — 100% is "normal for this fabric" |
| `mx_line_util` | % | egress against the NIC's line rate (only with `mx export --nic-gbps`) |
| `mx_loss` | % | round-trip loss |
| `mx_forward_loss` | % | of what it sent, the share that never arrived |
| `mx_return_loss` | % | the share that arrived but whose reply never came back |
| `mx_achieved` | % | delivered rate against the matrix's target |
| `mx_coverage` | % | layered runs only: the share of its peers measured so far |
| `mx_rtt_avg` | µs | mean latency over its flows |
| `mx_rtt_p50` `mx_rtt_p99` `mx_rtt_max` | µs | latency of its **worst** peer |
| `mx_cpu` | % | the whole box, averaged over its cores |
| `mx_cpu_core` | % | its busiest single core |
| `mx_agent_cpu`{.ix} | % | the busiest mx worker, as a share of *one* core — near 100% means mx itself is the ceiling |
| `mx_peers` | | flows this host sends |
| `mx_workers` | | agent worker processes, which is what makes `mx_agent_cpu` readable |
| `mx_intervals` | | report intervals it contributed to the window |
| `mx_state`{.ix} | | `REPORTING`; `SILENT` for a host that reported earlier in the run but nothing inside the window; `NO-DATA` for one in the matrix that never reported at all — the reading a missing report cannot give you |

`mx export --peers`{.ix t="`mx export`!`--peers`"} adds a per-flow overlay — `mx_peer_pps`{.ix}, `mx_peer_loss`,
`mx_peer_rtt_p99` — one sample per flow, each tagged `peer=` (and `layer=`
on a layered run). They live under their own names so a `mean` over the
per-host overlays can never quietly include per-flow rows, and they ask for
`max` by default, which reads as *the worst peer of this host*.

[]{.ix t="packet rate!on the cables"}**The matrix on the cables, in packets and in bits.** `mx export --peers`
writes `mx_peer_pps`, one sample per flow tagged `peer=` — the matrix itself.
Tick **load the cables** on it and every flow is routed, src to peer. A
packet rate alone cannot be set against a cable's `gbps=`, so the panel
asks for its packets' size: **packets of [256] B, replies of [4096] B**[]{.ix t="packet size!of a measured packet rate"},
filled in by itself from the `# run shape: 256 bytes out -> 4096 bytes back`
line mx export writes at the top of the file. With a size:

- every request is routed out at its payload plus 66 bytes of framing
  (Ethernet, IP, UDP, preamble and gap — mx's own `mx_request_gbps` is
  exactly that), and **its reply is routed back** at the reply's size, so a
  matrix of small requests and big replies loads the return path hardest;
- the load is a bit rate: cables read as a share of their `gbps=`,
  contention shares out the full ones, and switches say how full they are;
- the headline gives both: `168.7Gb/s delivered between hosts · 132 flows`,
  then `4.7 Mpps requests · 4.7 Mpps replies — 256 B out, 4096 B back`.

Change either size in the panel to ask what a different payload would do;
empty the reply size to route the requests alone. `bytes=` and
`reply_bytes=` on a `!test` line size any packet-rate metric, mx's or not.
Per-host totals (`mx_pps`) work the same way, with each host's requests
spread as the estimate spreads them and every reply sent back to whoever
asked — up to about 380 hosts, the most that can be paired here; past that
the panel says the replies are left out, and `mx_peer_pps` is the one to
load.

[]{.ix t="relative overlays"}**Rates you can read without knowing the hardware.** `mx_rel_median` is the
one to open first on an unfamiliar fleet: it puts every host against the
run's own median on a diverging ramp, so 100% is "normal here" and a slow
rack stands out whatever the absolute numbers are. It aggregates by
**median** deliberately — every host in a mesh talks to the sick host, so
`min` would redden the whole floor and hide it, while a host that is itself
slow has all of its flows slow. That is "I am slow" against "I have a slow
peer". (`iperf_rel_median` below is the same idea for throughput, and reads
the same way.)

What a relative overlay cannot see is a floor that is *uniformly* slow —
every host reads 100% of a median that is itself wrong. []{.ix t="`mx export`!`--nic-gbps`"}`mx export
--nic-gbps 25` fixes the scale to the hardware: it adds `mx_line_util` and
pins the throughput overlays absolutely, so half speed looks like half
speed.

**Every overlay arrives ready to read.** Units, palette direction, decimal
places, a 0-100 range pinned where the value really is a percentage of
something (auto-fitting makes a 30% CPU peak look alarming for no reason
but being the highest), and the aggregation that answers each overlay's own
question when a rack or room is collapsed: `max` for the worst peer's
latency and the busiest agent worker, `min` for coverage and intervals,
`median` for the two that diverge around 100%. All of it is overridable in
the overlay panel.

[]{.ix t="sparse overlays"}**An overlay is present only when its number was measured.** A host whose
receive side nobody reported gets no `mx_served_pps` and no
`mx_egress_gbps` — rather than a zero, which the viewer would average into
the rack and room above it — while `mx_request_gbps` is known from the
host's own rows and is always there. The loss split needs every peer's
receive rows, `mx_achieved` needs a paced matrix, and `mx_coverage` only
means anything on a layered run. Sparse overlays are normal here and are
the format working as intended.

**Reading `mx_rtt_p99`{.ix}.** mx's latency histogram holds four buckets per
octave and a percentile reports its bucket's upper edge, so `mx_rtt_p99`
rounds *up* — by up to ~25%, and it can read a little above `mx_rtt_max`,
which is exact. That is a property of mx's report, not of the export;
`mx summarize` prints the same pair.

### Making the names line up {ix="host names!matching mx's"}

Targets are the mx host names. The viewer resolves a bare name, a full
path, or any unique tail of one, so hosts named `wr12r06u15` in
`servers.txt` land on the right node with nothing else to do. A server list
of bare IPs will not resolve — the overlay panel shows them as *unmatched
targets*[]{.ix t="unmatched targets"} — so either name the hosts in `servers.txt` (`name=addr`) or map
them on the way out:

```sh
mx export --names hosts.map --target-prefix DH1/A/ -o results.tsv
```

### The rest of the switches {ix="`mx export`!options"}

`--raw`{.ix t="`mx export`!`--raw`"} adds one sample per host per report *interval* for the columns a
host row carries, so the viewer can show min/max/p95 over a run rather than
the window's mean; the overlays derived from more than one row are still
written once per host. `--json`{.ix t="`mx export`!`--json`"} writes the same samples as NDJSON, one
object per line. `--window 0`{.ix t="`mx export`!`--window`"} reduces the whole report history instead of
the last 60 s. `--run LABEL` tags every sample `run=LABEL`, and
`--test-prefix` renames the overlays if `mx_` would collide with something
else in the same file.

## `export-overlay` — iperf_orchestrator writes this format itself {ix="`export-overlay`; iperf_orchestrator"}

[`iperf_orchestrator`](https://github.com/MartinGallagher-code/iperf_orchestrator)
2.2+ needs no importer either. A mesh test answers "which host is slow"; this
floor plan answers "which rack", and the orchestrator exports the samples that
join them:

```sh
iperf-orchestrator run                          # measure
iperf-orchestrator export-overlay               # -> results/latest/iperf_overlay.tsv
iperf-orchestrator run --overlay                # or as part of the pipeline
```

**Throughput**

| Overlay | Per | What it is |
|---|---|---|
| `iperf_mbps_out` / `iperf_mbps_in` | direction | one test's rate, credited to the sender and to the receiver |
| `iperf_mbps_duplex` | host | what that host carried *at once*, both directions |
| `iperf_gbytes` | host | total data carried across the run |
| `iperf_line_util` | direction | rate as a % of the NIC's line rate (only with `--overlay-line-rate`) |
| `iperf_achieved` | direction | rate as a % of the `-b` target the run asked for |

**Relative — the overlays that say something a rate cannot**

| Overlay | Per | What it is |
|---|---|---|
| `iperf_rel_median` | direction | that direction against the run's own median, in % |
| `iperf_asymmetry` | pair | the gap between a pair's two directions, as a % of the faster one |

`iperf_rel_median`{.ix} is the one to open first: 100% is "normal for this fabric",
45% is half speed, and you need not know what good looks like on this hardware.
It arrives with a diverging palette pinned at 0–200% and aggregates by
**median**, which matters more than it sounds — on a full mesh every host talks
to the sick host, so every host's *worst* direction is the one to it, and a
`min` aggregation reddens the whole floor while hiding the host that is
actually slow. The median separates "I am slow" (all my directions are) from "I
have a slow peer" (one is). Switch it to `min` when you do want the worst link
anywhere. `iperf_asymmetry`{.ix} is the shape a duplex mismatch, a one-way policer
or a congested return path makes, credited to both ends and aggregating by
`max`.

**Reliability**

| Overlay | Per | What it is |
|---|---|---|
| `iperf_status` | direction | `OK`; `FAIL` with the status, error text and log file to open; or `NO-DATA` |
| `iperf_fail_kind` | direction | the failures only, valued by why (`NO_SUMMARY`, `DIRECTION_MISSING`, …) |
| `iperf_state` | host | the roll call: `TESTED`, or `NO-DATA` for a host that never answered |
| `iperf_ok_pct` | host | success rate, the **worse** of the host's send and receive sides |
| `iperf_peers` | host | how many distinct peers it exchanged data with |
| `iperf_coverage` | host | those peers as a % of the ones it was *planned* to reach |
| `iperf_tests` | host | how many directed tests it took part in — sample count is confidence |

`iperf_state`{.ix} is the roll call, and `NO-DATA`{.ix} is a host that was in the run's
server list and produced no row at all — SSH refused, iperf2 missing, box down.
Without it that host has nothing to paint and reads here as "not part of this
test", which is the one reading that is certainly wrong; it comes with 0% on
`iperf_ok_pct` so it lands on a numeric overlay too. The roll call is a
per-host overlay kept apart from the per-direction `iperf_status` for the same
reason `mx export` keeps `mx_state` apart from its per-peer overlays: two
granularities in one overlay would reduce into each other. `iperf_ok_pct`{.ix} reports the worse side
rather than the pooled rate because a host that receives fine and cannot send
anything is broken, not half-well — the `sent=`/`recv=` metadata names which
side failed.

**The host itself**

| Overlay | Per | What it is |
|---|---|---|
| `iperf_cpu_peak`, `_mean`, `_softirq`, `_sys`, `_user`, `_idle_floor` | host | from `cpu_summary.csv`; softirq and idle floor are per-core, and say which core |
| `iperf_bind_iface` | direction | which NIC the traffic rode, when the run used `--bind` |

Every overlay arrives with its unit, ramp direction, short name and — for the
percentages — its real `0–100` range, because an auto-fitted scale makes a 30%
CPU peak look alarming purely for being the highest number present. Sample
metadata carries the peer, the test's timestamp, and on a failure the error
text and log file; the header records the run id, its **mode** (a `parallel`
run is the whole fleet under load at once, `sequential-pair` is one link's
uncontended maximum — the numbers are not comparable) and the shape every
sample shared.

[]{.ix t="`export-overlay`!what is never invented"}Two things are deliberately never invented. A direction that produced no number
is **never** exported as 0 Mb/s — zero is a measurement, and averaging it in
makes a broken link read as merely slow — so it leaves as a `FAIL` verdict and
pulls its host's coverage down instead. And `iperf_mbps_duplex`{.ix} is not a plain
sum: parallel and sequential runs fire a round's flows together so those rates
genuinely add, while rolling mode probes one pair over and over and adding
*those* reports more than the NIC can carry. Rows are clustered by overlapping
test window, summed inside a cluster and averaged across clusters; when the CSV
carries no test windows the overlay is left out rather than guessed at.

[]{.ix t="`mx export`!`export-overlay`"}**This export and `mx export` are built to the same rules**, so an `mx` run
and an iperf run can share one results file and read as one system:
`iperf_achieved` is `mx_achieved` against a target rate, `iperf_coverage` is
`mx_coverage`, `iperf_tests` is `mx_intervals`, `iperf_state` is `mx_state`,
both keep per-host and per-peer values in separate overlays, and both write
numbers to four significant digits in fixed notation — `%g` renders a host's
aggregate as `1.163e+06`, which is correct and unreadable in a file people
grep. `--overlay-test-prefix`{.ix t="`export-overlay`!`--overlay-test-prefix`"} (like mx's `--test-prefix`) namespaces every
overlay, so two runs exported with different prefixes load side by side for
comparison instead of averaging into each other.

One measured row becomes one sample, so the aggregation menu here does the
reducing (`mean` across peers, `max` the best, `min` the worst, `stdev` how
steady). Every sample carries `run=<run-id>`, so a nightly
`export-overlay --overlay-append`{.ix t="`export-overlay`!`--overlay-append`"} accumulates history in one file that `first`
and `last` read as then-and-now. `--overlay-map` and `--overlay-prefix` rename
hosts onto whatever the layout calls those nodes, and `--overlay-format ndjson`
writes NDJSON instead.

## `reckon` — binnacle grades a run against the hardware {ix="`reckon`; binnacle"}

The overlays above are relative: `mx_achieved` to the target the run asked
for, `mx_rel_median` and `iperf_rel_median` to the fleet's own median. A
fleet running at half its NICs sits at 100% of both. The absolute reading
needs the hardware, and the hardware can live in the layout as ordinary
attributes[]{.ix t="`reckon`!`nic_gbps=`; `reckon`!`uplinks=`; `reckon`!`uplink_gbps=`"}:

```dc
row A +compute nic_gbps=25
  rack r[01..04] u=42 uplinks=4 uplink_gbps=100
```

[binnacle](https://github.com/MartinGallagher-code/binnacle)'s
[`reckon`](https://binnacle.readthedocs.io/en/latest/tools/reckon.html) reads
that, works out what every flow of an mx or iperf run could have had — its
fair share of the NICs and rack uplinks it crosses, or its target if lower —
and writes this format itself:

```sh
reckon floor.dc --mx reports/ --overlay reckon.tsv
dcviz serve --layout floor.dc --results reckon.tsv
```

| Overlay | Per | What it is |
|---|---|---|
| `reckon_efficiency` | host | its flows' achieved vs expected, median, on a ramp pinned at 0–200% |
| `reckon_expected` / `reckon_achieved` | host | pps for an mx run, Mb/s for iperf |
| `reckon_limit` | host | what the hardware limits it to: `TARGET`, `NIC`, `UPLINK`, … |
| `reckon_verdict` | host | `OK`, `WARN`, `FAIL`, or `NO-DATA` for a host that never reported |
| `reckon_nic_gbps` | host | the speed it was graded against, `source=` layout, measured or flag |
| `reckon_peer_efficiency` | flow | one flow, with `peer=`, so it draws as a measured flow |
| `reckon_change` / `reckon_peer_change` | host / flow | with `--baseline`: efficiency now minus then, in points, on a ramp from −50 to +50 |

`reckon_efficiency`{.ix} is the one to open beside `mx_rel_median`: the median
overlay says which hosts are unlike the rest, and this one says whether the
rest are where the hardware puts them. A host above 100% is a finding too —
it means the layout's hardware is wrong. Every assumption the model made is
written into the file's `#` header.

`reckon --baseline`{.ix t="`reckon`!`--baseline`"} takes an earlier run's reckoning — its `--json`, or the
overlay you kept for the viewer — and adds `reckon_change`: how far each host
moved since then. Efficiency compares across runs where raw rates cannot,
because each run is graded against its own expectation, so the change layer
shows a host slipping before any absolute layer turns red.

```sh
reckon floor.dc --mx reports/ --run wed --baseline tue.tsv --overlay wed.tsv
```
