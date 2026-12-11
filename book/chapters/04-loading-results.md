# Loading results

A layout says where everything is. A results file says how it is doing:
the inlet temperature of a server, the rate a network test reached, whether
a machine passed its burn-in. This chapter loads the small example that
comes with the viewer, a hall of servers measured on two nights, and reads
it the way the viewer shows it: as overlays painted over the drawing, the
cards that control them, and the Inspector's readings for one server.

## The example: a layout and two nights of tests

`examples/small.dc` is a small site written to be read. Its first hall,
`DH1`, has four rows of compute racks, `A` to `D`, six racks to a row, each
rack a switch and twenty servers; two rows of storage racks; a second hall
of compute; and a meet-me room of spine switches. Each server in `DH1` is
named for where it stands: `DH1-A-R01-u05` is hall `DH1`, row `A`, rack
`R01`, slot `u05`.

`examples/small-results.tsv` is two nightly runs of four tests over the
compute floor of `DH1`, a little under 2,900 lines. Its top, and a few of
its lines for one server and its neighbour, look like this:

```tsv
!test  temp_c      unit=C      higher=bad   min=24  max=72  short=TMP  label="Inlet temp"
!test  iperf_gbps  unit=Gb/s   higher=good  short=NET  label="iperf to ToR"
!test  fio_kiops   unit=kIOPS  higher=good  palette=cool  short=IO  label="fio random read"
!test  burnin      short=BRN   label="Burn-in verdict"

# ---- run nightly-01
temp_c      DH1/A/R01/u05  28.8  run=nightly-01
iperf_gbps  DH1/A/R01/u05  94.3  run=nightly-01
temp_c      DH1/A/R01/u06  26.5  run=nightly-01
iperf_gbps  DH1/A/R01/u06  95.2  run=nightly-01
fio_kiops   DH1/A/R01/u06  334   run=nightly-01

# ---- run nightly-02
temp_c      DH1/A/R01/u05  27.5  run=nightly-02
iperf_gbps  DH1/A/R01/u05  93.2  run=nightly-02
burnin      DH1/A/R01/u05  PASS  run=nightly-02
```

## What a results file holds {ix="results file!first look; sample"}

**Each sample is a line** of three fields and then any number of
`key=value` notes:

```text
test  target  value  [key=value ...]
```

- **The test** is the name of what was measured: `temp_c`, `iperf_gbps`.
  Each test becomes one overlay.
- **The target** is the element it was measured on. It may be the
  element's whole path, any end of the path that only one element has
  (`DH1/A/R01/u05`, or `A/R01/u05`, or `R01/u05` where that is unique), or
  its name, such as `DH1-A-R01-u05`. Case does not matter. An id that
  repeats across racks, such as `u05` alone, matches forty servers here;
  the reading goes to the first of them, and the test's card counts the
  target among its ambiguous ones. Write enough of the path to name one.
- **The value** is a number, or a word. `PASS`, `WARN` and `FAIL` are
  painted green, amber and red; any other word gets a colour of its own,
  the same each time.
- **The notes** after it, here `run=nightly-01`, are kept with the sample.

The fields are separated by tabs in the file; runs of spaces or commas work
as well, as in the excerpt above. A line that begins `#` is a comment, and a
blank line is nothing.

**The file is only ever added to.** A second run's lines go on the end of
the file, as `nightly-02` does here, and the same test on the same element
may appear as many times as it was measured. The viewer keeps every sample
and combines them as the test's card says, the mean unless told otherwise.
Appending a night's results is `cat tonight.tsv >> results.tsv`, or the
`dcadd` tool.

**A [`!test` line]{.ix t="`!test` line"}** describes a test rather than
measuring it. It names the test, then says how to show it:

- `label=` is the name on its card and in the Inspector, and `short=` the
  few letters written on the drawing beside each value;
- `unit=` is written after each value;
- `higher=bad` paints it green when low and red when high, and
  `higher=good` the other way round;
- `min=` and `max=` fix the ends of its colour ramp, which otherwise run
  from the smallest value to the largest;
- `palette=` names a colour ramp, here `cool` for the read rate.

A test with no `!test` line is shown all the same, under its own name, on
a ramp of its own values. [Results files](#the-results-file-tsv) in chapter
17 describes every key a `!test` line takes and everything else the format
allows, and chapter 27, [Results formats](#results-formats), sets it all
out for reference.

## Loading it

Open the two files together, either through **Load files…** or by address:

```text
?layout=examples/small.dc&results=examples/small-results.tsv
```

The drawing looks the same as before: a results file loaded is not yet
shown. Its tests are listed in the **Overlays** panel on the right, one
card for each, and the load report in the top bar says what arrived.

## The Overlays panel {ix="Overlays panel; overlay card"}

Tick **Inlet temp** and **iperf to ToR**, the first two cards. The panel
then looks like this:

![The Overlays panel with small-results.tsv loaded: Inlet temp and iperf to ToR ticked and open, each with its settings and colour key, and fio random read and Burn-in verdict unticked below them.](figures/overlay-cards)

At the top, **Hide all** unticks every overlay without unloading it, and
**Remove all** unloads them and their samples. **sort A–Z** puts the cards
in alphabetical order; otherwise they keep the order the file gave them.
**standardize all** colours every test by how unusual each value is for
that test, rather than by its own range; it is described in [Standardizing
a metric](#standardizing-a-metric).

Under those is a heading for each results file loaded, with its name, how
many of its overlays are shown out of how many it has (`2/4`), and an
**×** that unloads that file alone. A click on the heading folds its cards
away. Cards from two files never merge, even where both have a test of the
same name: each file's readings stay its own.

**A card**, once ticked, opens to show:

- **its title line**: the tick box, a small swatch of its colours, its
  label, which slice of each element it is painted on (`slice 1/2`), and an
  **×** that unloads this test alone;
- **filter as**: the name to use for this test in the filter bar. A click
  on it adds `has:temp_c` to the filter, which keeps bright only what this
  test measured; the same name takes a comparison, such as `temp_c>40`;
- **combine**: how the samples of one element are made into one value.
  The mean is the default; the median, the minimum, the maximum, the sum,
  the count, the first, the last, percentiles and others are in the list. A
  test of words, such as the burn-in verdict, is not averaged: the worst
  verdict wins, so one failure is never hidden by passes, and the card says
  so in place of the list;
- **standardize**: the same choice as **standardize all**, for this test
  alone;
- **palette**: the colour ramp;
- **range**: the values at the two ends of the ramp. Type new ones to
  spread the colours over the part of the range that matters, or press
  **auto** to fit them to the values loaded;
- **the key**: the ramp itself, with the value at each end written under it;
- **samples**: how many samples the test has; then, if any of its targets
  named more than one element, how many were **ambiguous**, and if any
  matched nothing in the layout, how many were **unmatched**. Hover over
  either count to see the targets themselves.

Some tests offer one more thing. **iperf to ToR** is a rate measured on
each server, and its card offers to **load the cables**: to work out what
those rates put on each cable of the network, and draw the cables by it.
[Cable load](#cable-load-where-a-flow-metric-lands) in chapter 13 explains
how.

## Two overlays at once {ix="overlays!several at once; slices"}

With the two cards ticked, the drawing is this:

![examples/small.dc with Inlet temp and iperf to ToR ticked: every rack and server of the measured rows split into two slices, temperature on the left and the iperf rate on the right; one rack in row B red in its right-hand slice, and the sixth rack of each row warmer than the rest.](figures/results-small)

Every element measured by both is cut in two, side by side: the first
ticked test, **Inlet temp**, on the left, and **iperf to ToR** on the
right, in the order the cards are listed. Three tests ticked would make
three slices, and so on; the panel's heading says how many are shown side
by side. Where a slice is wide enough, its short name and value are written
in it. The **values** item in the **View** menu turns that writing off.

A rack, a row, a room and the site each carry, in the band along their top,
the readings of everything inside them, combined from all their raw samples
the same way. Here the site and `DH1` read `40.5` on the left, the mean
inlet temperature over all the samples, and `91.7` on the right, the mean
iperf rate. Close a rack, a row or a whole room to one block (double-click
it, or use the buttons above the Structure tree) and it is painted with the
same combined value, so a fault deep inside still shows from across the
hall. Elements that were never measured, such as the second hall and the
storage rows here, keep their usual colours.

What this file finds can be read off the picture:

- **Every server in rack `B/R04` is red on the right.** Its iperf rate is
  about 39 Gb/s against about 94 everywhere else, and its burn-in verdict,
  on the card left unticked, is `FAIL` for all twenty. Something they share,
  the rack's switch or its uplink, is the place to look.
- **Each row is warmer than the one before**, from row `A` to row `D`, and
  **the sixth rack of each row is the warmest in it**, by fifteen degrees
  or more. The burn-in warns on many servers in the sixth racks of rows `C`
  and `D`.
- **The servers near the top of each rack are warmer** than those at the
  bottom, as hot air rises.

## Colours and their key {ix="colour ramps; palettes"}

A test of numbers is painted on a **colour ramp**: each value takes the
colour at its place between the two ends of the card's range. A test with
`higher=bad` or `higher=good` takes the `health` ramp, from green to red,
running whichever way round says that red is worse; a test with neither
takes `viridis`, from deep blue to yellow; `palette=` on its `!test` line,
or the card's **palette** list, chooses any of `viridis`, `magma`, `plasma`,
`turbo`, `health`, `cool`, `ember`, `gray` and `rdbu`. A value past an end of
the range takes the end's colour.

The **range** is where the colours are spread. With `min=24 max=72`, Inlet
temp's ramp runs from 24 °C to 72 °C whatever the readings are, so a cool
floor stays green. iperf to ToR has no `min=` or `max=`, so its range runs
from the slowest server to the fastest, 38.8 to 96.8 Gb/s: the slow rack
sits at the red end, and the healthy servers spread across the green. A
range fitted to the data in this way always paints something red, even on
a floor where nothing is wrong; give the test a `min=` and `max=`, or type
them into the card, when the colours should mean the same thing every
night.

The key at the bottom of each card is the ramp with its two ends written
under it, in the test's unit. Words have no ramp: `PASS` is green, `WARN`
amber and `FAIL` red, as on any traffic light.

## One element: the Inspector {ix="Inspector!readings; readings"}

Click a server on the drawing, or its row in the Structure tree, and the
**Inspector** at the top of the right panel shows everything known about
it. Here it is for `DH1-A-R01-u05`, found by typing its name into the
filter and clicking its row in the tree:

![The Inspector on server DH1-A-R01-u05: its name and path, its tags, its attributes, slot U5, a cable on each of two networks, and its readings: Inlet temp 28.1C (mean of 2), iperf to ToR 93.8Gb/s (mean of 2) and Burn-in verdict PASS.](figures/inspector)

From the top:

- **Its name**, and under it its kind and its path, `node ·
  IAD1/DH1/A/R01/u05`.
- **Three buttons.** **Zoom here** takes the drawing to it, **Filter to
  this** puts its path in the filter bar, and **Take out** shows what
  happens to the network's traffic without it ([What-if: take something
  out](#what-if-take-something-out)).
- **Its tags.** Those it has from its own line (`x86`, `gpu`) are drawn
  apart from those it takes from the lines above it (`prod`, `hall-a`,
  `compute`, `standard`). A click on a tag adds it to the filter.
- **Its attributes**, its own (`role`, `model`, `cpu`) and those it takes
  from the lines above it (`region` and `tier`, from the `dc` line).
- **Its slot**, `U5`, and **its cables**: one on the `data` network and one
  on `mgmt`. **show only this element's cables** hides every cable that
  does not start or end at it.
- **Readings**: one line for every loaded test that measured it, ticked or
  not, with the colour of its value, its label and its value. Where there is
  more than one sample, the line says how they were combined: `28.1C (mean
  of 2)` is the mean of the 28.8 and 27.5 measured on the two nights. The
  burn-in, run once, reads `PASS`.

Click a rack or a row instead and the Inspector says how many elements it
holds and counts the cables below it, those that stay inside and those that
leave; its readings are the combined values its band shows.

## Where next

The rest of what results can do is in Part II. [Results
files](#the-results-file-tsv) has the whole format, with
[`dcadd`](#dcadd--appending-made-even-easier) for appending to it and
[JSON results](#json-results) for programs that would rather write JSON.
[A table you already have](#a-table-you-already-have) loads the wide
tables monitoring writes, with no conversion; [Results from other
tools](#results-from-other-tools) covers the test tools that write this
format themselves; and [Live dashboards](#live-reload-on-a-timer) reads a
folder of results again on a timer. The filter bar's comparisons, such as
`temp_c>40`, and the rest of the panels are in [The viewer's
panels](#the-viewer).
