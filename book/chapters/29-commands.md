# Commands

The viewer is a page in a browser and needs nothing else, but seven
commands come with it. One serves the page; the other six write the files it
reads, or work from them.

| Command | What it is for | Runs on |
|---|---|---|
| `dcviz` | serves the viewer over HTTP and opens it in a browser | Python |
| `dcadd` | appends samples to a results file | Python |
| `dcimport` | turns netmesh's reports into samples | Python |
| `dcfabric` | turns a neighbour table into a fabric, into cables on a layout you have, and per-port rates into switch counters | Python; `links` also needs Node.js |
| `dcprobe` | asks every host over ssh how it is doing, and writes the answers as samples | Python |
| `dccompact` | writes a layout shorter, and checks it draws the same | Node.js |
| `dcplan` | draws a layout's tile rooms as a DXF, PDF or SVG drawing | Node.js |

**Installed.** `pip install datacenter-layout-viewer` puts all seven on
`PATH`. The package needs Python 3.9 or later and nothing else: it has no
dependencies. `dccompact`, `dcplan` and `dcfabric links` read layouts with the
viewer's own parser, which is JavaScript, so they also need Node.js 18 or
later on `PATH`. Installed, `dccompact` and `dcplan` are small Python
programs that run the package's copy of the viewer's script with that
`node`; without one, each says so, names the viewer control that does the
same job with nothing installed, and exits with status 1.

**From a clone**, nothing needs installing. Each tool but `dcviz` has a
script of the same name in `tools/`, which runs the same file the package
installs:

```sh
tools/dcadd results.tsv temp_c DH1/A/R01/u05 61.2
tools/dcfabric layout neighbors.tsv > fabric.dc
tools/dcplan hall.dc -o hall.pdf               # node js/dcplan.mjs hall.dc -o hall.pdf
PYTHONPATH=python python3 -m dcviz serve       # dcviz has no script in tools/
```

`python3 -m dcviz` is `dcviz` under another name, for an install whose
scripts are not on `PATH`. `tools/dccompact` and `tools/dcplan` run
`js/dccompact.mjs` and `js/dcplan.mjs` with Node, and those two files can
be run with `node` directly.

**What they have in common.**

- **One version.** `--version` prints the project's version, the same
  number the viewer shows, with the copyright and licence. The tools carry
  no numbers of their own.
- **Data and words apart.** What a command makes goes to standard output
  or to the file it is given, and its summary, notes and warnings go to
  standard error, so `>` and `|` take only the data. A file argument of `-`
  means standard input, or standard output where the argument is a file to
  write.
- **Exit status 2 means the command line was wrong**, for every command:
  an unknown flag, a flag without its value, a value it does not take. Each
  section says what 0 and 1 mean for that command.
- **The Python tools take a long flag by any unambiguous start of it**, as
  Python's `argparse` does: `--dry` is `--dry-run`. `dccompact` and `dcplan`
  take their flags only in full.

## `dcviz`: serve the viewer and open it

`dcviz`{.ix} serves the viewer's files over HTTP on this machine and opens
the page in a browser. A browser will not load the viewer's modules from a
`file://` address, so the page has to come from some web server;
`python3 -m http.server 8000` in a clone does that as well as anything.
`dcviz` adds three things to it. It finds the viewer's files wherever they
are, installed or in a clone, so it can be run from any directory. It can
serve a directory of your own layouts and results beside them, at
`/files/`. And it can open the page with a layout and results already
loaded. [From the Python package](#from-the-python-package-dcviz-serve)
shows it in use.

```text
dcviz serve [-p PORT] [--host HOST] [-d DIR] [--layout PATH]
            [--results PATH] [-n] [-q]
dcviz path
dcviz --version
```

Run with no subcommand, `dcviz` prints its help, suggests `dcviz serve`, and
exits with status 2.

| Flag | What it does |
|---|---|
| `-h`, `--help`[]{.ix t="`dcviz`!`-h`; `dcviz`!`--help`"} | prints the help, of `dcviz` or of the subcommand it follows, and exits |
| `--version`[]{.ix t="`dcviz`!`--version`"} | prints the version, copyright and licence, and exits |

### `dcviz serve`

[]{.ix t="`dcviz`!`serve`"}`dcviz serve` serves the viewer until it is
stopped with Ctrl+C, and exits with status 0 when it is.

| Flag | Default | What it does |
|---|---|---|
| `-p PORT`, `--port PORT`[]{.ix t="`dcviz`!`-p`; `dcviz`!`--port`"} | 8000 | the port to listen on; if it is taken, the next free one above it, up to 19 above. With none free, it says so and exits |
| `--host HOST`[]{.ix t="`dcviz`!`--host`"} | `127.0.0.1` | the address to listen on. The default is this machine only; `0.0.0.0` shares the viewer with every machine that can reach this one |
| `-d DIR`, `--dir DIR`[]{.ix t="`dcviz`!`-d`; `dcviz`!`--dir`"} | none | a directory of layouts and results, served at `/files/`. The viewer stays at `/`; `/files/dc1.dc` is `DIR/dc1.dc`. A `DIR` that is not a directory stops it with a message |
| `--layout PATH`[]{.ix t="`dcviz`!`--layout`"} | none | opens the page with this layout loaded: a path the server can reach, such as `examples/tiles.dc` from the viewer's own files or `files/dc1.dc` from `--dir` |
| `--results PATH`[]{.ix t="`dcviz`!`--results`"} | none | opens the page with this results file loaded. Give it again for each further file |
| `-n`, `--no-browser`[]{.ix t="`dcviz`!`-n`; `dcviz`!`--no-browser`"} | off | does not open a browser: the address is printed, to open by hand |
| `-q`, `--quiet`[]{.ix t="`dcviz`!`-q`; `dcviz`!`--quiet`"} | off | does not log every request on standard error |

**What it prints**, on standard error: the directory it serves the viewer
from, the directory `--dir` put at `/files/`, and the address to open, with
`--layout` and `--results` already in it as the page's `layout=` and
`results=` parameters. Several `--results` are joined with commas into one
`results=`, which is how the page reads them. Run in a clone, as

```sh
dcviz serve -n --dir examples/fabric --layout files/fabric.dc --results files/counters.tsv
```

its last line is

```text
dcviz: http://127.0.0.1:8000/?layout=files/fabric.dc&results=files/counters.tsv   (Ctrl+C to stop)
```

and the browser is opened at that address, a third of a second after the
server starts, unless `-n` says not to. Each request is logged below it
unless `-q` says not to.

**What it serves.** Every file is sent with `Cache-Control: no-cache`, so a
browser asks again each time rather than mixing an upgraded page with the
scripts it cached from the last version. `.dc`, `.tsv`, `.csv`, `.results`
and `.md` files are sent as plain text, and `.js` and `.mjs` as JavaScript,
whatever the operating system's own table of types says. Under `/files/`,
`.` and `..` in a path are dropped rather than followed, so nothing outside
`DIR` can be fetched through it. An installed package carries the viewer's
examples too, so `--layout examples/tiles.dc` works installed as it does in a
clone.

```sh
dcviz serve                                   # the viewer, on http://127.0.0.1:8000/
dcviz serve --dir ~/layouts --layout files/dc1.dc --results files/nightly.tsv
dcviz serve --host 0.0.0.0 -p 8080 -n -q      # shared on the network, no browser, no log
```

### `dcviz path`

[]{.ix t="`dcviz`!`path`"}`dcviz path` prints the directory the viewer's
files are in, and takes no flags but `-h`. In a clone it is the clone
itself; installed, it is the `static` directory inside the package. That
directory is the whole viewer, so any other web server pointed at it serves
the same page:

```sh
dcviz path
cd "$(dcviz path)" && python3 -m http.server 8000
```

If the files cannot be found, which only an incomplete install can cause,
`dcviz` says so and suggests serving a clone instead.

## `dcadd`: append samples to a results file

`dcadd`{.ix} appends lines to a results file. The format is append-only, so
the whole tool is a careful `>>`: writing the lines by hand, or
`cat run*.tsv >> results.tsv`, works exactly as well. What it adds is
checking that each line will read back as it was meant, quoting where a
value needs it, and the reading of standard input, other results files and
CSV files. [`dcadd` — appending made even easier](#dcadd--appending-made-even-easier)
introduces it, and [Results files](#the-results-file-tsv) is the format it
writes.

```text
dcadd [-n] FILE TEST TARGET VALUE [key=value ...]
dcadd [-n] FILE --stdin TEST
dcadd [-n] FILE --merge FILE [FILE ...]
dcadd [-n] FILE --csv FILE (--test TEST | --test-col COLUMN)
           --target COLUMN --value COLUMN [--prefix PREFIX]
dcadd [-n] FILE --meta TEST KEY=VALUE [KEY=VALUE ...]
```

`FILE` is the results file to append to. It is made if it is not there, with
a first line that is a comment naming the columns:
`# test<TAB>target<TAB>value<TAB>[key=value ...]`. After it, `TEST TARGET
VALUE` and any `key=value` fields are one sample. The ways in combine: one
run may give a sample, `--stdin`, `--merge`, `--csv` and `--meta` together,
and the lines are appended in that order but for `--meta`'s, which come
first.

| Flag | What it does |
|---|---|
| `--stdin TEST`[]{.ix t="`dcadd`!`--stdin`"} | reads `target value [key=value ...]` lines from standard input, each one a sample of `TEST`. A `#` starts a comment and blank lines are skipped. A line of fewer than two fields is not a sample: those are counted on standard error, the first five named |
| `--merge FILE [FILE ...]`[]{.ix t="`dcadd`!`--merge`"} | appends the lines of other results files: every line that is not blank or a `#` comment, `!test` lines included, as it is written |
| `--csv FILE`[]{.ix t="`dcadd`!`--csv`"} | imports a CSV file, one sample a row, as the next four flags say. Its first row is the header. A file whose name ends `.tsv` or `.tab` is read as tab-separated, any other as comma-separated. A row whose value cell is blank is skipped, never read as zero |
| `--test TEST`[]{.ix t="`dcadd`!`--test`"} | with `--csv`: the test every row's sample is of |
| `--test-col TEST_COL`[]{.ix t="`dcadd`!`--test-col`"} | with `--csv`: the column that holds each row's test, in place of `--test` |
| `--target TARGET`[]{.ix t="`dcadd`!`--target`"} | with `--csv`: the column that holds the target, the element each sample is on |
| `--value VALUE`[]{.ix t="`dcadd`!`--value`"} | with `--csv`: the column that holds the value |
| `--prefix PREFIX`[]{.ix t="`dcadd`!`--prefix`"} | with `--csv`: text written before every target, such as `DH1/A/` for a CSV whose hosts are named by the end of their path (`R01/u05`). Default none |
| `--meta TEST KEY=VALUE [...]`[]{.ix t="`dcadd`!`--meta`"} | writes one `!test` line for `TEST`, with the settings given: `unit=`, `min=`, `max=`, `palette=`, `higher=`, `agg=`, `short=`, `decimals=`, `label=` and the rest. `dcadd` checks only that each is `key=value`; the viewer checks the settings when it reads them |
| `-n`, `--dry-run`[]{.ix t="`dcadd`!`-n`; `dcadd`!`--dry-run`"} | prints the lines to standard output instead of appending them, and writes nothing (not even the first line of a new file) |
| `-h`, `--help`[]{.ix t="`dcadd`!`-h`; `dcadd`!`--help`"} | prints the help, with examples, and exits |
| `--version`[]{.ix t="`dcadd`!`--version`"} | prints the version, copyright and licence, and exits |

`--csv` needs `--target` and `--value`, and `--test` or `--test-col`; a
column it names that the header does not have stops it, naming the column.

**What it refuses.** A results file splits its fields at tabs, commas and
runs of spaces, so a test, target or value that holds a space or a comma
would read back as something else: `a,b` as the target `a` with the value
`b`. `dcadd` refuses such a field, naming it, and writes nothing. A
`key=value` field is quoted instead, since the format allows that:
`label=Inlet temp` is written `label="Inlet temp"`. The format has no
escape, so the quote used is the one the value does not contain, and a
value with a separator and both quote characters in it is refused.

**What it writes.** The lines, at the end of `FILE`, with a newline added
first if the file's last line has none, and then, on standard error,
`dcadd: appended 3 lines to results.tsv`. Every sample is kept: the viewer
reduces repeated samples of one test and target with the aggregation picked
on the metric's card, so there is never a reason to overwrite or
de-duplicate on the way in. The exit status is 0 when the lines are
written; 1 when a field is refused, a sample has fewer than its three
fields, or `--csv` lacks a column or a flag it needs; 2 for any other
mistake on the command line, a run with nothing to append among them.

```sh
dcadd results.tsv temp_c DH1/A/R01/u05 61.2 run=nightly        # one sample
my_test | dcadd results.tsv --stdin temp_c                     # "target value" a line
dcadd results.tsv --merge run1.tsv run2.tsv                    # other results files
dcadd results.tsv --csv fio.csv --test iops --target host --value write_iops
dcadd results.tsv --meta temp_c unit=C higher=bad min=15 max=95 'label=Inlet temp'
```

With `-n`, the first and last of those print what they would append:

```text
temp_c   DH1/A/R01/u05   61.2   run=nightly
!test    temp_c   unit=C   higher=bad   min=15   max=95   label="Inlet temp"
```

## `dcimport`: netmesh reports as samples

`dcimport`{.ix} turns the reports netmesh writes into samples the viewer
paints. `dcadd --csv` imports any CSV with a target column and a value
column; netmesh's reports are not that shape, since what they measure is a
pair of hosts and a row holds several metrics.
[`dcimport` — netmesh output, directly](#dcimport--netmesh-output-directly)
says what it is for. matrix_orchestrator and iperf_orchestrator are not
imported here: `mx export` and `iperf-orchestrator export-overlay` write the
results format themselves.

```text
dcimport RESULTS.TSV --tidy PATH [--whole-run] [--reduce] [--prefix PREFIX]
         [--no-meta] [--dry-run] [--quiet]
```

`RESULTS.TSV` is the results file to append to, made if it is not there, or
`-` for standard output. Unlike `dcadd`, it writes no comment line at the top
of a new file.

| Flag | What it does |
|---|---|
| `--tidy PATH`[]{.ix t="`dcimport`!`--tidy`"} | netmesh's `reports/` directory, every `.csv` in it read in name order, or one report. Required. A file whose header lacks netmesh's `jitter_us` and `path_mtu` columns stops it, naming the file, and nothing is written |
| `--whole-run`[]{.ix t="`dcimport`!`--whole-run`"} | imports every row. Without it, only the rows written while every agent was running are imported (below) |
| `--reduce`[]{.ix t="`dcimport`!`--reduce`"} | one sample per host per metric, the median of its rows, instead of one sample per measured row. The `peer=` and `probe=` fields go, since a median is of every peer |
| `--prefix PREFIX`[]{.ix t="`dcimport`!`--prefix`"} | text written before every target. Default none |
| `--no-meta`[]{.ix t="`dcimport`!`--no-meta`"} | writes no `!test` lines |
| `--dry-run`[]{.ix t="`dcimport`!`--dry-run`"} | prints what would be appended to standard output, and writes nothing |
| `--quiet`[]{.ix t="`dcimport`!`--quiet`"} | writes no summary on standard error |
| `-h`, `--help`[]{.ix t="`dcimport`!`-h`; `dcimport`!`--help`"} | prints the help and exits |
| `--version`[]{.ix t="`dcimport`!`--version`"} | prints the version, copyright and licence, and exits |

**What it reads.** A report row whose `dir` is `tx` is one probe from its
host to a peer, and gives `rtt_p50` (from the column `rtt_p50_us`),
`rtt_p99` (`rtt_p99_us`), `jitter` (`jitter_us`), `loss` (`loss_pct`) and
`path_mtu` (`path_mtu`), each a sample on the host with `peer=` and
`probe=` fields. A row whose `dir` is `host` gives `agent_cpu`
(`agent_cpu_pct`). Other rows are not read. A blank cell is "not measured"
and is skipped, never read as zero. Each test arrives with its own `!test`
line: its unit, which way is worse, a short name and a label.

**Only while every agent was running.** netmesh starts and stops its agents
host by host, so a run's first and last seconds are not a mesh, and a probe
to a peer not yet up or already gone reads as loss. By default `dcimport`
keeps the rows written strictly between the first row of the last host to
start and the last row of the first host to stop. A host that starts or
stops 15 seconds or more apart from the rest, or three report intervals
where those are longer, came late or died: it is not waited for, and its
loss stays in. What was left out is said on standard error and as the first
line of what is appended, so the file says so too:

```text
# dcimport measured while every agent was running; left out: the first 5s, while the agents started and the last 5s, while they stopped
```

**What it writes**, after the rows: a summary on standard error, such as
`dcimport: wrote 18 line(s) from netmesh reports -- 12 sample(s), 6
test(s): agent_cpu jitter loss path_mtu rtt_p50 rtt_p99` (with `--dry-run`,
"would write"). A target that would hold a space or a comma, after
`--prefix`, stops it and nothing is written. The exit status is 0 when
samples are written; 1 when nothing was imported, or a report was not
netmesh's; 2 for a mistake on the command line, `--tidy` left out among
them.

```sh
dcimport results.tsv --tidy reports/                     # every row of the run
dcimport results.tsv --tidy reports/ --reduce            # a median per host
dcimport - --tidy reports/wr01r01u01.csv --no-meta | less
```

The two reports in `tests/fixtures/netmesh-reports/`, reduced:

```sh
dcimport - --tidy tests/fixtures/netmesh-reports/ --reduce
```

```text
!test rtt_p50 unit=us higher=bad short=P50 label="RTT p50"
!test rtt_p99 unit=us higher=bad short=P99 label="RTT p99"
!test jitter unit=us higher=bad short=JIT label=Jitter
!test loss unit=% higher=bad short=LOSS label="Packet loss"
!test path_mtu unit=B higher=good short=MTU label="Path MTU"
!test agent_cpu unit=% higher=bad short=ACPU label="netmesh agent CPU"
rtt_p50     wr01r01u01   224
rtt_p99     wr01r01u01   384
jitter      wr01r01u01   59
loss        wr01r01u01   0.99
path_mtu    wr01r01u01   9000
agent_cpu   wr01r01u01   3.25
...
```

## `dcfabric`: a fabric from a neighbour table

`dcfabric`{.ix} reads a neighbour table, the shape LLDP gives: a switch, its
port, the neighbour, and the neighbour's port, one row per cabled port. From
it, `layout` writes a floor plan of the fabric, `links` adds the cables to a
floor plan you already have, and `counters` writes the switches' per-port
rates as [switch counters](#switch-counters-measured-on-the-cable) on those
cables. [`dcfabric` — switches and cables from a neighbour table](#dcfabric--switches-and-cables-from-a-neighbour-table)
explains the table, the rows it reports and the cables it draws; this
section is its flags.

```text
dcfabric layout   NEIGHBORS.TSV [--net NET] [-o FILE] [-q] [--gbps GBPS]
                  [--name NAME] [--tier GLOB[,GLOB]] [--server GLOB[,GLOB]]
                  [--per-row N]
dcfabric links    NEIGHBORS.TSV FLOOR.DC [--net NET] [-o FILE] [-q]
                  [--gbps GBPS] [--add-wired]
dcfabric counters NEIGHBORS.TSV RATES.TSV [--net NET] [-o FILE] [-q]
                  [--unit UNIT] [--test TEST] [--label LABEL]
dcfabric --version
```

**The neighbour table** is four columns, split at tabs where a row has them
and at runs of spaces where it has none, with an optional header row and
`#` comments. A column after the fourth is read only when the header names
it as a speed in Gb/s (`gbps`, `speed (Gb/s)`): each cable then carries the
speed its rows give, as `gbps=` on its own `link` rule. A cable both ends
list is one cable, N port pairs between two switches are N parallel cables,
and rows that contradict each other are reported, naming their lines, and
not drawn.

Run with no subcommand, `dcfabric` prints its help on standard error and
exits with status 2.

| Flag | Default | What it does |
|---|---|---|
| `--net NET`[]{.ix t="`dcfabric`!`--net`"} | `data` | the net the cables are on. It is written into selectors and results lines, so it may hold only letters, digits and `. _ : @ -` |
| `-o FILE`, `--output FILE`[]{.ix t="`dcfabric`!`-o`; `dcfabric`!`--output`"} | standard output | writes to `FILE` instead. Nothing is written when the run fails, so a failed `links` run leaves the `.dc` it was given as it was |
| `-q`, `--quiet`[]{.ix t="`dcfabric`!`-q`; `dcfabric`!`--quiet`"} | off | no summary line on standard error. What was not drawn, and why, is still said |
| `-h`, `--help`[]{.ix t="`dcfabric`!`-h`; `dcfabric`!`--help`"} | | prints the help, of `dcfabric` or of the subcommand it follows, and exits |
| `--version`[]{.ix t="`dcfabric`!`--version`"} | | prints the version, copyright and licence, and exits |

**What every subcommand does with a problem.** Anything that keeps the input
from becoming a file (a name the `.dc` grammar would read as something
else, a row with too few columns, a rates file whose columns cannot be told
apart) is reported at once, every one of them with its line, on standard error,
and nothing is written; the exit status is 1. Otherwise the file is
written, the notes follow it on standard error, then the summary line, and
the exit status is 0. A mistake on the command line is status 2.

### `dcfabric layout`

[]{.ix t="`dcfabric`!`layout`"}`dcfabric layout NEIGHBORS.TSV` writes a
`.dc` that holds the fabric and nothing else: every host and every
neighbour in the table is a switch, `node NAME role=switch +switch` (but
for `--server` names), and every connected port pair is a cable.

| Flag | Default | What it does |
|---|---|---|
| `--gbps GBPS`[]{.ix t="`dcfabric`!`--gbps`"} | none | what every cable carries, in Gb/s, from 0.001 to 1000000: `gbps=` on the `net` line, so each cable is coloured by how full it is. A cable the table's speed column gives a speed carries that instead |
| `--name NAME`[]{.ix t="`dcfabric`!`--name`"} | `Fabric from` and the table's file name | the floor plan's name, `name=` on its `dc` line |
| `--tier GLOB[,GLOB]`[]{.ix t="`dcfabric`!`--tier`"} | one row per kind of name | a row of switches, those whose names match a glob (`spine*`, any case); give it once for each row, top row first. A switch goes in the first row it matches, and those no row matches go in one more, `other`, at the bottom. A `--tier` that matches nothing is said |
| `--server GLOB[,GLOB]`[]{.ix t="`dcfabric`!`--server`"} | none | names that are servers, not switches: `role=server` and no `+switch`, so the [cable-load model](#cable-load-where-a-flow-metric-lands) routes no one else's traffic through them. With rows by kind of name, a kind that is all servers goes below every switch. Repeatable |
| `--per-row N`[]{.ix t="`dcfabric`!`--per-row`"} | 32 | switches in one line of a row before it wraps, from 1 to 1000: a row with more is written `cols=N`, one with no more `dir=x` |

Without `--tier`, the rows are one per kind of name: `leaf01` and `leaf12`
are both `leaf*`, the most numerous kind is at the bottom, and a tie goes to
the kind nearer it by cable, so spines sit between the leaves and the
superspines they feed.

What it writes, from `examples/fabric/neighbors.tsv`:

```sh
dcfabric layout examples/fabric/neighbors.tsv --gbps 100 --name "Leaf-spine example"
```

```text
# The fabric in neighbors.tsv, written by dcfabric:
# 6 switches in 2 tiers, 20 cables between 10 pairs of switches.
# Each link line joins one pair; count= is how many cables join them, and
# the comment after it names their ports, first switch's port first.

dc fabric name="Leaf-spine example" cols=1 align=center

  tier spine name="spine* (2)" dir=x
    node spine1 role=switch +switch
    node spine2 role=switch +switch

  tier leaf name="leaf* (4)" dir=x
    node leaf1 role=switch +switch
    ...

net data label="Cables from neighbors.tsv" gbps=100

link data leaf1 leaf2 count=2  # Ethernet53 <-> Ethernet53, Ethernet54 <-> Ethernet54
link data leaf1 spine1 count=2  # Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2
...
```

and on standard error, `dcfabric: 6 switches, 2 tiers and 20 cables from 40
rows`. That file is `examples/fabric/fabric.dc`. One `link` rule per pair of
switches, with `count=` its cables and their ports in the comment after
it, keeps a big fabric quick to load; `dccompact` folds the rules further
and keeps each port pair as a `#~cable` line.

### `dcfabric links`

[]{.ix t="`dcfabric`!`links`"}`dcfabric links NEIGHBORS.TSV FLOOR.DC`
writes `FLOOR.DC` as it is, byte for byte, with the table's cables between
its devices added in one block at the end (a last line with no newline gets
one). Each name in the table is found
the way the viewer finds a results file's target: its full path, a tail of
one that only one element has, or its `name=`, whatever the case. Only a
name that is one device is wired; a name that is several elements or a
container, or a row with an end the `.dc` lacks, is said and not drawn.
The guide's [`dcfabric` section](#dcfabric--switches-and-cables-from-a-neighbour-table)
says how each case is treated.

| Flag | Default | What it does |
|---|---|---|
| `--gbps GBPS` | none | what each cable added carries, in Gb/s: `gbps=` on the `net` line it adds, or, where it adds none, on each `link` rule. It adds none for a net the `.dc` already has, since a second `net` line would replace the first one's settings. A cable the table's speed column gives a speed carries that instead |
| `--add-wired`[]{.ix t="`dcfabric`!`--add-wired`"} | off | adds the table's cables between two devices the `.dc` already joins on the net, beside the ones it has. By default that pair is left as it is, and said with both counts |

The block starts and ends with marker comments naming the net and the
table, `# ---- dcfabric links: net data, from neighbors.tsv ----` and
`# ---- dcfabric links: end of net data ----`, and each rule in it joins two
devices by path:

```text
link data path=hall/a/a1/leaf1 path=hall/net/n1/spine1 count=2  # Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2
```

A second run on the same net replaces that block, wherever it is in the
file, rather than adding another, so running it again after the table
changes never doubles a cable. Before anything is written, the result is
read back with the viewer's parser and compared with the `.dc` it was
given: the same elements, nets and cables, and exactly the cables added. So
`links` needs Node.js 18 or later; without it, it says so and exits with
status 1. Reading the `.dc` whole before writing makes `-o` with the same
file safe:

```sh
dcfabric links neighbors.tsv floor.dc > wired.dc
dcfabric links neighbors.tsv floor.dc -o floor.dc        # in place
dcfabric links neighbors.tsv floor.dc --net fabric --gbps 400 --add-wired -o floor.dc
```

Run on `examples/fabric-links/`, its summary is `dcfabric: 20 cables between
10 pairs of devices added to floor.dc on net data, from 61 rows; 22 of 25
names in neighbors.tsv are devices there`, after notes on the 5 rows whose
far end is not in `floor.dc` and the 16 pairs it already joins.

### `dcfabric counters`

[]{.ix t="`dcfabric`!`counters`"}`dcfabric counters NEIGHBORS.TSV
RATES.TSV` reads a table of per-port rates (a timestamp, the switch, the
port, what the port sent and what it received) and writes one sample per
switch, neighbour, time and direction, every port facing that neighbour
added together first. With a header, the columns are found by their
headings in any order; without one they are `timestamp host port uplink
downlink`, or the same with no timestamp. `NEIGHBORS.TSV` is the table the
layout was written from, so the samples land on its switches and their
cables.

| Flag | Default | What it does |
|---|---|---|
| `--unit UNIT`[]{.ix t="`dcfabric`!`--unit`"} | the headings', else `Gb/s` | the rates' unit, as the viewer reads one: `Gb/s`, `Mb/s`, `bps`, `MB/s`. Without it, a unit in the headings (`uplink (Gb/s)`, `tx_mbps`) is used, and with none there the rates are read as Gb/s and a note says so |
| `--test TEST`[]{.ix t="`dcfabric`!`--test`"} | `port_rate` | the metric's name, the test of every sample. It is a name a selector can carry, as `--net` is |
| `--label LABEL`[]{.ix t="`dcfabric`!`--label`"} | `Switch port counters` | the metric's label on its `!test` line |

What it writes, from `examples/fabric/`:

```sh
dcfabric counters examples/fabric/neighbors.tsv examples/fabric/rates.tsv
```

```text
# Switch counters from rates.tsv, on the cables of neighbors.tsv, written by dcfabric.
# Each line adds up one switch's ports facing one neighbour, at one time:
# link= is the neighbour, and dir=in what those ports received.
!test port_rate unit=Gb/s label="Switch port counters" short=PORT
port_rate   leaf1   4    link=leaf2    net=data           ts=2026-11-10T12:00:00
port_rate   leaf1   2    link=leaf2    net=data   dir=in  ts=2026-11-10T12:00:00
port_rate   leaf1   40   link=spine1   net=data           ts=2026-11-10T12:00:00
...
```

and `dcfabric: 120 samples (60 sent, 60 received) at 3 times, from 120 rate
rows`. A blank rate, text that is not a number and a negative rate (a
counter that wrapped) are "not measured", never zero, and a time at which
only some of the ports towards a neighbour were measured writes no sum for
them rather than a short one. A port the neighbour table does not have is
counted and named, not drawn. Load the counters beside the layout and tick
**draw on the cables** on the metric's card.

## `dcprobe`: how every host is doing

`dcprobe`{.ix} reaches every host over ssh and writes how each is doing as
samples the viewer paints. One shell script goes to each host on ssh's
standard input; nothing is installed there and nothing is left behind.
[`dcprobe` — how every host is doing](#dcprobe--how-every-host-is-doing)
lists what it measures, and the viewer's **Host status** pane writes the
host list and the commands for the layout's hosts.

```text
dcprobe scan      [--servers FILE] [-o FILE] [FLEET FLAGS] [PROBE FLAGS] [--append]
dcprobe watch     [--servers FILE] [-o FILE] [FLEET FLAGS] [PROBE FLAGS]
                  [--every SECS] [--passes PASSES] [--history FILE]
dcprobe preflight [--servers FILE] [-o FILE] [FLEET FLAGS] [--append]
                  [--bind BIND] [--tools TOOLS] [--ports PORTS]
dcprobe diff      OLD NEW [-o FILE] [--no-meta]
dcprobe --version
```

Run with no subcommand, `dcprobe` prints its help and exits with status 2.

| Flag | What it does |
|---|---|
| `-h`, `--help`[]{.ix t="`dcprobe`!`-h`; `dcprobe`!`--help`"} | prints the help, of `dcprobe` or of the subcommand it follows, and exits |
| `--version`[]{.ix t="`dcprobe`!`--version`"} | prints the version, copyright and licence, and exits |

**The host list** []{.ix t="`hosts.txt`"} is the grammar mx and netmesh
read, `name[=addr]` a line, with what the host should be beside it:

```text
# layout: floor.dc
r1h1=10.1.1.11 gbps=25
r1h2=10.1.1.12 gbps=25 mtu=9000 nic=eth1
```

A host with no `=addr` is reached at its name, and an address written
`addr:port`, with one colon, loses the `:port`. `gbps=` is the speed its
NICs should run at, from the layout. `mtu=` and `nic=` are the MTU it should
have and which of its NICs to judge, and stand over the `--mtu` and `--nic`
flags for that host. A `# layout:` line names the layout for `--model`. A
name with a space, a comma or a quote in it, a host listed twice, or a word
after the name that is not `key=value` stops `dcprobe` with the line's
number, as does a list with no hosts, with status 2. Every sample is on the host's name, so a list written from the
layout, as Host status writes it, lands every sample on its element.

**ssh** is run as `ssh -o BatchMode=yes -o ConnectTimeout=10 -o
StrictHostKeyChecking=accept-new HOST COMMAND`, so it never stops to ask
for a password: the hosts must take a key. A host that does not answer, for
whatever reason, is a sample too (`probe_reach FAIL`, with ssh's last words
as `probe_why`), never a gap, since a host missing from the colours looks
like a host that is fine.

**The fleet flags**, taken by `scan`, `watch` and `preflight` (and the two
that `diff` takes as well):

| Flag | Default | What it does |
|---|---|---|
| `--servers FILE`[]{.ix t="`dcprobe`!`--servers`"} | `hosts.txt` | the host list |
| `--model FILE`[]{.ix t="`dcprobe`!`--model`"} | none | the layout the hosts are in, written whole into the results as the `#~run` and `#~model` lines a run file carries, so loading the results brings its floor plan back ([the run carries its layout](#the-run-carries-its-layout)) |
| `-o FILE`, `--output FILE`[]{.ix t="`dcprobe`!`-o`; `dcprobe`!`--output`"} | `host_status.tsv`; `preflight.tsv` for preflight | the results file, or `-` for standard output. Unless `--append` is given, it is written whole, to a file beside it that is then renamed over it, so a viewer reloading it never reads half a pass. For `diff`, a results file written as well as what it prints |
| `--user USER`[]{.ix t="`dcprobe`!`--user`"} | `DCPROBE_USER`, else ssh's own | the login on each host: ssh is given `USER@addr` |
| `--ssh CMD`[]{.ix t="`dcprobe`!`--ssh`"} | `DCPROBE_SSH`, else `ssh` | the ssh command, split into words as a shell would split it: `--ssh "ssh -i $HOME/.ssh/fleet -p 2222"` |
| `--jobs JOBS`[]{.ix t="`dcprobe`!`--jobs`"} | 256 | hosts probed at once: never more than there are hosts, and fewer, said on standard error, where the open-file limit cannot be raised to fit |
| `--timeout TIMEOUT`[]{.ix t="`dcprobe`!`--timeout`"} | 20 | seconds a host has to answer (`scan` and `watch` add the `--sample` time). One that does not is `probe_reach FAIL`, and `probe_why` says it gave no answer in that time |
| `--no-meta`[]{.ix t="`dcprobe`!`--no-meta`"} | off | writes no `!test` lines |
| `--quiet`[]{.ix t="`dcprobe`!`--quiet`"} | off | writes no summary on standard error |

`--quiet` has no short form here, as in `dcimport`; `dcviz`, `dcfabric`,
`dccompact` and `dcplan` take `-q` as well.

**The probe flags**, taken by `scan` and `watch`:

| Flag | Default | What it does |
|---|---|---|
| `--sample SECS`[]{.ix t="`dcprobe`!`--sample`"} | 1 | the time between the two readings that rates, drops and CPU are measured over |
| `--top TOP`[]{.ix t="`dcprobe`!`--top`"} | 5 | how many processes `host_top` lists, the busiest by `ps`'s CPU |
| `--dmesg-since SECS`[]{.ix t="`dcprobe`!`--dmesg-since`"} | 3600 | how far back kernel errors are counted. `watch` counts this far back on its first pass and since the pass before on every later one |
| `--why-slow`[]{.ix t="`dcprobe`!`--why-slow`"} | off | also runs binnacle's why-slow on each host that answered, piped over ssh to the host's `python3`, and keeps its verdict and its first serious finding (`whyslow_verdict`, `whyslow_top`) |
| `--why-slow-file PATH`[]{.ix t="`dcprobe`!`--why-slow-file`"} | none | the `why_slow.py` to pipe, where binnacle is not installed on this machine. `--why-slow` with neither stops with a message saying how to get it |
| `--nic PATTERN`[]{.ix t="`dcprobe`!`--nic`"} | none | judges only the NICs whose name or IPv4 address holds `PATTERN`: pass it the run's `--bind`. A host line's `nic=` is used over it. Without either, a NIC that is down is listed and not held against its host, unless none is up |
| `--mtu MTU`[]{.ix t="`dcprobe`!`--mtu`"} | none | the MTU every judged NIC should have; one at another is a WARN in `nic_check`. A host line's `mtu=` is used over it |

### `dcprobe scan`

[]{.ix t="`dcprobe`!`scan`"}`dcprobe scan` makes one pass over every
host: load, CPU, memory, swap, the fullest disk, the kernel's receive
backlog, every physical NIC (link, speed, MTU, what it moved, dropped and
errored), kernel errors, the busiest processes, and what the host is.

| Flag | Default | What it does |
|---|---|---|
| `--append`[]{.ix t="`dcprobe`!`--append`"} | off | adds the pass to the end of the file rather than replacing it (`preflight` takes it too) |

The file opens with a comment, the `!test` lines and the samples, each
stamped with the pass's time as `at=`:

```text
# dcprobe 2026-12-11T19:31:26Z: 1 hosts, 0 did not answer
!test   probe_reach   short=REACH label="Answered the probe"
...
probe_reach          r1h1   PASS        at=2026-12-11T19:31:26Z
host_load1           r1h1   0.92        at=2026-12-11T19:31:26Z
host_load_per_core   r1h1   0.23        at=2026-12-11T19:31:26Z
host_cpu_pct         r1h1   31.188119   at=2026-12-11T19:31:26Z
host_mem_pct         r1h1   5.453057    at=2026-12-11T19:31:26Z
inv_mem_gb           r1h1   16          at=2026-12-11T19:31:26Z
...
```

and on standard error, `dcprobe: 1 hosts, 1 answered -> host_status.tsv`,
then a line for each host that did not answer and each whose NIC or
why-slow verdict is not PASS. The exit status is 1 when any host did not
answer, and 0 when every one did.

### `dcprobe watch`

[]{.ix t="`dcprobe`!`watch`"}`dcprobe watch` makes a pass every `--every`
seconds and rewrites its file after each, so the file always says how
things are now: a verdict that failed an hour ago does not stay red, and
the viewer's Live reload follows it ([Live dashboards](#live-reload-on-a-timer)).
Each pass is said on standard error unless `--quiet` says not to. It stops
after `--passes` passes, or at Ctrl+C, with status 0.

| Flag | Default | What it does |
|---|---|---|
| `--every SECS`[]{.ix t="`dcprobe`!`--every`"} | 30 | seconds from the start of one pass to the start of the next; a pass that takes longer starts the next at once |
| `--passes PASSES`[]{.ix t="`dcprobe`!`--passes`"} | until Ctrl+C | stops after this many passes |
| `--history FILE`[]{.ix t="`dcprobe`!`--history`"} | none | every pass appended here too, while the `-o` file holds only the latest |

### `dcprobe preflight`

[]{.ix t="`dcprobe`!`preflight`"}`dcprobe preflight` asks whether every
host can run the load, before it runs. On every host it checks that ssh
answers, that `python3` is there (mx and netmesh copy their agents over),
that the open-file limit is at least 4,096 (a WARN below it), and that the
clock is within 100 ms of this machine's (a WARN past it, a FAIL past a
second), beyond what the ssh round trip leaves uncertain. Each host's
verdict is `preflight`, with what would stop a run in `pre_why`.

| Flag | Default | What it does |
|---|---|---|
| `--bind BIND`[]{.ix t="`dcprobe`!`--bind`"} | none | the `--bind` the run will use: some line of `ip -o -4 addr show` on the host, an interface and its IPv4 address, must hold it, or the host FAILs. A host with no `ip` command is a WARN |
| `--tools TOOLS`[]{.ix t="`dcprobe`!`--tools`"} | none | commands the run needs on every host, comma-separated: `mx`, `iperf`, `iperf-orchestrator`, `netmesh` or any other. Each one missing is a FAIL; the versions found are `pre_tools` |
| `--ports PORTS`[]{.ix t="`dcprobe`!`--ports`"} | none | the UDP ports the run listens on, comma-separated; one already in use on a host is a FAIL |

It lists each host and its verdict on standard error, then how many are
ready: a host with a WARN is ready, one with a FAIL or no answer is not.
The exit status is 1 when any host is not ready, and 0 when all are.

```sh
dcprobe preflight --servers hosts.txt -o preflight.tsv --tools mx,netmesh --ports 5300,5310 --bind data
```

### `dcprobe diff`

[]{.ix t="`dcprobe`!`diff`"}`dcprobe diff OLD NEW` compares two results
files `dcprobe` wrote and prints, host by host, what changed in what the
host is: kernel, OS, CPU, cores, memory, NIC driver and firmware, and each
NIC's speed, MTU and link, and whether it answered. Where a file holds
several passes, the last reading of each wins. It takes `-o FILE`, to write
`probe_changed` (how many things changed) and `probe_changed_what` per host
as results as well, and `--no-meta`. The exit status is 1 when any host
changed, and 0 when none did.

```sh
dcprobe diff before.tsv after.tsv -o changes.tsv
```

```text
r1h1
  kernel: 6.8.0-45-generic -> 6.8.0-49-generic
r1h2
  nic_mtu eth1: 9000 -> 1500
```

For two files alike it prints `no host changed what it is between the two
scans`.

**For every subcommand**, a host list that cannot be read, a `--model` or
`--why-slow-file` that is not there, and a mistake on the command line stop
`dcprobe` with status 2 before any host is asked anything.

## `dccompact`: the same floor plan, written shorter

`dccompact`{.ix} writes a layout shorter, the way a person would have
written it, and checks that it draws the same. Neighbouring lines that
differ only in their ids become one line with a [range](#ranges); names that
only repeat the ids around them become [placeholders](#placeholders); link
lines that each join one pair become a few rules; and a value that keeps
lines apart, if the viewer does not read it, moves to
[the details part](#the-details-part). Everything it writes is read back
with the viewer's own parser and compared with what it read, and anything
that does not come back the same is left as it was written.
[Writing a layout shorter](#dccompact--the-same-floor-plan-written-shorter)
says what it merges, what it never moves and why. The layout editor's
**Compact** button does the same with nothing installed.

```text
dccompact [-o FILE] [--drop-comments] [--no-links] [--no-placeholders]
          [--no-details] [-q] [FILE]
```

`FILE` is the `.dc` to read; `-`, or none, reads standard input. It takes
one file at a time.

| Flag | What it does |
|---|---|
| `-o FILE`, `--output FILE`[]{.ix t="`dccompact`!`-o`; `dccompact`!`--output`"} | writes the shorter layout to `FILE`, not standard output. `-oFILE` and `--output=FILE` work too |
| `--drop-comments`[]{.ix t="`dccompact`!`--drop-comments`"} | leaves out a merged line's own comment, rather than keeping it above the merged line with the id it was on; with `--no-details`, a folded link line's too |
| `--no-links`[]{.ix t="`dccompact`!`--no-links`"} | leaves `link` lines as they are |
| `--no-placeholders`[]{.ix t="`dccompact`!`--no-placeholders`"} | ranges only: never writes `{id}`, `{rack}` and the like, so lines whose names differ stay apart |
| `--no-details`[]{.ix t="`dccompact`!`--no-details`"} | moves nothing to the details part: every value stays on its own line, and a folded link line's comment stays above the rules, as a comment |
| `-q`, `--quiet`[]{.ix t="`dccompact`!`-q`; `dccompact`!`--quiet`"} | writes no report on standard error |
| `-h`, `--help`[]{.ix t="`dccompact`!`-h`; `dccompact`!`--help`"} | prints the help and exits |
| `-V`, `--version`[]{.ix t="`dccompact`!`-V`; `dccompact`!`--version`"} | prints the version, copyright and licence, and exits. Installed, it answers this without Node |

**The report**, on standard error, gives the lines before and after, says
the elements and cables are the same, and then, a line each, what it merged,
what it moved and what it left as written and why. The exit status is 0 when
the layout is written, shorter or not; 1 when the file cannot be read, is
not text, or holds no elements, or the output cannot be written; 2 for a
mistake on the command line. Compacting a compacted file changes nothing.

A rack of four servers whose names repeat the room, the rack and their own
ids:

```dc
dc DC1
  room wr01
    rack r01 u=4
      node u01 name=wr01r01u01
      node u02 name=wr01r01u02
      node u03 name=wr01r01u03
      node u04 name=wr01r01u04
```

Saved as `named.dc`, `dccompact named.dc` writes

```dc
dc DC1
  room wr01
    rack r01 u=4
      node u[01..04] name={room}{rack}{id}
```

and reports

```text
dccompact: named.dc: 7 lines → 4 lines; the same 7 elements and 0 cables, checked
  4 lines merged into 1 range, 1 of them with placeholders
```

With `--no-placeholders` the file comes back as it was, and the report
says, for each line but the last, `left as written -- the next node line differs from it
in name= (wr01r01u01, wr01r01u02), which results files find elements by`.

On the fabric `dcfabric layout` wrote above:

```sh
dccompact examples/fabric/fabric.dc -o fabric-short.dc
```

```text
dccompact: examples/fabric/fabric.dc: 29 lines → 39 lines, 20 of them details; the same 9 elements and 20 cables, checked
  6 lines merged into 2 ranges
  10 link lines folded into 2 rules
  10 comments on folded link lines kept as 20 #~cable lines, one for each cable
  line 8: left as written -- the next tier line differs from it in name= (spine* (2), leaf* (4)), which results files find elements by
```

The ten `link` lines are two rules, `link data kind=node,id=leaf*
mode=pair count=2` and `link data kind=node,id=leaf* kind=node,id=spine*
count=2`, and each cable's ports are a `#~cable` line at the end. With
`--no-details` the same file is 27 lines, the ports kept as comments above
the rules; with `--no-details --drop-comments` it is 17, without them.

## `dcplan`: the floor plan as a drawing

`dcplan`{.ix} draws a layout's tile rooms, seen from above at their real
size: a DXF for a CAD program, or PDF or SVG drawing sheets to print to
scale. It is the viewer's **Export plan** from the command line, made by
the same module, `js/floorplan.js`, so given the same date the two write the
same file. [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)
says what is drawn, and [`dcplan` — the floor plan as a drawing](#dcplan--the-floor-plan-as-a-drawing)
introduces the command.

```text
dcplan [-o FILE] [-f dxf|pdf|svg] [--room ROOM] [--paper SIZE] [--scale N]
       [--date DATE] [-q] [FILE]
```

`FILE` is the `.dc` to read; `-`, or none, reads standard input. It takes
one file at a time. It draws the file and nothing else: no results, no
filter, nothing closed, so the same file gives the same drawing, but for the
date.

| Flag | What it does |
|---|---|
| `-o FILE`, `--output FILE`[]{.ix t="`dcplan`!`-o`; `dcplan`!`--output`"} | writes the drawing to `FILE`, not standard output. A name ending `.dxf`, `.pdf` or `.svg` says which to write. SVG sheets, when there are several, go to `FILE-1.svg`, `FILE-2.svg` ... |
| `-f FORMAT`, `--format FORMAT`[]{.ix t="`dcplan`!`-f`; `dcplan`!`--format`"} | `dxf`, `pdf` or `svg`, in any case, over what the name's ending says. Writing to standard output, it is the only way to say |
| `--room ROOM`[]{.ix t="`dcplan`!`--room`"} | draws only this tile room, by its id, name or path, an exact match first and then one in any case. Without it, every tile room, on as many sheets as it takes |
| `--paper SIZE`[]{.ix t="`dcplan`!`--paper`"} | `A3` (the default), `A2`, `A1` or `A0`, in any case, landscape |
| `--scale N`[]{.ix t="`dcplan`!`--scale`"} | draws every room at 1:N, written `100` or `1:100`, N from 1 to 1000000. Without it, each room is drawn at the largest of 1:50, 1:100, 1:200, 1:500 ... at which it fits the sheet |
| `--date DATE`[]{.ix t="`dcplan`!`--date`"} | the date in the title block, over the file's `drawing_date=`. Without it, that, or today's date as `YYYY-MM-DD`. With it, the same file always gives the same bytes |
| `-q`, `--quiet`[]{.ix t="`dcplan`!`-q`; `dcplan`!`--quiet`"} | writes no report on standard error |
| `-h`, `--help`[]{.ix t="`dcplan`!`-h`; `dcplan`!`--help`"} | prints the help and exits |
| `-V`, `--version`[]{.ix t="`dcplan`!`-V`; `dcplan`!`--version`"} | prints the version, copyright and licence, and exits. Installed, it answers this without Node |

A flag's value may follow it or be joined to it: `--paper A1`,
`--paper=A1`, `-fsvg`.

**Sheets.** Rooms share a sheet where they fit on it at the same scale and
their title blocks agree; otherwise each takes a sheet of its own. A DXF
holds every sheet, side by side; a PDF holds every sheet, a page each; an
SVG holds one. So `-o hall.svg` writes `hall-1.svg`, `hall-2.svg` ... when
there are several, and several SVG sheets to standard output, which can
hold only one, is a mistake unless `--room` makes it one sheet. The title
block's fields (`company=`, `project=`, `drawing_title=`, `drawing_no=`,
`drawing_rev=`, `drawing_date=`, `drawn_by=`, `checked_by=`,
`approved_by=`) come from the file: the `dc` line, or a line above the room.

**The report**, on standard error, names the room or rooms, the scale and
the paper, and where the drawing went, or for several sheets each sheet's
rooms and scale, and then the notes: the size of the tiles, and what was not
drawn for want of a tile. The exit status is 0 when the drawing is written;
1 when the file cannot be read, has no tile room with anything on its floor
or none `--room` names (it says which there are), or the drawing cannot be
written; 2 for a
mistake on the command line: no format given or one it does not write, a
paper or scale it does not take, or SVG sheets to standard output.

```sh
dcplan hall.dc -o hall.dxf                       # the format from the name
dcplan hall.dc -o hall.pdf                       # every sheet, a page each
dcplan hall.dc -o hall.svg --paper A1            # a bigger sheet, a larger scale
dcplan hall.dc -o hall.dxf --scale 1:100 --date 2026-12-01
dcplan -f svg --room HC42 < hall.dc > hc42.svg
```

The small hall in `examples/tiles.dc`:

```sh
dcplan examples/tiles.dc -o tiles.pdf
```

```text
dcplan: examples/tiles.dc: room HC42 at 1:50 on A3, PDF written to tiles.pdf
  Hall HC (HC42): tiles 600 mm square.
  Cable trays: dashed overhead, solid under the floor; each named with its width and its run round the walls, L.
```

The colocation floor in the gallery has two tile rooms, the hall and its
meet-me room, which do not share a scale, so as SVG it is two files:

```sh
dcplan examples/gallery/colocation/floor.dc -o floor.svg
```

```text
dcplan: examples/gallery/colocation/floor.dc: rooms H1, MMR on 2 sheets of A3, SVG written to floor-1.svg, floor-2.svg
  sheet 1: H1 at 1:100
  sheet 2: MMR at 1:50
  Hall 1 (H1): tiles 600 mm square.
  Meet-me room (MMR): tiles 600 mm square.
  Cable trays: dashed overhead, solid under the floor; each named with its width and its run round the walls, L.
```

The same with `-f svg` and no `-o` stops with status 2, saying the file
draws on two sheets and to give `-o FILE.svg`; with `--room MMR` it writes
the one sheet to standard output. A layout with no `layout=tiles` room, such
as `examples/small.dc`, stops with status 1: `this layout has no
layout=tiles room, and only a tile room has a place on the floor to draw`.
