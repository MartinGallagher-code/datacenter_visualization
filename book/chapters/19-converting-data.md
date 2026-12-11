# Converting data to overlays {#converting-data-to-overlays}

Data arrives in many shapes: a CSV from a monitoring export, a table pasted
out of a report, the output of a test tool. This chapter is about turning it
into a results file the viewer paints over a floor plan — by hand, with a
short script, or with the two bundled tools, `dcadd` and `dcimport`. The
format itself is set out in [Results files](#the-results-file-tsv), and every
key and warning in [Results formats](#results-formats).

Most of what goes wrong is decided in the first few minutes: the wrong target
string, the wrong test name, a label left unquoted. A file made that way
loads without a complaint and paints nothing, or paints the wrong thing.
Read the chapter through before writing the first line.

## First, is there anything to convert?

Three kinds of data need no conversion at all.

- **A wide table.** Data that is already a timestamp, a host and a column
  per measurement is read as it stands — see
  [A table you already have](#a-table-you-already-have) — and the viewer
  can [build a floor plan](#building-a-floor-plan-from-the-data) out of
  its hostnames when there is no `.dc` file. Converting such a table into
  the format below buys nothing but a `!test` line's worth of display
  metadata, and a table can carry `!test` lines of its own.
- **A tool that writes the format.** matrix_orchestrator
  ([`mx export`](#mx-export--matrix_orchestrator-writes-this-format-itself)),
  iperf_orchestrator
  ([`export-overlay`](#export-overlay--iperf_orchestrator-writes-this-format-itself))
  and binnacle
  ([`reckon`](#reckon--binnacle-grades-a-run-against-the-hardware)) each
  write results files themselves, and so does
  [`dcprobe`](#dcprobe--how-every-host-is-doing).
- **netmesh.** [`dcimport`](#dcimport--netmesh-output-directly) reads its
  reports directly.

Convert when the data is none of these: a per-run report, a nested export,
a tool's output in a shape of its own.

## What you are producing {ix="results file!writing one"}

**One text file.** Every line is one measurement:

```text
<test>   <target>   <value>   [key=value ...]
```

Fields are separated by a **tab**, a **comma** or a **run of spaces**; the
reader takes all three, so a `.tsv` and a `.csv` both work. Use tabs when
you write one (the examples in this book are aligned with spaces, which read
the same). A run of separators counts as one, so an empty CSV cell makes no
empty field: the fields after it move up one place. A line whose first
character, after any leading spaces, is `#` is a comment. Blank lines are
ignored.

A minimal, complete, valid file:

```tsv
temp_c   DH1/A/R01/u01   26.1
temp_c   DH1/A/R01/u02   31.4
temp_c   DH1/A/R01/u03   29.8
```

That is enough to paint. The rest of this chapter is about making it paint
well.

### One file is one group of overlays {ix="results file!one file, one group"}

The viewer keys its overlays by **file and test name**, so a file is a unit:
everything in it appears together under that file's name in the Overlays
panel, and two files never combine. Two files that each carry `temp_c` are
two overlays, with two sets of samples and two cards.

- **What is to be compared goes in separate files.** Monday's run and
  Tuesday's, or before and after a change, are two files. Put them in one
  and you get one overlay whose aggregation quietly mixes both.
- **What is to accumulate goes in one file.** A metric measured hourly all
  week is one file with every sample in it. The format is append-only, so
  `cat run*.tsv > week.tsv` is a valid way to make one, and the viewer
  aggregates the repeats ([below](#repeated-samples-are-expected)).

The one exception is the wide table, whose files in one folder are one
dashboard; nothing in this chapter writes one.

## The test name: one metric, one name {ix="test name"}

The first field names the metric. It is an identifier, not a sentence: in
lower case, with no spaces, of letters, digits and `_`. It is also what the filter
box matches, so people will type it: `temp_c>70`, `has:iperf_gbps`. Test
names are case-sensitive: `Temp_C` and `temp_c` are two metrics.

- **Put the unit in the name** when the number means nothing without it:
  `temp_c`, `rtt_us`, `iperf_gbps`, `fio_kiops`.
- **Keep a prefix per source** when a file carries a family of metrics:
  `mx_pps`, `mx_line_util`, `mx_state`.
- **One metric per name.** If a source column holds latency for TCP and for
  UDP, that is `rtt_tcp_us` and `rtt_udp_us`, not one name and a tag.

## The target: get it right first {ix="targets!resolving; ambiguous targets; unmatched targets"}

The second field names the element on the floor plan. The viewer resolves it
case-insensitively, trying these in order:

1. **The exact full path**, from the `dc` line down: `IAD1/DH1/A/R01/u01`.
2. **A unique suffix of a path**: `DH1/A/R01/u01`, or `R01/u01`, as long as
   exactly one element's path ends that way.
3. **An element's name**: its `name=` where it has one, its id where it has
   not. The first element with that name takes the reading.
4. **A suffix that is not unique**: the first element whose path ends that
   way takes the reading.

Steps 3 and 4 are where wrong answers come from. `u01` is in every rack;
the reading goes to whichever `u01` the layout built first, and the other
racks get nothing. The overlay's card says so — *N ambiguous targets*, and
hovering it names each target, how many elements it matches and which one
it went to — but the fix belongs in the file. **Write the longest path you
can construct**, and a suffix that is unique at the least.

Flat hostname layouts are the easy case. Where the layout names its servers
`wr12r06u15`, by id or by `name=`, write exactly that. It is unique, and
step 3 finds it.

### Before you commit to a target format

If you have the `.dc` file, **read it** and check that your targets exist.
Element ids come from the `<kind> <id>` lines, and ranges expand:
`rack R[01..06]` makes `R01` to `R06`, and `node u[01..20]` makes `u01` to
`u20`. Nesting is by indentation, so a path is the chain of ids from the
outermost `dc` line down, joined with `/`. A `name=` gives an element a
second spelling that step 3 finds — `name={room}-{row}-{rack}-{id}` makes
names like `DH1-A-R01-u05`, which are unique where the bare `u05` is not.

If you do **not** have the layout, write down the assumption you made about
its naming, at the top of the file as a `#` comment, rather than guessing in
silence. A file whose targets resolve to nothing loads, and the card says
*N unmatched targets* and, hovered, lists them; the Structure panel also
says how many targets in the data are not on the floor plan. It looks
correct and is useless.

**Short targets repeat.** A floor of forty racks has forty `u01`s and forty
`tor`s. Hostnames are usually unique on their own; slot and role names are
not. Write enough of the path to be unique (`R01/u01`, or the whole
`DH1/A/R01/u01`).

A target names one element. It is not a pattern: `R*/u01` and
`R[01..04]/u01` are read as names, find nothing, and are unmatched. Write a
line per element.

## The value: a number or a word {ix="value!number or word"}

- **A number**: `26.1`, `94`, `0.0031`, `1e6`. Write it bare — no unit
  after it, no thousands separator, no `%`. A comma separates fields, so
  `1,234` is the value `1` followed by a stray `234`, which the load report
  names. Say the unit on the `!test` line instead
  ([below](#metadata-the-test-line)).
- **A word**: `PASS`, `FAIL`, `SILENT`. Anything that does not read as a
  number is a categorical value, coloured from a fixed set of colours rather
  than a ramp. So is a number with its unit stuck to it: `61.2C` and `12%`
  are words.

Do not mix the two under one test name unless you mean to. The viewer
decides whether a metric is numeric by which kind of sample is in the
majority (a tie counts as numeric). The minority still shows, but no
longer sets the colour scale.

**Verdict words.** When a container — a rack, a row — is collapsed, its
reading is the **worst** verdict beneath it, so one bad host stays visible.
These words rank, in any case; where nothing beneath ranks, the most common
word wins:

| Words | Under a collapsed container | Colour |
|---|---|---|
| `FAIL` `ERROR` `ERR` `BAD` `CRIT` | worst | red |
| `NO-DATA` | worst | a colour of its own |
| `WARN` `WARNING` `DEGRADED` | next to worst | amber |
| `PASS` `OK` `GOOD` `UP` `HEALTHY` | not ranked | green |

`FAILED`, `CRITICAL` and `DOWN` are coloured red too, but do not rank: under
a collapsed rack they count as ordinary words. Prefer the words in the table.
`NO-DATA` is worth writing for a host that was asked and never answered: it
is the one reading that must not vanish when you zoom out.
[Results formats](#results-words) has every word with a colour of
its own.

### Missing data {ix="missing data"}

Write nothing, or write `NO-DATA`. **Never write `0` or `-1` for a
measurement that is missing**: they land on the colour ramp as real
readings and drag its range with them. Nor `null`, `N/A` or `-`: those are
words, so each paints in a colour of its own as if it were a verdict, and
counts against the numbers when the viewer decides whether the metric is
numeric at all.

## Repeated samples are expected {ix="aggregation"}

The same test and target may appear any number of times. Every sample is
kept, and the viewer reduces them when it draws, by an aggregation chosen on
the metric's card: `mean` (the default), `median`, `min`, `max`, `sum`,
`count`, `last`, `first`, `harmonic`, `geomean`, `p95`, `p05`, `stdev`,
`range`.

So **do not pre-aggregate**. If the source has sixty samples per host, write
sixty lines. Collapsing them to one mean throws away the chance to ask for
the p95, and the file is not much larger for it: a 100 MB file loads in
about twelve seconds, and a few megabytes in under one.

Give the metric its natural default with `agg=` on its `!test` line —
`median` for a noisy latency, `max` for a temperature whose peak is what
matters.

## Metadata: the `!test` line {ix="`!test` line!writing one"}

A line that starts with `!test` says how one metric is displayed. It may
appear anywhere in the file, but by custom goes at the top:

```tsv
!test  temp_c  unit=C  higher=bad  min=24  max=72  short=TMP  label="Inlet temp"
```

| Key | What it does | Guidance |
|---|---|---|
| `unit` | printed after a value in the legend, the tooltip and the inspector | `C`, `Gb/s`, `us`, `%`. No leading space: the viewer adds none. |
| `label` | the metric's name on its card | Readable words. **Quote it if it has a space.** |
| `short` | printed on each element of the floor plan, above the value | 3 or 4 characters: it shares the element with the value. |
| `higher` | `bad` or `good` | Picks the green-to-red ramp and its direction. Set it whenever the metric has a good end. |
| `palette` | `viridis` `magma` `plasma` `turbo` `health` `cool` `ember` `gray` `rdbu` | Overrides the ramp `higher` picks. `rdbu` diverges: use it with a range set evenly round a neutral middle. |
| `min`, `max` | fix the colour range | Set both or neither, `min` below `max`. Left out, the range follows the data, which is usually right. |
| `invert` | `yes` or `no` | Turns the ramp round; `higher=good` does that already. `yes`, `y`, `on`, `1` and `true` all mean yes. |
| `agg` | the default aggregation | One of the list [above](#repeated-samples-are-expected). |
| `decimals` | decimal places, a whole number from 0 to 10 | `0` for counts and packet rates. Left out, it is chosen from the range. |
| `slug` | the name the filter box takes | Only when the name derived from the test name is not the one people use. |
| `dir` | `in` or `out`: which way a per-pair metric ran | `in` for what the target received from its peer. See [below](#measurements-of-a-pair-peer). |
| `cable` | `sum` or `mean`: how the flows across one cable make its figure | Left out, the unit decides. See [below](#measurements-of-a-pair-peer). |

Four more keys — `finding`, `duplex`, `bytes` and `reply_bytes` — matter for
the findings list and the cable load, and are in
[Results formats](#results-test-keys). Write the enumerated values in lower
case, as the table gives them.

**The viewer checks every `!test` line**, and the JSON spellings of one
too. A key that is not in the table, and a value outside its list, are both
reported in the load report rather than passed over, so `pallete=turbo` or
`higher=high` shows up instead of quietly doing nothing. The numbers are
checked the same way: `max=` with nothing after it, `max=abc` and
`decimals=99` are each reported and ignored, and `min=80 max=20` is reported
as a scale that runs backwards. `invert=yes` is the way to turn a scale
round on purpose.

**Quoting.** Fields split on spaces, so a value with a space in it has to be
quoted: `label="Inlet temp"`. Written bare, `label=Inlet temp` sets the
label to `Inlet` and leaves `temp` over; the viewer reports the stray word,
but the label is still wrong. Single quotes work too. The format has no
escape, so a value that holds a double quote is written in single quotes,
and the other way round. This is the most common mistake in files written
by hand.

## Measurements of a pair: `peer=` {ix="`peer=`; flows!measured"}

A sample that measured a *pair* of hosts — an iperf throughput, a ping round
trip, an mx flow — names the far end in its own metadata:

```tsv
rtt_us  wr01r01u02  184.2  peer=wr01r03u07  run=nightly-01
```

That is what the viewer's flow drawing reads (each measured pair as a curve),
and the inspector's per-peer breakdown, and the `peer=host` term in the
filter box. Write it whenever the measurement is of a pair. Any other
`key=value` after the value is kept with the sample and changes nothing on
the floor plan; `run=` and `ts=` are useful for your own tracing.

**Which way it ran.** A flow sample is the target sending to its peer. A
reading of what the target *received* from the peer — a downlink, an `rx`
counter — ran the other way. Say so with `dir=in` on its `!test` line:

```tsv
!test  downlink_gbps  unit=Gb/s  dir=in
```

A name with `downlink`, `download`, `rx`, `recv`, `received`, `inbound`,
`ingress` or `incoming` in it is read as `dir=in` already, unless it also
has a word that says sent (`uplink`, `tx`, `sent` …); `dir=out` overrules a
name that misleads. Get it wrong and **load the cables** draws the traffic
the wrong way round, which looks exactly like a measurement.

**As a table.** A per-pair table needs no conversion: a header of
`timestamp  host  peer  metric …` makes the third column the peer of every
row ([A table you already have](#a-table-you-already-have)).

**On the cables.** Any per-pair metric can be loaded onto the cables. Rates,
volumes, counts and numbers with no unit add up on each cable; percentages
and latencies are averaged there. `cable=sum` or `cable=mean` on the
`!test` line says which, where the unit does not
([added up or averaged](#any-metric-on-the-cables-added-up-or-averaged)).

**A flow is not a cable.** A measurement between two servers in one rack
crossed server, ToR and server, and nothing in the data says how the traffic
divided across those hops. Do not describe per-flow numbers as per-link. A
reading that really is per-link — a switch's interface counter — is written
differently, with `link=` naming the neighbour the port faces
([Switch counters](#switch-counters-measured-on-the-cable)).

## JSON, if a program would rather write that

A file whose first line, blank lines and `#` comments aside, starts with
`{` or `[` is read as JSON. Three shapes are accepted.

**NDJSON, one object per line**, is the one to generate: it keeps the
append-only property that makes concatenation work.

```{.json .fragment}
{"!test":"rtt_us","unit":"us","higher":"bad","short":"RTT"}
{"test":"rtt_us","target":"wr12r06u15","value":184.2,"meta":{"peer":"wr12r06u16"}}
```

**A bare array** of those sample objects, and **a document** pairing
metadata with samples:

```json
{"tests": {"rtt_us": {"unit": "us", "higher": "bad"}},
 "samples": [{"test": "rtt_us", "target": "wr12r06u15", "value": 184.2}]}
```

Each sample needs `test`, `target` and `value`. The value may be a number
or a string, and a string that reads as a number is treated as one. `meta`
is an object of plain values. A value of `true` or `false` is refused: write
`"PASS"` or `"FAIL"`. A `#` comment line is fine between NDJSON lines, but
not above a document, which must be JSON and nothing else. More in
[JSON results](#json-results).

## Doing it: by hand, with `dcadd`, or with a script

### By hand

A few dozen lines are quickest typed. Write them in a text editor, check
them against the list at the end of this chapter, and load the file. To add
more later, append: `cat run48.tsv >> results.tsv`.

### With `dcadd` {ix="`dcadd`!converting with"}

`dcadd` appends to a results file and checks what it writes
([`dcadd`](#dcadd--appending-made-even-easier)). `tools/dcadd` runs it from
a clone; `pip install` puts it on `PATH`. It creates the file if it is
missing, with a comment line naming the columns.

```sh
dcadd results.tsv temp_c DH1/A/R01/u05 61.2 run=nightly        # one sample
my_probe | dcadd results.tsv --stdin temp_c                      # "target value" per line
dcadd results.tsv --csv fio.csv --test iops --target host --value write_iops
dcadd results.tsv --csv all.csv --test-col metric --target host --value reading
dcadd results.tsv --meta temp_c unit=C higher=bad 'label=Inlet temp'
dcadd results.tsv --merge run1.tsv run2.tsv                      # other files' lines
```

What it does for you:

- **It refuses a test name, target or value with a space or a comma in
  it**, since either would split the field when the file is read back.
- **It quotes a metadata value that needs quoting**, so
  `'label=Inlet temp'` is written `label="Inlet temp"`. A value holding a
  separator and both kinds of quote is refused, as the format cannot hold it.
- **`--csv` skips a row whose value cell is empty**, which is the right
  answer for missing data. It reads a file ending `.tsv` or `.tab` as
  tab-separated, and anything else as comma-separated, with a header row
  naming the columns. `--test` gives every row one test name; `--test-col`
  takes it from a column. `--prefix` puts a string in front of every target,
  to turn hostnames into paths (`--prefix DH1/A/`).
- **`--stdin`** reads `target value [key=value …]` lines, drops anything
  after a `#`, and reports the lines that are not in that form instead of
  losing them in silence.
- **`--merge`** appends every line of other results files except their
  comments, `!test` lines included.
- **`-n`** (`--dry-run`) prints the lines instead of writing them.

What it does not do: change a value. `--csv` takes one value column per run,
so a CSV of three metrics is three runs, and its target has to be one column
as it stands. A unit to convert, a slot number to pad, or a target made of
two columns is a job for a script.

### With `dcimport`

`dcimport` does the whole conversion for one tool: it reads netmesh's
`reports/`, writes one sample per measured row, with `peer=` where the row
measured a pair, and writes the `!test` lines too unless told `--no-meta`
([`dcimport`](#dcimport--netmesh-output-directly)).

```sh
dcimport results.tsv --tidy reports/
```

### With a short script

Anything `dcadd` cannot do is a few lines of whatever you write scripts in.
The output is plain text, one `printf` per sample. This `awk` turns the
temperature column of the worked example below into Celsius, pads the slot
number, joins rack and slot into a target, and leaves out the empty cell:

```sh
awk -F, 'NR > 1 && $4 != "" {
  printf "inlet_c\t%s/u%02d\t%.1f\tts=%s\n", $2, $3, ($4 - 32) * 5 / 9, $1
}' monitoring-export.csv >> results.tsv
```

## A worked example

**The input**, a CSV from a monitoring export:

```text
timestamp,rack,slot,inlet_temp_f,fan_pct,status
2026-09-01T02:00Z,R01,1,79.0,42,ok
2026-09-01T02:00Z,R01,2,88.7,55,ok
2026-09-01T02:00Z,R04,6,,0,unreachable
2026-09-01T03:00Z,R01,1,80.6,44,ok
```

**The decisions:**

- Three metrics hide in those columns: temperature, fan and status. That is
  three test names.
- The temperature is in Fahrenheit. Convert it to Celsius and say so in the
  name and the unit, rather than ship °F unlabelled.
- `slot` 1 becomes `u01`: padded to match the layout's `u[01..20]` ids.
- The layout's paths are `DH1/A/R01/u01`, so `R01/u01` is a unique suffix.
  With the layout to hand, the full path is safer still.
- Two timestamps for one host: write both, and do not average them here.
- The empty temperature is missing, not zero: no temperature line for it.
  Its `unreachable` status becomes `NO-DATA`, so the host still shows.
- `fan_pct` has no clear good end, so `higher` is left off.

**The output:**

```tsv
# Converted from monitoring-export.csv, 2026-09-01 02:00Z to 03:00Z
# inlet_temp_f converted to Celsius: (F - 32) * 5/9
# targets: rack/slot, slot padded to two digits; checked against floor.dc

!test  inlet_c      unit=C  higher=bad  short=TMP  label="Inlet temp"  decimals=1
!test  fan_pct      unit=%  short=FAN   label="Fan duty"  decimals=0
!test  node_status  short=ST  label="Reachability"

inlet_c      R01/u01  26.1     ts=2026-09-01T02:00Z
inlet_c      R01/u02  31.5     ts=2026-09-01T02:00Z
inlet_c      R01/u01  27.0     ts=2026-09-01T03:00Z
fan_pct      R01/u01  42       ts=2026-09-01T02:00Z
fan_pct      R01/u02  55       ts=2026-09-01T02:00Z
fan_pct      R04/u06  0        ts=2026-09-01T02:00Z
fan_pct      R01/u01  44       ts=2026-09-01T03:00Z
node_status  R01/u01  OK       ts=2026-09-01T02:00Z
node_status  R01/u02  OK       ts=2026-09-01T02:00Z
node_status  R04/u06  NO-DATA  ts=2026-09-01T02:00Z
node_status  R01/u01  OK       ts=2026-09-01T03:00Z
```

The fan reading of `0` for the unreachable host is kept, because the export
wrote it as a reading. If the fan was not measured either, leave that line
out too.

## Check before you load it

- Every sample line has at least three fields.
- Every `key=value` whose value has a space in it is quoted.
- The targets are the longest paths you could construct, and, with the
  layout to hand, a sample of them resolve.
- No `0`, `-1`, `null` or `N/A` stands in for a missing measurement.
- The numbers are bare: no units, no `%`, no thousands separators.
- Repeated measurements are all there, not averaged first.
- `short=` is 3 or 4 characters on every declared test.
- `higher=bad` or `higher=good` is set wherever the metric has a good end.
- Things meant to be compared are in **separate files**.

## Write down what you did

Put it in the file, as `#` lines at the top, where the next person to open
it will find it:

- the test names, and the source column each came from;
- any unit conversion, with its formula;
- the target format, and whether it was checked against a layout or assumed;
- the rows left out or that could not be placed, and why;
- anything ambiguous you decided: a metric with no clear good end, a status
  vocabulary mapped onto `FAIL` and `WARN`.

Then load it. The load report says, file by file, how many metrics and
samples arrived and what it could not read, and each card says how many
targets were unmatched or ambiguous. A difference between your notes and
that report is the quickest way to find a wrong assumption.
