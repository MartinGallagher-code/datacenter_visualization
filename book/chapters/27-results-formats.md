# Results formats

A results file is read by one of three readers: the **text form**, one sample
a line; the **JSON forms**; and the **wide table**, a timestamp, a host and
a column per metric. Which one reads a file is decided from what is in it,
never from its name or its extension, so a file called `today.log` or
`run47` reads exactly as it would as `run47.tsv`.

| The file's first meaningful line | Read as |
|---|---|
| a header whose first two headings name a time and a host, or a stamp with a host beside it | [the wide table](#results-wide-table) |
| starts with `{` or `[` | [JSON](#results-json-forms) |
| anything else | [the text form](#results-text-form) |

Blank lines and `#` comments are passed over in finding that line, and so,
for the wide table, are `!test` lines. The guide to these formats is
[Results files](#the-results-file-tsv); turning other data into them is
[Converting data to overlays](#converting-data-to-overlays).

## The text form {#results-text-form ix="results file!text form"}

### Lines

Each line is trimmed of spaces and tabs at both ends, then read by its
first character. Line endings may be LF or CRLF.

| A line that is | Is read as |
|---|---|
| empty | nothing |
| `#` … | a comment |
| `!` … | a directive; `!test` is the only one |
| anything else | a sample |

A `#` is a comment only at the start of a line. Part-way along a sample
line it is an ordinary character, and the words after it are fields: a
trailing comment is reported as fields that are not `key=value`.

Two kinds of comment are read by other parts of the viewer:

- `#~` lines are a run's stamp: what made the file, what it was run
  against, and the layout itself, between `#~model` and `#~end model`.
  [The run carries its layout](#the-run-carries-its-layout) describes
  them. To this reader they are comments.
- A comment that says `run shape: 256 bytes out -> 4096 bytes back`
  (`→` for `->` also works, and a number may have commas in it) gives
  every metric in the file whose unit is `pps` its
  `bytes=`[]{.ix t="`!test` line!`bytes=`; run shape"} and `reply_bytes=`,
  where its `!test` line does not give them. `mx export` writes it.

### Fields {ix="results file!fields; quoting"}

A line is split into fields at every **tab**, **comma**, **space** or
carriage return. A run of them is one separator, so an empty cell between
two commas makes no empty field: the fields after it move up one.

A **quote**, `"` or `'`, starts text that keeps its separators until the
same quote closes it. The quotes are not part of the field, and a quote may
open part-way through one: `label="Inlet temp"` is the single field
`label=Inlet temp`. There is no escape, so a value holding a double quote is
written in single quotes, and the other way round. A quote left open runs to
the end of the line.

### Sample lines {ix="sample line"}

| Field | Holds |
|---|---|
| 1 | the test name |
| 2 | the target |
| 3 | the value |
| 4 and after | `key=value` sample metadata, any number of them |

```tsv
temp_c      DH1/A/R01/u05   61.2    run=nightly-01
iperf_gbps  DH1/A/R01/u05   94.7
burnin      DH1/A/R01/u05   PASS
rtt_us      wr01r01u02      184.2   peer=wr01r03u07
```

A line with fewer than three fields is reported and skipped. A field after
the value that is not `key=value` is reported and dropped; the sample is
kept.

**The test name** names the metric, and is case-sensitive: `temp_c` and
`Temp_C` are two metrics. A metric belongs to its file: the same name in two
files is two metrics, with two cards. Each metric also has a
**slug**[]{.ix t="slug"}, the name the filter box takes: the test name (or
its `slug=`) in lower case, every run of characters other than `a` to `z`
and digits made one `_`, with no `_` at either end, and a `_` in front of a
leading digit. `iperf Mb/s (out)` is `iperf_mb_s_out`; a name with nothing
left is `metric`. The card prints it under **filter as**.

**The target** names one element. It is matched without regard to case,
trying each of these in turn:

| Step | Matches | Reported |
|---|---|---|
| 1 | an element's full path, from the `dc` line down: `IAD1/DH1/A/R01/u05` | — |
| 2 | the end of exactly one element's path: `A/R01/u05` | — |
| 3 | an element's name — its `name=`, or its id where it has none; the first one built | ambiguous, if more than one has it |
| 4 | the end of several elements' paths; the first one built | ambiguous |

A target matching nothing is **unmatched**[]{.ix t="unmatched targets"}. A
target is not a pattern: `R*/u05` and `R[01..04]/u05` are read as written,
and match nothing. A sample counts for its element and for every container
above it, so a collapsed rack aggregates the raw samples of everything in it.

**The value** is a number if it reads as a finite number — `61.2`, `-4`,
`+3`, `.5`, `1e6`, and `0x1f` as well — and a **word** otherwise: `PASS`,
`NaN`, `61.2C`, `12%`. A word is kept as written; its colour and its rank
ignore case. An empty quoted value, `""`, is a word with no letters, not a
missing reading.

**Sample metadata** keys are read in any case, their values as written:

| Key | Means |
|---|---|
| `peer=`[]{.ix t="`peer=`"} | the sample measured a flow from its target to this host (or, with `dir=in` on the `!test` line, from this host to the target) |
| `link=`[]{.ix t="`link=`!switch counter"} | the sample is a switch port's counter: what the target sent towards this neighbour, drawn on the cable between them |
| `net=` | with `link=`: the net of the cable meant, where cables of two nets join the same two elements |
| `dir=in` | with `link=`: what the target received from the neighbour, not what it sent |
| any other | kept with the sample; nothing reads it |

A `peer=` or `link=` names an element by the same rules as a target.

### `!test` lines {ix="`!test` line"}

```tsv
!test  temp_c  unit=C  higher=bad  min=18  max=78  short=TMP  label="Inlet temp"
```

After `!test` comes the name of the test it describes, then any number of
`key=value` settings. The word `test` may be in any case; any other word
after the `!` is reported and the line ignored. A `!test` line may stand
anywhere in the file, before or after its samples. Several lines for one
test add together, and a key given twice keeps its later value. The settings
apply to that test in that file only.

#### Keys of a test line {#results-test-keys}

| Key | Takes | Left out | Does |
|---|---|---|---|
| `unit=`[]{.ix t="`!test` line!`unit=`"} | any text | none | printed after a value in the legend, the tooltip and the inspector, with no space; also decides how flows add up on a cable |
| `label=`[]{.ix t="`!test` line!`label=`"} | any text | the test name | the metric's name on its card, in the tooltip and in the inspector |
| `short=`[]{.ix t="`!test` line!`short=`"} | any text; 3 or 4 characters fit | the test name | printed on each element of the floor plan above its value, where the element is tall enough on the screen |
| `slug=`[]{.ix t="`!test` line!`slug=`"} | any text, made a slug | the test name's slug | the name the filter box takes |
| `min=`[]{.ix t="`!test` line!`min=`"} | a number | the smallest value | the bottom of the colour range |
| `max=`[]{.ix t="`!test` line!`max=`"} | a number | the largest value | the top of the colour range |
| `decimals=`[]{.ix t="`!test` line!`decimals=`"} | a whole number, 0 to 10 | chosen from the range | the most places printed after the point |
| `higher=`[]{.ix t="`!test` line!`higher=`"} | `bad`, `good` | neither | either picks the `health` ramp, green to red; `good` turns it round |
| `invert=`[]{.ix t="`!test` line!`invert=`"} | `yes`, `y`, `on`, `1`, `true`; `no`, `n`, `off`, `0`, `false` | no | turns the ramp round |
| `palette=`[]{.ix t="`!test` line!`palette=`"} | `viridis` `magma` `plasma` `turbo` `health` `cool` `ember` `gray` `rdbu` | `health` with `higher=`, else `viridis` | the colour ramp |
| `agg=`[]{.ix t="`!test` line!`agg=`"} | one of the [aggregations](#results-aggregations) | `mean` | the aggregation the card starts on |
| `finding=`[]{.ix t="`!test` line!`finding=`"} | `drops`, `lockups`, `errors`, `verdict`, `no` | read from the name | what trouble the metric reports, for the findings list; `no`, none |
| `duplex=`[]{.ix t="`!test` line!`duplex=`"} | the words `invert=` takes | yes if the name or label says `duplex` or `bidir` | a per-host rate is both directions added: half sent, half received |
| `bytes=`[]{.ix t="`!test` line!`bytes=`"} | a whole number, 1 to 1,000,000 | the run shape, or none | each request's payload in bytes, so a packet rate loads the cables as a bit rate |
| `reply_bytes=`[]{.ix t="`!test` line!`reply_bytes=`"} | a whole number, 0 to 1,000,000 | the run shape, or none | the payload of the reply to each request; 0 for none |
| `dir=`[]{.ix t="`!test` line!`dir=`"} | `in`, `out` | read from the name | which way a flow metric's readings ran: `in`, from the peer to the target |
| `cable=`[]{.ix t="`!test` line!`cable=`"} | `sum`, `mean` | the unit decides | whether the flows across one cable add up or are averaged there |

Notes on the keys:

- **Keys** may be written in any case. **Values** are checked in any case,
  but `higher=`, `palette=` and `agg=` act only on the lower-case spellings
  above: `higher=Good` passes the check and does not turn the ramp round.
- **`higher=good` turns round whatever ramp is in use**, a `palette=`
  included, and `invert=no` does not undo it: the ramp is turned round when
  either says so.
- **`min=` without `max=`**, or the other way round, fixes that end; the
  other is taken from the data when the file is read. Either one stops the
  range following the data. The card can change both.
- **`decimals=`** is a ceiling: trailing zeros are dropped, so `decimals=2`
  prints `3.5`. Left out, the places follow the width of the range — none
  from 100 up, 1 from 10, 2 from 1, and 3 below that.
- **`dir=`, `duplex=` and `finding=` are read from the name** when they are
  not given. A name with `downlink`, `download`, `rx`, `recv`, `received`,
  `inbound`, `ingress` or `incoming` in it, and no word that says sent
  (`uplink`, `upload`, `tx`, `send`, `sent`, `outbound`, `egress`,
  `outgoing` …), is `dir=in`; bare `in` and `out` are not read. A name with
  `drop`, `discard`, `loss`, `retrans`, `missed`, `overrun` or `squeeze` in
  it reports drops; `lockup`, `hung_task`, `rcu_stall` or `watchdog`,
  lockups; `panic`, `oops`, `mce`, `oom`, `edac`, `machine_check`, `hw_err`,
  `kernel_err` or `io_err`, errors. A metric of words
  reports verdicts when one of its words is a failure or a warning. A flow
  metric, and a switch counter, report nothing unless `finding=` says so.
- **`cable=`, left out**, adds up a rate (a unit ending `/s` or `ps`: `Gb/s`,
  `MB/s`, `pps`), a volume (`B`, `GB`, `Mbit`) and a number with no unit, and
  averages any other unit (`%`, `us`, `ms`). See
  [added up or averaged](#any-metric-on-the-cables-added-up-or-averaged).
- **Keys of the layout format**, such as `style=` or `color=`, are not keys
  here. On a `!test` line they are reported as unknown.

### Words and their colours {#results-words ix="verdict words; value!word"}

A metric is **numeric** when at least as many of its matched samples are
numbers as are words; otherwise it is a metric of words. Either way an
element shows a number where it has one, and a word where it has only words.

A word's colour is fixed, whatever metric it is in:

| Colour | Words |
|---|---|
| green | `pass` `ok` `good` `up` `healthy` |
| amber | `warn` `warning` `degraded` `flaky` |
| red | `fail` `failed` `error` `err` `bad` |
| deep red | `crit` `critical` `down` |
| grey | `skip` `skipped` `unknown` `na` |
| one of eight others | any other word, chosen from its letters, so it is the same colour every time |

Where an element holds several words — a container, or one host measured
more than once — it shows the **worst**, and where none ranks, the most
common:

| Rank | Words |
|---|---|
| worst | `fail` `error` `err` `bad` `crit` `no-data` |
| next | `warn` `warning` `degraded` |
| unranked | every other word |

`failed`, `critical` and `down` are coloured as failures and are unranked;
`no-data` ranks as the worst and has no fixed colour.

**A missing reading is a line not written**, or the word `NO-DATA` where the
host was asked and did not answer. A `0` or `-1` is a reading, and a `null`
or `N/A` is a word.

### Aggregations {#results-aggregations ix="aggregation"}

Every sample is kept. An element's figure is its samples reduced by the
aggregation on the card, which starts at `agg=`:

| `agg=` | The card says | Gives |
|---|---|---|
| `mean` | mean | the arithmetic mean |
| `median` | median | the middle value, interpolated |
| `min` / `max` | min / max | the smallest / the largest |
| `sum` | sum | the total |
| `count` | count | how many samples |
| `first` / `last` | first / last | the first / the last read |
| `harmonic` | harmonic mean | the harmonic mean; 0 if any value is 0 |
| `geomean` | geometric mean | the geometric mean; none if any value is 0 or less |
| `p95` / `p05` | p95 / p05 | the 95th / 5th percentile, interpolated |
| `stdev` | std deviation | the sample standard deviation; 0 for one sample |
| `range` | max - min | the largest less the smallest |

A figure that comes out undefined is shown as `—`. A metric of words is not
aggregated: the worst word wins, as above, and the card says so.

### Flows and traffic matrices {ix="flows!in a results file; traffic matrix"}

There is no separate matrix format. A traffic matrix is one sample per
pair, the target the sender and `peer=` the receiver:

```tsv
!test  flow_gbps  unit=Gb/s
flow_gbps  wr01r01u01  12.5  peer=wr01r02u01
flow_gbps  wr01r01u01   8.0  peer=wr01r03u01
flow_gbps  wr01r02u01  11.2  peer=wr01r01u01
```

A metric of what each host received from its peer says `dir=in`, or has a
name that says so. A per-port counter from a switch is a sample with `link=`
instead, and draws on the cable it names
([Switch counters](#switch-counters-measured-on-the-cable)). In a wide
table, a flow is a host written `a -> b`, or a row with a peer column
([below](#results-wide-table)).

## The JSON forms {#results-json-forms ix="JSON results"}

A file whose first line, blank lines and `#` comments aside, starts with
`{` or `[` is JSON. The whole file is tried first as one JSON value; if it
is not one, each line is read as a JSON value of its own (NDJSON), passing
over blank lines and `#` comments. A comment is therefore fine between NDJSON
lines and breaks a whole document.

**NDJSON**, one object a line, is the form to generate, since files of it
concatenate:

```{.json .fragment}
{"!test":"rtt_p50","unit":"us","higher":"bad","palette":"turbo"}
{"test":"rtt_p50","target":"wr12r06u15","value":184.2,"meta":{"peer":"wr12r06u16"}}
{"test":"burnin","target":"wr12r06u15","value":"PASS"}
```

**A bare array** of the same objects:

```json
[{"test": "temp_c", "target": "DH1/A/R01/u05", "value": 61.2},
 {"test": "burnin", "target": "DH1/A/R01/u05", "value": "PASS"}]
```

**A document**, `tests` holding the metadata by test name and `samples` an
array of objects:

```json
{"tests":   {"rtt_p50": {"unit": "us", "higher": "bad"}},
 "samples": [{"test": "rtt_p50", "target": "wr12r06u15", "value": 184.2}]}
```

A document may also be a single sample object, or a single `!test` object.

| In a sample object | Required | Holds |
|---|---|---|
| `test` | yes | the test name |
| `target` | yes | the target, by the text form's rules |
| `value` | yes | a number, or a string; a string that reads as a number is one. `true`, `false` and `null` are refused |
| `meta` | no | an object of sample metadata, as after a text value; a value that is an object, an array or `null` is left out |

An object with a `!test` key is the JSON spelling of a `!test` line: its
value is the test name and every other key a setting, checked exactly as in
the text form. A setting's value may be a string, a number or `true` or
`false`; one that is an object, an array or `null` is reported and left out.
Each object in a document's `tests` is read the same way, and the array of
`samples` may hold `!test` objects too.

## The wide table {#results-wide-table ix="wide tables"}

The guide is [A table you already have](#a-table-you-already-have). This is
the detail.

```tsv
!test  rtt  unit=us  higher=bad  short=RTT
Timestamp            host        rtt    loss   cpu
2026-09-16T12:00:00  wr01r01u05  184.2  0.01   37
2026-09-16T12:00:00  wr01r01u06  191.0  0.00   41
```

**A file is a wide table** when the first line that decides is one of the
two below. Blank lines, `!test` lines and comments are passed over, except a
comment that is itself a header, which decides at once.

- a **header** of at least three columns, the first heading a time
  (`timestamp`, `time`, `ts`, `date`, `datetime`, `when`, `epoch`) and the
  second a host (`host`, `hostname`, `node`, `target`, `device`, `server`,
  `machine`, `flow`, `pair`, `src`), in any case and with any punctuation; or
- a **row** of at least three fields whose first is a stamp — a date, a time
  of day, epoch seconds or milliseconds, or any number — and whose second is
  not a number.

**Columns.** A row with a tab in it is split at its tabs, and keeps the
spaces inside its fields; a row with none is split at runs of spaces, so a
heading with a space in it needs tabs.

| Column | Holds |
|---|---|
| 1 | the stamp; kept with each sample, and never names anything |
| 2 | the host; or a flow, `a -> b` (`=>`, `-->` and `→` too), the sample filed at `a` with `b` its peer; `a -> b -> c` is filed at `a`, peer `c` |
| 3 | the peer of every metric in the row, when the header's third heading is `peer`, `dst`, `dest`, `destination`, `remote` or `to`; otherwise the first metric |
| the rest | one metric a column, each named by its heading |

- **A heading's unit.** A unit in brackets at the end, `rtt (us)` or
  `loss [%]`, becomes the metric's unit and comes off its name, which is
  then `rtt`. A heading that ends in `%` keeps its whole heading as its name
  and takes `%` as its unit.
- **No header**: the metric columns are called `A`, `B`, `C` … The first
  header may be a comment (`# Timestamp<TAB>host<TAB>…`). Every header row
  is read, and one part-way down replaces the one before it from there on.
  A row wider than its header has unnamed columns, lettered.
- **A blank cell is not measured**, never zero. A blank peer cell is a
  reading of the host alone.
- **A value** is a number or a word, as in the text form.
- **`!test` lines** are read and checked exactly as in the text form, and
  name a column by its metric's name.
- **Files in one folder combine**: a column of the same name in two of them
  is one metric, holding the samples of both. Every other format keeps a
  file's metrics to itself.

## Warnings {ix="warnings!results file; load report"}

Every warning goes to the **load report**, the chip at the right of the top
bar, prefixed with the name of its file and `—`. A warning starts with where
it was found:

| Begins | Where |
|---|---|
| `results line 12:` | line 12 of a text or NDJSON file |
| `tsv line 12:` | line 12 of a wide table |
| `results:` | a JSON document as a whole |
| `results[3]:` | the fourth object of a bare array |
| `results.samples[3]:` | the fourth object of a document's `samples` |
| `results.tests.rtt_p50:` | that test's object in a document's `tests` |

Unlike a layout's warnings, these name a line of the results file, and are
not links to the editor.

```{.tsv .warns}
!test  temp_c  unit=C  higher=high  label=Inlet temp
temp_c  DH1/A/R01/u01  1,234
```

That file gives three: `higher=high is not one of bad, good -- ignored`,
`ignored "temp" on !test temp_c`, and `ignored "234" after the value`.

### Warnings on sample lines

| Warning | Means |
|---|---|
| `expected "test target value", got "…"` | fewer than three fields; the line is skipped |
| `ignored "…" after the value -- extra fields are key=value, and a value with a space or a comma in it must be quoted` | a field after the value is not `key=value`: an unquoted space, a thousands separator, or a trailing `#` comment; the sample is kept without it |

### Warnings on `!test` lines

These come from a `!test` line in any format, and from its JSON spellings.

| Warning | Means |
|---|---|
| `unknown directive "!…" -- only !test is understood` | a line starts with `!` and another word; the line is ignored |
| `!test needs the name of the test it describes` | `!test` with nothing after it |
| `ignored "…" on !test NAME -- a value containing a space has to be quoted, as label="Inlet temp"` | a word that is not `key=value`, nearly always the rest of an unquoted value |
| `!test NAME: unknown key "…" -- known keys are …` | a key not in the table above: a misspelling, or a key of another format |
| `!test NAME: KEY=VALUE is not one of … -- ignored` | a value outside the key's list |
| `!test NAME: KEY=VALUE is not a number -- ignored` | a number key with nothing after its `=`, or not a number |
| `!test NAME: KEY=VALUE is outside LOW..HIGH -- ignored` | `decimals=`, `bytes=` or `reply_bytes=` out of range |
| `!test NAME: KEY=VALUE is not a whole number -- using N` | a fraction where a whole number is needed; the whole part is used |
| `!test NAME: min=… and max=… are the same -- a scale with no width paints every value the middle of the ramp` | a range of no width |
| `!test NAME: min=… is above max=… -- the colour scale runs backwards; invert=yes is the way to flip it` | a range written upside down |
| `!test NAME: ignored "…" -- a metadata value has to be a number or a string` | JSON: a setting whose value is an object, an array or `null` |

### Warnings in JSON

| Warning | Means |
|---|---|
| `not valid JSON: "…"` | an NDJSON line that does not parse; it is skipped |
| `expected a JSON object` | a line or an array item that is not an object |
| `needs "test" and "target"` | a sample object without one of them — or a whole document behind a `#` comment, read line by line |
| `"value" must be a number or a string` | `value` missing, `null`, `true` or `false` |
| `no "samples" array and no "test" field` | a document with nothing to read |

### Warnings in wide tables

| Warning | Means |
|---|---|
| `expected a timestamp, a host and at least one value, got "…"` | a row of fewer than three fields, often the half-written last line of a file being appended to |
| `no host in the second column -- skipped` | an empty host cell |
| `N rows name one peer with an arrow in the host column and another in the peer column -- the peer column is the one read` | a flow written both ways that disagrees |
| `N rows do not have as many columns as the header -- the extra values are read as unnamed columns, and the missing ones as not measured` | ragged rows; reported once, at the first |

### On the cards and in the panels

These are not in the load report, because they depend on the floor plan the
file is read against.

| Shown | Where | Means |
|---|---|---|
| *N unmatched targets* | the metric's card; hover for the list | targets that name no element |
| *N ambiguous targets* | the metric's card; hover for each, its matches, and the one used | targets that name more than one element; the first took the reading |
| *N targets in the data are not on this floor plan* | the Structure panel | every metric's unmatched targets, added up |
| *N samples name a peer not in the layout* | the Networks panel, with a flow metric on the cables | `peer=` values that match nothing |
| *N samples name a link= not in the layout* | the Networks panel, with counters on the cables | `link=` values that match nothing |
| *N counters name two elements with no cable between them* | the Networks panel | a `link=` sample between elements the layout does not join |

### A file as a whole

The load report also gives each file a line of its own: its metrics and
samples, and how many warnings. A file that brought nothing says
`nothing loaded`, and why — `N lines could not be read`, or
`no data lines in it (empty, or all comments)`. A wide table says it was
`read as a wide TSV table, one metric per column`, and a file loaded again
says it replaced what it brought before rather than counting its samples
twice. A file carrying a layout that no longer matches its sha256, or is cut
short, says the layout was not loaded.
