# Bringing data in {ix="importing data"}

## `dcimport` — netmesh output, directly {ix="`dcimport`; netmesh"}

`dcadd --csv` already imports any CSV with a target column and a value
column. []{.ix t="`dcimport`!`--tidy`"}`dcimport` is for netmesh, whose output does not have that shape,
because what it measures is a **pair** — `(src, dst)` — while the viewer
paints **elements**.

```sh
dcimport results.tsv --tidy reports/          # netmesh
tools/dcimport results.tsv --tidy reports/    # ... or straight from a clone
```

| Source | What arrives |
|---|---|
| [`netmesh`](https://github.com/MartinGallagher-code/binnacle) `reports/` | `rtt_p50` `rtt_p99` `jitter` `loss` `path_mtu` per peer, `agent_cpu` per host |

**Nothing is averaged on the way in.** One measured row becomes one sample,
so the viewer's own aggregation menu does the reducing: `mean` reads as
"across peers and intervals", `max` as "the worst peer", `last` as "right
now". `--reduce`{.ix t="`dcimport`!`--reduce`"} collapses to one sample per host per metric (median) for
meshes big enough that the raw row count matters.

[]{.ix t="`dcimport`!first and last seconds of a run"}**Only while every agent was running.** `netmesh start` and `stop` reach
the hosts over ssh a batch at a time, so a run's first and last seconds are
not a mesh: a probe to a peer not yet up, or already gone, is never
answered and reads as loss on a network that lost nothing. `dcimport`
imports the rows written while every agent was running, read off the
reports the way netmesh's own summary reads them — from the first row of
the last host to start to the last row of the first host to stop — and
says what it left out, on stderr and as a `#` line in the file. A host
that starts or stops 15 s (three report intervals, if longer) or more
apart from the rest came late or died, and its loss stays in.
`--whole-run`{.ix t="`dcimport`!`--whole-run`"} imports every row.

A [blank cell]{.ix t="blank cells"} means "not measured" and is skipped rather than read as zero —
averaging a blank as 0 is the one mistake that quietly makes every one of these
numbers look better than it is.

`iperf_orchestrator` is not imported here either, for the same reason as `mx`:
it writes this format itself — see
[`export-overlay`](#export-overlay--iperf_orchestrator-writes-this-format-itself).
`tests/fixtures/iperf-overlay.tsv` is that export, kept as the contract the
suite checks.

Targets are whatever the tools called the hosts, so **generate the server
list from the layout and the names already match**. binnacle's `manifest`{.ix t="binnacle!`manifest`"}
reads the viewer's `.dc` format for exactly that:

```sh
manifest floor.dc 'room[1]' | netmesh gen --servers -
netmesh run --for 60 && dcimport results.tsv --tidy reports/
```

## `dcfabric` — switches and cables from a neighbour table {ix="`dcfabric`; LLDP; neighbour table"}

A switch's LLDP table says which of its ports faces which port of which
neighbour. `dcfabric` turns such a table into a floor plan of the fabric,
or into cables on a floor plan you already have, and the switches' per-port
rates into [switch counters](#switch-counters-measured-on-the-cable) on
those cables:

```sh
dcfabric layout   neighbors.tsv --gbps 100 > fabric.dc
dcfabric links    neighbors.tsv floor.dc   > wired.dc
dcfabric counters neighbors.tsv rates.tsv  > counters.tsv
tools/dcfabric layout neighbors.tsv > fabric.dc    # ... or straight from a clone
```

Load both, tick **draw on the cables** on the metric's card, and **values on
the cables** to print each cable's figure. `examples/fabric/`{.ix} is a small
leaf-spine fabric made this way: `neighbors.tsv` and `rates.tsv` are the
input, and `fabric.dc` and `counters.tsv` are what the two commands write
(`?layout=examples/fabric/fabric.dc&results=examples/fabric/counters.tsv`).

**The neighbour table** is four tab-separated columns, one row per cabled
port: the switch, its port, the neighbour, and the neighbour's port.

```text
host     port         neighbor   port
leaf1    Ethernet49   spine1     Ethernet1
spine1   Ethernet1    leaf1      Ethernet49
```

- The header row is optional: a first row whose port columns hold no digit,
  or whose third column is a heading like `neighbor`, `neighbour`, `remote`
  or `peer`, is one. Blank lines and `#` comments are skipped, CRLF line
  endings are fine, and columns after the fourth are ignored — but for a
  speed column (below). A row with no tab splits at runs of spaces; a
  tab-separated row keeps a port name that has a space in it.
- **Every host and every neighbour is a switch**: `node NAME role=switch
  +switch`. `--server GLOB`{.ix t="`dcfabric`!`--server`"} makes the names it matches servers instead —
  `role=server` and no `+switch`, so the
  [cable-load model](#cable-load-where-a-flow-metric-lands) routes no one
  else's traffic through them — for when the table comes to include them.
- []{.ix t="`dcfabric`!parallel cables"}**Every connected port pair is one cable.** A cable both ends list, as LLDP
  on both switches gives it, is one cable, not two. N port pairs between the
  same two switches are N parallel cables: one `link` rule with `count=N`,
  and a comment after it naming the ports. One rule per pair, rather than
  one per cable, keeps a big fabric quick to load.
- []{.ix t="`dcfabric`!contradicting rows"}**Rows that contradict each other are reported** on stderr with their line
  numbers, and the cables they disagree about are not drawn: one port listed
  against two neighbours, or the two ends of a cable naming different ports.
  The exception is a cable that both of its ends list, against rivals only
  one end lists: that one is the cable, and the others are stale. A cable
  only one end lists, though the other end has rows of its own, is drawn and
  reported. Ports are compared as written but for letter case, so `Eth1/1`
  and `Ethernet1/1` are two ports, and reported as the ends disagreeing.
- []{.ix t="`dcfabric`!names refused"}**A name the `.dc` grammar would read as something else is refused**,
  naming it and its line, and nothing is written: `leaf[1]` is a range,
  `a,b` and `sw 1` are two things, `tor*` is a wildcard. A name may hold
  letters, digits and `. _ : @ -`, so `sw-01.dc1` goes through as it is. Two
  spellings of one name (`Leaf1`, `leaf1`) are refused too, since the viewer
  matches names whatever their case; a short name beside its long one
  (`leaf1`, `leaf1.dc1`) is drawn as two switches, and said.
- []{.ix t="`dcfabric`!rows of switches; `dcfabric`!`--tier`; `dcfabric`!`--per-row`"}**The switches stand in rows, one per kind of name**: `leaf01` and `leaf12`
  are both `leaf*`. The most numerous kind is at the bottom, and a tie goes
  to the kind nearer it by cable, so spines sit between the leaves and the
  superspines they feed; `--server` names go below every switch.
  `--tier GLOB[,GLOB]`, repeated, sets the rows instead, top first, with
  whatever none matches in one more. A row longer than `--per-row` (32)
  wraps.
- `--gbps N`{.ix t="`dcfabric`!`--gbps`"} gives every cable its capacity (`gbps=` on the net), so each is
  coloured against what it can carry, and `--net NAME`{.ix t="`dcfabric`!`--net`"} names the net
  (`data`).
- []{.ix t="`dcfabric`!speed column"}**Each cable's own speed** comes from a column after the fourth whose
  heading names Gb/s — `gbps`, `speed_gbps`, `Speed (Gb/s)` — in Gb/s, from
  0.001 to 1000000. Each cable carries the speed its rows give as `gbps=` on
  its own `link` rule, so a mix of 10, 100 and 400 Gb/s cables each reads
  "how full" against its own capacity. A pair of switches joined at two
  speeds gets a rule for each, slower first.

  ```text
  host     port         neighbor   port         gbps
  leaf1    Ethernet49   spine1     Ethernet1    100
  leaf1    Ethernet50   spine1     Ethernet2    400
  ```

  A blank cell is no speed. A cell that is not a speed (text, a negative)
  is not used, and its lines are said. A cable both ends list at two
  speeds gets the lower one — a link runs at its slower end — and is said
  with both. `--gbps` then covers only the cables with no speed of their
  own, and those are named. Without such a heading — or with no header row
  at all — columns after the fourth are not read, so a table that has
  something else there writes exactly what it did.

[]{.ix t="`dcfabric`!`links`"}**Wiring a floor plan you already have.** `layout` draws only the switches,
in rows it works out from their names. Where you have a `.dc` with the
rooms, rows and racks the switches actually stand in, `dcfabric links`
adds the table's cables to it instead, and leaves everything else as it is.
`examples/fabric-links/`{.ix} is a hall of racks wired this way
(`?layout=examples/fabric-links/wired.dc&results=examples/fabric/counters.tsv`).

- []{.ix t="Node.js!`dcfabric links`"}**It needs Node.js**, which `layout` and `counters` do not: the `.dc` is
  read, and the file written is checked, with the viewer's own parser
  (`js/dclinks.mjs`). Without Node it says so and writes nothing.
- **Each name is found the way the viewer finds a results file's target**:
  its full path, a tail of one that only one element has (`a1/leaf1`), or
  its `name=`, whatever the case. So the table may name a device by path,
  and its names need not pass the rules `layout` has for the ids it writes.
- **A name is wired only when it is one device**, an element holding
  nothing. A name that is several elements (two racks that each have a
  `tor`), a container (a rack whose id the table uses), or a device another
  of the table's names is too, is said and not wired. Nothing is guessed.
- **Every port pair between two of those devices is one cable**, read
  exactly as `layout` reads the table: a cable both ends list is one, N port
  pairs are N cables, and the same contradictions are reported and left out.
  Each pair is one rule, `link data path=hall/a/a1/leaf1
  path=hall/net/n1/spine1 count=2  # Ethernet49 <-> Ethernet1, ...`: by path,
  so it selects its two devices and nothing else, with their ports in the
  comment, first device's port first. [`dccompact`](#dccompact--the-same-floor-plan-written-shorter)
  folds those lines into a few rules and keeps each port as a `#~cable`
  line, which the viewer shows when the cable is hovered.
- **Rows with an end the `.dc` does not have are not drawn** — an upstream
  router, a server it does not show — and are counted, naming the first few
  names it lacks.
- **A pair the `.dc` already joins on the net is left as it is**, and said
  with both counts: the table's cables would draw beside the ones there.
  `--add-wired`{.ix t="`dcfabric`!`--add-wired`"} adds them anyway. A cable on another net is no reason.
- **The net is the `.dc`'s own** when it has one, and is never declared
  again, since a second `net` line silently replaces the first one's
  settings; `--gbps` then goes on each rule. A net it lacks is declared,
  with `--gbps` as its `gbps=`, unless the `.dc` has nets only `link` rules
  name: a `net` line before those would change their colours, so then
  there is none.
- **A speed column gives each cable its own `gbps=`**, as it does for
  `layout`: on its rule, a rule per speed for a pair at two, and `--gbps`
  (or the net's `gbps=`) only for the cables without one. The read-back
  check holds each cable to the speed it was given.
- **The cables go in one block at the end**, between two marker comments
  naming the net and the table. A second run on the same net replaces that
  block, wherever it is, rather than adding another, so running it again
  after the table changes never doubles a cable. The text above it is the
  `.dc` as it was, byte for byte (CRLF stays CRLF, and a last line with no
  newline gets one).
- []{.ix t="`dcfabric`!read-back check"}**Before writing anything**, it reads the result back with the viewer's
  parser: every element, box, net and device model as they were, every
  cable there was, and exactly the cables it says it added, each between
  its two devices, with no warning the `.dc` did not already have. A device
  whose new cables overflow its `ports=` is the one exception: that is a
  finding about the floor plan, and is said rather than refused.
- `counters` needs nothing new: its samples name the table's switches,
  which the viewer finds in the wired `.dc` the same way.
- **Big tables stay quick**: every name is looked up in one pass, and the
  viewer looks up each end of a rule (an exact path, as `dcfabric` writes it)
  rather than testing every element. 100,000 rows against a floor of a
  quarter of a million elements took about 20 seconds, and the result opened in the viewer about a second slower than
  the floor plan alone.

[]{.ix t="`dcfabric`!`counters`; per-port rates"}**The rates** are a timestamp, the switch, the port, what the port sent and
what it received:

```text
timestamp             host    port         uplink (Gb/s)   downlink (Gb/s)
2026-11-10T12:00:00   leaf1   Ethernet49   10              12
```

- With a header, the columns are found by their headings, in any order:
  `timestamp`/`time`/`ts`, `host`/`switch`/`device`, `port`/`interface`,
  `uplink`/`tx`/`out`/`sent` and `downlink`/`rx`/`in`/`received`. Without
  one they are `timestamp host port uplink downlink`, or the same with no
  timestamp.
- **Uplink is what the port sent**, written as `link=<neighbour>`, and
  **downlink what it received**, as `link=<neighbour> dir=in`.
- **Each reading's ports towards one neighbour are added up** first: one
  sample per switch, neighbour and time, keeping the time as `ts=`. The
  viewer reduces all of one switch's readings towards one neighbour with the
  card's aggregation, so a sample per port would put the mean of two
  uplinks where their total belongs. Over the run, `mean` (the default) is
  the average load and `max` the busiest moment.
- The unit is the headings' (`uplink (Gb/s)`, `tx_mbps`), or `--unit`{.ix t="`dcfabric`!`--unit`"}, or
  else Gb/s, and goes on the `!test` line.
- **A blank cell is "not measured"**, never zero, and so are text that is not
  a number and a negative rate (a counter that wrapped). A time at which some
  of the ports towards a neighbour were measured and some were not writes no
  sum for them rather than a short one, and says so. A port read twice at
  one time with different values is not used.
- **A port the neighbour table does not have is counted and named, not
  drawn**, as is one on a cable the table contradicts itself about.

**What it cannot show yet:** the counters are not matched to a cable's
port, so the viewer shares a pair's total between its parallel cables by
their capacity. The total is right, but one hot member of a bundle — 10 and
30 Gb/s on two uplinks to one spine — draws as 20 and 20. A cable's ports
can be in the `.dc` (a `#~cable` line's `ports=`, which `dccompact`
writes from these comments), so each member's own load is a matter of
reading the counters against them.

## A table you already have {ix="wide tables"}

Most monitoring already writes a wide table: a timestamp, a host, and a column
per thing measured. The viewer reads that directly — no conversion step. Load
your `.dc` file beside it as usual, or, if the layout is not written yet, ask
for one to be [built from the names in the data](#building-a-floor-plan-from-the-data).

```{.tsv .fragment}
Timestamp             host          rtt (us)   loss %   cpu %
2026-09-16T12:00:00   wr01r01u05    184.2      0.01     37
2026-09-16T12:00:00   wr01r01u06    191.0      0.00     41
2026-09-16T12:00:10   wr01r01u05    186.9      0.00     39
```

Columns are separated by **tabs** where the row has them — that is what lets a
heading be `rtt (us)` rather than three columns — and by **runs of spaces**
where it has none, so a table typed by hand or written by `awk` reads too. Try
it, with a floor plan read out of the hostnames:

```text
http://localhost:8000/?build=1&results=examples/live/room-wr01.tsv
```

- []{.ix t="wide tables!stamp column"}**The first column is the stamp, and it is only the stamp.** A date, a time,
  an epoch, or a plain number counting the passes — `1`, `2`, `3` is as much a
  first column as an ISO date is. It is kept on every sample and it never
  names anything: a file like

  ```text
  1   host_1   5
  2   host_1   6
  3   host_1   3
  ```

  is **one** metric, on one host, with three samples — not three metrics
  called 1, 2 and 3.
- []{.ix t="file names, which do not matter"}**The name does not matter.** Which reader a file gets is worked out from
  what is inside it, so a table written to `today.log`, `metrics.dat` or a
  file with no extension at all is the same table it would be in `run.tsv`.
  The Files panel lists the usual data extensions by default and everything
  else behind **[all files]{.ix t="Files panel!all files"}** — but it will open anything that could be text,
  and only refuses what cannot be (`.png`, `.gz`, `.so`). Going the other way,
  a floor plan called `floor` that opens with `dc DC1` is read as a layout.
- []{.ix t="wide tables!header"}**The header is optional.** Without one the columns are called `A`, `B`,
  `C`… — so give the file a header line, or a `!test` line per column, when
  the metric deserves a name. A header may be commented out
  (`# Timestamp<TAB>host<TAB>…`), so the file stays a table to `awk`, and a
  second header part-way down the file is read as a new one — concatenated
  days each bring their own.
- []{.ix t="units!in a heading"}**A heading carries its unit** when it is bracketed (`rtt (us)`, `loss [%]`)
  or ends in `%`. The metric keeps the whole heading as its label.
- **A blank cell is "not measured"**, never zero. Averaging a gap as zero is
  the one mistake that makes every number on a floor look better than it is.
- **A value may be a word** (`PASS`/`FAIL`), exactly as in the results format.
- []{.ix t="flows!written with an arrow"}**A host may be a flow**: `wr01r01u05 -> wr01r02u09` measures the path
  between two machines rather than a property of one. The sample belongs to
  the host it started at, with the far end as its `peer=`, which is what the
  viewer already draws as a [measured flow](#the-viewer) and filters with
  `peer=`. `->`, `=>` and `→` all work, and `a -> b -> c` keeps its hops.
- []{.ix t="peer column"}**Or the peer has a column of its own.** A header whose third heading is
  `peer` (or `dst`, `dest`, `destination`, `remote`, `to`) makes that column
  each row's far end, and the metrics start at the fourth:

  ```{.tsv .fragment}
  timestamp             host          peer          uplink/s   downlink/s   rtt (us)
  2026-11-06T12:00:00   wr01r01u05    wr01r02u09    20         3            11.7
  ```

  Every metric of the row is then a flow from the host to its peer, ready to
  [load the cables](#cable-load-where-a-flow-metric-lands); a column of what
  the host **received** — `downlink/s`, `rx_gbps` — runs from the peer to
  the host. A blank peer cell is a reading of the host alone. Only a header
  can name the column, so a table with none reads its third column as a
  metric.
- []{.ix t="wide tables!display metadata in"}**A column can still be given display metadata.** A table may carry the
  results format's own `!test` lines, checked exactly as they are there, so a
  column gets a unit, a palette, a range or a short name without a second
  syntax for it — and without stopping the file being read as a table:

  ```tsv
  !test  rtt   unit=us  higher=bad  min=0 max=500  short=RTT
  !test  loss  unit=%   higher=bad  slug=loss_pct
  Timestamp             host          rtt   loss
  2026-09-16T12:00:00   wr01r01u05    184   0.01
  ```

- []{.ix t="wide tables!several files"}**Several files combine.** Tables in the *same folder* are one dashboard:
  one file per host, or per metric, or per hour — a column of the same name in
  two of them is one metric carrying the samples of both. (Every other format
  keeps a file's metrics to itself, deliberately; this is the format where the
  opposite is what you meant. Two folders stay two dashboards.)

## Building a floor plan from the data {ix="Build from data"}

The `.dc` file is what says where the machines are, and normally that is the
file you load. But the names in a results file often carry their position
anyway, and sometimes the layout is not written yet — so **Build from data**,
in the Structure panel, reads a floor plan out of them. It is a button and
never anything else: nothing here invents a floor plan because a file arrived.

It works on **any** loaded results, not only a table: a results target is
already a path through a floor plan somebody wrote, rows and all.

```text
DH1/A/R01/u05      ->  room DH1, row A, rack R01, machine u05
wr12r06u15         ->  room wr12, rack r06, machine u15
dc1-hall2-r03-u05  ->  room dc1, row hall2, rack r03, machine u05
rack01-server05    ->  rack rack01, machine server05
mailserver         ->  one rack of hosts
web01.dc.acme.com  ->  the domain the hosts share is dropped, not read as racks
```

The last part of a name is the machine, the part before it its rack, then its
row, and the rest its room. `-`, `_`, `/`, `:` and `.` split a name; a name
with no separator is split at its letter-and-digit runs, which is what makes
`wr12r06u15` three levels. Racks that name no row are dealt into rows of
twelve, so a flat fleet is a floor plan rather than one very long line.

- It is an **ordinary layout**: `dc DATA … +generated`[]{.ix t="`+generated`"}, which **Edit layout**
  opens and **Download .dc** saves to correct by hand. It lists a line per
  host; **Compact** in the editor writes it as ranges and placeholders, and
  every host still answers to its name.
- While it is the floor plan it **follows the data** — a host that starts
  reporting gets a place without being asked for again — and **Clear** takes
  it away, leaving the data loaded.
- **Loading a `.dc` file replaces it**, every overlay still bound to the same
  hosts. Going the other way, replacing a floor plan you loaded, takes two
  clicks: that file is what the data is meant to be read against.
- When a layout is loaded, the panel also says how many targets in the data
  are **not on it** — the number that otherwise only reads as "nothing was
  measured".
- `&build=1`{.ix t="`?build=`"} in the URL does the same thing on load, which is what makes a
  link to a folder of tables a dashboard somebody else can open.

## `dcprobe` — how every host is doing {ix="`dcprobe`; Host status"}

`dcprobe` reaches every host over ssh and writes how each is doing as
results the viewer paints. One shell script goes to each host; nothing is
installed there and nothing is left behind. `tools/dcprobe` runs it from a
clone; `pip install` puts it on `PATH`. **Host status**, in the right
panel, writes its `hosts.txt` and commands for the layout's hosts, and
reads a loaded scan back into the hosts worth a look.

```sh
dcprobe preflight --servers hosts.txt -o preflight.tsv --tools iperf --ports 5300,5310,5001 --bind data
dcprobe scan      --servers hosts.txt -o host_status.tsv --nic data --mtu 9000 [--why-slow]
dcprobe watch     --servers hosts.txt -o host_status.tsv --every 30 --history host_history.tsv
dcprobe diff      host_status-before.tsv host_status.tsv -o changes.tsv
```

**[Save probe-hosts.tar]{.ix}** puts it all in one archive, as **Run it for real**
does for a load: `hosts.txt`, the layout as `model.dc`, and
`probe-hosts.sh`, executable, in a folder of their own. **The layout goes
with the results**: every command passes `--model model.dc`{.ix t="`dcprobe`!`--model`"}, which writes
it, whole, into `host_status.tsv` as the `#~` lines a run file carries
(see [The run carries its layout](#the-run-carries-its-layout)), so
loading the scan brings back the floor plan its hosts were probed in —
asking first when another is in the viewer. The script says so and stops if `dcprobe` is not on `PATH`;
otherwise it runs preflight and then one scan (the watch and diff lines are
there commented, to swap in). **Save probe-hosts.sh** saves the script
alone.

```sh
tar -xf probe-hosts.tar && ./probe-hosts/probe-hosts.sh
```

`hosts.txt`{.ix} is the grammar mx and netmesh read — `name[=addr]` a line —
with what the host should be beside it: `r1h1=10.1.1.11 gbps=25`, and
optionally `mtu=` and `nic=`. Host status writes it from the layout: each
host by the layout's name, at its `addr=`, with the speed of its fastest
NIC. **The hosts are the load generator's**: those its **hosts** filter
picks (every host when it is empty), less anything taken out — the hosts a
load would run on, so a probe looks at the machines the run will use. The
pane, and the script's comments, say which filter picked them and how
many there are; a filter that picks none says so instead.

| Verb | What it does |
|---|---|
| `scan`{.ix t="`dcprobe`!`scan`"} | one pass: everything below, for every host |
| `watch`{.ix t="`dcprobe`!`watch`; `dcprobe`!`--every`; `dcprobe`!`--history`"} | a pass every `--every` seconds; the file is rewritten each pass, so it always says how things are **now** and Live follows it; `--history` keeps every pass |
| `preflight`{.ix t="`dcprobe`!`preflight`; `dcprobe`!`--bind`"} | can every host run the load? ssh, python3 (mx and netmesh copy their agents over), the tools the hosts need (`iperf`), `--bind` matching an interface, the run's UDP ports free, the clock against this machine's, open files allowed |
| `--model FILE` | (scan, watch, preflight) the layout, written whole into the results, named by `hosts.txt`'s `# layout:` line |
| `diff`{.ix t="`dcprobe`!`diff`"} | what changed between two scans — kernel, OS, CPU, memory, NIC driver and firmware, NIC speed, MTU and link — host by host, and `-o` as `probe_changed` |

**Hosts are probed in parallel, 256 at once** (`--jobs`{.ix t="`dcprobe`!`--jobs`"}): a scan of 1,000
hosts is four waves of about two seconds each — the ssh connection and the
one-second sample. Each host at once is an ssh child holding a few open
files here, so `dcprobe` raises its own open-file limit to fit, as far as
the system lets it; where `ulimit -n` will not stretch that far it probes
as many at once as fit, says so, and still probes every host.

What a scan measures, over a one-second sample (`--sample`{.ix t="`dcprobe`!`--sample`"}):

| Metric | What it is |
|---|---|
| `probe_reach`, `probe_why` | answered the probe, PASS or FAIL, and ssh's reason when not — a host that does not answer is a sample, never a gap |
| `host_load1`, `host_load_per_core` | load, and load a core |
| `host_cpu_pct`, `host_iowait_pct`, `host_steal_pct` | CPU busy, waiting on I/O, stolen by the hypervisor |
| `host_mem_pct`, `host_swap_pct`, `host_disk_pct` | memory in use (from MemAvailable), swap in use, the fullest real disk |
| `host_softnet_drop_ps`, `host_softnet_squeeze_ps` | the kernel's receive backlog: packets dropped, and passes out of budget, a second |
| `nic_link`, `nic_speed_gbps`, `nic_mtu` | each physical NIC (no `lo`, veth or bridges) |
| `nic_rx_gbps`, `nic_tx_gbps` | what it moved |
| `nic_rx_drop_ps`, `nic_tx_drop_ps`, `nic_err_ps`, `nic_ring_drop_ps` | what it dropped and errored, and its ring and buffer drops (`ethtool -S`), a second |
| `nic_check`, `nic_why` | the NIC as the layout says: FAIL when none is up or none is at the layout's `gbps=`, WARN for one slower or at another MTU than `--mtu` |
| `host_kernel_errors`, `host_kernel_last` | kernel errors logged in the last hour (`--dmesg-since`{.ix t="`dcprobe`!`--dmesg-since`"}; watch: since the last pass), and the last of them |
| `host_top` | the busiest processes |
| `inv_kernel`, `inv_os`, `inv_cpu`, `inv_cores`, `inv_mem_gb`, `inv_nic_driver`, `inv_nic_fw` | what the host is |
| `whyslow_verdict`, `whyslow_top` | with `--why-slow`{.ix t="`dcprobe`!`--why-slow`"}: [binnacle's why-slow](https://github.com/MartinGallagher-code/binnacle), piped to each host over the same ssh, its worst finding as PASS, WARN or FAIL and its first serious one |

[]{.ix t="`dcprobe`!`--nic`"}**Pass `--nic` the run's `--bind`** (Host status does): only the NICs it
matches are judged, so the run's NIC is held to the layout's speed and the
run's MTU, and a port nobody cabled is not a WARN. Without it, a NIC that
is down is listed but not held against the host.

**Drops, errors and verdicts go to [Findings](#findings-what-went-wrong-and-whether-the-load-explains-it)**
on their own (`finding=` on their `!test` lines). **[Host status]{.ix t="Host status!what it lists"}** lists, from
a loaded scan, who did not answer, who is not ready to run, whose NIC is not
as the layout says, what why-slow found, kernel errors, and who is busy
(CPU 90%+, load a core 1.5+, iowait 20%+), nearly out of memory (90%+),
swapping (25%+ of swap) or nearly full (a disk at 90%+) — each host a chip
with what it said, a click away. Folded, its title says how many answered
and how many need a look.
