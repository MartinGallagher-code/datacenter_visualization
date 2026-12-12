# What the viewer is

The Datacenter Layout Viewer draws a whole data centre from one text file:
its rooms, rows and racks, every device in its slots, and the cables
between them. A second file paints test results over the drawing, so a
reading is seen where the thing that gave it stands. This chapter says what
the viewer draws, what the two files are, where it runs, and what the
tools beside it do, and then tours its window.

## What it draws {ix="front view; plan view"}

A layout describes a site as a tree, one line for each thing or for each
run of things that are alike, indented under what holds it:

- **the site**, the `dc` line at the top;
- **rooms**, the halls and machine rooms in it;
- **rows**, which line racks up side by side on a shared floor;
- **racks**, which stack what is in them into numbered U-slots, from U1 at
  the bottom;
- **devices**, the servers, switches, storage, power and cooling, each in
  its slots or standing on the floor.

Any other word works as a container too, so a pod, a cage, a suite or a
chassis is written as itself and drawn as a box round what it holds. On
top of that tree, **networks** join the devices: each network is a layer of
cables, drawn in its own colour and style, shown or hidden on its own. The
cables are not listed one by one but wired by rule (every server to the
switch in its own rack, every rack switch to every spine), so a fabric of
thousands of cables is a few lines.

The viewer draws this in two ways.

- **From the front.** Every rack is drawn face on, as tall as its U, with
  each device in its slots and its name on it; racks stand side by side in
  their rows, and rows and rooms are boxes round them. It is an elevation
  of every rack on the site at once, and the way any layout is drawn.
- **From above.** A room whose line says `layout=tiles` stands each rack
  on its floor tile, and the **Plan view** draws it from above as a floor
  plan, to scale: each rack the size of its footprint on the tiles, the
  [hot floor](#which-way-racks-face-facing-and-hot-and-cold-aisles) behind
  the racks, as far as the next rack or wall, and the cold aisles in front
  of them, the walls, columns, doors and cable trays, and a scale bar. **Export plan** saves the same floor plan as a
  drawing for CAD or to print. Chapter 8 explains [the plan
  view](#from-above-the-plan-view).

The drawing is made to be zoomed. At a distance a rack is a block and a
hall a pattern; closer in, the devices and their names appear. Containers
can be closed to one block and opened again, and the cables of a closed or
distant region merge into one thicker line. The repository's scale test,
`examples/mega.dc`, is a campus of sixteen halls, about 518,000 elements
and 1,150,000 cables, described in 75 lines; the viewer opens it in a
desktop browser in about twelve seconds.

## Two files and the overlays {ix="overlays; files!layout and results"}

The viewer reads two kinds of file.

- **The layout**, a `.dc` file, is what is where: the tree above and its
  networks. It is indented text, one line per element or per range of
  elements, so the lines `rack R[01..12] u=42` and `node u[01..20]
  role=server` beneath it make twelve racks of twenty servers. What many
  elements share is said once: on the line that holds them, in a device
  model they name, or in an [`apply` rule](#settings-by-selector-apply)
  that picks them by name, `apply kind=rack,id=A_HC_* footprint=600x1200mm`.
  Part II describes every line it can hold, starting with [Describing a
  site](#the-layout-file-dc).
- **Results**, a `.tsv` file, are readings: one sample a line, the name
  of a test, the element it was measured on, and the value. A results file
  is added to, never rewritten: a new run's lines go on the end. The
  viewer also reads JSON, and the wide tables that monitoring writes, a
  timestamp, a host and a column for each thing measured, as they stand.
  [Results files](#the-results-file-tsv) has the format.

Each test in a results file becomes an **overlay**: its readings painted
over the elements they were measured on, each element in the colour its
value takes on the test's colour ramp, with the value written on it where
there is room. Any number of overlays can be shown at once. With two shown,
every element is cut into two slices side by side, one for each; with five,
five. A rack, row or room carries the readings of everything inside it,
combined (the mean, the maximum, the worst verdict, as each test asks), so
a closed rack or a whole hall still says how its contents are doing.

The layout is the file the viewer is built round, but it need not come
first. Where there is no layout yet, the viewer can read a floor plan out of
the host names in a results file; and a folder of results files can be read
again on a timer, as a live dashboard. Chapters 20 and 22 describe both.

## A page in a browser {ix="static files; privacy"}

The viewer is a web page and the scripts and styles beside it: `index.html`
and the folders `js/` and `css/`. There is no build step, no dependency to
install and nothing running on a server. It needs only to be served over
http by something, which can be a one-line command on your own machine
([Installing and running it](#installing-and-running-it) says how), and a
current browser.

Everything happens in the browser. The files you open are read there and
sent nowhere; the page fetches nothing from anywhere else, no fonts, no
scripts and no trackers, and its lettering is in the system's own fonts.
What you write in its editor stays in the page until you save it.

It has two looks, after a drawing sheet: dark, a blueprint marked up in
yellow, and light, drafting vellum marked up in red pencil. Dark is the
default; the **Light** and **Dark** button in the top bar changes it, and
the choice is kept. The pictures in this book are taken in the light one.

## The tools beside it {ix="commands"}

Seven command-line tools come with the viewer, for the work round it that
is done at a shell. `dcviz`{.ix} serves the viewer on your own machine and
opens it in a browser, with a folder of your layouts and results beside it
if you name one. `dcadd`{.ix} appends results to a results file: one
sample, lines read from standard input, other results files, or the rows of
a CSV or TSV file, with the `!test` lines that describe a test.
`dcimport`{.ix} turns the reports of netmesh, which measures latency and
loss between every pair of hosts, into samples appended to a results file. `dcfabric`{.ix} turns a neighbour table
(host, port, neighbour, port) into a layout of the switches and cables it
describes, or adds its cables to a layout you have, and writes per-port
rates as switch counters drawn on those cables. `dcprobe`{.ix} goes to
every host over ssh, installing nothing, and writes how each is doing (load,
CPU, memory, disks, network interfaces, what the kernel logged) as samples
the viewer paints. `dccompact`{.ix} writes a layout shorter, with ranges,
placeholders and fewer link rules, and checks that the shorter file draws
the same floor plan. `dcplan`{.ix} draws a layout's tile rooms as a floor
plan to scale, a DXF for CAD or PDF or SVG sheets to print.

`pip install datacenter-layout-viewer` puts all seven on the path. In a
clone of the repository the other six run from the `tools/` folder with
nothing installed (`tools/dcadd`, `tools/dcplan` and so on), and the clone
needs no `dcviz` to be served. Five are written in
Python; `dccompact` and `dcplan` are JavaScript, beside the viewer's own
parser and drawing code, and need Node.js 18 or later. Chapter 29,
[Commands](#commands), lists every flag of each.

## A tour of the window {ix="window, parts of"}

![The viewer with the gallery's AI training hall and its results loaded, seen from the front with the tiles off and the Hottest GPU overlay ticked; the numbered balloons mark the parts described below.](figures/tour)

The picture is the viewer as it opens this address, with the AI training
cluster of [the gallery](#the-gallery) and its results:

```text
?layout=examples/gallery/ai-cluster/hall.dc&results=examples/gallery/ai-cluster/results.tsv&tiles=off
```

and one overlay, **Hottest GPU**, ticked. The hall's four scalable units of
GPU racks are drawn one above the other, with the core row at the bottom,
and each server is painted with the temperature of its hottest GPU. The
third unit is orange where the others are yellow: one of its coolant units
has lost a pump. The numbers in the picture are these.

1. **[Filter]{.ix t="filter bar"}.** The box in the top bar, which the `/`
   key moves to. It takes words, which search ids,
   names, tags and attributes; tags (`+gpu`); kinds (`kind:rack`); values
   (`model=r76*`); and readings (`temp_c>70`, `has:iperf`). What matches
   stays bright and the rest is dimmed, or hidden altogether with **hide
   non-matching** in the **View** menu. [The viewer's panels](#the-viewer)
   gives the whole language.
2. **[Structure]{.ix t="Structure tree"}.** Every element in the file, as
   a tree, with its kind and how many elements are under it. A click on a
   row selects that element, which is outlined on the floor plan and shown
   in the Inspector; a double-click takes the view to it. The buttons above
   the tree open everything, or close every rack, row or room to one block,
   and **Build from data** reads a floor plan out of the names in loaded
   results.
3. **[Floor plan]{.ix t="floor plan (canvas)"}.** The drawing, in the
   middle of the window. Drag to pan and turn the wheel to zoom; `f` fits
   the selection and `0` the whole layout. A double-click on a rack, row or
   room closes it to one block or opens it again. Hover over a cable to see
   its ends and what it carries. The status bar under it counts what is
   drawn.
4. **[Overlays]{.ix t="Overlays panel"}.** One card for each test in the
   loaded results, grouped by the file it came from. Tick a card to paint
   its readings; tick several to see them side by side. Each card sets how
   repeated samples are combined, the colour ramp and its range, and shows
   the key. [Loading results](#loading-results) goes through a card.
5. **[Networks]{.ix t="Networks panel"}.** Each network in the layout, with
   its colour, ticked to draw its cables or unticked to hide them;
   **Show all** and **Hide all** do every one at once, and a slider makes
   them fainter on a crowded drawing.
6. **[Status bar]{.ix t="status bar"}.** How many elements the layout has,
   how many are drawn at this zoom, how many cable lines, the zoom, and a
   reminder of the mouse and keys.

The rest of the window is round these. Along the top, after the filter, are
**Plan view** (which goes from the front to the plan and back, and is there
only when the layout has a tile room), **Fit**, the **View** menu (what is
drawn, the tiles switch, and **Export plan**), **Edit layout**, **Load
files…**, the **Light** or **Dark** button, **Restart**, which empties the
viewer, and the load report: a small chip that says what the last load did,
whose list opens on a click, and opens by itself when something did not go
as asked. The left panel also
holds **Files**, a folder of layouts and results kept open beside the
drawing, and **Live**, which reads the loaded results files again on a timer. The right panel
starts with the **Inspector**, which shows whatever was last clicked, and
**Colour by**, which colours every device by a group such as its `role=`.
Further sections appear below them when there is something for them to
show:
the load generator, the load on the cables, findings, and measured results
set against the model.

Every titled section of the side panels folds to its title when the title
is clicked, and stays folded until it is clicked again, across reloads. Each
side panel can be made wider or narrower by dragging its edge, and folded
away to a slim rail. [The viewer's panels](#the-viewer) describes each of
them in turn.
