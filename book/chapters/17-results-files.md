# Results files {#the-results-file-tsv ix="results file"}

One sample per line — `test  target  value  [key=value …]` — separated by tabs,
commas or spaces. It is **[append-only by design]{.ix t="append-only"}**: to add results from a new
test run, append lines. `cat run47.tsv >> results.tsv` is a fully supported
workflow.

**Already have a table?** A file of `<stamp>  host  var1  var2 …` loads as
it stands, no conversion and no layout file — see
[A table you already have](#a-table-you-already-have). This format stays
exactly as it is described here; that is a second reader, chosen per file.

Converting data from somewhere else into this format — by hand or by handing
the job to an AI — is written up in
[Converting data to overlays](#converting-data-to-overlays):
the target-resolution rules, what each `!test` key does, and the mistakes that
produce a file which loads cleanly and paints nothing.

```tsv
temp_c      DH1/A/R01/u05   61.2    run=nightly-01
iperf_gbps  DH1/A/R01/u05   94.7
burnin      DH1/A/R01/u05   PASS
```

- [Targets]{.ix t="targets"} are element paths, but any **[unique suffix]{.ix t="targets!unique suffix"}** works (`A/R01/u05`,
  or just a hostname if node ids are hostnames). Matching is case-insensitive.
  A target that fits several elements goes to the first and the metric's card
  says so — *[N ambiguous targets]{.ix t="ambiguous targets"}*, naming each one and where its reading went.
  Slot and role names repeat across racks (forty racks, forty `u01`s), so
  write enough of the path to be unique when they do.
- Values may be numbers or words ([`PASS`/`WARN`/`FAIL`]{.ix t="verdicts"} get traffic-light
  colors; other words get stable categorical colors).
- []{.ix t="results file!size of"}**How big can a results file be?** There is no limit in the viewer. A file
  is read as one string, so the hard wall is the browser's maximum string
  length — about 512 MB, past which `file.text()` throws. Measured on a
  laptop-class browser: 5 MB (142k samples) loads in under a second, 25 MB in
  ~3 s, 100 MB (2.8M samples) in ~12 s, 300 MB (8.5M samples) in ~34 s. Past
  that, split the run across several files and load them together — they merge
  exactly as appending would, and the panel groups them by file. A floor plan
  is read the same way: one of 2.5 MB, wired one `link` line per cable, opens
  in under two seconds (see [Networks](#networks)).
- The **same test + target may repeat freely** (many runs, many instances).
  All samples are kept, and the viewer reduces them with the [aggregation]{.ix} you pick:
  mean, median, min, max, sum, count, first, last, harmonic mean, geometric
  mean, p95, p05, stdev, range. A metric of **[verdicts]{.ix t="verdicts!worst wins"}** is not averaged and
  offers no choice: the worst wins, so a failure under a collapsed rack stays
  visible, and where nothing is worse than anything else the most common value
  does. The card says so in place of the picker.
- Optional `!test`{.ix t="`!test` line"} lines set display metadata:

```tsv
!test temp_c  unit=C  higher=bad  min=18 max=78  short=TMP  label="Inlet temp"
```

## Standardizing a metric {ix="standardize; z-score"}

An overlay's colours normally span the smallest and largest value present, so
the same colour means different things on different metrics, and a floor where
everything is fine still paints something red. **standardize** on the overlay
card colours by the **z-score** instead — how far each value sits from that
metric's own mean, in standard deviations:

| Setting | Values shown | Colour from |
|---|---|---|
| `off` | the metric's own values | the min…max range |
| `colour by z-score` | the metric's own values | z, across ±σ |
| `values as z-score` | the z-score, in σ | z, across ±σ |

Use the first when the numbers matter and the colours should say "unusual for
this metric"; the second when comparing metrics in different units side by
side, where +2σ on temperature and +2σ on latency should look alike.

**[standardize all]{.ix}**, above the cards, switches every metric at once. It
*overrides* the per-metric settings rather than rewriting them: each card goes
on showing (and still lets you edit) the setting it was given, greyed to say it
is not what is being drawn, and switching the override back off puts every
metric back on its own setting — including the ones you had deliberately left
raw. `off` there means "no override", not "force every metric raw". A metric
loaded while it is on is standardized too. The ramp's spread stays per metric,
since a shared one would have to overwrite what each card holds.

**[one scale]{.ix}** — beside it, and on by default once anything is standardized —
is what makes two metrics actually comparable by eye. Spanning ±σ is not
enough on its own: a per-metric `palette=`, a per-metric spread, or a
`higher=good` inversion each paint the same z-score green on one metric and
red on the next. Ticked, every standardized metric is drawn from one palette,
one spread and no inversion, so **the same z-score is the same colour
everywhere**; each card still shows the palette and spread it would use on its
own, greyed. The default ramp is `rdbu`{.ix t="palettes!`rdbu`"}, diverging, because a z-score is
signed and the mean belongs in the middle. Untick it to go back to per-metric
colours.

The mean and spread are measured over **one aggregated value per measured
element** — the devices being compared, not the raw sample rows, which repeat
per run — so changing the aggregation re-measures them. A metric drawn on the
cables is standardized there against the cables' own mean and spread, one
value per cable (see [Each cable by its own value](#each-cable-by-its-own-value)). The overlay card shows
what they came out as (`mean 40.5C ± 8.73C over 480`), the ramp ends default to
±3σ and are adjustable, and a metric with no spread at all reads 0σ everywhere
rather than dividing by zero.

[]{.ix t="z-score!and the value"}**A z-score says how unusual, never how much.** +2σ is 17 °C on one metric and
0.4% on another, and sharing one scale across metrics is exactly what makes
that worth knowing. Three things say it:

- The legend carries **two rows**: `≤ -3σ · mean · ≥ +3σ` over what those three
  points are worth here — `14.31C · 40.50C · 66.68C`.
- The inspector and the tooltip show **both numbers**: `38.8Gb/s  -4.82σ`. The
  floor plan still shows whichever single number the mode asks for, because a
  slice is too narrow for two.
- Hovering the units row says what one σ is worth on this metric.

[]{.ix t="z-score!fair yardstick"}**Is σ a fair yardstick here?** A shared scale assumes one σ means the same
thing on every metric, which holds only while their distributions are a
similar shape — so each card says how much of its metric sits beyond ±2σ
against the 4.5% a normal distribution puts there. Close to it and the
comparison is sound. It is highlighted only when the tail is further from
normal than chance explains **at that sample size**: on twenty elements the
expected tail is 0.9, so one element either side doubles the percentage, and
a mark that fires on that is a mark you learn to ignore. A split population
(σ set by the gap, nothing in the tails) and a fat tail (σ set by the bulk,
too much outside it) are both caught once there are enough elements to tell.

**The ends are where the colour stops, not where the data stops.** Everything
past ±3σ paints the same colour, so an outlier at -4.8σ is indistinguishable
from one at -3.1σ — at exactly the extreme worth looking at. The card counts
what ran off (`20 past the ends, worst -4.82σ`), those elements carry a bar on
the edge they left by, and **[fit]{.ix t="fit (z-score range)"}** widens the range until nothing is clamped.
On a shared scale, fit reaches past the furthest point on *any* standardized
metric, since one range has to hold them all.

(`higher=bad|good`{.ix t="`higher=`"} picks the green↔red ramp direction; `palette=`{.ix} chooses any
[ramp]{.ix t="palettes"}: viridis, magma, plasma, turbo, health, cool, ember, gray, rdbu;
`agg=`{.ix} presets the aggregation; `decimals=`{.ix} fixes formatting, 0 to 10 places;
`finding=drops|lockups|errors|verdict`{.ix t="`finding=`"} says what trouble a metric reports, for
the [findings](#findings-what-went-wrong-and-whether-the-load-explains-it)
list, where its name does not — and `finding=no` that it reports none;
`duplex=yes|no`{.ix t="`duplex=`"} says whether a per-host rate adds both directions, where its
name does not say `duplex` or `bidir`; `bytes=`{.ix} and `reply_bytes=`{.ix} size a
packet rate's requests and replies, in bytes of payload, so it loads the
cables as a bit rate; `dir=in|out`{.ix t="`dir=`!on a test line"} says which way a flow metric ran — `in`
from the peer to the target, a downlink — where its name does not say;
`cable=sum|mean`{.ix t="`cable=`"} says whether the flows across a cable
[add up or are averaged](#any-metric-on-the-cables-added-up-or-averaged)
there, where its unit does not.
`min=`{.ix}/`max=`{.ix} must be numbers with `min` below `max`; anything else is
reported in the load report and ignored rather than quietly applied.)

[]{.ix t="quotes!in results files"}Fields split on tabs, commas or runs of spaces — except inside quotes, so a
value that needs a space is written `label="Inlet temp"` (single quotes work
too) and the quotes are not part of it.

## `dcadd` — appending made even easier {ix="`dcadd`"}

[]{.ix t="`dcadd`!`--stdin`; `dcadd`!`--merge`; `dcadd`!`--csv`; `dcadd`!`--meta`"}Optional helper; plain `>>` works too. `tools/dcadd` runs it from a clone
with nothing installed; `pip install` puts it on `PATH` as `dcadd`.

```sh
dcadd results.tsv temp_c DH1/A/R01/u05 61.2 run=nightly   # one sample
my_test | dcadd results.tsv --stdin temp_c                      # target value per line
dcadd results.tsv --merge run1.tsv run2.tsv                     # concat other files
dcadd results.tsv --csv fio.csv --test iops --target host --value write_iops
dcadd results.tsv --meta temp_c unit=C higher=bad min=15 max=95 'label=Inlet temp'
```

[]{.ix t="`dcadd`!quoting"}A metadata or `key=value` field whose value carries a space or a comma is
quoted on the way out, so `label=Inlet temp` writes `label="Inlet temp"` and
reads back whole. The format has no escape, so the quote used is the one the
value does not contain; a value holding both is refused rather than written
as something that reads back differently.

## JSON results {ix="JSON results; NDJSON"}

Anything that starts with `{` or `[` is read as JSON instead — no flag, no
separate extension, and a `#` comment above it does not count. The overlays
that come out are identical to the text form's, so the two are
interchangeable and can be loaded together.

**NDJSON — one object per line — is the form to generate.** It keeps the
append-only property that makes `cat run47.ndjson >> results.ndjson` work,
which a top-level `[ ... ]` array would lose:

```{.json .fragment}
{"!test":"rtt_p50","unit":"us","higher":"bad","palette":"turbo"}
{"test":"rtt_p50","target":"wr12r06u15","value":184.2,"meta":{"peer":"wr12r06u16"}}
{"test":"burnin","target":"wr12r06u15","value":"PASS"}
```

An object with `!test` is the [JSON spelling]{.ix t="JSON results!test objects"} of a `!test` line. Everything
else needs `test`, `target` and `value`. `meta` is optional, and of what is
in it the viewer reads `peer`, `link`, `net` and `dir` (the other end of a
flow, or the switch link a counter was read on, and which way) and keeps the
rest without showing it. A number stays a number and a string that reads as one is
treated as numeric, so a value quoted by whatever generated the file behaves
the same as an unquoted one.

A whole document also works, for tools that would rather emit one value:

```json
{"tests":   {"rtt_p50": {"unit": "us", "higher": "bad"}},
 "samples": [{"test": "rtt_p50", "target": "wr12r06u15", "value": 184.2}]}
```

A bare `[ ... ]` array of samples is accepted too. []{.ix t="warnings!malformed JSON lines"}Malformed lines are
reported with their line number rather than dropped, so a broken generator
shows up as a warning instead of an empty overlay.
