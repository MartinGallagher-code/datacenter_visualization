# datacenter-layout-viewer

[![tests](https://github.com/MartinGallagher-code/datacenter_visualization/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/MartinGallagher-code/datacenter_visualization/actions/workflows/tests.yml)
[![PyPI](https://img.shields.io/pypi/v/datacenter-layout-viewer.svg)](https://pypi.org/project/datacenter-layout-viewer/)
[![Python](https://img.shields.io/badge/python-3.9%2B-blue.svg)](https://pypi.org/project/datacenter-layout-viewer/)
[![dependencies](https://img.shields.io/badge/dependencies-none-success.svg)](https://github.com/MartinGallagher-code/datacenter_visualization/blob/main/pyproject.toml)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg)](https://www.gnu.org/licenses/gpl-3.0.html)
[![REUSE status](https://api.reuse.software/badge/github.com/MartinGallagher-code/datacenter_visualization)](https://api.reuse.software/info/github.com/MartinGallagher-code/datacenter_visualization)

A very light datacenter viewer. One plain-text file describes the whole
datacenter — rooms, rows, racks, servers, and the logical networks between them
— compactly enough that a hyperscale campus fits on a single page. A second
append-only file carries test results, which the viewer paints over the layout
as any number of simultaneous color overlays. A wide TSV table —
`Timestamp  host  var1  var2 …`, which is what monitoring already writes — is
read as it stands, and a folder of them can be reloaded on a timer as a live
dashboard. Where the layout is not written yet, one can be read out of the
hostnames on request.

No build step, no dependencies, no server-side anything. Static files only.

**The project site, <https://martingallagher-code.github.io/datacenter_visualization/>,
runs the viewer on twelve of the examples below**, with pictures of each part of
it and a nine-line layout written from nothing, frame by frame. It is built
from `site/` and published by `.github/workflows/pages.yml` on every push to
`main`, with its pictures retaken each time.

**The book, *Datacenter Layout Viewer: A Guide and Reference*,** is this
manual as a paperback and an eBook for [Lulu](https://www.lulu.com): a guide
that starts from an empty file, and a reference to every key, results
column, URL parameter, command, flag and key press, with a glossary and an
index. It is built from `book/` by `node book/build.mjs OUT`, with its
examples read by the viewer's own parser and its pictures taken from the
viewer each time; [book/README.md](book/README.md) says how, and how an
edition is published. Its text is licensed CC BY-SA 4.0.

Current version **4.0.4** — see [CHANGELOG.md](CHANGELOG.md). One number
covers the viewer, the file formats and the tools; the formats are the
compatibility promise, so a file that loads with no warning today loads with
no warning on every later 4.x. How it is drawn can change in a minor version,
which says what draws differently; since 4.0.4 only a file that stops loading
or gets a new warning, or a tool flag removed or changed in meaning, takes a
new first number ([what a number means](docs/releasing.md#what-a-number-means)).
2.0.0 changed one thing from
1.x: a rack that says which way it faces now stands its footprint at its
front-left tile. 3.0.0 changed two from 2.x: a floor tile is written only
as `grid=` (`tile_row=` and `tile_col=` are no longer read), and
`footprint=` is a rack's width and depth seen from its face, so an east- or
west-facing rack's turns ([Before 3.0.0](#how-big-tile-and-footprint); see
its entry in the changelog). 4.0.0 changed one from 3.x: the floor behind
every rack that faces is hot, as far as the next rack or obstruction, not
only an empty line between two rows' backs, and `hot=` says which side
([Which way racks face](#which-way-racks-face-facing-and-hot-and-cold-aisles)).

## Run it

Any static file server works, and a clone is already the whole app:

```sh
python3 -m http.server 8000        # in the clone
# open http://localhost:8000/
```

Or install it, and get the server and the tools with it:

```sh
pip install datacenter-layout-viewer
dcviz serve                        # opens the viewer in a browser
dcviz serve --dir ~/layouts        # ... with that directory at /files/
```

The package has **no runtime dependencies** — it is the same static files
plus a hundred lines of `http.server` — and neither route is more supported
than the other. A server is not optional, though: browsers refuse to load ES
modules from a `file://` URL, so opening `index.html` directly gives a page
with dead buttons and a banner saying so.

The viewer starts empty. Load files with the **Load files…** button, from the
**Files** browser in the left panel, by dragging them onto the window, or with
URL parameters. Where the browser supports it (Chromium), the button reopens in
the directory it was last used in; elsewhere it is the ordinary file input:

```
http://localhost:8000/?layout=examples/gallery/enterprise/server-room.dc&results=examples/gallery/enterprise/results.tsv
```

**Start with [the gallery](examples/gallery/)**: seven realistic layouts of
the kinds of place people build, each modelled on published designs with
fictional names, and five of them with results that find something. A
hyperscale cloud hall (`examples/gallery/hyperscale/`), an AI training
cluster (`ai-cluster/`), a university's HPC cluster (`hpc/`), a colocation
hall with its meet-me room (`colocation/`), an enterprise server room
(`enterprise/`), a regional office's comms room (`edge/`) and a small
office's single rack (`single-rack/`). Its README says how to open each one
and what it shows.

Try the scale test: `?layout=examples/mega.dc` is a ~518,000-element
campus with ~1,150,000 cables, described in 75 lines, and `&view=plan` draws
its sixteen halls from above. A hall laid out by its
floor tiles opens seen from above with `&view=plan`:
`?layout=examples/tiles.dc&view=plan` (see [the plan view](#from-above-the-plan-view)),
`&tiles=off` opens it drawn in rows instead ([the tiles switch](#without-the-tiles-the-tiles-switch)),
`?layout=examples/small.dc&tiles=all&pack=on` draws a file with no
`layout=tiles` on its tiles, its racks packed in
([every room on its tiles](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)),
`&colorby=role` opens it with every device coloured by its `role=`
([colour by](#colour-by-each-device-by-its-group)),
and **Export plan** saves it as a drawing to scale, a DXF for CAD or a PDF
or SVG sheets to print ([on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)).

Or write a layout from nothing: **Edit layout** opens an editor under the
canvas that re-parses on every keystroke, so the floor plan, a per-kind tally
(`3 rows · 24 racks · 216 nodes`) and any warnings follow the line being
written. **Insert template** drops in a commented skeleton to start from,
**Compact** writes what is there shorter — ranges for lines that differ only
in their ids, checked to draw the same
([`dccompact`](#dccompact--the-same-floor-plan-written-shorter)) — and
**Download .dc** saves the result as a file. The same editor works on a loaded
file, which makes it the quickest way to learn what a line expands to. Drag
the bar along its top edge to make it taller or shorter; double-click the bar
to put it back.

With the editor open, a click on an element — a row of the **Structure** tree
or the element on the map, Ctrl/⌘/Shift-clicks included — also selects the
line that defines it, such as `rack R03 u=42`, and scrolls the editor to it,
so the line behind what you clicked is in front of you. Only the element's own
line is selected, not the lines indented under it. An element made by a range
shares its line with the rest of the range: clicking `u07` selects
`node u[01..20]`, and each element under `rack R[01..04]` selects the same
line as its twins in the other three racks, because that line makes all of
them and changing it changes all of them. A layout built from data is ordinary
text in the editor and works the same way. A closed editor stays closed: a
click does not open it. The editor takes the cursor so the selected line
shows, so **the next key typed replaces that line**, the viewer's own keys
(`f`, `0`, `+`, `-`, `p`, `/`, Space) included. **Escape** gives the keys back to
the floor plan, and **Ctrl+Z** (⌘Z) puts back a line replaced by mistake.

It works the other way round too: wherever the cursor is in the editor —
clicked into, moved with the arrow keys, or a run of lines selected — what
those lines make is **highlighted**, with a dashed cyan outline on the map,
in the front view and the plan view, and a cyan bar in the **Structure** tree,
which scrolls to it when none of it is in view. A ranged line highlights all
it makes: `rack R[01..04]` under `row A..D` is sixteen racks, and line 33 of
`examples/mega.dc` is 204,800 servers. The status bar says how many, and how
many boxes are drawn for them (`204,800 highlighted, drawn as 5,120`): what is
inside a closed container, or in a rack seen from above, is highlighted as
that container or rack, and in the tree a closed container holding any of it
is marked as well. A `#~detail PATH` line highlights the element at PATH, and
a `model NAME` line every element whose own line or details say
`model=NAME`. Comments, blank lines, `net`, `link`, `title`, `#~cable` and
`#~label` lines make nothing, so they clear it. The highlight is not the
selection: the Inspector, the picks, `f`, Space and the routes stay as they
are, so a click on `u07`, which selects its `node u[01..20]` line, highlights
all twenty and leaves `u07` selected. Moving the cursor to a line whose
elements are all off the screen pans the map to them, at the same zoom; a
click on the map or in the tree, and typing, never move it. While an edit
waits to be parsed (a quarter of a second) the highlight stays where it was,
then shows what the cursor's line makes now. **Escape** leaves it; closing
the editor clears it. An element the filter hides is not drawn. The tree has
at most 3,000 rows, and 250 under any one element, so a highlighted element
past those has no row to mark: the `… N more` line says how many of the rows
it leaves out are highlighted.

The editor completes as you type (or on **Ctrl+Space**): kinds at the start of
a line, then the keys that line takes, then values — enumerated ones like
`mode=` and `style=`, and ones harvested from the layout itself, so `role=`
offers the roles this file already uses and `+` offers its tags. **Syntax**
opens a reference panel beside the text with every construct as a
click-to-insert snippet.

## The layout file (`.dc`)

Indentation-based. Every line is `<kind> <id> [key=value ...] [+tag ...]`:

```
dc IAD1 name="Acme IAD1" +prod region=us-east

  room DH1 name="Data Hall 1"
    row A..D +compute
      rack R[01..06] u=42
        node tor at=42 role=tor +switch
        node u[01..20] role=server +x86 +gpu model=hgx-h100
```

Those eight lines are 504 elements: ranges expand (`A..D`, `R[01..06]`,
`u[01..20]`), and the children of an expanded line are created once per
expansion. That multiplication is what makes the biggest datacenter fit on a
page — the `examples/mega.dc` campus is 16 halls × 12 rows × 80 racks, most
of them 41 devices, from one nesting.

What is unique to one element or one cable — a serial number, a MAC, the
ports at a cable's ends — need not keep its line from being a range: it can
be written apart, at the end of the file, in [the details part](#the-details-part)
(`#~detail`, `#~cable`), and is applied from there as the file is read.

### Kinds

`dc`, `room`, `row`, `rack`, `node` get purpose-built layout (rows line racks
up on a shared floor; racks stack their children into real U-slots). **Any
other word works too** — `pod`, `hall`, `cage`, `suite` — and is drawn as a
generic container. There is no schema to declare.

Indentation is the structure, so a line indented one level too shallow
re-parents everything below it. The tell is a `node` that ends up containing
other elements — its rack sits empty with the "contents" drawn beside it —
and the parser reports it as a warning. Children sit deeper than their
parent; siblings align. (A deliberate container should be a non-node kind
like `chassis`, which nests silently.)

### Ranges

| Spec | Expands to |
|---|---|
| `R[01..20]` | `R01 R02 … R20` (zero-padding kept) |
| `u[1..40x2]` | `u1 u3 … u39` (step) |
| `A..H` | `A B … H` (letters; bare or bracketed — both ends must be the same alphabet, so `A..z` is refused rather than expanded through the punctuation between `Z` and `a`) |
| `[web\|db\|cache]` | `web db cache` (alternatives) |
| `r[1..2]-[a\|b]` | `r1-a r1-b r2-a r2-b` (cartesian) |
| `R[1..4,7..10]` | `R1 … R4 R7 … R10` (comma-separated segments) |

A spec that expands to nothing (`r[,]`) is reported: it would otherwise take
the line and everything indented under it away without a trace.

A mistake in a line's attributes is reported once for the line, naming what
was written (`"R[01..40]"`) rather than once for each of the forty racks it
became.

Segments are how numbering with holes stays on one line: racks 1–4 and 7–10
around a gap are `rack R[1..4,7..10]`, with the children written once instead
of once per block — see `examples/three-rows.dc`, which also pins sparse
U-slots the same way (`node [7..15x2,25..31x2] id=u{id} at={id}`).

### Placeholders

`{placeholders}` in attributes refer to enclosing elements:
`name="Hall {id}"`, `power=grid-{i}`, `{room}`, `{row}`, `{parent}`.
A kind names the nearest element of that kind, and on that kind's own line
the nearest is the element itself — so `{dcm}` on a `dcm` line is its own
id, the same as `{id}`: `dcm [1,2] name=dcm-{dcm}` names `dcm-1` and
`dcm-2`. Nothing is inserted between the text and the id, so the hyphen is
yours to write (`name=dcm{dcm}` is `dcm1`). The built-in names — `{id}`,
`{i}`, `{i0}`, `{n}`, `{seq}`, `{kind}`, `{parent}`, `{path}` — always mean
what they say here, even under a kind of the same name.

This is how flat hostname-style names work: `node u[01..40]
name={room}{rack}{id}` names every server like `wr12r06u15`, results files
can then target that name directly, and the row stays expressed by nesting
without appearing in the name — see `examples/hostnames.dc`.

Any whole-number placeholder takes a width: `{i:3}` is `001` and `{seq:2}`
is `07`, padded as a range written `R[01..20]` is. A value that is not a
number is left as it is.

A placeholder naming something not in scope is reported rather than left in
the text — `{rak}` for `{rack}`, or `{id}` in an id spec, where the id does
not exist yet — and the warning lists the names that line could have used.

### Numbering through the floor: `{seq}`

`{i}` starts again under every parent; `{seq}` carries on, counting every
element the line has made so far across all the copies of it. So racks
numbered uniquely across a floor are one block, not one per row:

```
row [1..4]
  rack [1..5] id=R{seq:2} u=42          # row 1: R01-R05, row 2: R06-R10, ...
    node u[01..40] role=server name={rack}{id}     # R07u15
```

`[1..5]` says how many racks each row has, `id=` gives each its number, and
`{seq:2}` pads it to two digits. The count keeps going however deep the
repetition goes: under `room [A|B]` the same rack line runs on to R40.
`examples/dual-plane.dc` numbers its pods' racks this way. `{seq}` belongs
on an attribute (`id=`, `name=`): an id spec is expanded before anything is
counted, so `rack R{seq}` is reported.

**Lines side by side share the count.** Lines of one kind in the same block
number as one, so a row can hold different racks in different places and
still be numbered straight through — here the middle four racks of each row
are network racks:

```
row [1..4]
  rack [1..8] id=R{seq:2} u=42              # R01-R08
    node u[01..40] role=server
  rack [1..4] id=R{seq:2} u=42 +network     # R09-R12, the middle four
    node agg[1..4] u=2 role=agg
  rack [1..8] id=R{seq:2} u=42              # R13-R20; row 2 is R21-R40
    node u[01..40] role=server
```

Only lines that use `{seq}` take a number — a `node tor` line beside a
numbered server line does not use one up.

**Starting again in every room.** `seq=room` on a line gives it one count
per room: racks numbered R01–R80 in each room, however many dcms or systems
repeat the rooms, the way `scope=room` groups a link rule. Any enclosing kind
works — `seq=row`, `seq=dcm` — and what is counted is kept per kind, so racks
and servers numbered per room keep two counts. Lines sharing a `seq=room`
share the count within the room, so a row split into three rack lines still
runs in order:

```
dcm [1..2] name=dcm-{dcm}
  room [1..2] name="Room {room}"
    row [1..4]
      rack [1..8] id=R{seq:2} seq=room u=42           # R01-R08 ... in every room
      rack [1..4] id=R{seq:2} seq=room u=42 +special  # R09-R12
      rack [1..8] id=R{seq:2} seq=room u=42           # R13-R20, then R21- in row 2
```

Any other word names a count instead: `seq=net` keeps network racks
numbered N1, N2, … apart from the racks beside them, and lines anywhere with
the same name share one count.

### Lines that apply only in some places: `if=`

`if=` on a line makes its elements only where the condition holds, so one
block for four rows can still give the first row something the others do
not have — here rack 12 is filled in row 1 and stands empty in rows 2–4:

```
row [1..4]
  rack [1..11] id=R{seq:2} seq=room u=42
    node u[01..40] role=server
  rack 12 id=R{seq:2} seq=room u=42 if={row}=1      # row 1: R12, filled
    node g[01..10] u=4 role=server +gpu
  rack 12 id=R{seq:2} seq=room u=42 if={row}!=1     # rows 2-4: R32, R52, R72, empty
  rack [1..8] id=R{seq:2} seq=room u=42
    node u[01..40] role=server
```

A condition is `{placeholder}=value` or `!=`, and several joined by commas
must all hold (`if={room}=1,{row}=1` is only the first row of room 1). A
value may list alternatives (`{row}=1|3`) and use `*` and `?` as a selector
does; matching ignores case. An element not made gives its `{seq}` number
back, so the numbers stay in order, and anything indented under it is not
made either. A condition that cannot be read is reported and ignored, and
`if=` is not kept among the attributes of what it made.

### Attributes and tags

- `key=value` attributes are free-form and **inherit** downward (children see
  the parent's `region=us-east` unless they override it). Layout-only keys
  — `id`, `name`, `u`, `at`, `cols`, `dir`, `gap`, `align`, `seq`, `if`,
  [`cell`](#an-element-at-a-numbered-cell-cell), and the
  [floor tile](#racks-at-their-floor-tiles-layouttiles) keys `layout`,
  `tile_start`, `grid` and `front_grid` — do not inherit.
  (`layout=tiles` on a line above the rooms still
  [reaches every room beneath it](#once-for-the-whole-site-layouttiles-above-the-rooms),
  with `tile_start=` and `tile=` beside it: they make those rooms tile rooms,
  not attributes of what is in them.)
  [`spread`](#as-wide-as-the-parent-spread) is the one layout key that does,
  and [`facing`](#which-way-racks-face-facing-and-hot-and-cold-aisles),
  which way a rack's front is, inherits too: on a row, it is every rack's in it.
  So does [`flush`](#where-in-its-tiles-a-rack-stands-flush), where in its
  tiles a rack stands, each of its two halves on its own.
  So, in its own way, does [`footprint`](#how-big-tile-and-footprint): on a
  row or a room, it is the floor every rack in it covers that does not give
  its own.
- An element's attributes and tags may also come from an
  [`apply` rule](#settings-by-selector-apply), which gives them to every
  element its selector picks, or from its
  [model](#device-models-a-datasheet-written-once). Its own line wins over
  both, and a rule over a model.
- Attributes the viewer does not draw are still worth writing: they show in
  the inspector, and other tools read the same file. `nic_gbps=` on servers
  and `uplinks=` / `uplink_gbps=` on racks are the hardware binnacle's
  [`reckon`](#reckon--binnacle-grades-a-run-against-the-hardware) grades a
  test run against — one `nic_gbps=25` on a row covers every server in it.
  What the viewer itself draws as capacity is `gbps=` on a net or a link
  rule — see [Capacity](#capacity-what-a-cable-carries).
- **An element's attributes and tags can also come from a `#~detail` line**
  at the end of the file, by its path — the same as writing them at the end
  of its own line, inheritance and all. That is how a serial or an asset tag
  on every server leaves the server lines free to be one range: see
  [the details part](#the-details-part).
- `+tag` tags are free-form keywords; every element can carry many, and every
  element also carries its ancestors' tags. `+a,b,c` adds three at once. One
  tag means something to the viewer: [cable load](#cable-load-where-a-flow-metric-lands)
  forwards traffic only through elements tagged `+switch`.
- Rack children: `u=4` gives a node 4 U of height, `at=42` pins it to a slot;
  unplaced children auto-fill the lowest free run of slots. A node that lands
  above the rack's declared `u=` height is reported as a warning — `at=42`
  only fits a rack at least 42 U tall. A rack with nothing in it is drawn as
  an empty rack, as tall as its slots, rather than as a collapsed stub.
- **`u=` is an element's height, in U, everywhere** — the scale racks are
  drawn to, where one U is the height of a 1U server. On a rack it is how
  many slots the rack has, and on a rack's child how many it fills, as
  above. Outside a rack, a device is exactly that tall (`node pdu u=4` in a
  cage) and a container is *at least* that tall (`cage C u=60`): what its
  children need always fits. A row made taller than its racks keeps them
  standing on the floor, with the room above. A collapsed container keeps
  its compact size whatever its `u=`.
- **`w=` is its width, in U, on the same scale** — what `u=` is to height:
  a device outside a rack is exactly that wide (`node PANEL w=96 u=8`, a
  patch panel as wide as the racks it serves), and a container is *at
  least* that wide. A rack and what is
  in it keep the rack's width, and a collapsed container its compact size.
  It is not inherited.
- `cols=2` / `dir=x|y` / `gap=` shape generic containers — `gap=0` packs
  children with no gutter, and omitting it keeps the per-kind default.
  Children are drawn in the order the file lists them, unless one names its
  cell with [`cell=`](#an-element-at-a-numbered-cell-cell).
- `align=center` (or `right`; `left` is the default) places each line of a
  container's children across the room it has — a narrow network layer
  centred over the racks below it. In a container where a child names its
  cell, it moves the whole grid as one block, so the columns stay lined up.
  An `align=` that is not one of those is reported and laid out from the left.
- A **row** lays its racks out in one line, until it says otherwise:
  `cols=` or `dir=y` makes it a grid like any other container. That is how a
  row carries a network layer above its racks — `cols=1` stacks the two, and
  `dir=x` on each keeps its own contents in one line:

  ```
  row [1..4] name="Row {row}" cols=1 align=center
    network dir=x
      spine [1..4] name=spine-{spine} role=spine
    servers dir=x
      rack [1..20] id=R{seq:2} u=42
        node u[01..40] role=server
  ```
- The numbers are checked: `u`, `w`, `at`, `size` and `cols` must be whole and
  between 1 and 1000 (`gap` from 0), `cell` whole and between 1 and 100000,
  and a net's `width` between 0.1 and 100. Anything else
  is reported and ignored rather than quietly coerced — `u=1e9` used to read
  as 1 and `u=-5` drew a rack of negative height.

### Settings by selector: `apply`

An `apply` line gives settings to every element a selector picks, so racks
named alike say what they share once, with nothing written on their own
lines (3.7.0). The selector comes first, written as a
[link rule's](#networks) is; the settings and tags after it are the ones an
element's own line takes:

```text
model NET800 footprint=800x1200mm

apply kind=rack,id=A_HC_*            footprint=600x1200mm facing=south
apply kind=rack,id=A_HC_8?           footprint=600x1070mm
apply kind=rack,id=*_NET_*,!+legacy  model=NET800

room HC42 layout=tiles tile=600mm
  row R
    rack A_HC_45 u=48 grid=R154                  # 600 x 1200 mm, facing south
    rack A_HC_80 u=48 grid=R156                  # 600 x 1070 mm: the later rule
    rack A_HC_65 u=48 grid=R158 footprint=1x1    # its own line wins
    rack R_NET_1 u=48 grid=R160                  # NET800's 800 x 1200 mm
    rack R_NET_2 u=48 grid=R163 +legacy          # one tile: no rule picks it
```

- **What it picks** is what a `link` selector picks: `*`, `?` and ranges in
  any part, `kind=`, `id=`, `name=`, `path=`, `+tag`, `^tag`, any
  `key=value` (inherited values count), `!` for "not", `|` for "or" and `,`
  for "and". Write `kind=rack,id=...` rather than a bare `A_HC_*`: a bare
  name also picks everything in a rack it names, and a `footprint=` given to
  a device in a rack is reported, as it would be on the device's own line.
- **An element's own line wins**, its `#~detail` line included. Then come its
  rules, then its [model](#device-models-a-datasheet-written-once), then what
  the lines above it say: a rule's `footprint=` is the rack's own, over its
  row's, and a rule may give a `model=`, whose settings then apply as if the
  rack's line named it. What a rule gives inherits downward as the rack's
  own attributes do, so a `color=` on the racks colours what is in them.
- **Where two rules say one setting, the later line wins**, setting by
  setting: a rule for a few racks goes below the one for all of them. Tags
  add up.
- **A rule picks elements by what their lines say**, and by their models:
  not by what another rule gives them. So a rule may not give `id=`, `if=` or
  `seq=`, which decide which elements there are and what they are called;
  one that does is reported and the setting ignored.
- **A file with `apply` lines is made twice**: once without them, to find
  what each picks, and once with what they give. It takes about twice as
  long to open, however many rules it has: `examples/mega.dc`, half a
  million elements, takes 6.6 s to read here as it is and 11.6 s with one
  rule, 12.2 s with twenty. A floor of a few thousand racks is still well
  under a second.
- **It is checked once, on its own line**, as a model line is: a setting
  that cannot be read, a rule with no selector or no settings, and one whose
  selector picks nothing are each reported there. An `apply` line holds
  nothing: lines indented under one are read as if they were not.
- `apply` goes where `net`, `link` and `model` go: at the top of the file or
  among them, not indented under an element. Before 3.7.0 it was a kind like
  any other word (a container called `apply`); a file that used it so now
  reads it as a rule.
- **The inspector says what each element took**: `applied  line 1:
  footprint=600x1200mm`, the rule's line and only what its own line or a
  later rule does not say instead. In a tile room the footprint's line says
  so too: `covers  Q154 to R154 · … · footprint=600x1200mm from apply line 1`.
  Edit layout highlights, for a rule's line, every element its selector
  picked, and colour by says `color= from apply line N`.
- The editor completes a selector after `apply` and the settings after it,
  never `id=`, `if=` or `seq=`, and its Syntax panel has a **Rules: apply**
  section. `dccompact` keeps `apply` lines as written, and every attribute a
  selector reads on its elements' lines.

### As wide as the parent: `spread=`

`spread=yes` on a line makes that element, and everything beneath it, take
the width its parent has, with what is in it spaced evenly across that
width. `spread=no` turns it off for an element and everything beneath it,
and a `spread=yes` further down turns it on again, so any part of the
hierarchy can be switched either way.

```
dc IAD1
  room DH1 spread=yes
    row A
      rack R[01..06] u=42
    row B
      rack R[01..03] u=42
    row C spread=no
      rack R[01..02] u=42
```

Row A is the widest, so it sets the room's width. Row B is drawn as wide as
row A, its three racks running from one end of the row to the other with
equal gaps between them. Row C, with `spread=no`, is drawn as it would be
without any of this.

- **As wide as its parent:** an element that spreads, and is alone on its
  line of its parent's children (rows stacked in a room, a network layer
  stacked over its racks with `cols=1`), is drawn as wide as the room inside
  its parent when it is narrower.
- **Its contents evenly spaced:** each line of children of an element that
  spreads runs across its whole width: the first at its left edge, the last
  at its right, and the same gap between each pair. A line of one child that
  cannot widen stays where `align=` puts it.
- **Only widths move.** No height, line or order changes, so nothing moves up
  or down the page.
- **What keeps its size:** a rack and what is in it (its width and its U
  slots), a device — anything with nothing in it, `w=` included — a closed
  container, and a [`layout=tiles`](#racks-at-their-floor-tiles-layouttiles)
  room and everything in it.
- **In a grid with a [named cell](#an-element-at-a-numbered-cell-cell)** the
  columns stay lined up: the spare width is shared equally between the
  columns, so the last one ends at the right edge. Children widen only in a
  grid of one column, where each is alone on its line.
- **A file without `spread=yes` draws exactly as before.** A value other than
  `yes` or `no` (in any case) is reported on its line and read as `no`, for
  that element and beneath it.
- **It stays on the element's own line.** A [`#~detail`](#the-details-part)
  line may not set it, and `dccompact` keeps it on the line.
- **Older viewers** read it as an ordinary attribute, show it in the
  inspector, and draw as before.

### An element at a numbered cell: `cell=`

A container draws its children in a grid, `cols=` to a line, in the order
the file lists them. An element whose line says `cell=` stands at that cell
of its parent's grid instead. Cells are numbered from 1 at the top left,
left to right along the first line, then on along the next line down; every
sibling that names no cell fills the free cells in file order, top left to
bottom right, skipping the taken ones.

```
dc DC cols=3
  room 1 cell=3
  room 2
  room 3
  room 4
  room 5
```

Room 1 takes cell 3, so the first line is rooms 2, 3 and 1, and the second
rooms 4 and 5. With `cell=6` instead, the first line is rooms 2, 3 and 4,
and the second room 5, an empty cell, and room 1 on the right: the four
other rooms fill cells 1 to 4, and cell 5 is left empty.
`examples/cells.dc` is that floor, cabled, with a rack placed the same way
in a row.

- **At any level.** A room in a `dc`, a row in a room, a rack in a row, a
  node in a cage: the number always counts in the element's own parent's
  grid. It is not inherited, so a room's cell places the room and nothing in
  it.
- **The parent's columns, whatever they are.** Where the parent says
  `cols=`, that many to a line. Where it does not: one column in a room, one
  line in a plain row or with `dir=x`, one column with `dir=y`, and about the
  square root of how many children are shown anywhere else (five: three to
  a line). That last one changes as children are added or filtered away, so
  a numbered cell in such a container can move when its siblings do; give
  the container `cols=` to pin it.
- **A true grid.** As soon as any child of a container names a cell, the
  container is drawn as a grid whose columns line up: each column as wide as
  its widest child, each line as tall as its tallest. An empty cell is a gap
  as big as its column and line, and a column or line with nothing in it at
  all is as big as the biggest child. A container where no child names a
  cell is drawn exactly as before.
- **A cell past the last child grows the grid**: `cell=12` with `cols=3`
  makes four lines, the cells between left empty. In one line (`dir=x`, a
  plain row) it lengthens the line.
- **One element per cell.** A second sibling naming a cell already taken is
  reported, naming both and the cell; the first listed keeps it, and the
  second fills the next free cell. A range line such as
  `room R[1..5] cell=3` gives all five the same cell and is reported once;
  `cell={i}` gives each its own.
- **Hiding.** When the filter hides an element that names a cell, its cell
  stays empty, so nothing else moves. Siblings that name no cell close up
  when one of them is hidden, as they always have. A collapsed child keeps
  its cell (its column may narrow).
- **The most precise placement wins.** A named cell beats file order, and a
  [floor tile](#racks-at-their-floor-tiles-layouttiles) beats a named cell:
  in a `layout=tiles` room the tiles place every rack and rows are drawn
  around them, so a cell there is not used, and not reported. Inside a rack,
  U slots place everything (`at=`), so a cell there is reported and ignored,
  as is one on the top line of the file, which has no parent.
- **It stays on the element's own line.** A [`#~detail`](#the-details-part)
  line may not set it, and `dccompact` keeps it on the line.
- **Older viewers** read `cell=3` as an ordinary attribute, show it in the
  inspector, and draw in file order.

### Racks at their floor tiles: `layout=tiles`

A room is normally drawn the way its file lists it: rows stacked, racks side
by side in each. A room whose line says `layout=tiles` is drawn as its floor
is instead: each rack stands at its floor tile, from `grid=` on the rack's
own line — the letters of its row of tiles, down the side of the hall, and
then its tile number along the top: `grid=R154`. Where the rack is listed
in the file makes no difference, and nothing is read out of its name: the
viewer reads only `grid=`. (NetBox's tile is a rack's front left, seen from
its face. For a rack bigger than one tile that says which way it faces,
that is the tile the viewer [counts its footprint from](#how-big-tile-and-footprint)
too, so NetBox's tiles go in as given; [`anchor=`](#which-corner-its-tile-is-anchor)
names another corner where an inventory gives one.)

```
dc B42 name="Building 42"
  room HC42 name="Hall HC" layout=tiles
    row R
      rack AI_HC_42_R154_73 u=48 serial=SN0154 status=active grid=R154
        node tor at=48 role=tor +switch
      rack AI_HC_42_R156_74 u=48 serial=SN0156 status=active grid=R156
    row T
      rack AI_HC_42_T150_75 u=48 serial=SN0150 status=active grid=T150
```

Rack R156 stands two tiles along from R154, with tile R155 an empty gap
between them, and row T two lines down, with row S an empty line between.
`examples/tiles.dc` is a small hall drawn this way, cabled.

**How `grid=` is read:** the letters at the front are the row of tiles, the
number after them the tile along the row. `grid=r154`, `grid=AA12`,
`grid=R-154` and `grid=R_154` all read (a `-` or `_` between the two is
allowed). **`front_grid=` is another name for it**, the same setting, read
exactly as `grid=` is, wherever `grid=` is: `front_grid=R154` stands a rack
where `grid=R154` does, `anchor=` and `shift=` included. A line with both
that name different tiles is reported once, and `grid=` is used; naming the
same tile (`grid=R154 front_grid=r-154`), nothing is said. A warning about
the tile names the key the line wrote.

```
      rack AI_HC_42_R154_73 u=48 front_grid=R154
```

**`tile_row=` and `tile_col=` are no longer read** (since 3.0.0): the row and
the number written apart, as `tile_row=R tile_col=154`, are written
`grid=R154`. In a tile room a line that still gives either is reported once,
and they place nothing: where the line gives both and no `grid=`, the
warning names the `grid=` to write (`tile_row=R and tile_col=154 are no
longer read (3.0.0): write grid=R154 in their place -- ignored, so it is
drawn beside the grid`), and the rack is drawn beside the grid until it is
written; where the line has a `grid=` too, it stands at its `grid=`. A row,
a cable tray, a line inside a rack and a `#~detail` line that give them are
reported once too. In a room drawn as rows nothing is said, as there tile
values are notes. [Before 3.0.0](#how-big-tile-and-footprint) says how to
convert a file.

- **The view is from the front, as everywhere else** (until you turn to
  [the plan view](#from-above-the-plan-view)): one row of tiles is a
  line of rack faces, and the next row of tiles the next line down the page.
  An empty tile is a gap one rack wide, and an empty row of tiles a gap as
  tall as a line of racks, so the drawing is true to the floor. Where racks
  say which way they face, an aisle between them is
  [marked hot or cold](#which-way-racks-face-facing-and-hot-and-cold-aisles)
  in its gap, as from above.
- **Rows of tiles are letters, repeated past Z:** A to Z, then AA, BB … ZZ,
  then AAA … — rows 1 to 26, 27 to 52, 53 to 78. Case does not matter. No
  letter is skipped in the count: a letter no rack names, I and O included,
  is an empty row. The tile number is a whole number from 1.
- **The room is as big as its outermost racks** — its lowest and highest
  rows of tiles and tile numbers — unless its line says how big it is
  ([`extent=` or `outline=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)), and shows its row letters down its
  side and its tile numbers along its top.
- **`tile_start=` names the corner where tile A1 is**: `top-left` (the
  default), `top-right`, `bottom-left` or `bottom-right`. Letters then run
  down or up the page from that corner, and numbers across from it; the
  letters and numbers drawn on the room's edges show which way.
- **Rows may stay in the room**, as above, as a level between the room and
  its racks (so may any other container). The tiles say where every rack
  stands, and each row is drawn as the smallest box around its racks. It is
  still picked, searched, filtered and closed, and keeps its path, its
  `{row}` placeholder, its `scope=row` link rules and the values its racks
  inherit from it. Rows are drawn first and the racks over them, so where
  two rows' racks interleave, no rack is painted over.
- **Nothing moves when something is hidden.** A closed row covers the tiles
  its racks stand on, and opens again where it was; a rack the filter hides
  leaves its tile empty. Cables, overlays and search work as anywhere else,
  and a cable joins a rack where it stands.
- **Racks may share a tile where they fit, but never overlap.** A rack
  with no [`footprint=`](#how-big-tile-and-footprint) fills its tile, so a
  second rack on it is reported, naming both racks and the tile: the first
  listed keeps it. Two smaller than a tile may stand on one side by side,
  and a row of 800 mm racks closes up end to end on 600 mm tiles (see
  [Racks that share a tile](#racks-that-share-a-tile-and-flushmagnetic)).
  A [device standing on the floor](#equipment-on-the-floor-a-device-at-its-tile)
  takes its place the same way.
- **What cannot stand on a tile is drawn beside the grid**, to its right,
  and reported: a rack with no `grid=` or one that cannot be read, a rack
  that fits nowhere in its tiles beside what stands there, and anything else in the room that holds no rack
  on a tile (a row whose racks have no values is drawn there whole, as a
  row, and a device that gives no tile is drawn there without a word).
  The **pack** switch in the **View** menu stands those racks on free tiles
  inside the room instead, each with a dashed edge, without changing the
  file ([pack](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).
- Each problem is one warning on its line: a `grid=` that is not letters and
  then a number, whose letters are not a row of tiles (one letter, or one
  letter repeated) or whose number is out of range (more than ten letters, a
  number over 10000, or 0), `grid=` and `front_grid=` naming different
  tiles, `grid=` or `front_grid=` on a line that is neither a rack nor a
  device outside any rack, `tile_row=` or `tile_col=` (above),
  `tile_start=` that is not a corner or is on a line that
  is not a tile room and does not say `layout=tiles`, and `layout=` with any
  value but `tiles` or `rows`, or on a line that is neither a `room` nor
  [above one](#once-for-the-whole-site-layouttiles-above-the-rooms). What [`tile=` and `footprint=`](#how-big-tile-and-footprint),
  and [the floor's own keys](#the-floor-itself-extent-outline-columns-doors-and-nogo), report is listed with them.
- **A tile beats a [named cell](#an-element-at-a-numbered-cell-cell):** in a
  tile room, `cell=` places nothing and is not reported.
- **A tile stays on its rack's own line.** A [`#~detail`](#the-details-part)
  line may not set `grid=`, `front_grid=`, `footprint=`, `anchor=`, `layout=`,
  `tile_start=`, `tile=`, `facing=`, `extent=`, `outline=`, `columns=`,
  `doors=` or `nogo=`: they say where, how big and which way, as `u=` and
  `at=` do. `dccompact` keeps them on their lines, and says a tile is why
  two rack lines did not merge.
- **A file without `layout=tiles` draws exactly as before**, tile values or
  not — they are notes in the inspector until the room, or a line above it,
  asks for them — and an older viewer ignores the keys and draws the racks
  in file order.
- **To see a tile room in rows without editing the file**, set the
  **tiles** switch in the top bar's **View** menu to **off**: every tile room is then drawn as if no
  line said `layout=tiles` ([the tiles switch](#without-the-tiles-the-tiles-switch)).
  **Every room** does the opposite: every room is drawn on its tiles, as if
  every room said `layout=tiles`
  ([every room on its tiles](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).

#### Once for the whole site: `layout=tiles` above the rooms

`layout=tiles` need not be repeated on every room line. Written on the `dc`
line — or on any line with room lines beneath it, such as a `building` or a
`floor` — it makes **every room beneath that line a tile room**, exactly as
if each room line said it: the same tiles, the same plan view, the same
Export plan and the same warnings. `tile_start=` and `tile=` written beside
it reach those rooms too, so one line says where tile A1 is and how big a
tile is for a whole site, as an inventory such as NetBox exports it.

```
dc B42 name="Building 42" layout=tiles tile_start=bottom-right tile=600mm
  room HC42 name="Hall HC" extent=A1..Z160
    rack AI_HC_42_R154_73 u=48 grid=R154
  room HD43 name="Hall HD" tile=24in
    rack AI_HD_43_C12_01 u=48 grid=C12
  room MMR name="Meet-me room" layout=rows
    rack MMR01 u=42
```

- **The nearest says.** A room's own `layout=` wins over any line above it,
  and the nearest line above a room wins over one further up; the same for
  `tile_start=` and `tile=`, each on its own. Above, Hall HD has 24-inch
  tiles and Hall HC the dc's 600 mm, and both have tile A1 at the bottom
  right. A room inside a tile room is a tile room of its own, as it would be
  under any line that says `layout=tiles`.
- **`layout=rows` turns it off for one room** (or for every room beneath a
  line that says it): the room is drawn as its file lists it, rows stacked,
  as a room is with no `layout=` at all. Above, the meet-me room's racks have
  no tiles, and are drawn in rows rather than beside an empty grid.
- **Only a `room` is a tile room.** A `hall`, `cage` or any other container
  beneath the line is not made one; a line that says `layout=` with no room
  line beneath it — a row, a rack, a device, or a dc whose containers are
  all halls — is reported once, and changes nothing.
- **The floor itself stays on its room's line.** [`extent=`, `outline=`,
  `columns=`, `doors=` and `nogo=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)
  describe one room's floor, so on a line above the rooms that says
  `layout=tiles` each is reported and ignored. On a room that takes
  `layout=tiles` from above they are read as on one that says it itself.
- **It stays on its line.** None of the three becomes an attribute of what
  is beneath it — a row or rack under the dc line does not show
  `layout=tiles` — a `#~detail` line may not set them, and `dccompact` keeps
  them where they are written. The [inspector](#the-viewer) on a room that
  is a tile room because of a line above it says so, naming that line, as
  `floor: tiles · from dc Building 42`, with the line its `tile_start=` or
  `tile=` came from, where that is not its own.
- **What reads differently:** only a file with `layout=tiles` on a line
  above a room. Before 1.80.0 that line was reported (`layout=tiles is for a
  room line`) and the rooms drawn in rows; so was `layout=rows`. The one
  exception is a room inside a room that says `layout=tiles`, which is now a
  tile room too.

#### From above: the plan view

Drawn from the front, a line of tiles is a line of rack faces, each as tall
as its 42 U, so a hall comes out several times deeper on the page than it is
on the floor. The **Plan** half of the **Front | Plan** switch in the top
bar (or the **P** key, or `?view=plan` in the address) draws every `layout=tiles` room from above
instead, as a floor plan:

- **The tiles are square and touch**, and each rack is the square of the
  tile it stands on (or as much of the floor as its
  [`footprint=`](#how-big-tile-and-footprint) says), so the hall is as deep
  on the page as it is wide on the floor. Empty tiles are gaps a tile big, an empty row of tiles is an aisle a
  tile deep, the floor's tiles are outlined under the racks, and the row
  letters and tile numbers run from the `tile_start=` corner as before.
- **A rack is one block**, as a closed rack is: its name, and the readings
  of everything in it painted across it. Cables, flows, findings and
  taken-out marks land on its square; selecting a server in the Structure
  tree outlines its rack. A rack that says which way it faces
  ([`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles)) has a
  bar along its front edge, and its aisles are marked hot or cold (as they
  are from the front). A
  [device on the floor](#equipment-on-the-floor-a-device-at-its-tile) is a block on its tiles the same way.
- **The floor itself is drawn under them** where the room's line describes
  it ([`extent=`, `outline=`, `columns=`, `doors=` and `nogo=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)):
  walls round it, the building's columns, its doors and the tiles kept
  clear.
- **Rows keep their frames** around their racks, the band with a row's name
  just above its racks: in the aisle, where there is one, and under the
  racks of the line above where there is none (pick the row, or read the
  letters down the side). A closed row covers its racks' tiles, and what has
  no tile is drawn beside the grid, its racks as squares too.
- **The elevations are a switch away.** The same button, which reads
  **Front view** while the plan is shown, or **P** again, goes back to the
  front view and keeps the same place on the screen: the selection, if it is
  in view, otherwise whatever was under the middle of the canvas. A
  **double-click on a rack** in the plan goes to the front view fitted to
  that rack, its devices in their slots; a double-click on anything else
  opens or closes it, as ever.
- Only tile rooms change: any other room, in the same file or not, is drawn
  from the front either way. **A layout with no `layout=tiles` room has no
  Plan view button at all**, nor has the empty viewer: it shows as soon as a
  layout with a tile room loads, or one is written in Edit layout, and goes
  again when the last one does. Nor is it shown while the
  [**tiles** switch](#without-the-tiles-the-tiles-switch) is off, when there
  is no tile room to draw from above. Set to **every room**, every room is a
  tile room, and the button is there for any layout with a room. There, **P** and `?view=plan` do
  nothing, and the front view is drawn. A `?view=` that is neither `plan`
  nor `front` is reported, and the front view is drawn.
- **Coloured by a group** ([colour by](#colour-by-each-device-by-its-group)),
  a rack is drawn in the colour of the group most of its devices are in:
  by `role=`, a rack of servers with a switch at the top is a server's
  colour. The key and the inspector say which.
- **To print it, or open it in a CAD program**, use **Export plan** beside
  the button: the same rooms as a drawing to scale, in DXF, or as a PDF or
  SVG sheets ([on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)).

#### Without the tiles: the tiles switch

A tile room is drawn true to its floor, with a gap for every empty tile and
every empty row, so a sparse hall comes out large, its racks far apart. The
**tiles** switch in the top bar's **View** menu chooses which rooms are drawn
on their tiles. It has three settings:

- **as the file says**, the default: the rooms the file says `layout=tiles`
  of, on their own line or a line above them, and no others.
- **every room**: every room in the file, as if every one said
  `layout=tiles` ([below](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).
- **off**: none. Every `layout=tiles` room in the file — in every building,
  whether its own line says `layout=tiles` or a line above it does — is drawn
  in rows, exactly as the same file would be with `layout=tiles` taken out:
  rows stacked, and racks side by side in the order the file lists them.
  Set back to **as the file says**, the tiles come back as they were.

With tiling off:

- **Only the drawing changes.** The file, Edit layout, the Structure tree,
  the warnings and the inspector stay as they are: a tile room is still a
  tile room, with its tiles in the inspector. The filter, overlays and
  cables work as ever, the cables joining the racks where they are now
  drawn. Rooms that are not tile rooms are drawn the same either way.
- **What only tiles draw goes while it is off:** the gaps for empty tiles
  and rows, the row letters and tile numbers, the hot and cold aisles, the
  "no tile" heading over what stands beside the grid, the
  [labels on the floor](#labels-words-of-your-own-on-the-drawing), and the cable
  trays round the walls. A tray's line is drawn as a box in its room, as it
  is in a room without `layout=tiles`. A closed or filtered row no longer
  keeps its racks' tiles empty either: what comes after it closes up, as in
  any row.
- **The plan view draws only tile rooms**, so with tiling off it has
  nothing to draw. Turning tiling off in the plan view goes back to the
  front view, the **Front | Plan** switch is not shown, and **P** does nothing
  until the tiles are back on. **Export plan** still works: it draws the
  tile rooms from the file, not from the screen.

Either way:

- **The same place stays on the screen**, as with Plan view: the selection,
  if it is in view, otherwise whatever was under the middle of the canvas.
- **It is there with any layout**, a room in it or not, but not in the empty
  viewer.
- **It is not kept for next time.** It holds while the page is open, for
  every layout loaded into it, and every page opens as the file says.
  `?tiles=off` in the address opens with tiling off, as
  `?layout=examples/tiles.dc&tiles=off`, and `?tiles=all` with every room
  tiled. `?tiles=off` wins over `?view=plan`, which is then reported, and a
  `?tiles=` that is not `on`, `off` or `all` is reported and the layout is
  drawn as the file says.

#### Every room on its tiles, and the racks with none packed in

A file can give its racks `grid=` values without saying `layout=tiles`: one
written for an older viewer, say, or one whose tiles are not checked yet.
The **tiles** switch set to **every room** draws it on its tiles anyway,
without editing it: every room in the file is read as if its line said
`layout=tiles`, with the same tiles, the same row letters and numbers, the
same [`tile_start=`](#racks-at-their-floor-tiles-layouttiles) corner and the same
floor (`extent=`, `outline=`, `columns=`, `doors=` and `nogo=`) as if the file
said so. A room written `layout=rows` is tiled too, since it is the room's
own line that is overridden. Racks with no `grid=` are drawn beside the
grid, under **no tile**, as in any tile room, and the
[plan view](#from-above-the-plan-view) and **Export plan** are there for it.

- **The warnings are the file's**, read as the file says: switching to
  every room adds none, takes none away, and does not warn of the racks
  with no tile. They are the ones the file has when it is opened.
- **The inspector says why a room is tiled**: the room's **floor** line reads
  `tiles · every room, from the View menu: its file does not tile it`.
- **The View menu's dot lights** while it is set to anything but
  **as the file says**.
- **Export plan draws what the screen does:** every room, from above, and
  never a rack that only **pack** put on a tile (below), since the file
  gives it none. `dcplan`, which reads only the file, is unchanged.

**pack**, under **tiles** in the **View** menu, stands the racks that have
no tile — no `grid=`, or one they cannot stand at — on free tiles inside
their room, in place of beside the grid. It is off until ticked, and there
only while a room is drawn on its tiles. Ticked:

- **A rack goes where its row says.** A rack listed in a row whose other
  racks are on tiles takes the nearest free tile along that row's line,
  next to the rack listed before it (or after it) — so `r2`, listed between
  `r1` on A1 and `r3` on A3, stands on A2. A row with no rack on a tile at
  all is given a line of its own, a free line with a free line either side
  (an aisle), its racks side by side in the order the file lists them; the
  next such row takes the next free line. Racks still left over take the
  first free tiles in the room, line by line.
- **Never where nothing may stand**: off the floor, on a column, in a door's
  swing, on a `nogo=` tile, or on a tile a rack or a device stands on. A
  rack keeps its [`footprint=`](#how-big-tile-and-footprint) and its
  [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles), and
  stands in its tiles as [`flush=`](#where-in-its-tiles-a-rack-stands-flush)
  says. A room with no walls grows its tiles to fit; a room whose floor is
  full leaves what does not fit beside the grid.
- **Each packed rack has a dashed edge**, and the inspector says where it
  stands and why: `tile A2 · placed by pack, its line gives none`. Nothing
  else changes: the file, the warnings and the rack's own tile values are
  as they were, and a rack on a tile the file gives is never moved.
- **Only racks are packed.** A device standing on the floor with no tile
  stays beside the grid.
- **A cable tray round the walls** of a room with no walls goes round the
  tiles as pack grew them, and the run the inspector gives it, for
  ordering it, is the length of that ring, from the front or from above.
  Export plan and `dcplan` still draw and measure it from the file.
- **Turning it off puts them back** beside the grid, and the same place
  stays on the screen. `?pack=on` in the address opens with it ticked, as
  `?layout=examples/small.dc&tiles=all&pack=on`; a `?pack=` that is not
  `on` or `off` is reported. It is not kept for next time.

#### How big: `tile=` and `footprint=`

Every rack covers one tile unless it says otherwise, and the tiles have no
size of their own: a 600 x 1200 mm rack, which really stands on two tiles,
and an 800 mm network rack both come out as one 600 mm square. Two values
put the real sizes in:

```
  room HC42 name="Hall HC" layout=tiles tile=600mm
    row Q
      rack AI_HC_42_Q157_68 u=48 grid=Q157 footprint=1x2
      rack AI_HC_42_Q158_69 u=48 grid=Q158 footprint=800x1200mm
    row R facing=south footprint=600x1070mm
      rack AI_HC_42_R154_73 u=48 grid=R154
      rack AI_HC_42_R156_74 u=48 grid=R156
    row W facing=east
      rack AI_HC_42_W160_80 u=48 grid=W160 footprint=2.25x1
```

- **`tile=` on the room line is how big a floor tile is** (or beside
  `layout=tiles` on a line [above the rooms](#once-for-the-whole-site-layouttiles-above-the-rooms),
  for every room beneath it), a number and its unit: `tile=600mm`, `60cm`, `0.6m`, `24in` or `2ft`. From above, the room
  is then drawn to scale, with a **scale bar** under it: a round length in
  metres (in feet, for a tile written in inches or feet), about half as long
  as the grid is wide, cut into segments, with the tile's size written
  beside it. A room without `tile=` has no scale bar, and a real size in it
  is counted against a 600 mm tile, the standard raised-floor tile.
- **`footprint=` on a rack is how much floor it covers, wide and then
  deep, seen from its face**: its width across its front, then its depth
  from its front to its back. For a rack facing north or south the width
  runs along the tile numbers and the depth along the row letters; for one
  facing east or west the other way round, so `footprint=1x2` is one tile
  wide and two deep whichever way a rack faces. A rack that does not say
  which way it faces, and a [device on the
  floor](#equipment-on-the-floor-a-device-at-its-tile), read it along the
  numbers and then along the letters. In tiles, `footprint=1x2` is one tile
  wide and two deep, and **a count of tiles may be part of a tile**:
  `footprint=2.25x1` covers three tiles and is drawn 2.25 tiles wide. In
  real units, `footprint=600x1200mm`, `60x120cm`, `0.6x1.2m`, `24x48in` or
  `2x4ft` (a unit written on one side only counts for both) is rounded up
  to whole tiles. Both let off the last 5% of a tile: a 24-inch rack
  (609.6 mm) stands on one 600 mm tile, an 800 mm rack covers two, and
  `footprint=2.04x1` covers two. `x`, `×` and `*` all read. In the example
  W160 faces east: 2.25 tiles wide along the letters, so it covers U160 to
  W160, one tile deep, and is drawn from its left side on the bottom edge of
  W160 to a quarter of the way into U160.
- **On a row, a room or any line above a rack, `footprint=` is every rack's
  beneath it that does not give its own**, so a row of racks all the same
  size says it once. The nearest line that says wins, as for
  [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles), and a
  rack's own line wins over them all. A real size counts against each
  rack's own room's `tile=`. In the example every rack in row R is 600 x
  1070 mm. It is not shown among a rack's own attributes in the inspector,
  which says instead `covers  Q154 to R154 · its front-left tile R154 ·
  footprint=600x1070mm from row R`. A [device on the
  floor](#equipment-on-the-floor-a-device-at-its-tile) takes only its own:
  a CRAH in a row of racks is not a rack's size.
- **Which tile a rack names depends on whether it says which way it faces.**
  - **With [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles)**
    (its own or its row's), the tile is its **front-left tile, seen looking
    at its face** — the tile NetBox gives — and the footprint runs back from
    it, and on to the rack's right. Facing south, the tile is the
    footprint's bottom left on the plan; north, its top right; east, its
    bottom right; west, its top left. That holds under every `tile_start=`
    corner, since north is always the top of the page. In the example, R154
    faces south and covers Q154 and R154. Where an inventory gives another
    corner of the rack, [`anchor=`](#which-corner-its-tile-is-anchor) says
    which.
  - **Without it**, the tile is the footprint's corner nearest tile A1, and
    the footprint runs on from it along the numbers and the letters — right
    and down the page from the top-left corner, and whichever way
    `tile_start=` turns them otherwise. Q157 covers Q157 and R157.

  An inventory whose tiles are off by whole tiles is put right with
  [`shift=`](#moving-what-is-on-the-floor-shift).
- **From above, a rack is drawn as big as it is.** A footprint in tiles
  covers its tiles exactly, as that many racks' squares side by side would.
  One in real units is drawn at its real size on the tiles it covers: the
  800 mm rack is a third wider than its 600 mm neighbours, and the rest of
  the second tile it covers is floor. **A rack that faces is flush at its
  back**: its back on the far edge of its tiles and its left side on its
  tile's own left edge, so what it leaves of a tile is at its front (and to
  its right). R154, 1070 mm deep, has its back on the top edge of Q154 and
  leaves 130 mm of R154 in front of it, whatever corner `tile_start=` names.
  [`flush=`](#where-in-its-tiles-a-rack-stands-flush) puts it against the
  other side, or its front on the near edge, instead, and a rack listed
  before it on a tile it shares stops it short of the edge.
  One that does not face is drawn from the corner of its tile nearest A1.
  The grid reaches as far as the farthest footprint, a closed row covers
  its racks' footprints, and a rack drawn beside the grid (it has no tile)
  is drawn at its footprint there too.
- **What may not happen is two racks overlapping.** A footprint in whole
  tiles fills them, so nothing else fits there; one in real units, or part
  of a tile, leaves floor another rack may stand on (see
  [Racks that share a tile](#racks-that-share-a-tile-and-flushmagnetic)). A
  rack that fits nowhere in its tiles beside what was listed before it is
  reported once, naming it, its tiles and what stands there, and is drawn
  beside the grid; the first listed keeps its place.
- **From the front a rack is as wide as it really stands along its line**
  (3.1.0). It stands in the line of its own tile (its front-left tile,
  where it faces), at its real place along it: a rack one tile across is
  drawn exactly as it always was, a rack 800 mm across on 600 mm tiles a
  third wider, one two tiles across two tiles wide, and two 300 mm racks
  sharing a tile each half as wide, side by side. Its devices are laid out
  to that width. Along the line means across the page: for a rack facing
  north or south that is its width, and for one facing east or west its
  depth. The grid from the front reaches every tile a footprint covers
  along its line, and no further down the page than the racks' own tiles.
  Two racks that share a tile one behind the other, front and back, stand
  at the same place along the line, so from the front one is drawn over the
  other; from above and on paper they stand apart. Before 3.1.0 every rack
  was drawn one rack wide on its own tile, and the other tiles of its
  footprint were left empty from the front.
- A rack with no `footprint=`, its own or from above, covers one tile. Each
  problem is one warning on its line, and the value is ignored (the room
  has no scale bar; the rack covers one tile): a `tile=` that is not a
  length with its unit or is outside 100 mm to 3 m; a `footprint=` that is
  neither two numbers of tiles nor two lengths, covers more than 50 tiles a
  side, or is under 100 mm a side (a count of tiles in the room's `tile=`,
  so `0.1x1` on 600 mm tiles is 60 mm) (on a row's or a room's line, reported there,
  once, and every rack that takes it covers one tile); a footprint that
  would run off the floor from its tile, before row A or tile 1 or past the
  last tile; `footprint=` on a line inside a rack (the rack stands on the
  floor for what is in it); `tile=` on a room line that is not a tile room;
  and a length in `tile=` on a line inside a tile room (it goes on the
  room's line). Anywhere else `tile=` is the note it always was —
  `tile=R154` on a rack included — and `footprint=` outside a tile room is
  a note too.
- Neither is inherited as an attribute is (a row's `footprint=` is not
  among its racks' own), a `#~detail` line may not set either, `dccompact`
  keeps both on their lines, and a
  [`model`](#device-models-a-datasheet-written-once) line may give a rack
  model its `footprint=`: one whose name is a pattern, `model A_HC_*
  footprint=600x1200mm`, a whole family of them. So may an
  [`apply`](#settings-by-selector-apply) rule, to the racks its selector
  picks by name: `apply kind=rack,id=A_HC_* footprint=600x1200mm`.
- **Before 2.0.0** a rack's tile was always its footprint's corner nearest
  A1, whatever it faced, a real size was drawn from that corner, and
  `footprint=` on a row was reported and ignored. A rack that faces, with a
  footprint bigger than a tile, now covers different tiles; a file that
  moved NetBox's tiles to those corners with `shift=` should drop the
  `shift=`.
- **Before 3.0.0** two things read differently:
  - **`tile_row=` and `tile_col=` were read**, as the row and the number
    of a rack's tile written apart, and won over `grid=` where both were
    given. They are no longer read, and each line that gives them is
    reported, naming the `grid=` to write. One `sed` line converts the form
    a NetBox export and the examples used:
    `sed -E 's/tile_row=([A-Za-z]+) tile_col=([^ ]+)/grid=\1\2/g'`. It
    matches only `tile_row=` directly followed by `tile_col=`; any other
    order is left for the warning to point at. Every rack then stands on the
    tile it stood on before.
  - **`footprint=` was across and then deep on the page**, along the tile
    numbers and then the row letters, whichever way a rack faced. It is now
    wide and then deep seen from the rack's face, so **a rack facing east or
    west whose footprint is not square turns**: `footprint=1x2` on one
    facing east was one tile along the numbers and two along the letters
    — one tile deep and two wide — and is now one tile wide and two deep.
    To keep such a rack where it was, swap the two numbers
    (`footprint=2x1`). Racks facing north or south, racks that do not face
    and devices on the floor read as before. A part of a tile was refused
    (`is not a whole number of tiles`) and is now read.

#### Which way racks face: `facing=`, and hot and cold aisles

Nothing else in a `.dc` file says which side of a rack its front is on, so
nothing could show which aisle the racks breathe in from and which floor
they blow their hot air onto. `facing=` says it, on a rack or once on its
row, and `hot=` says which side the hot air leaves by where it is not the
back:

```
  room HC42 name="Hall HC" layout=tiles
    row R facing=south
      rack AI_HC_42_R154_73 u=48 grid=R154
      rack AI_HC_42_R156_74 u=48 grid=R156
    row T facing=north
      rack AI_HC_42_T154_77 u=48 grid=T154
```

- **`facing=` is the side of the rack its front is on, seen from above:**
  `north`, `south`, `east` or `west`, or `up`, `down`, `right` and `left`,
  which are the same four. **North is the top of the page as the plan is
  drawn**, whatever corner `tile_start=` puts tile A1 in: from the top-left
  corner, a rack facing south faces the rows with later letters; from a
  bottom corner, where row A is at the bottom, it faces the earlier ones.
- **On a row (or the room, or anything above a rack) it is every rack's
  beneath it** that does not say otherwise: it inherits, as an ordinary
  attribute does, and a rack's own `facing=` wins. Case does not matter.
- **It turns what is seen from the rack's face:** its
  [`footprint=`](#how-big-tile-and-footprint) is its width and then its
  depth across and along its face, so an east- or west-facing rack's width
  runs along the row letters; and its front-left tile, and the corner
  [`anchor=`](#which-corner-its-tile-is-anchor) names, are its own corners,
  wherever they fall on the page.
- **From above, each rack's front is a bar along that edge of its square**
  (or of its [footprint](#how-big-tile-and-footprint)), light on the dark
  theme and dark on the light one, over its readings as well as its plain
  fill, so which way a row faces reads at a glance. A rack that does not say
  has no bar.
- **A cold aisle is a run of whole lines of tiles with no rack on them,
  between two lines of racks** — an empty row of tiles across the page, or
  an empty column down it — **where every rack along both sides of it has
  its front towards it**. In both views it is tinted a faint blue and named.
  Where the racks along it face both ways, where one faces along it, where
  one does not say which way it faces, or where one blows its hot air out of
  its front (`hot=front`), it is not marked. Every rack on a tile counts,
  shown or not, so filtering or closing a row never changes an aisle; a
  footprint counts every tile it covers, so a rack two tiles deep borders the
  aisle beyond its second tile. Two or more empty lines side by side are one
  aisle.
- **The floor behind a rack is hot.** A rack that faces blows its hot air
  out of its back, and the floor that side of it is hot: straight out from
  its back, as wide as the rack, **until it meets the next rack, a device
  standing on the floor, a building column or a wall**. A
  [door, a tile kept clear](#the-floor-itself-extent-outline-columns-doors-and-nogo),
  a [cable tray](#cable-trays-round-the-walls-perimeter) and a
  [label](#labels-words-of-your-own-on-the-drawing) stop nothing: the air
  goes over them. The walls are the room's `extent=` or `outline=`; a room
  with neither has the edge of what stands on its floor for walls. Each part
  of a rack's back goes as far as it can, so a rack half behind another
  heats the floor behind the other half on past it; and it is measured from
  where the rack really stands, so one standing on the
  [front of its tiles](#where-in-its-tiles-a-rack-stands-flush) heats the
  floor its own tiles leave behind it too. A rack whose back is against
  another heats no floor.
- **Hot floor that touches is one hot aisle**, tinted a faint red, edged
  round where it reaches, and named once, in the biggest rectangle in it:
  two rows back to back across an empty row heat it from both sides, and it
  is one aisle; a row with its back to the next row's front heats the floor
  between them; a row with its back to the wall heats the floor up to it.
  Every rack counts, shown or not, and a [packed](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)
  rack heats the floor where packing stood it.
- **Where hot floor reaches into a cold aisle, hot wins on the tiles it
  reaches** — through a gap in a row, say: the cold aisle is drawn round
  them, tinted and named on the rest of it, and is no longer marked cold
  only where the hot floor reaches all of it.
- **`hot=` says which side a rack's hot air leaves by**, seen from its face:
  `back` (the default), `front`, or `none` for a rack that heats no floor.
  Like `facing=` it is every rack's beneath the line that says it — a row,
  the room, the dc — and a rack's own wins; a
  [`model`](#device-models-a-datasheet-written-once) line may give it, since
  airflow is the kit's; case does not matter. A rack with no `facing=` has
  no hot side: a `hot=` it takes is reported once, on the line that wrote
  it. On a device standing on the floor, a line inside a rack or a cable
  tray it is reported and ignored: a device on the floor stops hot air and
  heats no floor itself.
- **From the front the same aisles are marked**, as from above, in the gaps
  where their tiles are drawn: an empty row of tiles is a band as tall as a
  line of racks between the rows' frames either side, and an empty column a
  band one rack wide, as tall as the lines of racks along it. From the front
  a rack stands in the line of its own tile, as wide as it really is along
  it, so a cold aisle across the page reaches as far along as the racks
  either side reach, and one down the page as far as the lines their own
  tiles are in; hot floor is drawn on the gaps of the tiles it covers at
  least half of. Which floor is hot and which cold is still the floor's,
  footprints and all.
- **The inspector shows a rack's front and its hot side**: `front  south:
  its bottom edge from above · from row R`, naming the line it takes it from
  when that is not its own, and `hot  back (north): the floor that side of
  it is hot`, with `· hot=front from row R` when a line above it says so.
- **From the front no rack has a front bar**: it is seen from its front.
  A file without `facing=` draws exactly as before, from either side.
  Outside a tile room `facing=` is read and shown in the inspector, and
  draws nothing.
- A value that is not one of the eight (for `hot=`, the three) is reported
  on its line and ignored, as if it were not written: the rack takes its
  row's instead. A `#~detail` line may not set either, since they change the
  plan; `dccompact` keeps them on their lines; a
  [`model`](#device-models-a-datasheet-written-once) line may give them.
- In `examples/tiles.dc` rows R and T face each other across the empty row S,
  which both views mark as a cold aisle; the floor behind row R is hot up to
  the column at P156, and behind row T over the door and the strip kept
  clear to the wall, except where a power unit at U152 stops it.
- **Before 4.0.0 a hot aisle was only an empty line of tiles with racks'
  backs along both sides of it.** A 3.x file reads as it did, and now draws
  hot floor behind every facing rack whose back is not against another: a
  row backing onto a wall, or onto the front of the next row, has hot floor
  behind it where it had none. An aisle between two rows back to back is
  hot as before. Write `hot=none` on a rack, a row or the room for no hot
  floor there.

#### Where in its tiles a rack stands: `flush=`

A rack smaller than the tiles it covers leaves some of them as floor. A rack
that [faces](#which-way-racks-face-facing-and-hot-and-cold-aisles) stands
with its back on the far edge of its tiles and its left side on their left
edge, so the floor it leaves is in front of it and on its right.
`flush=` stands it against the other side, or the other end, instead:

```
  room HC42 name="Hall HC" layout=tiles tile=600mm flush=front
    row R facing=south footprint=800x1000mm flush=right
      rack AI_HC_42_R154_73 u=48 grid=R154
      rack AI_HC_42_R156_74 u=48 grid=R156 flush=left
```

- **`flush=` names the side and the end of a rack that stand on the edges of
  its tiles, seen from its face**: `left` or `right`, `front` or `back`, or
  one of each with `-` or `,` between them, either way round:
  `flush=front-right`. Without it a rack stands on its back and its left
  side, as above. It stands as far towards that side and that end as it
  fits: against the edge of its tiles, or against a rack listed before it
  that shares one of them, whichever it meets first (see
  [Racks that share a tile](#racks-that-share-a-tile-and-flushmagnetic)).
  Its end is settled before its side. Left and right are the rack's own, looking at its face,
  as its front-left tile is: facing south, `flush=right` stands it against
  the east edge of its tiles and leaves the floor to its west; facing north,
  against the west edge; facing east, the top edge; facing west, the bottom
  edge. `front` puts its front on the near edge of its tiles, by the aisle,
  and leaves the floor behind it. Case does not matter.
- **On a row, a room, the dc or any line above a rack, it is every rack's
  beneath it, each half on its own.** A rack takes its side from the nearest
  line that names `left` or `right`, its own line first, and its end from the
  nearest that names `front` or `back`. So a row's `flush=right` keeps the
  front or back its room says. In the example, R154 stands front-right: its
  front from the room and its right side from its row. R156's own
  `flush=left` wins over its row's side, and it keeps the room's front. A
  [`model`](#device-models-a-datasheet-written-once) line may give it, as it
  may any value; a rack whose own line gives `flush=` takes none of its
  model's.
- **Only where a rack stands in its tiles moves.** The tiles it covers, its
  front-left tile and the hot and cold aisles are all as they were, and a
  rack that fills its tiles exactly does not move at all. From the front it
  moves along its line as it does from above. A file with no `flush=`, or with `flush=left`, `back` or
  `back-left`, draws exactly as before. [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)
  a rack stands where the plan view draws it.
- **It needs `facing=`.** Left and front mean nothing with no face to see
  them from, so a rack that does not say which way it faces stands at the
  corner of its tiles nearest A1, whatever `flush=` says. That is reported
  once, on the line that wrote the `flush=`, naming the first rack that takes
  it there.
- **The inspector shows it**, for a rack with a footprint: `flush  its front
  and its right side · flush=front from room Hall HC · flush=right from row
  R`, naming each line a half comes from when it is not the rack's own (its
  own is among its attributes), and on the next line what each stands
  against: `stands  its front against the edge of its tiles · its right side
  against rack AI_HC_42_R156_74`.
- A value that is not one of those words, or that names two sides or two
  ends, is reported on its line and ignored, as if it were not written: the
  rack takes the next line's above it. `magnetic` is for the sides only:
  written beside `left` or `right`, or twice, as if it were meant for the
  front or back, it is reported and that one is passed over
  (`flush=left-magnetic` stands the rack on its left side). On a line inside a rack, or on a
  device on the floor, it is reported and ignored; outside a tile room it
  draws nothing. A `#~detail` line may not set it, and `dccompact` keeps it
  on its line.

#### Racks that share a tile, and `flush=magnetic`

Racks on a real floor do not always line up with its tiles. Two racks may
stand on one tile where they fit, and a row of racks a little wider than a
tile closes up end to end, whatever the tile lines (3.1.0):

```
  room H layout=tiles tile=600mm
    row R facing=south footprint=800x1070mm flush=left
      rack r1 grid=R10    # 0 to 800 mm from the west edge of tile 10
      rack r2 grid=R11    # shares tile 11 with r1, stops against it: 800 to 1600
      rack r3 grid=R12    # stops against r2: 1600 to 2400
      rack r4 grid=R14    # its tile's edge and r3's side are one line: 2400 to 3200
```

- **Each rack's `grid=` is the tile its front-left corner falls in**, and it
  stands as far towards the side and end its
  [`flush=`](#where-in-its-tiles-a-rack-stands-flush) names as it fits within
  its tiles: against their edge, or against a rack listed before it,
  whichever it meets first. r2's tiles are 11 and 12, and r1 already stands
  on the first 200 mm of 11, so r2 stops against r1. Where the rack and the
  edge of its tiles are one line, as for r4, it is the rack it stands
  against. Its end (its back, unless `flush=` says `front`) is settled
  before its side, so a row keeps its backs on one line.
- **The order racks are listed in decides who yields**, as it decides who
  keeps a tile: the first listed keeps its place, and a rack placed after it
  moves round it. List a row from the side it is flush with. Listed the
  other way (r4, r3, r2, r1 above), r3 stands at the edge of tile 12, so r2
  has no room in tiles 11 and 12 and is reported and drawn beside the grid.
- **Two racks smaller than a tile share it side by side**: two
  `footprint=300x600mm` racks on one 600 mm tile each take half of it. A
  third is reported, naming the two already there.
- **[Devices on the floor](#equipment-on-the-floor-a-device-at-its-tile)
  share tiles the same way**: a CRAH a tile and a half across leaves room
  for a 300 mm rack beside it on its second tile.
- **`flush=magnetic` moves a rack along its sides towards the racks beside
  it**, instead of to its left or right:
  - a rack beside it on one side only: it stands against that rack;
  - racks on both sides: it is centred between them;
  - none: it is centred in its tiles.

  Beside means a rack whose tiles touch or share its own along the line its
  sides face, in the same line of tiles. That is decided by the tiles alone,
  so the order the racks are listed in does not change which way a magnetic
  rack moves: two magnetic racks in neighbouring tiles each move towards the
  other and meet, whichever is listed first. Each goes only as far as its
  own tiles let it, so one whose neighbour is further off stands against
  the edge of its tiles, towards it.
- **It is for the sides only.** The end is `front` or `back` as ever (`back`
  unless it says), so `flush=magnetic,front` is a value, and each half
  inherits on its own: a row's `flush=magnetic` keeps the end its room says.
- **A magnetic rack is placed after every other rack in its room**, since
  where it goes depends on the racks beside it; magnetic racks that share a
  tile settle together. One that fits nowhere is reported, as any rack is.
- **The inspector says where it went**: `stands  its back against the edge
  of its tiles · its sides magnetic: centred between rack r1 on its left and
  rack r3 on its right`, or which rack it moved towards and whether it
  reached it.
- **A file whose racks never share a tile draws exactly as before** from
  above, [on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) and
  in the hot and cold aisles: a tile any rack covers is not empty, however
  little of it the rack stands on. Before 3.1.0 any rack on a tile another
  rack covered was reported and drawn beside the grid, however small the
  two were.

#### Which corner its tile is: `anchor=`

The tile a facing rack's `grid=` names is its front-left tile, seen looking
at its face — NetBox's tile. An inventory that records another corner of
each rack goes in as written with `anchor=`, which says which corner of the
rack's footprint the tile is:

```
  room H layout=tiles tile=600mm
    row R facing=south footprint=2x2 anchor=back-right
      rack a grid=Q155
```

Rack `a` faces south: its back is in row Q, and its right side, seen from
its face, is to the east. So Q155 is its back-right tile, and it covers
Q154 to R155, exactly as `rack a grid=R154` does with no `anchor=`.

- **`anchor=` is `front-left`, `front-right`, `back-left` or
  `back-right`**, seen looking at the rack's face, so `facing=` turns it:
  facing south, the back is up the page and the right is to the east;
  facing north, down the page and to the west; facing east, to the west and
  to the north; facing west, to the east and to the south. `front/left` and
  `front,left` read too, either word first, in any case. `front-left` is
  the default, so a file without `anchor=` draws exactly as before.
- **The rack covers exactly the tiles it would written with its front-left
  tile** and no `anchor=`, under every `tile_start=` corner, and that
  front-left tile is the one it stands on: from the front, in its aisles,
  from above and [on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)
  it is the same rack whichever corner its line names. A footprint that
  would run off the floor from the corner named is reported, naming the
  corner, and the rack covers the one tile its line gives.
  [`shift=`](#moving-what-is-on-the-floor-shift) moves the rack as a whole,
  and what may share its tiles is worked out from every tile it covers, as ever.
- **On a row, a room, the dc or any line above a rack, it is every rack's
  beneath it** that does not give its own: the nearest line wins, and a
  rack's own line wins over them all, as for `facing=`. A
  [`model`](#device-models-a-datasheet-written-once) line may give it.
- **It needs `facing=`.** Front, back, left and right mean nothing with no
  face to see them from, so for a rack that does not say which way it faces
  the tile is the corner of its footprint nearest tile A1, whatever
  `anchor=` says. That is reported once, on the line that wrote the
  `anchor=`, naming the first rack that takes it there.
- **The inspector shows it**, for a rack with a footprint: `covers  Q154 to
  R155 · its front-left tile R154 · its back-right tile Q155 from its grid= ·
  anchor=back-right from row R`, naming the line `anchor=` comes from when
  it is not the rack's own (its own is among its attributes).
- A value that is not one of the four corners is reported on its line and
  ignored, as if it were not written: the rack takes the next line's above
  it. On a line inside a rack, or on a device on the floor (a device has no
  face, and its tile is the corner nearest A1), it is reported and ignored;
  on a cable tray too. Outside a tile room it draws nothing. A `#~detail`
  line may not set it, and `dccompact` keeps it on its line.

#### Moving what is on the floor: `shift=`

An inventory's tiles may be off by a whole tile or more: counted from
another corner of the hall, or from a building grid that starts a tile in.
`shift=` moves everything beneath it by whole tiles, so the inventory's
tiles go in as they are given. (NetBox's front-left tiles need no `shift=`:
a rack that says which way it faces
[stands its footprint there](#how-big-tile-and-footprint) itself.)

```
  room HC layout=tiles tile=600mm
    row N facing=south                  # NetBox's tiles, as given
      rack N01 grid=B1 footprint=2x2
      rack N02 grid=B3 footprint=2x2
    row S facing=north shift=west       # an inventory a tile east
      rack S01 grid=D3 footprint=2x2
      rack S02 grid=D5 footprint=2x2
```

N01 covers A1 to B2 and S01, moved to D2, covers D1 to E2: level, across a
cold aisle in row C.

- **The value is a direction**, for one tile, or a direction, a colon and
  a number of tiles: `shift=north`, `shift=west:2`. Several, with commas
  between, add up: `shift=north,west:2`. The directions are `facing=`'s:
  `north`, `south`, `east` and `west`, or `up`, `down`, `right` and `left`,
  **on the page as the plan is drawn**, so under every `tile_start=` north
  is up the page.
- **It goes on a tile room's line, on any container in it** (a row, or any
  other kind), **or on the line of a rack or a device on the floor**, and
  moves everything beneath it that stands on a tile.
- **Shifts add up**: a rack moves by its own `shift=` and that of every line
  above it, up to its room's. `shift=` is not inherited as other attributes
  are, so a row's does not appear among its racks' own.
- **Everything that uses the tile follows**: which racks share a tile and the tiles a
  footprint covers, the floor's columns, doors and no-go tiles, the plan view,
  the front view, hot and cold aisles, and the drawing
  [Export plan](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) and
  [`dcplan`](#dcplan--the-floor-plan-as-a-drawing) write. A message about a
  tile names the one it was moved to, and the one its line gives.
- **The inspector shows both tiles**: `tile  D2 · D3 on its line, moved 1 tile
  west by row S`, so the inventory's stays in view.
- **A rack moved off the floor** (before row A or tile 1, or past the last
  tile) is reported on its line and drawn beside the grid.
- **A footprint stands at the tile it was moved to**: for a rack that faces,
  that tile is its front left, as it would be unmoved.
- **In 1.77.0 `shift=` turned NetBox's front-left tiles into the corners
  the viewer then counted from**, with a table of how far. Since 2.0.0 a
  rack that faces counts from its front left itself, so such a `shift=` now
  moves it twice: drop it. What that runs off the floor is reported.
- A value it cannot read, and `shift=` on a line inside a rack (the rack
  stands on the floor for what is in it), are reported on their line and
  ignored. Outside a tile room `shift=` is a note, as `footprint=` is.
  A `#~detail` line may not set it, since it changes the plan; `dccompact`
  keeps it on its line; a [`model`](#device-models-a-datasheet-written-once)
  line may give it.
- A file without `shift=` draws exactly as before.

#### The floor itself: `extent=`, `outline=`, `columns=`, `doors=` and `nogo=`

A tile room is as big as its outermost racks, has no walls, and knows
nothing of the building it is in. Its line can say more:

```
  room HC42 name="Hall HC" layout=tiles extent=A1..Z40 columns=C5,C12,M5..M6 doors=A20 nogo=K10..L12
  room HD43 name="Hall HD" layout=tiles outline=A1..Z20,A21..M40 doors=Z1
```

- **Each takes tiles as `grid=` writes one** — `C5`, letters then a number —
  **and a range of them as its two corners**: `A1..Z40` (or `A1:Z40`,
  either corner first) is every tile in rows A to Z, tiles 1 to 40. Several
  are written with commas between: `columns=C5,C12,M5..M6`.
- **`extent=` is how big the room is**, one rectangle of tiles. The grid
  runs that far — its letters and numbers, from the front and from above —
  even where no rack stands at its edges, and it reaches further only for a
  rack or device that stands outside it (which is reported). A hall with
  nothing in it yet is drawn as that empty floor.
- **`outline=` is the floor's shape where that is not a rectangle**: the
  rectangles of tiles it is made of, which may touch or overlap.
  `outline=A1..Z20,A21..M40` is an L: rows A to Z for tiles 1 to 20, and
  rows A to M on to tile 40. Without `extent=` the room is as big as its
  outline; with both, the outline should lie inside the extent (where it
  reaches past it, that is reported, and the room is as big as both).
- **`columns=` are the building's columns, `doors=` its doors, and `nogo=`
  tiles kept clear** — a ramp, a fire route, a CRAH's service space — each
  on the tiles it names.
- **From above** ([the plan view](#from-above-the-plan-view)) the floor is
  drawn under the racks: **walls** round the outline (or, without one, the
  extent), along the middle of the gap between the last tile in and the
  first out, with the floor's own tiles outlined only inside them; each
  **column** a solid square with a cross through it; each **door** a
  tinted tile named "door", its stretch of wall drawn in its colour as the
  opening; and each area **kept clear** hatched and named "no-go". The grid
  from above reaches as far as anything marked on it.
- **From the front** the floor is only the room's size: the grid runs over
  the extent and the outline, an empty line of tiles a gap as tall as a
  line of racks, as ever. Columns, doors and tiles kept clear are not drawn
  there, and do not stretch the grid.
- **What stands where it should not is reported**, once, naming the first
  such tile, and drawn there all the same — the file says it is there: a
  rack or [device](#equipment-on-the-floor-a-device-at-its-tile) on a column,
  on a tile kept clear or on a door, or covering a tile outside the outline
  (or the extent). So is a column, door or tile kept clear outside the
  outline. Every tile of a footprint counts.
- Each value that cannot be read is reported on its line and left out: a
  tile or range that is not one, or is outside A1 to ZZZZZZZZZZ10000 (more
  than ten letters, or a number outside 1 to 10000), and an `extent=` of
  more than one rectangle (write that as `outline=`). On a room that is not
  a tile room, on any line below a tile room's own, or on a line above the
  rooms that says `layout=tiles`, each of the five is reported and ignored;
  anywhere else it is a note, as an unknown key always is.
- None of them inherits, a `#~detail` line may not set them, and
  `dccompact` keeps them on their lines. Cold aisles are found from the
  racks alone, as before: a device standing in one does not undo it, and a
  wall or column does not make one. [Hot floor](#which-way-racks-face-facing-and-hot-and-cold-aisles)
  stops at a device on the floor, a column or a wall, and goes over a door
  or a tile kept clear.
- A room without any of the five draws exactly as before, from either side.

#### Equipment on the floor: a device at its tile

What stands on a hall's floor is not all racks: CRAH and CRAC units, PDUs
and RPPs, UPS cabinets. Write one as a device outside any rack — in the
room, or in a row — and give it a tile as a rack is given one. A device is
a `node`, or a line of any kind of its own (`crah`, `pdu`, `ups`) with
nothing under it:

```
  room HC42 name="Hall HC" layout=tiles
    node CRAH1 role=crah grid=A5 footprint=2x1
    ups UPS1 u=40 grid=A9
    row R
      rack AI_HC_42_R154_73 u=48 grid=R154
      node RPP-R role=rpp grid=R160
```

- **`grid=` (or `front_grid=`) stands it on its tile**, and
  [`footprint=`](#how-big-tile-and-footprint) says how much floor it
  covers, as on a rack, `model` lines included: a `model` that gives
  `footprint=` gives it to every device of that model.
- **From above it is a block covering its footprint**, as a rack is: its
  name, and the readings of what is loaded onto it, painted across it.
- **From the front it is a cabinet standing on its tile**, as wide as its
  footprint along its line (a rack's width when it covers one tile) and as
  tall as its `u=` (42 U when it gives none), on the floor of its line of
  racks.
- **It takes its place as a rack does.** It may share a tile with a rack or
  another device where they fit, standing at the corner of its tiles
  nearest tile A1 as far as it fits; one that fits nowhere is reported,
  naming what stands there, and drawn beside the grid. It is reported on a column, a door or a tile
  kept clear, or outside the outline, as a rack is.
- **A device that gives no tile is drawn beside the grid**, as it always
  was, and nothing is said about it. A device in a rack still has no tile
  of its own — its rack stands on the floor for it — so `grid=`,
  `front_grid=`, `footprint=`, `flush=` or `anchor=` on one is reported and
  ignored, as on a row. A device on the floor has no face, so `flush=` and
  `anchor=` on its own line are reported too, and its tile is the corner of
  its footprint nearest tile A1, as ever.
- **A line with lines under it holds what stands on the floor**, and never
  stands on it itself — a `row`, a `room`, or a `cage` of racks — so a tile
  on its line is reported and ignored: it goes on the line of each rack or
  device in it. A `node` is the one exception, as before: one outside a
  rack stands on its tile whatever is under it.

#### Cable trays round the walls: `perimeter=`

The cables come into a hall along a tray, or a ladder rack, that runs round
its walls, and drop off it into the rows. Write one as a line of its own,
of any kind (`tray`, `ladder` ...), directly under the room's line, with
nothing under it, and say which line of tiles in from the walls it runs
along:

```
  room HC42 name="Hall HC" layout=tiles tile=600mm extent=A1..Z40 doors=A20
    tray PT1 name="Data tray" perimeter=1 width=300mm
    tray PT2 name="Power tray" perimeter=2 width=450mm level=underfloor
    row R
      rack AI_HC_42_R154_73 u=48 grid=R154
```

- **`perimeter=1` is the line of tiles against the walls**, `perimeter=2`
  the line in from it, and so on: a whole number from 1. The tray runs
  along the middle of that line of tiles, all the way round, turning at
  every corner the floor has — an L-shaped [`outline=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)
  turns at its inside corner too — and it is not broken at a door. It
  follows the outline, or the extent, or, in a room that gives neither, the
  edge of the grid its racks and devices make. Two trays are two lines.
- **`width=` is how wide it is**, with its unit as `tile=` takes one:
  `width=300mm`, `45cm`, `0.6m`, `12in` — 300 mm where it says nothing,
  25 mm to 3 m. **`level=` is where it runs**: `overhead`, where it says
  nothing, or `underfloor`.
- **From above** ([the plan view](#from-above-the-plan-view)) each tray is a
  band as wide as it is on tiles of the room's
  [`tile=`](#how-big-tile-and-footprint) (600 mm where it gives none),
  tinted in a colour of its own, or its `color=`: outlined dashed when it is
  overhead and solid when it is under the floor, and named, with its width,
  along its longest straight run. It is drawn over the floor and under the
  racks, and is picked like anything else: click it for its depth, its
  width, its level and its run — how far it goes round the room, in metres
  (in feet in a room whose `tile=` is in inches or feet).
- **From the front it is not drawn**: a tray stands on no tile and takes
  no room beside the grid.
- **On paper** ([below](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg))
  it is drawn the same way at its real size, on the layers `TRAYS` and
  `TRAY-NAMES`, named with its width and its run in millimetres, as every
  dimension on the sheet is (feet and inches in a room whose `tile=` is in
  inches or feet): the hall above gives `DATA TRAY (PT1) 300 L=76800` and
  `POWER TRAY (PT2) 450 L=72000`.
- **What is wrong with one is reported** and the rest drawn: a
  `perimeter=` that is not a whole number from 1 is read as 1; a `width=`
  that is not a length, or is outside 25 mm to 3 m, as 300 mm; a `level=`
  that is neither as overhead; and `grid=`, `front_grid=`, `footprint=`,
  `anchor=` or `shift=` on a tray are ignored. A tray deeper in than the
  floor has lines of tiles, or in a room with nothing to go round, is not
  drawn. `perimeter=` on a rack, on a row, on a line with lines under it,
  or on a line in a row or a rack is reported and ignored; outside a
  `layout=tiles` room it is a note, as an unknown key always is.
- `perimeter=` does not inherit, a `#~detail` line may not set it, and
  `dccompact` keeps it on its line; `width=` and `level=` may come from a
  `model` or a details line. What stands under a tray is not checked, and
  no cable is routed along one.
- **A line written this way read differently before 1.78.0**: directly
  under a tile room, with nothing under it, it was a device with no tile,
  drawn beside the grid. A room without `perimeter=` on any line draws
  exactly as before.

#### Labels: words of your own on the drawing

The drawing names what it draws, and nothing more. A label puts your own
words on it — whose cage this is, which aisle, what not to switch off. There
are two kinds:

```
dc B7 name="Building 7"
  room H1 name="Hall 1" layout=tiles tile=600mm extent=A1..F12 label="Customer X cage"
    #~label C1..C10 "Cold aisle {room}-C"
    #~label A12..F12 "Cable route"
    row B facing=south label="Production"
      rack B[1..10] u=42 grid=B{i}
    row D facing=north
      rack D[1..9] u=42 grid=D{i}
      #~label D10 Spare

#~detail B7/H1/B/B3 label="Do not power off"
```

- **`label=` is an element's own label**, on its line or on its
  [`#~detail` line](#the-details-part), on any element: the dc, a room, a
  row, a rack, a device. It is drawn after the element's name, in the
  dimmer ink, wherever the name is drawn — in a container's band, on a
  device, on a rack from above, under the name when there is room for a
  second line — from the front and from above, and in Export plan (on a
  rack, a device on the floor, or a room). It is hidden, filtered and
  closed with its element, found by a search, and shown in the inspector
  under the element's name. It is that element's alone: a row's label is not
  every rack's in it. `label=""` is reported, and draws nothing.
- **A `#~label` line is a label on the floor** of a
  [`layout=tiles`](#racks-at-their-floor-tiles-layouttiles) room: the tile it
  stands over — or a range of tiles, as its two corners, as `doors=` and
  `nogo=` write them — then its text. The words after the tiles are the
  text, quoted or not. It is indented under the room, or under anything in
  it, and belongs to that room: under a ranged room (`room H[1..8]`) each
  room has it, and `{room}` and the other
  [placeholders](#placeholders) of the line it is under work in it.
- **It is drawn over the tiles it names**, over whatever stands on them,
  its text along the longer side of them — down the page for a column of
  tiles — and no larger than any other label, with a halo so it reads over
  racks and their readings. From above that is the tiles' squares; from the
  front, its lines of tiles across its columns. A label over the middle of
  a [hot or cold aisle](#which-way-racks-face-facing-and-hot-and-cold-aisles)
  names it: the aisle keeps its tint and leaves out its own "cold aisle".
- **It takes no tile**, so a rack or device can stand where it is. The grid
  reaches it as it reaches an `extent=`: in a room with no `extent=` or
  `outline=`, a label past the racks stretches the grid to it.
- **To any reader before it, a `#~label` line is a comment**, so no file
  changes meaning: it closes no block, and the lines under it belong where
  they did. Old viewers skip it.
- **What cannot be drawn is reported once on its line, and left out**: no
  tiles or no text, tiles that cannot be read, several places with commas
  (give each its own line), a range off the room's `extent=` or `outline=`,
  and a `#~label` that is in no `layout=tiles` room — at the top of the
  file, under a `net` or `link` line, or in a room without one.
- **In Export plan** both kinds are on a `LABELS` layer of their own, which
  a drawing has only when something is on it. A row's or the dc's label is
  not drawn there, since rows and sites are not.
- `dccompact` keeps both, and its check — like `dcfabric links`', behind
  `arista-tools layout --onto` — fails if a label on the floor is lost or
  changed. A `#~label` line inside a block stops it merging, as a comment
  does.

#### On paper: the floor plan as a drawing (DXF, PDF and SVG)

The plan view is a picture of the screen: the viewer's colours, what is in
view, in the canvas's own units. **Export plan**, in the top bar's **View**
menu (and [`dcplan`](#dcplan--the-floor-plan-as-a-drawing) from the command
line), saves the tile rooms as a drawing instead, the way a facilities or CAD
team draws a hall:

- **Floor plan as DXF (for CAD)** — AutoCAD R12 DXF, the oldest and most
  widely read version of the format (AutoCAD, BricsCAD, DraftSight,
  LibreCAD, QCAD and Visio all import it), in millimetres, every shape on a
  named layer (below), so it can be measured, turned layer by layer on and
  off, or dropped into a building plan.
- **Floor plan as a PDF (to print)** — the same drawing as one PDF, a page
  for each sheet, each page A3: printed at 100% ("Actual size", not "Fit"),
  every sheet is at the scale its title block states. Each layer is a PDF
  layer, which a PDF reader can turn on and off. It uses Helvetica, which
  every PDF reader has, so nothing is embedded; Helvetica holds the letters
  of Western European languages, and a letter it lacks is printed without
  its mark (ő as o), or as `?`, where the DXF and the SVG keep it.
- **Floor plan as an SVG sheet (to print)** — the same drawing on an A3
  sheet sized in millimetres: printed at 100%, or to PDF, it is at the scale
  its title block states. Each layer is a group, which Inkscape shows as a
  layer. An SVG is one page, so a drawing of several sheets is several
  files.

What is on it, room by room:

- **Every rack at its real size, from its tile.** A tile is as big as the
  room's [`tile=`](#how-big-tile-and-footprint) says — 600 mm where it says
  nothing, which the sheet's notes say — and a rack is its
  [`footprint=`](#how-big-tile-and-footprint) on the tiles it covers, from
  its front-left tile if it faces and from the corner nearest A1 if not,
  flush at its back, or where its
  [`flush=`](#where-in-its-tiles-a-rack-stands-flush) says, as the plan view
  draws it. So a rack with
  `footprint=800x1200mm` measures 800 x 1200 in the
  file, and racks on neighbouring tiles touch, with none of the plan view's
  gap between them. Tile A1 is where the viewer draws it, and north is the
  top of the sheet, as in [the plan view](#which-way-racks-face-facing-and-hot-and-cold-aisles).
- **A clean drawing**: a white sheet, black and grey line work in a few
  weights, the floor's tiles a faint grid, each rack an outlined rectangle
  with its name. A long name is printed in two lines on the sheet
  (`AI_HC_42_` over `P150_56`), cut where it has a break, so it can be read;
  in the DXF it stays one piece of text a CAD program can search for, made
  narrower (to 70% of its width, no less) and then smaller until it fits
  inside its rack in a CAD program's font, which is wider than the sheet's.
  A field in the title block is fitted to its box the same way.
- **What the room line and the racks say about the floor**: a rack's
  [front](#which-way-racks-face-facing-and-hot-and-cold-aisles) as a heavy
  line just inside the edge it faces; a hot or cold aisle as a dashed area
  named HOT AISLE or COLD AISLE, edged round whatever shape it is (a cold
  aisle round the hot floor that reaches into it); the [walls](#the-floor-itself-extent-outline-columns-doors-and-nogo)
  round the outline, each door an opening in its wall with its leaf and
  swing (two leaves from a door two tiles wide), a door on no wall a tile
  marked DOOR; each column a filled square with a cross; tiles kept clear
  hatched and named NO-GO; [equipment on the floor](#equipment-on-the-floor-a-device-at-its-tile)
  its footprint, with its name and its `role=` (or kind) under it; and each
  [cable tray](#cable-trays-round-the-walls-perimeter) a band as wide as it
  is round the walls, dashed overhead and solid under the floor, named with
  its width and its run (`DATA TRAY (PT1) 300 L=76800`).
- **Round it**: the row letters down both sides and the tile numbers along
  the top and bottom, each on its tile (every 2nd, 5th, 10th ... where the
  tiles are too small on paper for every one); the overall dimensions, in
  millimetres, or in feet and inches for a room whose `tile=` is in inches
  or feet; and the room's name above it.
- **The sheet**: a frame; a north arrow; a scale bar, in metres (in feet
  where every room on the sheet has its tile in inches or feet), with the
  scale written under it; notes; and a title block — company and project;
  the site; the room or rooms; the drawing's title (FLOOR PLAN unless the
  file gives one); drawing number, revision, scale, paper and SHEET 1 OF 3;
  drawn, checked, approved and the date; the file it was drawn from and the
  viewer's version. A box the file gives nothing for is left empty, to be
  written in.
- **The title block's fields come from the `.dc`**, as attributes like any
  other, so they can go on the `dc` line for the whole site, on a zone, or
  on the room itself, the nearest one winning:

  ```text
  dc B42 name="Building 42" company="Acme Data Ltd" project="Hall C fit-out" drawn_by="M. Gallagher" checked_by="J. Doe" approved_by="A. Lee"
    room HC42 layout=tiles drawing_no=FP-042 drawing_rev=C drawing_title="HALL C, GROUND FLOOR" drawing_date=2026-12-01
  ```

  Each element is one line, however long: a `.dc` line does not run on to
  the next, and an indented line under it is an element of its own.

  `company=`, `project=`, `drawing_title=`, `drawing_no=`, `drawing_rev=`,
  `drawing_date=`, `drawn_by=`, `checked_by=` and `approved_by=` are all
  there are. `drawing_date=` stands instead of today's date; `dcplan
  --date` stands over both.
- **Each room is drawn at the largest of 1:50, 1:100, 1:200 and 1:500 at
  which it fits the sheet** (1:1000, 1:2000 ... for a hall that fits none of
  them). A3 landscape is the sheet; `dcplan` can choose A2, A1 or A0 and a
  scale for every room.
- **As many sheets as it takes, from one export.** Rooms share a sheet when
  they are drawn at the same scale, are in the same site, their title blocks
  agree (the same fields, so the same drawing number) and they fit on it, left to right
  and then in a row below, in the order the file gives them; a room that
  does not takes the next sheet, or one of its own. The title block says
  SHEET 2 OF 3. The DXF holds every sheet, side by side in model space,
  each frame at its own scale; the PDF holds every sheet, a page each; an
  SVG holds one, so Export plan saves
  `HALL-floor-plan-1.svg`, `-2.svg` ... (a browser may ask once whether the
  page may save several files) and the report says which room is on which
  sheet. `dcplan --room` draws one room.
  A room with nothing on a tile and no `extent=` or `outline=` has nothing
  to draw, and the notes on the first sheet say so; a room without
  `layout=tiles` has no place on the floor, and is not drawn.
- **What has no tile is never drawn at a false place.** The plan view puts
  a rack with no tile, or a second rack on a taken tile, beside the grid;
  a drawing to scale has no true place for it, so the notes name it instead:
  `Not drawn in Hall HC (HC42), having no tile: r3, r4.` A rack the
  [**pack** switch](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)
  stands on a tile is named there too: pack's tile is the viewer's guess,
  not the file's.
- **It is drawn from the file alone.** Results loaded on top, the filter,
  closed rows, hidden racks and picks change nothing, so the same layout
  gives the same file, but for the date in the title block. Nothing changes
  in the `.dc` format, and the canvas draws as it did.
- **The DXF's layers**: `SHEET`, `GRID`, `AISLES-COLD`, `AISLES-HOT`, `NOGO`,
  `TRAYS`, `TRAY-NAMES`, `COLUMNS`, `RACKS`, `RACK-FRONTS`, `EQUIPMENT`, `WALLS`, `DOORS`,
  `RACK-NAMES`, `EQUIPMENT-NAMES`, `LABELS` (only in a drawing with
  [labels](#labels-words-of-your-own-on-the-drawing)), `GRID-LABELS`,
  `DIMENSIONS`, `ROOM-NAMES`, `SCALE`, `NOTES` and `TITLE`, each with a
  colour of its own.
  The frame and title block are drawn in model space at the scale, so
  plotting the file at 1:N gives the sheet, and its text is sized for that.
  The file says so itself: its paper limits are the first sheet's paper
  and its print scale that sheet's, so LibreCAD prints it on A3 at 1:50
  with nothing to set (`librecad dxf2pdf hall.dxf` gives that PDF); in a
  file of several sheets, the others are printed by window, each at its
  scale. A dashed line is dashed per sheet scale (`DASHED`, `DASHED-100`
  ...), so the dashes are the same length on paper on every sheet.
  A letter beyond ASCII is written as `\U+00FC`, as R12 writes one.
- **Export plan is turned off**, greyed out and saying why, in a layout
  with no `layout=tiles` room, where Plan view is not shown at all. A 2,000-rack hall is drawn in about 20 ms, and the
  files are about 750 KB (DXF), 300 KB (PDF) and 430 KB (SVG).

### Networks

Logical fabrics, drawn as differently colored/styled cable layers. Rules match
elements by selector, so you never enumerate cables:

```
net data    label="Data / east-west"  color=#4fa3ff
net mgmt    label="Out-of-band mgmt"  color=#8b93a7 style=dashed

link data  role=server role=tor   scope=rack           # star, per rack
link data  role=tor    role=spine scope=hall           # every ToR to every spine
link storage +storage,role=server scope=row mode=mesh  # full mesh within a row
```

- Selectors: `+tag`, `^tag` (non-inherited), `kind=rack`, `attr=value`,
  bare glob against id/path/ancestors, `!` negation, `|` alternatives,
  `,` for AND.
- **Ranges work in selectors** as they do in ids: `id=u[01..12]`,
  `path=hall/a/r[01..04]/u[01..20]`, `R[1..4,7..10]`, `[web|db]`. Each picks
  exactly what the same range makes as ids, padding and all — `id=u[1..10]`
  takes `u10` but not `u01` — and the text around it still takes globs.
  Commas and bars inside the brackets belong to the range, not to the
  selector. A selector that held brackets before 1.62.0 (a `name=` is free
  text) still matches what it did, and what its range makes besides; one
  whose brackets do not expand (`[x..1]`) matches only as written.
- `color=` takes any CSS colour — hex (`#4fa3ff`, `#fff`), a name (`teal`),
  or a function (`rgb(1,2,3)`, quoted if it contains a space). One the browser
  cannot read is reported and dropped: the canvas ignores a colour it cannot
  parse and silently keeps the last one, which would paint the net in the
  previous net's colour.
- **Globs work in every part of a selector**, tags included: `*` stands for
  any run of characters and `?` for exactly one. `model=r76*` takes r760 and
  r7625 alike, `model=r762?` only the five-character one, `u1?` the slots
  u10–u19, and `+stor*` any tag starting `stor`.
- **One line per cable is fine.** A file that writes every cable as a `link`
  line of its own, the way a script writes one from a cabling list, opens in
  about a second: 46,000 such lines (2.5 MB) on a floor of 12,611 devices
  parse in 1.2 s and are on screen in 1.7 s, against 109 s to parse before
  1.61.0. That holds whichever way each end is written — an exact
  `path=`, a bare path or name, `name=`, `id=`, any `key=value`, or one of
  these with more terms after a comma — because those are looked up rather
  than tested against every element. An end with a wildcard (`*` or `?`), a
  range (`id=u[01..20]`), a tag (`+tag`, `^tag`) or a `!` cannot be looked
  up, and is tested against every element once for each different way it is
  written, not once per line:
  a wildcard on every line of that file takes about 7 seconds (about nine
  minutes before, going by its first thousand lines), and the load report then
  says why it was slow and what to write instead.
- `scope=` groups matches per rack/row/room/… before wiring.
- `mode=` is `star` (A×B, default with two selectors), `mesh` (default with
  one), `chain`, `ring`, or `pair` (A[i] to B[i]; with one selector,
  consecutive matches pair off — 1st–2nd, 3rd–4th, …). `pair` between two
  selectors of different lengths stops at the shorter one and reports how
  many were left unwired — two spines paired with eight ToRs is two cables
  and six racks with no uplink, which `mode=star` is almost always what was
  meant. With one selector an odd count leaves one over, which is inherent
  and says nothing.
- `cap=` stops a rule after that many cables, which is how a selector that
  turns out to match half the floor is kept from wiring all of it. A cap that
  is not a whole number between 1 and 100,000,000 is reported and ignored, and
  a rule that hits its cap says so.
- `splice=N` gathers every N consecutive matches of the first selector into
  one cable to each element of the second — a breakout harness, four servers
  spliced into one cable to a ToR port. See [Splices](#splices) below.
- A rule wires **two** selectors. A third token is reported rather than
  dropped, which is what catches a mistyped option — `scoope=rack` cannot be
  told apart from selecting on an attribute called `scoope`, but it can be
  counted.
- A rule that wires nothing says so: a selector that matched no elements (the
  shape a typo makes) and a rule whose matches produced no cables are both
  reported as warnings rather than left as a silently empty fabric. A
  `scope=` that names no kind in the layout says which kinds there are
  (`scope=rw` — did you mean `scope=row`?), and one that keeps the two sides
  apart — ToRs in the rack rows, spines in a row of their own, `scope=row` —
  says so and names the scope that holds both, or none.
- A `net` line takes `label=`, `color=`, `style=`, `width=`, `show=`, `gbps=`
  and `traffic=`; anything else is reported with the setting it was most
  likely meant to be (`gpbs=` — did you mean `gbps=`?). A quote left open
  anywhere is reported too: it runs to the end of the line, so
  `"label="x" gbps=400` is a label reading `x gbps=400` and no capacity.
- Declared nets **start visible** on a modest floor (up to 20,000 cables in
  total), so wiring something draws something. Past that they start unticked —
  a hyperscale floor's first render should be the floor. `show=` on a `net`
  line (or `on=`) settles it either way, and takes any spelling of yes or no —
  `yes` `y` `on` `1` `true`, `no` `n` `off` `0` `false`. Anything else warns
  and leaves the decision to the size rule.

Networks toggle on and off in the UI, and modest fabrics start on (see
above). Collapsed or zoomed-out regions merge their cables into one thicker
line; very dense views fade automatically.

### The details part

What is unique to one element — a serial number, a MAC, an asset tag — or
to one cable — the ports at its two ends — can be written apart from the
lines above, at the end of the file, a line each, by path:

```
dc hall
  row a
    rack r[01..04] u=42
      node leaf at=42 role=leaf +switch
      node u[01..20] role=server

net data
link data id=u* id=leaf scope=rack

#~detail hall/a/r01/u01 serial=SN112648 mac=b8:ce:f6:10:82:01 +asset9100
#~detail hall/a/r01/u02 serial=SN217377 mac=b8:ce:f6:10:82:02 +asset9101
#~cable data hall/a/r01/u01 hall/a/r01/leaf ports="eth0 <-> Ethernet1"
#~cable data hall/a/r01/u02 hall/a/r01/leaf ports="eth0 <-> Ethernet2"
```

So the lines that make the floor plan stay ranges and rules, which they
could not be with a different serial on every server and a comment on every
link line, and the details are still in the file. `dccompact` writes this
part itself, [from a file that has them on its lines](#dccompact--the-same-floor-plan-written-shorter).

- **`#~detail PATH key=value … +tag …`** gives the element at that path
  values of its own. They are applied as the file is read, **exactly as if
  written at the end of its own line**: what it holds inherits them, the
  filter and link rules select on them, results files find it by a `name=`
  given there, and the inspector lists them (in italics; hover one for the
  line it came from). The path is the element's full path, as the inspector
  shows it, matched as written.
- **`#~cable NET PATH PATH key=value …`** gives one cable values of its own:
  its net, then its two ends, in either order. The cables of a `count=2`
  pair take a line each, the first line to the first cable.
  `ports="eth0 <-> Ethernet5"` names its two ports, the first end's first;
  **hovering the cable shows each at its end** — `r01/u05 eth0 ↔ r01/leaf
  Ethernet5` — and anything else the line gives (`note="patched 2026-11"`).
- **They start `#~`**, so every reader older than 1.62.0 — this viewer,
  `dcfabric`, anything else that reads a `.dc` — skips them as comments. No
  file that does not use them changes meaning, and an older viewer draws a
  file that does exactly as this one does, without its details. Every word
  is still free to be an element kind, `detail` and `cable` included.
- **They may stand anywhere** and take no place in the tree, as a comment
  takes none; `dccompact` writes them at the end. Values are taken as
  written: a `{placeholder}` in one is not filled in.
- **A details line says what an element is, never where.** `id=`, `u=`,
  `w=`, `at=`, `size=`, `cols=`, `dir=`, `gap=`, `align=`, `seq=`, `if=`,
  `cables=`, `model=`, [`cell=`](#an-element-at-a-numbered-cell-cell) and the [floor tile](#racks-at-their-floor-tiles-layouttiles)
  keys `layout=`, `tile_start=`, `grid=`, `front_grid=`, `footprint=`,
  `facing=`, `flush=`, `anchor=` and `shift=` belong on the element's own
  line; one given in a details line is reported and left out (`tile_row=`
  and `tile_col=`, which are no longer read, are reported too). A cable's details cannot give its
  rule's options either (`gbps=`, `count=`, `scope=`, …).
- **Mistakes are reported on their own line**, never guessed at: a path no
  element has (naming the one meant when it differs only in case), a path
  given details twice (the later line is left out), a value the element's
  own line sets too (the line's is kept), a number or size the viewer cannot
  read (checked as on any line), a cable detail for two ends no cable of
  that net joins, and more cable details than there are cables.

### How cables are drawn

A cable leaves its device from the **left or right edge**, never the middle,
steps out into a **lane** running beside the devices, and follows it — the
way cables run up a rack's cable manager. Everything in one rack (or any one
container) puts a given net on the same side at the same distance, so a
rack's twenty server-to-ToR cables share one line beside the servers, with a
short stub from each server into it, rather than twenty lines fanning across
the rack.

When a device carries **several nets, they leave from opposite sides**: data
on the right and mgmt on the left, say, so the two never draw on top of each
other. A third net takes a lane of its own further out, on whichever side has
fewer. The choice is made per container — each net goes to the side its
devices have fewer nets on — and racks that carry the same nets make the same
choice, so an uplink leaves its ToR on the side the spine's own lane is on.

Two devices in the same column of the same container (a server and its ToR)
are joined along their shared lane. Anything further apart steps out into its
lane at each end and crosses between the two **as a curve**: it leaves each
device sideways, the way that device's lane runs, and bends round to arrive
at the other end the same way. The cables sharing a port are **fanned out**
along its lane — ordered by where their other end is, a little apart, within
the device's height — so forty ToR uplinks arriving at a spine no longer meet
in one spot. **curved cables** in the Networks panel switches the crossings
back to straight lines (they stay fanned out), and a view dense enough to
fade to a haze — more than 10,000 cables — draws them straight anyway, since
there a curve costs half as much again to draw and cannot be told from a
line.

**Tens of thousands of cables.** Past 20,000 cables a net starts unticked
(see [Networks](#networks)), so a big file opens on the floor alone. For the
46,000-cable floor above, ticking the net draws every cable in under half a
second, a pan takes a few hundredths of a second, and a zoom step about a
third of a second: each step into a new level of detail lays the cables out
again. Those figures are from a headless browser drawing without a graphics
card; a desktop browser draws faster.

**A bus is met along its length.** `cables=bus` on an element — a long,
thin one, drawn across the devices it serves with `w=` — makes every cable
arrive at its top or bottom edge, whichever faces the device at the other
end, square to it and at the point nearest that device: the racks under an
overhead busway drop straight onto it where they stand, instead of all
meeting it at one end. The device end still leaves by
its side and lane. Two buses join edge to edge where they overlap.
`cables=sides` is the default, and anything else is reported.

```
node BUSWAY w=200 cables=bus +switch      # an overhead busway along the row
node PDU[1..8] role=pdu                   # each rack's power, under it
link power name=BUSWAY role=pdu
```

### Splices

In a rack of sixteen servers, every run of four is often cabled into a
harness that splices the four into a single cable, and that one cable runs to
the ToR. `splice=N` on a link rule says so:

```
link data role=server role=tor scope=rack splice=4
```

Each run of N servers gets a **slim marker** beside it, in the net's own
colour, with the N stubs drawn coming together inside it; **one heavier
cable** runs on from the marker to the ToR. The marker is part of the cable
layer — it has no label, takes no rack space, and toggles with its net — so it
never reads as a device.

- Runs are **consecutive in the rack, from the bottom** — U1–4, U5–8, … — in U
  order whatever order the lines were written in, and **never cross from one
  rack into the next**, even with a wider `scope=`. Eighteen servers make four
  runs of four and one of two; a run of one is simply a cable.
- Every server is **still wired to its ToR**: the links are the same ones the
  rule makes without `splice=`, and each carries the splice it runs through.
  Link counts, the inspector, and *show only this element's cables* work as
  before — isolating one server shows its own cable into the marker and on to
  the ToR, and none of the other three on the harness.
- The inspector names a server's splice (`data: 4 into one cable to tor`) and
  counts the splices arriving at a ToR or below a container
  (`data ×4 (16 cables into 4)`).
- A splice gathers the first selector's matches onto cables to the second, so
  it needs **two selectors and `mode=star`**; anywhere else it is reported and
  ignored. N is a whole number from 2 to 1000.
- Collapse the rack and its splices are inside it. A harness to a ToR in
  another rack folds into the collapsed rack's one thicker cable, as unspliced
  cables do.

`examples/splice.dc` is a small floor wired this way.

### Capacity: what a cable carries

`gbps=` says how much a cable can carry, in Gb/s. On a `net` line it covers
every cable in the net; on a `link` rule it covers that rule's cables and wins
over the net's:

```
net nica    gbps=25                            # 25G NICs
net fabric  gbps=100                           # 100G above
net mgmt    gbps=1 traffic=no                  # drawn, but carries no load
link nica   role=server role=tor scope=rack splice=4
link fabric role=tor role=spine
link fabric role=tor role=spine,model=new* gbps=400   # these uplinks are 400G
```

- Fractions are fine: a 100 Mb/s console port is `gbps=0.1`. A value that is
  not a number from 0.001 to 1,000,000 is reported and ignored.
- A cable with no `gbps=` from its rule or its net has **no capacity**, which
  is not zero: the views below say so rather than painting it full.
- A splice is a breakout: four 25G cables into one marker are a 100G trunk.
- Parallel cables are rules written twice (as in `examples/dual-plane.dc`,
  four cables from every spine to every superspine); each carries its own
  `gbps=`, and they add up.

Where the capacity shows:

- **The Networks panel** puts each net's speed beside its name (`25G`, or
  `25G–400G` where rules differ), and marks a `traffic=no` net.
- **The inspector** gives every element's cables with what they carry: a
  server's `nica ×1 · 25G each`; a rack's `nica ×8 (all internal) · 200G
  inside` against `fabric ×4 (all leaving) · 400G leaving` — its
  oversubscription, at a glance.
- **Between picks**, each route says the most the two could move over it —
  the capacity of its narrowest hop, all that hop's cables together (`data: 4
  hops · up to 25Gb/s` for two servers; a rack's uplinks for two racks).
- **width by capacity** in the Networks panel draws every cable as wide as
  what it carries, on a scale where each step of port speed — 1G, 10G, 25G,
  100G, 400G — is one step wider, with a key of the speeds in the layout. A
  lane beside a rack is as wide as the fastest cable in it.

### Cable load: where a flow metric lands

A flow metric (samples tagged `peer=` — what `iperf_orchestrator`, `mx export
--peers`, any `a -> b` table and any table with a [peer
column](#a-table-you-already-have) write) says how much one host sent to
another. Tick **load the cables** on its card and the viewer works out which
cables that traffic crossed and draws each one by what it carries. Any flow
metric can go on the cables, whatever its unit: one that does not add up
along a path — a latency, a loss rate — is
[averaged](#any-metric-on-the-cables-added-up-or-averaged) on each cable
instead.

- **Width** is the traffic through that piece of cable. A rack's lane
  thickens on its way to the ToR, as it gathers its servers' cables.
- **Colour** is how full the fullest cable at that point is: its busier
  direction against its `gbps=`, green through yellow to red, and **magenta
  for a full cable** — one holding back the flows that cross it (see
  [Contention](#contention-a-full-cable-shares-itself-out)). Cables carrying
  traffic with no `gbps=` are grey; idle ones stay, faint, in their net's
  colour. With no capacity anywhere, or a load that is not in bits (`pps`,
  a count, a number with no unit), or with the card set to z-score, each
  cable is coloured by [its own value](#each-cable-by-its-own-value) on the
  card's colours instead.
- **The panel** names the busiest cables (`R02/torb → R02/s5 25G/25G · 100%
  · 8 held`; click one to go to it) — **Show more** lists more of them, 25 at
  a time, and **Show all** every one (up to 10,000; past that it says so) —
  and the busiest switches, how many flows were routed, and any
  that could not be and why. **The inspector** gives the selected element's
  traffic out and in against its capacity, per net — for a rack, over its
  uplinks — and its busiest cables.
- **values on the cables**, in the panel, prints each cable's figure on it:
  what it carries the busier way (`19G`, `12.3k pps`), an average the
  higher way, or — comparing — the change, signed (`+40G`); with the card on
  **values as z-score**, its z-score against the other cables (`+1.64σ`). A figure goes
  where it fits along its cable at the zoom, the biggest first, and none on
  top of another, so zooming in shows more of them; the status line counts
  them. Hovering a cable still gives both ways and the flows behind it.
- **Expected**, ticked in the inspector's Cable load, shows in place of the
  selected element's own figures the average of every element of its class
  that sits where it does, in every rack, row, room … (the kinds of
  container it is in; the box says how many each finds): the tor b of the
  first rack of every row, the third server of every rack. One draw of
  random peers can give a ToR 400 or 600 where one like it carries 587 on
  average; this is that average. Only the report changes — the load and how
  it is routed are as set. Of one class means the same kind and `role=`, or
  the same `model=` where roles are named per room.

How a flow is routed, which is a model, not a measurement — the measurement
is end to end, and only switch counters see the cables themselves:

- Each flow takes the **shortest routes**, in hops, from the sample's target
  to its peer: the target is the sender — unless the metric is of what the
  target **received**, a downlink: `dir=in` on its `!test` line, or a name
  that says so (`downlink`, `download`, `rx`, `recv`, `received`,
  `inbound`, `ingress`, `incoming`), runs it from the peer to the target.
  `dir=out` says the opposite where the name misleads. Bare `in` and `out`
  in a name are not read: `iperf_mbps_in` loads as it always has. Over `examples/dual-plane.dc` that is
  NIC, ToR, spine, plane and back down.
- **Only switches forward.** A server with two NICs is not a path between its
  two ToRs. Switches are the elements tagged `+switch`; a layout that tags
  nothing that way forwards through everything, and the panel says which. A
  flow with no way through switches — between servers cabled only to each
  other in a ring — is listed as not routed; tag the hosts that do forward
  `+switch` and it goes.
- **`traffic=no`** on a net keeps it out: out-of-band mgmt beside the data
  fabric would otherwise take an equal share of every flow it ties with.
- Where several cables continue a shortest route the flow is **shared**, by
  the panel's choice. The model tries to do what a real fabric does, so the
  choices are what real switches are set to do, and the default is what
  nearly every Ethernet fabric does out of the box:
  - **ECMP: hashed per connection** (the default) — each connection takes
    *one* cable at every fork, picked by a hash of its 5-tuple with a seed
    of each switch's own, as Arista, Cisco, Juniper and SONiC switches do. A
    handful of big flows can land on one uplink and overload it while its
    neighbour idles. **Re-roll** hashes again with another seed: the spread
    between rolls is the luck of the hash.
  - **ECMP, hashed alike at every tier (polarized)** — the same hash at
    every switch, as switches left on one factory seed (or one config
    copied to every tier) do: flows that collide on a ToR's uplink collide
    again on the spine's, so the hot spots line up tier after tier. A
    misconfiguration to test for, and one of the first things to suspect
    when superspines flood while the average looks fine.
  - **adaptive routing (per packet)** — InfiniBand adaptive routing,
    Spectrum-X, a switch's dynamic load balancing: each packet goes out of
    the emptier port, so every switch leans on its emptier cables until its
    choices are about as full as each other. A switch sees only its own
    cables, though: congestion further on is avoided only where an earlier
    choice leads round it, so with a ToR's uplink out the spine left
    carrying its traffic is no better off than under an even split. With
    one uplink degraded to 40G in `examples/dual-plane.dc`, all-to-all at
    40% fills the busiest uplink to 44% where an even split fills it to 77%.
    A host does not route adaptively: a bonded one still hashes.
  - **weighted by capacity (WCMP)** — shares in proportion to `gbps=`, as
    weighted ECMP (UCMP, the BGP link-bandwidth community) spreads over
    unequal links;
  - **packet spraying (even split)** — every flow's packets sprayed evenly
    over every shortest route, round-robin or at random, whatever the load:
    what a leaf that sprays does, its spines and superspines keeping to the
    route each packet was given. It needs NICs that put packets back in order,
    as RDMA NICs do. It is also the long-run average of hashing with endless
    connections, and the best any balancing could do on an even fabric: if a
    cable is full here, nothing will save it. Where spines also move traffic
    off a busy route, adaptive routing is the closer model; where they move
    it off a dead one, take that out with the what-if.
- **connections a flow**, beside the routing, is how many connections each
  flow between two hosts is made of — `iperf -P`, a test's parallel streams,
  an RDMA job's queue pairs — **1 by default**. Each is hashed on its own,
  so this is the biggest single thing a hashed fabric's outcome turns on:
  in `examples/dual-plane.dc`, every server sending half its NICs to the
  one sixteen places on (the **shift** pattern) fills the busiest uplink to
  125% at one connection a flow, 75% at four, 63% at thirty-two, and 50%
  split evenly. Under contention each connection is its own share of a full
  cable, as TCP shares it: a flow of eight beside a flow of one gets eight
  shares, and a flow is held back only on the connections whose own path is
  full. One connection a flow is also what a hash on the IP addresses alone
  does, however many connections there are.
- **`weight=`** on a link rule scales its cables' share in every mode —
  `weight=3` takes three times what a weight-1 cable beside it does.
- **`count=`** on a link rule makes that many cables between each pair — a
  bundle's members: `link plane1 role=spine role=superspine count=6
  gbps=400` is six 400G members per pair, drawn as one heavier line. Hashed,
  a flow lands on one member, so one 400G member can be full while the
  bundle reads 60% — what one 2.4T cable cannot show.
- **`bond=`** on nets bonds a host's cables on them: `net nica gbps=100
  bond=nic` and `net nicb gbps=100 bond=nic` make every server's NIC a and
  NIC b one bond, run as LACP with the layer3+4 hash: **each connection
  keeps to one NIC**, picked by its own hash in proportion to the NICs'
  capacity — under hashed and adaptive routing alike, since a host's bond
  hashes whatever its switches do. With one connection a flow two NICs can
  come out a flow or so apart; with many they even out, and under the ideal
  even split every flow is shared over the bond exactly. A connection
  arrives on the same side it left, NIC a to NIC a, so in one rack it never
  leaves the ToR. **`balance=even`** on the bond's nets (`net nica gbps=100
  bond=nic balance=even`) shares every flow over the bond by capacity instead,
  under every routing — for a bond whose NICs carry the same whatever the
  connections, as round-robin bonding and some NIC drivers do; `balance=hash`
  is the default. Take a ToR or a NIC's cable out and the rest of the bond
  carries everything. Only hosts bond: a switch's cables on the same nets
  are what the hosts hang off. A host with cables in two bonds uses the
  bigger.
- A pair's samples are reduced by the card's own aggregation (the mean of a
  run's passes, by default). The metric must be a rate (`unit=Gb/s`, `Mb/s`,
  `MB/s`, `pps`, … — or a name like `iperf_mbps_out`) or a volume; a bit or
  byte rate is set against capacity, anything else loads without one. A
  percentage or a latency does not add up along a path, and is averaged
  (below).
- Loads are kept per direction: a cable is full duplex, so 20 Gb/s each way
  on a 25G cable is 80%, not 160%.

`examples/dual-plane-flows.tsv` loads `examples/dual-plane.dc`: one rack's
servers sending 40 Gb/s each across the planes — 80% of their NICs and their
rack's uplinks — and an incast of eight servers into one, 160% of the two
NICs it lands on. Hashed, each 40 Gb/s flow takes one NIC, not two; under
the even split it is shared over both.

#### Each cable by its own value

Where nothing says how full a cable is — no `gbps=` on any cable, or a
metric that is not a bit rate — each cable drawn from a card (**load the
cables**, or **draw on the cables** for counters) is coloured by **its own
value**: its busier direction, set against the other cables, in the colours
the card gives its switches.

- **On the card's palette, from the lowest cable to the highest.** The key
  prints the two ends (`2Gb/s` … `60Gb/s`). The card's own range is not used:
  it is set by the switches' totals, and a switch's total is many cables'.
  `higher=bad` (green to red) keeps its direction on the cables, and
  `higher=good` turns it round, as on the switches. Change the card's palette
  and the cables follow it at once.
- **A cable's colour is its own**, whatever lane it runs along: a quiet
  cable beside nine busy ones is as quiet as it is alone. Where several are
  drawn as one — a lane, a ToR's stub — the piece takes its highest cable.
  **Width** is unchanged: what the piece carries, all its cables together,
  against the busiest piece.
- **Colour by z-score** on the card colours each cable by how far its value
  sits from **the mean of the cables**, in their own standard deviations —
  not the card's, which are its switches'. The ends are the card's ±σ, or
  the panel's **one scale** while it shares one (its palette and spread); a
  cable at the mean is the middle. A piece of several cables takes the one
  furthest from the mean either way, and a counter that read zero is a value
  like any other: below the mean, coloured, at the narrowest width. Past the
  ends a cable clamps to the end colour, and the key counts them (`4 cables
  past ±1σ, the furthest at +1.64σ`); widen the σ range to tell them apart.
  Cables that all carry the same are all the middle colour, and the key says
  so. **values as z-score** prints each cable's σ on it, and hovering a cable
  says how unusual it is.
- **With `gbps=`**, how full (green to red against the capacity, magenta past
  it) stays the default. Setting the card to z-score colours the cables by
  z-score instead, and the key says how to get how full back.

The comparison views, the what-if's change, the averages below and the
explanation are coloured as they were.

#### Any metric on the cables: added up or averaged

Any flow metric loads the cables, whatever its unit, and its card says how
the flows that cross one cable make its figure — **on a cable: add up the
flows** or **average the flows**:

- **Added up**, as traffic does: a rate (`Gb/s`, `MB/s`, `pps`), a volume, a
  count, or a number with no unit at all. This is everything above.
- **Averaged**, for what does not add up along a path: a percentage, a
  latency (`us`, `ms`), any other unit. Each cable shows the average of the
  flows that cross it, each way, every flow counted by the share of it that
  crosses — half of a flow split over two uplinks counts half on each. A
  slow pair's round trips then show on the cables its traffic ran over, and
  a cable that only slow flows cross stands out from one they share with
  fast ones.
- The unit picks; **`cable=sum`** or **`cable=mean`** on the metric's
  `!test` line says otherwise in the file, and the card's choice says it on
  the page (kept while the file reloads).

An average is drawn differently from a load, because it is not one:

- **Colour** is the average, the higher way, from the lowest anywhere (the
  key prints it) to the highest. **Width** is how many flows cross — that
  adds up along a lane, where an average does not.
- Nothing is set against `gbps=`, nothing is shared out, and no switch
  gauge fills. The panel gives the flows' own average and the **Highest
  averages**; hovering a cable gives the average each way and each flow
  across it, its own value and how much of it crosses there. The
  inspector gives an element no total, since averages do not add up over
  its cables.
- Nothing adds to an average: while one is on the cables, the load
  generator and a test flow are not drawn, and the panel says so. Set the
  metric to add up, or take it off the cables, to see them.

`examples/dual-plane-peers.tsv` beside `examples/dual-plane.dc` has both
kinds: `uplink/s` and `downlink/s` add up (and, both ends reporting, land on
the same cables the same way round), and `rtt (us)` is averaged, with one
slow pair.

#### Contention: a full cable shares itself out

A cable cannot carry more than its line rate. What the flows *offer* — what
their senders want — can add up to more, and what happens then is what
happens on a real fabric: the cable's queue fills, packets are dropped (or
marked, with ECN), and every TCP sender crossing it slows down until they
share it. **contention: full cables share out**, on by default, models that
steady state:

- Every flow is raised from nothing at the same pace until it has all it
  asked for, or a cable on its way is full; there it stops, at its share of
  that cable. This is **max-min fairness**, the textbook idealization of TCP
  flows sharing a bottleneck: no flow can get more without taking it from
  one that has less.
- A flow held back at one full cable **carries less on every other cable
  along its path too**. In `examples/dual-plane-flows.tsv`, eight servers
  sending 10 Gb/s each into one server's two 25G NICs each get 6.25 Gb/s,
  and that is all that crosses their own cables and the uplinks on the way —
  not the 10 they offered.
- **Full cables are magenta**, and say how many flows they hold back
  (`25G/25G · 100% · 8 held`). The panel gives what contention cost:
  `contention: 2 cables full, holding back 8 of 17 flows · 385Gb/s carried
  of 415Gb/s offered (93%)`. Hovering a cable gives what it carries each way
  *of* what was offered, and each flow over it, held back or not.
- The **split** matters more with contention. **Even** shares every flow
  over every route, so a flow is held to its slowest one; **hashed** puts
  each connection on one path, as ECMP does with TCP, so only the
  connections hashed onto a full cable slow down — and two big flows hashed
  onto one uplink can leave its neighbour idle.

Untick it to see what the flows offer: then a cable can read past 100%, in
magenta, which says how oversubscribed it is rather than what it carries.

**bursts of × … for … µs** says how bursty the load is. The model is a
steady average, and real traffic comes in clumps — a synchronised start, an
incast all answering at once — that last microseconds and overflow a
cable while the second's average looks easy. Above 1, the panel counts the
cables a burst that many times the average would overflow, and what becomes
of each:

- What a cable cannot take at once **queues at the switch sending onto it**,
  in its shared packet buffer, `buffer=` (`buffer=132MB`). Every port
  overflowing at that switch shares it as a switch's dynamic threshold
  shares it: with one port congested it may fill half the buffer, with n of
  them 1/(n+1) each. A burst whose excess over its length fits that share is
  **absorbed**; one that does not **drops**.
- All-to-all at 50% over `examples/dual-plane.dc` with `buffer=2MB` on the
  ToRs, in 2.5× bursts: each 25G NIC is 6.25 Gb/s over for the burst, 78 KB
  in 100 µs, against the 222 KB its ToR gives each of its eight overflowing
  ports — `64 absorbed by their switch’s buffer`. At 1000 µs it is 781 KB,
  and `64 drop — more than their switch’s buffer holds`.
- A switch with no `buffer=` is counted apart (`at switches with no buffer=
  to say`), and a host sending more than its NIC takes queues in the host,
  dropping nothing on the wire.
- A cable's tooltip says what the burst would need of it, how much queues
  where, of how much: `78.1 KB queued at R03/tora, of the 222.2 KB its
  buffer gives this port: absorbed`.
- **What drops is lost**: the excess past the port's share, out of what the
  burst sends onto the cable while it lasts. The panel and the headline give
  it in all — the same load in 1000 µs bursts reads `a 2.5× burst for 1000
  µs drops 35.8 MB on 64 cables — 7% of what they carry while it lasts` —
  and a dropping cable's tooltip gives its own. It is a loss per burst, not
  a rate: how often bursts come is the traffic's, and TCP backs off after
  each, which the steady average does not see.

The buffer is the one figure that tells an incast a switch rides through
from one that loses packets; real switches add per-queue reserves and
priority queues the model leaves out, so read it as which bursts are close.

Sharing out costs in proportion to the cables every flow crosses, added up
over the flows. Flows that leave the same switches for the same server share
that part of the work, and the page shares out up to twenty million
crossings: a thousand servers each sending to 150 random peers over a
four-plane fabric is about nine million (fourteen with bonded NICs), and
takes a few seconds. Past that
the panel says **too many flows to share out here**, and draws what the flows
offer, as if contention were unticked.

The model is the steady state, and real fabrics are rougher. TCP favours
flows with shorter round trips; an incast of many senders can lose packets
all at once and collapse well below the fair share while senders wait out
their timeouts; UDP does not back off at all, so its excess is simply dropped
at the full queue, after it has crossed the cables before it; and a lossless
RoCE fabric drops nothing but pauses the senders upstream, which can spread
the congestion to flows that never crossed the full cable.

#### How full a switch is

With load on the cables, every element tagged `+switch` has a **gauge**
along the foot of its box: filled as far as it is busy, in the colour a cable
that full would be, magenta when it is full and holding flows back. Its
tooltip, the inspector and the panel's **Busiest switches** say how much
passes through it against what it can pass:

- With nothing more said, a switch can pass what its **ports** carry, one
  way — `switching 132.8Gb/s of the 500G its ports carry (27%)` — and it is
  full only where its ports are; the tooltip counts its full ports.
- **`gbps=` on a switch** is its own forwarding capacity, as switches are
  rated: 64 ports of 800G is `gbps=51200`. Where that is less than its ports
  add up to, the switch is oversubscribed — the tooltip says by how much —
  and contention shares it out like a cable: `switching 150Gb/s of the 150G
  it can forward (100%) · full — holding back 326 flows itself`.

```text
node spine1 role=spine +switch gbps=12800
```

- **`pps=` on a switch** is the packets a second it can forward. Small
  packets fill a switch long before its bandwidth — what a matrix test of
  small requests does to a fabric — and with a load that knows its packets
  (a packet rate with a size, mx's own or the generator's) contention holds
  flows back there too. Over `examples/dual-plane.dc` with its spines at
  `pps=2000000`, every server sending a million 64-byte requests a second
  out of its rack reads `passing 2 Mpps of the 2 Mpps it can (100%), of 13.3
  Mpps offered · out of packets — holding back 640 flows itself` with the
  spine's bandwidth all but idle. The busiest switches say `· 100% of its
  pps`, and the gauge fills by whichever is fuller.

```text
node superspine role=superspine +switch gbps=51200 pps=8000000000
```

- **`pps=` on a server** (or any host) is the packets a second it can send,
  and separately take in — what its NICs and network stack manage, which is
  often the real limit on a test of small packets. Contention holds its own
  flows back at that rate each way, before any switch is involved. Over
  `examples/dual-plane.dc` with `pps=500000` on every server and the same
  million 64-byte requests a second, a server's tooltip reads `packets:
  sending 500,000 pps, receiving 500,000 pps of the 500,000 pps it can each
  way (100%)` and `out of packets — holding back 48 flows itself`, and the
  panel's contention line says `32 hosts out of packets`. Like a switch's,
  it needs a load that knows its packets; one in bits alone leaves it be.

```text
node s[1..16] role=server pps=20000000
```

- **`gbps=` on a server** is what its NICs can move each way, whatever its
  cables add up to — a card in a PCIe slot narrower than its ports, two cards
  sharing one. Contention holds its own flows back there, as at a full
  cable, and its tooltip says `its NICs: 100% of the 20G they can move each
  way — full, holding back 62 flows itself`; the panel counts `N hosts full`.

A `gbps=` on a rack or a room is not passed down to what is in it.

#### Device models: a datasheet written once

A `model` line defines a device once, and every element with `model=` its
name takes its settings and tags — `u=`, `+switch`, `gbps=`, `pps=`,
`buffer=`, `latency=`, `ports=`, `breakout=` and anything else — wherever it
does not set its own. Names match in any case; a `model=` no `model` line
defines is kept as a note, and one a letter off a defined name is named as
a typo. The two Arista switches, from their datasheets:

```text
model 7050DX4-32S u=1 +switch gbps=12800 pps=5300000000 buffer=132MB latency=900ns ports=32x400,2x10,1x1 breakout=400:32,200:64,100:128,50:144,40:64,25:128,10:130
model 7060DX5-64S u=2 +switch gbps=25600 pps=10600000000 buffer=114MB latency=825ns ports=64x400,2x10,1x1 breakout=400:64,200:128,100:256,50:256,25:256,10:258

node leaf[1..8]  model=7050DX4-32S
node spine[1..4] model=7060DX5-64S
node leaf9 model=7050DX4-32S buffer=64MB      # its own setting wins
```

- **`gbps=` is one direction**: what the ports add up to, 32 × 400G = 12.8T.
  Datasheets also quote the two directions added (25.6 and 51.2 Tbps);
  that is not the figure. These two are non-blocking, so `gbps=` never
  binds; it is there for one that is oversubscribed.
- **`pps=` is the forwarding rate** — 5.3 and 10.6 billion packets a second.
  Both are rated with packets averaging over about 295 bytes: from there up
  they forward at line rate, and below it packets, not bits, are the limit.
  5.3 billion 64-byte requests a second, with framing, are about 5.5 Tb/s:
  a matrix run of small packets fills a 7050DX4-32S's packet rate at under
  half its bandwidth (see `pps=` above).
- **`ports=`** is what the device has, so many of so many Gb/s (`1x1` is
  the management port, for a `gbps=1` mgmt net). Its cables are checked
  against it: each takes a port at least as fast, and a fast port breaks out
  into several slower cables — a 400G port is four 100G cables, two 200G or
  eight 50G. **`breakout=`** is the datasheet's most ports of each speed,
  which is a limit of the chip as much as of the cages: a 7050DX4-32S breaks
  out to 128 × 100G but 144 × 50G, not 256. Too many cables, a cable faster
  than any port, or more of a speed than `breakout=` allows is a warning on
  the device's line, once however many devices the line made.
- **`buffer=`** is the shared packet buffer bursts queue in (see bursts,
  above), and **`latency=`** the switch's own time per packet (see
  [Between picks](#between-picks-only-their-flows-and-a-test-flow)).

**A model's name may be a pattern** (3.5.0). `*` stands for any run of
characters and `?` for exactly one, as in a [selector](#networks), and the
model is then the model of every `model=` its name matches. A family of rack
types says once what its members share, the floor they cover above all:

```text
model A_HC_*   footprint=600x1200mm
model A_HC_8?  footprint=800x1200mm

room HC42 layout=tiles tile=600mm
  row R facing=south
    rack R154 u=48 grid=R154 model=A_HC_45   # 600 x 1200 mm
    rack R156 u=48 grid=R156 model=A_HC_65   # 600 x 1200 mm
    rack R158 u=48 grid=R158 model=A_HC_80   # 800 x 1200 mm: A_HC_8? is nearer
```

- **The nearest name wins.** A model defined by exactly that name wins over
  every pattern. Of two patterns that match, the one with more of the name
  written out (characters that are not `*` or `?`) wins, so `A_HC_8?` takes
  A_HC_80 from `A_HC_*`; of two as long, the later line. An element takes one
  model line, never two: what the model it takes does not say, another that
  also matches does not fill in.
- As before, an element's own line wins over its model, and a model's
  `footprint=` over a row's or a room's (it is the rack's own).
- Matching ignores case, as model names always have. A `model=` a pattern
  matches is no typo; one nothing matches is still kept as a note, and the
  warning may name a pattern it was a letter off.
- **A pattern that gives nothing its settings is reported**, once, on its
  own line: no `model=` matches it, or every one it matches takes a model
  whose name is nearer.
- **The inspector says which line it was**, `model  A_HC_*, line 1: a
  pattern model=A_HC_45 matches`, and in a tile room which footprint it took,
  `covers  Q154 to R154 · … · footprint=600x1200mm from model A_HC_*` (a
  model of the exact name too). Edit layout's highlight of a pattern's line is
  every element it gave its settings to.
- Before 3.5.0, `*` and `?` in a model's name were characters like any other,
  and such a model served only a `model=` spelled the same. It still serves
  that one, and now every other its name matches.

A server's NICs are specified the same way, on the server: `ports=`,
`gbps=` each way, `pps=` each way and `latency=`. A Broadcom **BCM57508**
card in its 2 × 100G form (P2100G; 1 × 200G as the P1200G) sits on a PCIe
4.0 x16 slot, about 250 Gb/s each way before overhead — enough for its 200G.
Broadcom's DPDK reports measure it at about 106 million 64-byte packets a
second with no loss across both ports, which is the card's ceiling; a
kernel network stack is well below it, so measure your own servers for
`pps=` where the matrix runs use sockets:

```text
model P2100G ports=2x100 gbps=200 pps=106000000
node s[1..16] role=server model=P2100G
```

A server with two such cards has twice each figure: `ports=4x100
gbps=400 pps=212000000`, or a card a net if they are cabled apart.

A server is more than its NICs, and two of its own limits usually set what
a test reaches well before they do:

- **`stream=`** — the most one connection carries, in Gb/s. On a kernel
  stack a TCP stream is mostly one core's work, and tops out around 30–50
  Gb/s however empty the cables. It holds at either end, and a flow carries
  at most its connections (the routing box's *connections per flow*) times
  it: `stream=40` and four connections is 160.
- **`cpugbps=`** — what its CPU can send and receive together, in Gb/s:
  one budget for both directions, since the same cores do both. A server
  with `cpugbps=310` sends its 200 alone, but sending and receiving at once
  it manages 155 each way. **`rxcost=`** says how many times more receiving
  costs than sending (1 unless set): at `rxcost=1.3` it is about 135 each
  way.
  (`cpu=` stays free to name the part, `cpu=epyc-9654`, as layouts already
  use it.)
- **`cores=`** — how many cores it gives the network, `cores=32`. Each
  carries one connection at its `stream=`, so a server sends and receives
  at most cores × `stream=` together (receiving at its `rxcost=`, as
  below) — whichever of that and its `cpugbps=` is less. `stream=8.5
  cores=16` is 136 Gb/s in all: 68 each way, or all of it one way. With no
  `stream=` there is nothing for a core to carry, and it sets no ceiling.
- **`busy=`** — the share of its CPU other work takes, `busy=20%` (or a
  bare `busy=20`), off its `cpugbps=` (or its cores): `cpugbps=310 busy=20%` leaves 248 for
  the network. Write the idle figure once on the model and `busy=` on the
  servers or lines that are loaded. With no `cpugbps=` it has nothing to
  take from, and the tooltip says so. Measured is better than written:
  with servers that have a `cpugbps=`, the routing box offers **CPU busy
  elsewhere**, and choosing a loaded per-server CPU metric there — in per
  cent (`unit=%`), or unitless and named for the CPU (`cpu_util`,
  `busy`) with readings as shares — reads each server's share from it in
  place of its `busy=`. The metric must be ticked to count.

The routing box shows *connections a flow* whenever a server has a
`stream=`, packet spraying included: it sets what a flow may carry. The
**Load generator** has the same setting, always shown — **connections a
flow**, counted for each pair of hosts, not each server: a server holds
that many for every peer it sends to and every one sending to it. When
`stream=` holds generated flows below what they were asked, it says how
many, what one flow can carry at the connections set, and how many would
carry every flow in full, with a **Use N** button: 50 Gb/s from each server
over five peers is 10 Gb/s a flow, which `stream=8.5` holds to 8.5 with one
connection (42.5 from each server) and two carry whole. It is what the run
files write as iperf's `-P`, mx's `--streams` and netmesh's `flows=`.

Beside it, **cores per server** says how many cores the run may use on
each — blank for what each server's `cores=` says, or no limit. It caps
`cores=`, never raises it, and holds the way `cores=` does: cores ×
`stream=` for sending and receiving together. The generator says how many
cores the busiest server needs for what it sends and takes in — that
50 Gb/s each way at `stream=8.5` is twelve — and, when servers have fewer,
how many, with a **Use N** button. The run files give it to mx as
`--workers N`, one process a core.

So the three numbers are:

| Setting | Counted per | Holds | Run files |
|---|---|---|---|
| connections a flow | pair of hosts | `stream=` each | iperf `-P`, mx `--streams`, netmesh `flows=` |
| cores per server (or `cores=`) | server | cores × `stream=`, send and receive together | mx `--workers` |
| `cpugbps=` | server | the CPU's own budget, send and receive together | — |

Both hold flows back in [contention](#contention-a-full-cable-shares-itself-out)
just as a full cable does; hovering a server says which it is at, and the
headline counts *hosts out of CPU* and *hosts at their stream=*. Telling the
two apart is one test: an iperf run with `-P 1`, `-P 4` and `-P 8` gains with
each extra connection only where the limit is per connection.

```text
model P2100Gx2 ports=4x100 gbps=400 pps=212000000 stream=40 cpugbps=310
```

What the datasheets also give and the viewer does not model: power draw,
fans and power supplies, memory, table sizes (128-way ECMP, routes, MACs),
queues per port and QoS (PFC, ECN), MACsec, and the load-balancing features
the 7060X5 adds — dynamic load balancing is close to **adaptive routing**,
and Cluster Load Balancing places RDMA flows with a view of both leaf and
spine. Write any of them as attributes for the inspector.

#### Findings: what went wrong, and whether the load explains it

The **Findings** box under the cable load lists, by kind, every server
something went wrong on, and marks each on the floor plan with a corner — red
for the critical, amber for drops, magenta for contention. Its tooltip and
the inspector say what was found. Two sides feed it:

- **The files.** Any per-server metric that reports trouble: **drops**
  (`rx_drop_per_s`, `tcp_retrans_pct`, `loss_pct`, …), **soft lockups or hung
  tasks** (`soft_lockups`, `hung_tasks`), **kernel errors** (`edac_errors`,
  `mce_count`, `oom_kills`, …) and **failed checks** — any text metric reading
  `FAIL`, `CRITICAL`, `WARN` or `NO-DATA`, as `reckon_verdict` does. The kind
  is read from the metric's name; `finding=` on its `!test` line says it
  outright, or `finding=no` that a metric is not one. A zero, or an `OK`, is
  not a finding.
- **The load.** With load on the cables: servers **held back by
  contention** — sending less than they offer, or receiving less than is
  offered to them, an incast when many send to one — and **flows with no
  route**. With contention unticked, a server offered more than its NICs carry.

Side by side they answer the question binnacle's `reckon` asks with
`LOSS_BELOW_CAPACITY`: **is a server dropping packets because the load says it
must, or with room to spare?** A drop on a server whose traffic is held back is
*explained* — that is what a full cable does. A drop on a server whose cables
the load leaves short of full is *loss the load does not explain*, the one to
go and look at, and the box counts those first.

`examples/dual-plane-health.tsv` beside `examples/dual-plane-flows.tsv` shows
both: the incast target drops packets and the load explains it, one other
server drops with room, and two log soft lockups — one of them an EDAC error
and a failed check too. With the load generator, the same: run a load, and
the findings say which of the servers' troubles that load accounts for.

#### Between picks: only their flows, and a test flow

Picking two or more elements decides which cables are drawn — the routes
between them — but not which traffic is counted on those cables: every flow
in the metric that crosses them still adds to their width. With two or more
picks the picks box offers two things more:

- **count only the flows between the picks** loads the cables with just the
  metric's flows that start in one pick and end in another (either way; a
  rack picked holds everything in it). The panel says how many of the
  metric's flows that is. For per-host totals it keeps only the host pairs
  between the picks, each at the share it has in the whole estimate.
- **test flow [N] [unit] 1 → 2 · Send** routes N from the first pick to the
  second and draws it like any metric — with nothing loaded, on its own and
  in Gb/s, Mb/s or pps; with a metric loaded, on top of it and in its unit,
  so you can see whether one more flow fits. A rack picked sends (or
  receives) it shared evenly over its devices. **Stop**, Esc or Clear ends
  it.

A single test flow, hashed as the page routes it by default, takes one
uplink, so every cable from server to server is drawn the same width; the
even split (packet spraying) shares it over every uplink — four spines, a quarter each.

Between two devices the picks box also gives the **latency** floor of one
packet's trip, at 64 and 1500 bytes, over every shortest route: each
switch's `latency=`, and each cable's time to send the packet — once for a
run of cut-through hops, and again wherever a switch must hold the whole
packet first because the cable out is faster than the cable in. Over
`examples/dual-plane.dc` with `latency=900ns` on its switches, two servers
in one rack are `942 ns at 64 B, 1.4 µs at 1500 B · 1 switch`; in two racks,
`2.78 µs at 64 B, 3.7 µs at 1500 B · 3 switches` — the ToR stores each packet
where 25G steps up to 100G. A `latency=` on either host — its NIC and
stack — is added too. Not counted: the cables' length (about 5 ns a metre);
a switch with no `latency=` is counted as none, and said so.

With a load on the cables, a second line gives the trip **under this
load**: each cable's queue added. A cable a fraction ρ full holds a packet
about ρ/(1−ρ) of the load's packet times — the single queue's textbook
figure, 9 at 90% and 99 at 99% — and a full one as long as its port's share
of the sending switch's `buffer=` takes to drain, which is also the most
any queue can hold it. The load's packets are its own size where it says
one, else IMIX. Over the dual-plane fabric with `buffer=2MB` on its ToRs,
two racks apart, a load of 150% shared out fills the ToR's downlink, and a
1500-byte packet takes about 75 µs where it took 3.7 — 71 of them waiting
for 222 KB to drain at 25G. A full cable at a switch with no `buffer=` is
said to have no ceiling known, and a host's own full NIC queues in the host,
which is not counted.

#### The load generator: a load with no file

The **Load generator** box under the Networks panel puts a made-up load on
the cables — nothing to measure first, nothing to load. **Run** routes it and
draws it like a metric; **Stop**, or **Off** in the cable load panel, takes it
off.

- **The pattern:**
  - **all-to-all** — every host sends to every other host, an equal share
    each;
  - **to random hosts** — every host sends to `×N` hosts picked at random,
    an equal share each, **and is sent to by exactly N**: the peers are drawn
    as N random pairings, each one in which every host sends to one host and
    receives from one, so no host is picked more often than another and every
    server's own cables carry the same. It is the way to load a fabric too
    big for all-to-all — a few thousand servers at 16 or 64 peers each — and
    the panel says how many peers fit when all-to-all is too many. The same
    seed picks the same peers; **New peers** draws them again. One draw
    can land a server's peers inside its own rack or not, so a switch's
    figures move from draw to draw: the inspector's **expected** shows what
    one like it carries on average (see *Cable load*, above);
  - **incast: all to one** — every host sends to one target, the first pick
    or else the selection: many to one, the pattern that fills a single
    server's cable. A rack as the target shares it over the rack's devices;
  - **one to many** — the target sends to every other host, as a storage
    server feeding its clients: its own cables fill outward;
  - **hotspot: a share to one** — every host sends a share of its load to
    the target (20% unless set) and the rest to ×N random peers: a few
    servers everyone calls, over a background;
  - **shift: each to one, k on** — every host sends everything to the host
    k places on, in the layout's order, and is sent to by one. With k empty,
    half the hosts on, so every flow crosses the middle of the fabric: the
    classic worst case for ECMP;
  - **ring: each to the next** — shift by one, the last to the first: how an
    all-reduce passes its data round.
- **each sends** how much every host sends in all: in Gb/s, Mb/s or pps, or
  **% of its NICs** — a share of what the host's own cables can carry, their
  `gbps=` added up, which is what it can send one way — which is the
  default once the cables have a `gbps=`. 50% of two 25G NICs is 25 Gb/s,
  so 50% and 25 Gb/s are the same load; the box says what the share comes
  to from each host.
- **in all** or **to each peer** — who that amount is for:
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
- **requests of … B, replies of … B** — in pps, the packets' size: a made-up
  matrix_orchestrator run. Each host sends its packet rate as requests of
  that payload (plus 66 bytes of framing on the wire), and every request is
  answered by a reply of its own size, the other way. The load is then a bit
  rate — set against `gbps=`, shared out where full — and the headline gives
  the packets beside the bits. Over `examples/dual-plane.dc`, all-to-all at
  1,000,000 pps of 500 B requests and 4096 B replies is 32 Mpps each way and
  fills every server's NICs to 76%, almost all of it the replies coming back.
  Choosing pps starts at **IMIX** requests and no replies: 316 B of payload,
  the average of the standard 7:4:1 mix of 64, 594 and 1518-byte frames.
  Real datacentre traffic is two-humped — small acks and requests beside
  full-size data — and averages a few hundred bytes, and switches are rated
  for their packet rate at about this size; 1500 B would make a packet-rate
  limit look harmless. One average size is exact here: bits and packets both
  add up linearly, so a mix and its mean load the cables the same. **64 B ·
  IMIX · 1500 B** beside the box set each at a click, here and on a measured
  packet rate's own row. With the request size emptied, pps is plain
  packets, drawn by load alone.
- **to hosts** — **anywhere**; **within its own rack** (row, pod, room —
  the kinds in your layout), where every rack is a load of its own, its
  servers sending to each other in the pattern as if it were the whole
  floor — a test run rack by rack, or row by row — and nothing goes above
  that level; or **outside its own rack**, the other way round: every flow
  leaves the sender's rack, which loads the uplinks and nothing inside a
  rack. Explaining results uses the same choice, so set it to how the test
  ran.
- **hosts** — which devices send and receive, as a [filter](#the-viewer):
  `role=server`, `+gpu`, `role=server in:A[01..04]`, or several sections at
  once, `role=server (in:A01 or in:B[03..05])`; the box counts the hosts it
  takes as you type. Empty means every device with cables
  that is not tagged `+switch`, and a filter only narrows those: naming a
  rack takes its servers, never its ToRs. A layout that tags nothing
  `+switch` cannot tell a server from a switch, so the box says so and
  every device with cables counts.
- **split** — the hosts as groups that share none, and what they are for:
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
  - **peers only within each group** — each group a load of its own, its
    hosts sending to each other in the pattern (all, random peers, shift,
    ring) as if it were the whole floor: the disjoint sets of a test that
    runs several at once. *Within its own rack* is the same thing with the
    racks for groups; this is any groups. **to hosts**, outside its own
    rack, still holds inside a group.
  - **Save host lists** — `hosts-lists.tar`: a `hosts-<group>.txt` a group,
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
- **area** — several loads at once, each with settings of its own on hosts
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

  **areas may share hosts** lets them: two things running on some hosts
  at once — a storage load on every server while one rack also takes an
  incast. A host in two areas runs both, and the model shares its CPU and
  NICs between them as it does any two flows; the row says how many hosts
  are shared. What the tools need for it is ports of their own and stopping
  only their own, so with hosts shared each area's run listens a hundred
  ports on from the one before (mx 5300, 5400, …; netmesh 5310, 5410, …;
  iperf 5001, 5101, …), the notes list them to open, and the Host status
  pane's preflight checks them all. mx's workers share a port by
  `SO_REUSEPORT`, so two mx runs on one port would quietly take each
  other's packets. Stopping by pid is the other half: **mx 1.11.2** and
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

- **Take out at random** — servers, racks and switches, each by a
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
- **from** — an amount of the generator's own, or **what a metric says**:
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
fabric, so a load too big to route in the page is refused with why. That
walk is shared by every server behind the same switches, so it is done once
per ToR (or ToR pair), not once per server: random peers over four thousand
servers route in about a second. All-to-all grows with the square of the
servers — a thousand of them is a million flows, past what the page will
route — so above a few hundred, send to random hosts instead, with as many
peers as the panel says fit, or narrow the hosts.

#### Run it for real: the files and the commands

Under a running load, **Run it for real** hands over what each load tool
needs to make that same load on the real servers — its input files, to save,
and the commands that run it and export what it measured for this viewer.
Nothing is run from the page. Set how long the run lasts (60 s unless
changed) and the fabric's MTU (1500 or 9000), pick a tool, and save its
files into one directory:

| Tool | Files | What it is given |
|---|---|---|
| **iperf-orchestrator** ([iperf_orchestrator](https://github.com/MartinGallagher-code/iperf_orchestrator)) | `iperf_plan.conf` (one per rate), `hosts.map` | a pair grid of who sends to whom, `-b` each stream's share of the pair's payload, `-P` the routing box's *connections a flow* |
| **mx** ([matrix_orchestrator](https://github.com/MartinGallagher-code/matrix_orchestrator)) | `matrix.csv` | each pair's requests a second; a sized load's request and reply sizes as they are, a bit rate as full frames at the MTU — 1472-byte requests at 1500, 8972 at 9000, a sixth of the packets — answered by mx's smallest reply, 32 B; `--streams` the connections |
| **netmesh** ([binnacle](https://github.com/MartinGallagher-code/binnacle)) | `mesh.csv` | the load's pairs, probed ten times a second for latency, jitter, loss and path MTU |

The commands come with them, ready to copy — for mx, say:

```sh
mx check --matrix matrix.csv            # what each host will send and take in
mx run --matrix matrix.csv --for 60 --streams 1
mx export --matrix matrix.csv --peers -o mx_results.tsv
```

**Save run-mx.tar** puts all of it — the tool's files, `expected.tsv`,
the layout as `model.dc` and the script — in one archive, a folder of its
own, the script executable:

```sh
tar -xf run-mx.tar && cd run-mx && ./run-mx.sh
```

One download rather than four, so a browser cannot quietly save a second
run's matrix as `matrix (1).csv` beside the first one's `matrix.csv`.
**Save run-mx.sh** saves the script alone: every note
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

- **The NIC to load** goes in the box beside the MTU, as mx's and iperf's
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
- **A host the tools cannot reach by its name** gets an `addr=` — the
  address they reach it at, `node s7 role=server addr=10.1.7.15`, or one
  per server from the line that makes them, `addr=10.1.{rack}.{id}`. An
  address is one device's own, so a rack's `addr=` is not its servers'.
  mx and netmesh take it as `name=address`; iperf tests the address, and
  `hosts.map` turns it back into the name for the export.
- **Names must tell the hosts apart**, and be letters, digits, `.`, `_`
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
- **The cables carry exactly what the model shows.** iperf paces and reports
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
- **iperf's `-b` is one rate a run.** A load where every pair sends the
  same — all-to-all, random peers, a ring at one amount — is one plan. Pairs
  at different rates make a plan per rate (up to eight; more are binned),
  each on its own port so they run at once in separate terminals, and their
  exports go into one `iperf_results.tsv`. Runs at once each keep a remote
  directory of their own (`remote_dir=/tmp/iperf_orchestrator-dcviz-2` in
  the plan): iperf-orchestrator ends a run by removing its `--remote-dir` on
  every host, and a host in two rates' runs would otherwise lose the files
  of the one still running. iperf sends TCP, so a sized load's replies go
  back as TCP the other way at their own bit rate.
- **mx's workers are sized to the load, or to the cores.** A pair's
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
- **netmesh makes no load.** It measures the network: run alone it probes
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
- **`expected.tsv`** goes with every tool's files: the model's own figures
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

#### The run carries its layout

A run is only as good as knowing what it was run against, so **the layout
goes with it**. The tar holds it as `model.dc` (kept with the run, never
needed to run it: the script does not wait for it), and `expected.tsv` —
so every `mx-run.tsv` made from it — carries it whole, as `#~` lines that
every reader of a results file skips as comments, with its sha256 and how
the load was set up:

```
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

The sha256 is `sha256sum model.dc`'s, so a layout file on disk can be
checked against a run without the viewer.

**Load a run file and its layout comes with it.** Into an empty viewer it
simply loads. Over the very same layout nothing changes, and the report
says it matched. Over a different one the viewer **asks first** — the
layout there now, and any edit not saved, would go — and **Cancel** keeps
it and loads the readings onto it, with a warning that they may land on
elements other than the ones they were measured on. A layout loaded in
the same drop as the run file is your choice and stays. A carried layout
that no longer matches its sha256, or was cut short, is not loaded, and
the report says why. The report also gives each stamped file's line: made
when and by which version, ran when, where, and with which tool.

#### Measured against the model

Load a run's results — `mx-run.tsv`, or `expected.tsv` and the tool's export
side by side — and **Measured against the model**, under Findings, sets
what was measured beside what the model said that load would do. It
appears whenever a rate is loaded, per flow (`peer=`: `iperf_mbps_out`,
`mx_peer_pps`) or per host (`mx_egress_gbps`), and compares it against
the `expected.tsv` loaded with it, or the load generator as it is set now
when there is none.

```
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

- **Flow by flow**, within the tolerance either side of the model (15%
  unless changed) is *as modeled*, below it *short*, above it *beat it*; a
  flow the model has and the run does not is *not measured*, one the run
  has and the model does not *not in the model*. A bit rate is compared in
  Gb/s; requests a second (`mx_peer_pps`) in requests a second — or, against
  a model in Gb/s, as bits at the size the run says its packets were.
- **Against the model, not against what was asked.** A flow the model
  expects to be held back at a full cable, measured so, is as modeled, and
  listed under **As the model said** with where it was held. What falls
  short of *that* is the surprise.
- **Where to look**: what the short flows have in common that the flows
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
- **Loss**: with a loss metric per flow loaded too (`mx_peer_loss`,
  netmesh's `loss`), flows losing more than 1% are counted, and those
  where the model has room called out by pair: loss the load does not
  explain.
- **Round trips** — netmesh's `rtt_p50` and `rtt_p99`, or any per-pair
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
  **common to every pair**, added to each pair's expectation, and a pair
  more than the tolerance past it is *slower* — a path, not the hosts. The
  panel says what to put in the model for the common part, a `latency=`
  on the servers (a quarter of it: a round trip crosses each end's stack
  twice). **Measured under the load** sets it against the fabric with the
  generator's queues, for a netmesh run beside an mx one.
- **Path MTU**: with netmesh's `path_mtu` loaded, the pairs whose path
  carries less than the fabric's MTU (the one in Run it for real, or
  `expected.tsv`'s `model_path_mtu`) are listed, with where to look — a
  port, a switch or a tunnel set lower. Its `loss` is listed as a rate
  tool's is.
- **Requests alone.** With replies on, what a host sends is its requests
  and the replies it owes the hosts that call it. mx's `mx_request_gbps`
  counts the requests alone, so it is set against the model's requests —
  `expected.tsv` carries them as `model_request_gbps` when there are
  replies — and the panel says so; `mx_egress_gbps` is the figure with the
  replies.
- **An agent at its ceiling.** With the run's `mx_agent_cpu` (or netmesh's
  `agent_cpu`) loaded, the hosts that fell short with their agent at 90% of
  a core or more are named, in amber, above the rest: mx's agent is Python,
  a core a worker, and short for want of CPU looks just like short for want
  of a cable. More workers (`mx start --workers`), more `--streams`, or
  bigger packets.
- **Show on the floor plan** loads the comparison as overlays of its own —
  `vs_model_pct`, each host's sending as a share of what the model expects,
  red to blue around 100%; `vs_model_flow_pct`, each flow's; and
  `vs_model_verdict` — and **Save vs-model.tsv** keeps them as a file to
  load again later, its summary and suspects in its header.

#### Hovering a cable

The pointer on a cable outlines it, and its tooltip says:

- its net and its two ends — `TOR to spine: R01/tora ↔ SP1/spine1`;
- what it can carry — `1 cable · 100G`, or for parallel cables drawn as one,
  `4 cables · 100G each, 400G in all`;
- with load on the cables: what it carries each way, and how full it is the
  busier way — or, comparing, now against before;
- and, once the pointer rests on it a moment, **the flows that cross it**,
  biggest first, with how much of each: routed exactly as the drawing was,
  so they add up to the load shown. A test flow is marked as one.

Where several cables are drawn as one line — the stub out of a ToR carries
every cable it has, a rack's lane every server's — the pointer is on all of
them, and the tooltip says so: `NIC a: R01/tora ↔ 4 spliced (s1…s4), …`, in
and out of the ToR. Inside a device's own box, the device is what is shown
unless the pointer is right on a cable.

Every cable is full duplex, and its load is told each way: a NIC carrying
88 Gb/s out and 88 Gb/s in is 88% full, not 176%. A flow listed over a
cable shows the part of it that crosses that cable — under an even split
over two NICs, half of it each.

#### The headline

At the top of the Cable load panel, one number: what the hosts deliver to
each other in all — with contention, of what they offered — and over how
many flows. Under it, each net's load, both ways, against what its cables
that carry any of it can carry: `plane-1 57.6Tb/s of 115.2T · 50%` says how
much crosses the superspines. The nets are not added up, since a flow
between two rows crosses NICs, uplinks and planes and is counted on each.

#### Hovering a server

With load on the cables, a server's tooltip says what it sends and receives
in all, and how full that is of its cables' capacity, the busier way —
`sending 25Gb/s · receiving 25Gb/s — 50% of its 50G` — then each of its
cables, out and in, and how many of the flows start and end there. Shared
out, it also says what it offered where a full cable held it back, and how
many of its flows were: an incast target reads `receiving 50Gb/s, of
775Gb/s offered — 100% of its 50G … 31 held back by a full cable`. A switch
says how much it switches instead (see **How full a switch is**).

#### Per-host totals: an estimate

A metric measured per host, with no `peer=` — `mx_egress_gbps`, or any
`egress_gbps <host> 30` — says how much each host sent but not to whom. Its
card offers **load the cables (estimated)**: each host's total is sent to the
other hosts measured, then routed like flows.

- **to each host by its own total** (the default) sends more to the hosts
  that are busy themselves — the *gravity model*, the standard first guess at
  a traffic matrix from per-host volumes. A host sending 10 among hosts
  totalling 10 and 20 sends them a third and two thirds.
- **evenly to every other host** sends each the same share.
- **to its peers, as the test paired them** sends each server's total to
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
- **treat as duplex** reads each total as both directions added — what
  `iperf --bidir` reports — so half of it is what the host sent and half
  what it received. It is ticked by itself when the metric's name says
  `duplex` or `bidir`, or its `!test` line says `duplex=yes` (`duplex=no`
  says it is not). It is offered unticked when hosts read past what their
  cables carry one way — a measured 309 Gb/s from a server with two 100G
  NICs cannot be what it sent, and the panel says so in red, naming the
  worst. Ticked or unticked by hand, it stays as set for that metric. The
  same box sits in the load generator when it reads the metric.

`examples/dual-plane-hosts.tsv` gives each server of `examples/dual-plane.dc`
a total: a busy rack, and one hot server in a quiet one.

#### Explaining the results by the network

The estimate above asks *where would these totals go?* Ticking **explain
these results by the network**, under the same per-host load, asks the
question the other way round: if every server tried to do exactly the same
thing and the network is what stopped them, *what would the network have to
look like to produce these results?*

- **What every server tried** is set in the panel itself, to match how
  the test was run, at **the best server's result**:
  - **the pattern** — random peers (the default, one each), all-to-all, a
    ring, a shift;
  - **× peers** for random peers: how many each server sent to;
  - **where** — anywhere, *within its own* rack (row, room, …) or
    *outside its own* — the same choices as the Load generator's **to
    hosts**. A test run rack by rack is *within its own rack*: left at
    *anywhere*, every server is assumed to have sent across the whole
    floor, over the superspines.
  - **+ layer** adds another set on top, with **% of it** — the share of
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
- A cable that comes out under its `gbps=` is **degraded** — a lane down, a
  bad optic, a speed mis-negotiated — and says what it runs at: "runs at
  30G of its 100G · 8 servers". One that only needs to be full at its rating
  is **full**: simply more offered than it carries. Click either to select
  its sending end; hover for the servers it explains.
- A server no shared cable explains is **held back by itself** — its NIC,
  CPU or stack — and is named as such rather than blamed on a cable.
- **As the layout already has it**: a short server that the layout as it
  stands already holds to its result — cables full at their `gbps=`, or
  its own `stream=`, `cpugbps=` less what it was busy with — is named as
  such, with how busy it was, and no cable is changed for it.
- A packet rate with its packets sized (mx's) is read in bits: each
  server's requests and the replies it sends back.
- The cables in **explained by the network** carry the load as the
  explanation shares it out, so none reads past its capacity but a suspect,
  against what the results give it.
- **The servers themselves**: when most of them stop at the same result,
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
- The cable view gains **explained by the network**: the load as it would
  be, with each suspect cable's share read against the capacity the results
  give it.
- It is worked out in turns, the page answering between them, and on
  thousands of servers stops after twenty seconds with the cables it was
  surest of — the panel says when it did.

It is an inference, not a measurement: it finds the *fewest* cables that
explain the results, and a different set may explain them as well. Switch
counters, below, are what settle it.

#### Switch counters: measured, on the cable

Interface counters say what each cable actually carried. Write one sample per
switch port, naming the neighbour the port faces with `link=`:

```
!test port_gbps unit=Gb/s label="Switch port counters"
port_gbps  R01/torb  200  link=SP1/spine1  net=fabric            # sent towards spine1
port_gbps  R01/torb   40  link=R01/s3      net=nicb    dir=in    # received from s3
```

- The value is what the device **sent** towards that neighbour; `dir=in`
  makes it what it **received** from it.
- `net=` picks the net when two cables of different nets join the same two
  elements (a server's data and mgmt to one ToR). Parallel cables of one net —
  four uplinks to the same spine — share the port's value in proportion to
  their capacity.
- Both ends of a cable often report it, one as sent and one as received:
  those are two readings of the same traffic, and are averaged, not added.
- Samples over time reduce by the card's aggregation, as everywhere.
- A counter naming two elements with no cable between them is listed in the
  panel rather than drawn somewhere wrong.
- From a switch's own numbers: [`dcfabric`](#dcfabric--switches-and-cables-from-a-neighbour-table)
  writes these samples from a table of per-port rates, and the cables
  themselves from an LLDP neighbour table, adding up each switch's ports
  towards one neighbour first.

The card offers **draw on the cables**: the counters, measured rather than
routed, drawn in the same colours and widths as the model — with no `gbps=`,
each cable [by its own value](#each-cable-by-its-own-value), on the card's
palette or by z-score against the other cables. With a routed
metric loaded too, the panel's **Show** choice offers the model, the
counters, and **measured − model**: each cable coloured by how far the
measurement is from what the model said — red where it carried more, blue
where less, as a share of the cable's capacity — with the biggest
disagreements listed. That is where hashing put more than its share, or where
traffic runs that the flow metric never mentioned.

`examples/dual-plane-counters.tsv` is the counters for the run in
`examples/dual-plane-flows.tsv`, as ECMP hashing really placed it plus two
flows the flows file does not know about: one R01 uplink carries 200 Gb/s
where the model has 80.

#### What-if: take something out

Select an element and press **Take out** in the inspector, or press the ✕ on
a cable in the panel's lists, and it is out of service:

- A cable taken out carries nothing; an element taken out carries nothing
  and neither does anything inside it — take out a rack and its servers'
  flows go with it, listed as *taken out*.
- The model routes round what is left, and the **Show** choice switches to
  **change since taking out**: every cable coloured by how its load moved —
  red where it took more, blue where it lost it — with the biggest changes
  listed. The panel says how many flows lost their route and how many cables
  are now past full against before.
- What is out stays on the floor, marked: an element crossed through, a cable
  as a dashed red line between its two ends. Routes between picks go round it
  too.
- Each is a chip in the panel's what-if box; click one to put it back, or
  **Put all back**. Taken-out cables and elements are remembered by name, so
  editing the layout keeps the what-if.

## The results file (`.tsv`)

One sample per line — `test  target  value  [key=value …]` — separated by tabs,
commas or spaces. It is **append-only by design**: to add results from a new
test run, append lines. `cat run47.tsv >> results.tsv` is a fully supported
workflow.

**Already have a table?** A file of `<stamp>  host  var1  var2 …` loads as
it stands, no conversion and no layout file — see
[A table you already have](#a-table-you-already-have). This format stays
exactly as it is described here; that is a second reader, chosen per file.

Converting data from somewhere else into this format — by hand or by handing
the job to an AI — is written up in
[docs/converting-data-to-overlays.md](docs/converting-data-to-overlays.md):
the target-resolution rules, what each `!test` key does, and the mistakes that
produce a file which loads cleanly and paints nothing.

```
temp_c      DH1/A/R01/u05   61.2    run=nightly-01
iperf_gbps  DH1/A/R01/u05   94.7
burnin      DH1/A/R01/u05   PASS
```

- Targets are element paths, but any **unique suffix** works (`A/R01/u05`,
  or just a hostname if node ids are hostnames). Matching is case-insensitive.
  A target that fits several elements goes to the first and the metric's card
  says so — *N ambiguous targets*, naming each one and where its reading went.
  Slot and role names repeat across racks (forty racks, forty `u01`s), so
  write enough of the path to be unique when they do.
- Values may be numbers or words (`PASS`/`WARN`/`FAIL` get traffic-light
  colors; other words get stable categorical colors).
- **How big can a results file be?** There is no limit in the viewer. A file
  is read as one string, so the hard wall is the browser's maximum string
  length — about 512 MB, past which `file.text()` throws. Measured on a
  laptop-class browser: 5 MB (142k samples) loads in under a second, 25 MB in
  ~3 s, 100 MB (2.8M samples) in ~12 s, 300 MB (8.5M samples) in ~34 s. Past
  that, split the run across several files and load them together — they merge
  exactly as appending would, and the panel groups them by file. A floor plan
  is read the same way: one of 2.5 MB, wired one `link` line per cable, opens
  in under two seconds (see [Networks](#networks)).
- The **same test + target may repeat freely** (many runs, many instances).
  All samples are kept, and the UI reduces them with the aggregation you pick:
  mean, median, min, max, sum, count, first, last, harmonic mean, geometric
  mean, p95, p05, stdev, range. A metric of **verdicts** is not averaged and
  offers no choice: the worst wins, so a failure under a collapsed rack stays
  visible, and where nothing is worse than anything else the most common value
  does. The card says so in place of the picker.
- Optional `!test` lines set display metadata:

```
!test temp_c  unit=C  higher=bad  min=18 max=78  short=TMP  label="Inlet temp"
```

### Standardizing a metric

An overlay's colours normally span the smallest and largest value present, so
the same colour means different things on different metrics, and a floor where
everything is fine still paints something red. **standardize** on the overlay
card colours by the **z-score** instead — how far each value sits from that
metric's own mean, in standard deviations:

| Setting | Values shown | Colour from |
|---|---|---|
| `off` | the metric's own values | the min…max range (as before) |
| `colour by z-score` | the metric's own values | z, across ±σ |
| `values as z-score` | the z-score, in σ | z, across ±σ |

Use the first when the numbers matter and the colours should say "unusual for
this metric"; the second when comparing metrics in different units side by
side, where +2σ on temperature and +2σ on latency should look alike.

**standardize all**, above the cards, switches every metric at once. It
*overrides* the per-metric settings rather than rewriting them: each card goes
on showing (and still lets you edit) the setting it was given, greyed to say it
is not what is being drawn, and switching the override back off puts every
metric back on its own setting — including the ones you had deliberately left
raw. `off` there means "no override", not "force every metric raw". A metric
loaded while it is on is standardized too. The ramp's spread stays per metric,
since a shared one would have to overwrite what each card holds.

**one scale** — beside it, and on by default once anything is standardized —
is what makes two metrics actually comparable by eye. Spanning ±σ is not
enough on its own: a per-metric `palette=`, a per-metric spread, or a
`higher=good` inversion each paint the same z-score green on one metric and
red on the next. Ticked, every standardized metric is drawn from one palette,
one spread and no inversion, so **the same z-score is the same colour
everywhere**; each card still shows the palette and spread it would use on its
own, greyed. The default ramp is `rdbu`, diverging, because a z-score is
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

**A z-score says how unusual, never how much.** +2σ is 17 °C on one metric and
0.4% on another, and sharing one scale across metrics is exactly what makes
that worth knowing. Three things say it:

- The legend carries **two rows**: `≤ -3σ · mean · ≥ +3σ` over what those three
  points are worth here — `14.31C · 40.50C · 66.68C`.
- The inspector and the tooltip show **both numbers**: `38.8Gb/s  -4.82σ`. The
  floor plan still shows whichever single number the mode asks for, because a
  slice is too narrow for two.
- Hovering the units row says what one σ is worth on this metric.

**Is σ a fair yardstick here?** A shared scale assumes one σ means the same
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
the edge they left by, and **fit** widens the range until nothing is clamped.
On a shared scale, fit reaches past the furthest point on *any* standardized
metric, since one range has to hold them all.

(`higher=bad|good` picks the green↔red ramp direction; `palette=` chooses any
ramp: viridis, magma, plasma, turbo, health, cool, ember, gray, rdbu;
`agg=` presets the aggregation; `decimals=` fixes formatting, 0 to 10 places;
`finding=drops|lockups|errors|verdict` says what trouble a metric reports, for
the [findings](#findings-what-went-wrong-and-whether-the-load-explains-it)
list, where its name does not — and `finding=no` that it reports none;
`duplex=yes|no` says whether a per-host rate adds both directions, where its
name does not say `duplex` or `bidir`; `bytes=` and `reply_bytes=` size a
packet rate's requests and replies, in bytes of payload, so it loads the
cables as a bit rate; `dir=in|out` says which way a flow metric ran — `in`
from the peer to the target, a downlink — where its name does not say;
`cable=sum|mean` says whether the flows across a cable
[add up or are averaged](#any-metric-on-the-cables-added-up-or-averaged)
there, where its unit does not.
`min=`/`max=` must be numbers with `min` below `max`; anything else is
reported in the load report and ignored rather than quietly applied.)

Fields split on tabs, commas or runs of spaces — except inside quotes, so a
value that needs a space is written `label="Inlet temp"` (single quotes work
too) and the quotes are not part of it.

### `dcadd` — appending made even easier

Optional helper; plain `>>` works too. `tools/dcadd` runs it from a clone
with nothing installed; `pip install` puts it on `PATH` as `dcadd`.

```sh
dcadd results.tsv temp_c DH1/A/R01/u05 61.2 run=nightly   # one sample
my_test | dcadd results.tsv --stdin temp_c                      # target value per line
dcadd results.tsv --merge run1.tsv run2.tsv                     # concat other files
dcadd results.tsv --csv fio.csv --test iops --target host --value write_iops
dcadd results.tsv --meta temp_c unit=C higher=bad min=15 max=95 'label=Inlet temp'
```

A metadata or `key=value` field whose value carries a space or a comma is
quoted on the way out, so `label=Inlet temp` writes `label="Inlet temp"` and
reads back whole. The format has no escape, so the quote used is the one the
value does not contain; a value holding both is refused rather than written
as something that reads back differently.

### JSON results

Anything that starts with `{` or `[` is read as JSON instead — no flag, no
separate extension, and a `#` comment above it does not count. The overlays
that come out are identical to the text form's, so the two are
interchangeable and can be loaded together.

**NDJSON — one object per line — is the form to generate.** It keeps the
append-only property that makes `cat run47.ndjson >> results.ndjson` work,
which a top-level `[ ... ]` array would lose:

```json
{"!test":"rtt_p50","unit":"us","higher":"bad","palette":"turbo"}
{"test":"rtt_p50","target":"wr12r06u15","value":184.2,"meta":{"peer":"wr12r06u16"}}
{"test":"burnin","target":"wr12r06u15","value":"PASS"}
```

An object with `!test` is the JSON spelling of a `!test` line. Everything
else needs `test`, `target` and `value`; `meta` is optional, and of what is
in it the viewer reads `peer`, `link`, `net` and `dir` (the other end of a
flow, or the switch link a counter was read on, and which way) and keeps
the rest without showing it. A number stays a number and a string that reads as one is
treated as numeric, so a value quoted by whatever generated the file behaves
the same as an unquoted one.

A whole document also works, for tools that would rather emit one value:

```json
{"tests":   {"rtt_p50": {"unit": "us", "higher": "bad"}},
 "samples": [{"test": "rtt_p50", "target": "wr12r06u15", "value": 184.2}]}
```

A bare `[ ... ]` array of samples is accepted too. Malformed lines are
reported with their line number rather than dropped, so a broken generator
shows up as a warning instead of an empty overlay.

### `mx export` — matrix_orchestrator writes this format itself

[`matrix_orchestrator`](https://github.com/MartinGallagher-code/matrix_orchestrator)
needs no importer: it exports overlay samples directly, so there is nothing
in between to guess at its reports.

```sh
mx run --for 120                       # measure
mx export --window 120 >> results.tsv  # colour the floor plan with it
```

The numbers are the ones `mx summarize` prints, reduced by the run's own
rules — a blank cell is *not measured* and never zero, a layered run's rates
come from the host rows, latency is the worst peer's rather than a
percentile of percentiles. Those rules are not visible from outside a
`reports/` directory, which is why this direction is an export and not an
import.

#### What arrives on the floor plan

One sample per host per run, targeted at the host's name. Every overlay
carries its own units and palette direction, so the first render is already
readable.

| Overlay | Unit | What it is |
|---|---|---|
| `mx_pps` | pps | requests this host sent |
| `mx_rep_pps` | pps | replies it got back |
| `mx_served_pps` | pps | requests that *arrived* here from its peers — the receiver-side truth a sender cannot see |
| `mx_request_gbps` | Gb/s | its own requests on the wire, Ethernet/IP/UDP framing included |
| `mx_egress_gbps` | Gb/s | everything it puts on the wire: those requests plus the replies it owes the hosts that call it |
| `mx_rel_median` | % | its packet rate against the fleet's own median — 100% is "normal for this fabric" |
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
| `mx_agent_cpu` | % | the busiest mx worker, as a share of *one* core — near 100% means mx itself is the ceiling |
| `mx_peers` | | flows this host sends |
| `mx_workers` | | agent worker processes, which is what makes `mx_agent_cpu` readable |
| `mx_intervals` | | report intervals it contributed to the window |
| `mx_state` | | `REPORTING`; `SILENT` for a host that reported earlier in the run but nothing inside the window; `NO-DATA` for one in the matrix that never reported at all — the reading a missing report cannot give you |

`mx export --peers` adds a per-flow overlay — `mx_peer_pps`, `mx_peer_loss`,
`mx_peer_rtt_p99` — one sample per flow, each tagged `peer=` (and `layer=`
on a layered run). They live under their own names so a `mean` over the
per-host overlays can never quietly include per-flow rows, and they ask for
`max` by default, which reads as *the worst peer of this host*.

**The matrix on the cables, in packets and in bits.** `mx export --peers`
writes `mx_peer_pps`, one sample per flow tagged `peer=` — the matrix itself.
Tick **load the cables** on it and every flow is routed, src to peer. A
packet rate alone cannot be set against a cable's `gbps=`, so the panel
asks for its packets' size: **packets of [256] B, replies of [4096] B**,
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

**Rates you can read without knowing the hardware.** `mx_rel_median` is the
one to open first on an unfamiliar fleet: it puts every host against the
run's own median on a diverging ramp, so 100% is "normal here" and a slow
rack stands out whatever the absolute numbers are. It aggregates by
**median** deliberately — every host in a mesh talks to the sick host, so
`min` would redden the whole floor and hide it, while a host that is itself
slow has all of its flows slow. That is "I am slow" against "I have a slow
peer". (`iperf_rel_median` below is the same idea for throughput, and reads
the same way.)

What a relative overlay cannot see is a floor that is *uniformly* slow —
every host reads 100% of a median that is itself wrong. `mx export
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

**An overlay is present only when its number was measured.** A host whose
receive side nobody reported gets no `mx_served_pps` and no
`mx_egress_gbps` — rather than a zero, which the viewer would average into
the rack and room above it — while `mx_request_gbps` is known from the
host's own rows and is always there. The loss split needs every peer's
receive rows, `mx_achieved` needs a paced matrix, and `mx_coverage` only
means anything on a layered run. Sparse overlays are normal here and are
the format working as intended.

**Reading `mx_rtt_p99`.** mx's latency histogram holds four buckets per
octave and a percentile reports its bucket's upper edge, so `mx_rtt_p99`
rounds *up* — by up to ~25%, and it can read a little above `mx_rtt_max`,
which is exact. That is a property of mx's report, not of the export;
`mx summarize` prints the same pair.

#### Making the names line up

Targets are the mx host names. The viewer resolves a bare name, a full
path, or any unique tail of one, so hosts named `wr12r06u15` in
`servers.txt` land on the right node with nothing else to do. A server list
of bare IPs will not resolve — the overlay panel shows them as *unmatched
targets* — so either name the hosts in `servers.txt` (`name=addr`) or map
them on the way out:

```sh
mx export --names hosts.map --target-prefix DH1/A/ -o results.tsv
```

#### The rest of the switches

`--raw` adds one sample per host per report *interval* for the columns a
host row carries, so the viewer can show min/max/p95 over a run rather than
the window's mean; the overlays derived from more than one row are still
written once per host. `--json` writes the same samples as NDJSON, one
object per line. `--window 0` reduces the whole report history instead of
the last 60 s. `--run LABEL` tags every sample `run=LABEL`, and
`--test-prefix` renames the overlays if `mx_` would collide with something
else in the same file.

### `export-overlay` — iperf_orchestrator writes this format itself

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

`iperf_rel_median` is the one to open first: 100% is "normal for this fabric",
45% is half speed, and you need not know what good looks like on this hardware.
It arrives with a diverging palette pinned at 0–200% and aggregates by
**median**, which matters more than it sounds — on a full mesh every host talks
to the sick host, so every host's *worst* direction is the one to it, and a
`min` aggregation reddens the whole floor while hiding the host that is
actually slow. The median separates "I am slow" (all my directions are) from "I
have a slow peer" (one is). Switch it to `min` when you do want the worst link
anywhere. `iperf_asymmetry` is the shape a duplex mismatch, a one-way policer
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

`iperf_state` is the roll call, and `NO-DATA` is a host that was in the run's
server list and produced no row at all — SSH refused, iperf2 missing, box down.
Without it that host has nothing to paint and reads here as "not part of this
test", which is the one reading that is certainly wrong; it comes with 0% on
`iperf_ok_pct` so it lands on a numeric overlay too. The roll call is a
per-host overlay kept apart from the per-direction `iperf_status` for the same
reason `mx export` keeps `mx_state` apart from its per-peer overlays: two
granularities in one overlay would reduce into each other. `iperf_ok_pct` reports the worse side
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

Two things are deliberately never invented. A direction that produced no number
is **never** exported as 0 Mb/s — zero is a measurement, and averaging it in
makes a broken link read as merely slow — so it leaves as a `FAIL` verdict and
pulls its host's coverage down instead. And `iperf_mbps_duplex` is not a plain
sum: parallel and sequential runs fire a round's flows together so those rates
genuinely add, while rolling mode probes one pair over and over and adding
*those* reports more than the NIC can carry. Rows are clustered by overlapping
test window, summed inside a cluster and averaged across clusters; when the CSV
carries no test windows the overlay is left out rather than guessed at.

**This export and `mx export` are built to the same rules**, so an `mx` run
and an iperf run can share one results file and read as one system:
`iperf_achieved` is `mx_achieved` against a target rate, `iperf_coverage` is
`mx_coverage`, `iperf_tests` is `mx_intervals`, `iperf_state` is `mx_state`,
both keep per-host and per-peer values in separate overlays, and both write
numbers to four significant digits in fixed notation — `%g` renders a host's
aggregate as `1.163e+06`, which is correct and unreadable in a file people
grep. `--overlay-test-prefix` (like mx's `--test-prefix`) namespaces every
overlay, so two runs exported with different prefixes load side by side for
comparison instead of averaging into each other.

One measured row becomes one sample, so the aggregation menu here does the
reducing (`mean` across peers, `max` the best, `min` the worst, `stdev` how
steady). Every sample carries `run=<run-id>`, so a nightly
`export-overlay --overlay-append` accumulates history in one file that `first`
and `last` read as then-and-now. `--overlay-map` and `--overlay-prefix` rename
hosts onto whatever the layout calls those nodes, and `--overlay-format ndjson`
writes NDJSON instead.

### `reckon` — binnacle grades a run against the hardware

The overlays above are relative: `mx_achieved` to the target the run asked
for, `mx_rel_median` and `iperf_rel_median` to the fleet's own median. A
fleet running at half its NICs sits at 100% of both. The absolute reading
needs the hardware, and the hardware can live in the layout as ordinary
attributes:

```text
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

`reckon_efficiency` is the one to open beside `mx_rel_median`: the median
overlay says which hosts are unlike the rest, and this one says whether the
rest are where the hardware puts them. A host above 100% is a finding too —
it means the layout's hardware is wrong. Every assumption the model made is
written into the file's `#` header.

`reckon --baseline` takes an earlier run's reckoning — its `--json`, or the
overlay you kept for the viewer — and adds `reckon_change`: how far each host
moved since then. Efficiency compares across runs where raw rates cannot,
because each run is graded against its own expectation, so the change layer
shows a host slipping before any absolute layer turns red.

```sh
reckon floor.dc --mx reports/ --run wed --baseline tue.tsv --overlay wed.tsv
```

### `dcimport` — netmesh output, directly

`dcadd --csv` already imports any CSV with a target column and a value
column. `dcimport` is for netmesh, whose output does not have that shape,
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
now". `--reduce` collapses to one sample per host per metric (median) for
meshes big enough that the raw row count matters.

**Only while every agent was running.** `netmesh start` and `stop` reach
the hosts over ssh a batch at a time, so a run's first and last seconds are
not a mesh: a probe to a peer not yet up, or already gone, is never
answered and reads as loss on a network that lost nothing. `dcimport`
imports the rows written while every agent was running, read off the
reports the way netmesh's own summary reads them — from the first row of
the last host to start to the last row of the first host to stop — and
says what it left out, on stderr and as a `#` line in the file. A host
that starts or stops 15 s (three report intervals, if longer) or more
apart from the rest came late or died, and its loss stays in.
`--whole-run` imports every row.

A blank cell means "not measured" and is skipped rather than read as zero —
averaging a blank as 0 is the one mistake that quietly makes every one of these
numbers look better than it is.

`iperf_orchestrator` is not imported here either, for the same reason as `mx`:
it writes this format itself — see `export-overlay` above.
`tests/fixtures/iperf-overlay.tsv` is that export, kept as the contract the
suite checks.

Targets are whatever the tools called the hosts, so **generate the server
list from the layout and the names already match**. binnacle's `manifest`
reads this project's `.dc` format for exactly that:

```sh
manifest floor.dc 'room[1]' | netmesh gen --servers -
netmesh run --for 60 && dcimport results.tsv --tidy reports/
```

### `dcfabric` — switches and cables from a neighbour table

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
the cables** to print each cable's figure. `examples/fabric/` is a small
leaf-spine fabric made this way: `neighbors.tsv` and `rates.tsv` are the
input, and `fabric.dc` and `counters.tsv` are what the two commands write
(`?layout=examples/fabric/fabric.dc&results=examples/fabric/counters.tsv`).

**The neighbour table** is four tab-separated columns, one row per cabled
port: the switch, its port, the neighbour, and the neighbour's port.

```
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
  +switch`. `--server GLOB` makes the names it matches servers instead —
  `role=server` and no `+switch`, so the
  [cable-load model](#cable-load-where-a-flow-metric-lands) routes no one
  else's traffic through them — for when the table comes to include them.
- **Every connected port pair is one cable.** A cable both ends list, as LLDP
  on both switches gives it, is one cable, not two. N port pairs between the
  same two switches are N parallel cables: one `link` rule with `count=N`,
  and a comment after it naming the ports. One rule per pair, rather than
  one per cable, keeps a big fabric quick to load.
- **Rows that contradict each other are reported** on stderr with their line
  numbers, and the cables they disagree about are not drawn: one port listed
  against two neighbours, or the two ends of a cable naming different ports.
  The exception is a cable that both of its ends list, against rivals only
  one end lists: that one is the cable, and the others are stale. A cable
  only one end lists, though the other end has rows of its own, is drawn and
  reported. Ports are compared as written but for letter case, so `Eth1/1`
  and `Ethernet1/1` are two ports, and reported as the ends disagreeing.
- **A name the `.dc` grammar would read as something else is refused**,
  naming it and its line, and nothing is written: `leaf[1]` is a range,
  `a,b` and `sw 1` are two things, `tor*` is a wildcard. A name may hold
  letters, digits and `. _ : @ -`, so `sw-01.dc1` goes through as it is. Two
  spellings of one name (`Leaf1`, `leaf1`) are refused too, since the viewer
  matches names whatever their case; a short name beside its long one
  (`leaf1`, `leaf1.dc1`) is drawn as two switches, and said.
- **The switches stand in rows, one per kind of name**: `leaf01` and `leaf12`
  are both `leaf*`. The most numerous kind is at the bottom, and a tie goes
  to the kind nearer it by cable, so spines sit between the leaves and the
  superspines they feed; `--server` names go below every switch.
  `--tier GLOB[,GLOB]`, repeated, sets the rows instead, top first, with
  whatever none matches in one more. A row longer than `--per-row` (32)
  wraps.
- `--gbps N` gives every cable its capacity (`gbps=` on the net), so each is
  coloured against what it can carry, and `--net NAME` names the net
  (`data`).
- **Each cable's own speed** comes from a column after the fourth whose
  heading names Gb/s — `gbps`, `speed_gbps`, `Speed (Gb/s)` — in Gb/s, from
  0.001 to 1000000. Each cable carries the speed its rows give as `gbps=` on
  its own `link` rule, so a mix of 10, 100 and 400 Gb/s cables each reads
  "how full" against its own capacity. A pair of switches joined at two
  speeds gets a rule for each, slower first.

  ```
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

**Wiring a floor plan you already have.** `layout` draws only the switches,
in rows it works out from their names. Where you have a `.dc` with the
rooms, rows and racks the switches actually stand in, `dcfabric links`
adds the table's cables to it instead, and leaves everything else as it is.
`examples/fabric-links/` is a hall of racks wired this way
(`?layout=examples/fabric-links/wired.dc&results=examples/fabric/counters.tsv`).

- **It needs Node.js**, which `layout` and `counters` do not: the `.dc` is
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
  `--add-wired` adds them anyway. A cable on another net is no reason.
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
- **Before writing anything**, it reads the result back with the viewer's
  parser: every element, box, net and device model as they were, every
  cable there was, and exactly the cables it says it added, each between
  its two devices, with no warning the `.dc` did not already have. A device
  whose new cables overflow its `ports=` is the one exception: that is a
  finding about the floor plan, and is said rather than refused.
- `counters` needs nothing new: its samples name the table's switches,
  which the viewer finds in the wired `.dc` the same way.
- **Big tables stay quick**: every name is looked up in one pass, and the
  viewer looks up each end of a rule (an exact path, as `dcfabric` writes it)
  rather than testing every element. 100,000 rows against `examples/mega.dc`
  as it was before 3.2.0 (a quarter of a million elements) took about 20
  seconds, and the result opened in the viewer about a second slower than
  the floor plan alone.

**The rates** are a timestamp, the switch, the port, what the port sent and
what it received:

```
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
- The unit is the headings' (`uplink (Gb/s)`, `tx_mbps`), or `--unit`, or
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
can now be in the `.dc` (a `#~cable` line's `ports=`, which `dccompact`
writes from these comments), so each member's own load is a matter of
reading the counters against them.

### `dccompact` — the same floor plan, written shorter

A generator writes what it sees, a line at a time: **Build from data** a
`node` line per host, `dcfabric` a `link` line per pair of switches. Where a
person would have written a range, `dccompact` writes one — and checks that
the file it writes draws exactly what the file it read did:

```sh
dccompact fabric.dc > short.dc
dccompact --drop-comments fabric.dc -o short.dc
dccompact --no-details floor.dc > short.dc   # every value left on its line
tools/dccompact floor.dc > short.dc          # ... or straight from a clone
```

In the viewer, **Compact** in the layout editor does the same to the text
being edited, and says what it did beside the button (hover it for the
details). One undo puts the old text back.

What it rewrites:

| Written | Compacted |
|---|---|
| `node u01` … `node u40`, otherwise alike | `node u[01..40]` — and `[1..39x2]`, `[A..H]`, `R[1..4,7..10]`, `[web\|db\|cache]`: every shape a range can take |
| `rack r01` and `rack r02`, each holding the same | `rack r[01..02]`, what they hold written once |
| `name=wr01r01u01`, `name=wr01r01u02`, … | `name={room}{rack}{id}`: a value that only repeats the line's own id and its ancestors' becomes [placeholders](#placeholders) |
| a `link` line per pair of switches | a few rules: `link data kind=node,id=leaf* kind=node,id=spine* count=2`, with `mode=pair`, `mode=chain`, `scope=rack` and the like where they make exactly those cables |
| ends a glob would take too many of, or more than sixteen | ranges: `link data id=u[01..12] id=lfa scope=rack` and `link data id=u[13..20] id=lfb scope=rack` for servers split between two leaves |
| `serial=`, `mac=` or `+asset…` different on every server | moved to [the details part](#the-details-part), a `#~detail` line per server at the end, so the server lines merge |
| a `link` line's comment, `# Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2` | a `#~cable` line per cable, `ports="Ethernet49 <-> Ethernet1"`, which the viewer shows when the cable is hovered |

Build from data's plan for `examples/live/room-wr01.tsv` is 18 rack and
node lines; compacted it is

```
dc DATA name="Hosts in the data" +generated

  room wr01
    row A
      rack r[01..02] u=8
        node u[01..08] name={room}{rack}{id} +generated
```

**What moves to the details part.** A value only some of a run of
neighbouring lines have keeps them from being one line. Where it is one
the viewer does not read, it moves to that element's `#~detail` line at the
end of the file, and the lines merge; the details are applied from there as
the file is read, so search, filters, link rules and results files see them
as before. The floor from DV-015 — four racks, a leaf and twenty servers
each, every server with its own `serial=`, `mac=` and `+asset` tag and every
cable's port in a comment, 172 lines — compacts to the same 16 lines of
floor plan and cables it does without them, then 80 `#~detail` and 80
`#~cable` lines.

- **Only where moving them lets lines merge.** A value on a line that merges
  with nothing stays where it is; so does one every line of the run has
  alike (it stays on the merged line), and one placeholders can write
  (`host=r-u01`, `host=r-u02` is `host=r-{id}` on the merged line).
- **What never moves:** `name=` (results files find elements by it), every
  setting the viewer reads (`id=`, `u=`, `at=`, `role=`, `color=`, `gbps=`,
  `ports=`, `model=`, `nic_gbps=`, `uplinks=` and the rest), the `+switch`
  tag, and any attribute or tag the file's own link rules, model lines or
  `apply` rules name: a rule that selects on `serial=` keeps every
  `serial=` on its line.
- **Only from a line that makes one element**, since a details line names one
  path; and not for an element that has a details line already.
- **A folded link line's comment** — the ports `dcfabric` writes — becomes a
  `#~cable` line for each of its cables: one port pair each where the comment
  lists one a cable, else the whole comment as `note=` on the first. It is
  done only where the line made every cable of its net between its two ends.
- **`--no-details`** keeps every value on its line and a folded link line's
  comment above the rules, as 1.60.0 did.
- **The file can come out longer.** The details part is a line per element
  and per cable, so a floor where every server has its own serial is about
  as long compacted as it was, or longer: what changes is that the floor plan
  and the cables are a few lines, and the details are apart from them. The
  report counts them apart: `29 lines → 39 lines, 20 of them details`.

**Nothing it writes is trusted.** The result is read back with the viewer's
own parser and compared with the original: the same elements in the same
order, with the same paths, kinds, ids, names, own attributes and tags
(compared as sets, since a value from a details line comes after those on
the line), and rack slots; the same nets, the same cables (net, both ends,
capacity, weight, splice and details — compared as a set, since rules that
are merged may draw them in a different order — with every port a comment
gave on the cable it was written for), the same device models and title;
the same boxes on the floor plan; and the same warnings, by what they say
rather than the line they name. A rewrite that does not come back the same is undone, line for
line, and the report says which line and why. So is anything it cannot be
sure of before it tries:

- **Only neighbouring lines merge**, so the order of elements — which fills
  rack slots and places rows — never changes; and **never across a comment
  line**.
- A line using `{i}`, `{i0}` or `{n}` is left as written: those count within
  one line, and merging lines changes the count. So is one whose lines below
  it use `{seq}` without a `seq=` of their own, since each line's block
  counts on its own. (`{seq}`, `seq=` and `if=` on the line itself merge,
  and the check confirms it.)
- A line with **no id** — its id is its kind and its place — is left alone,
  as are ids that **no one width pads** (`u9` beside `u010`) and an id
  written twice.
- **A link line is folded only when it joins exactly one element to exactly
  one other**, and the rules that replace it are tried against the whole
  floor first. A bare `leaf*` also takes a tier called `leaf` and anything
  named `Leaf…`, so `link data leaf* spine* count=2` over the switches in
  `examples/fabric/fabric.dc` makes 36 cables where there were 20: the
  selectors it writes are `kind=`, `id=` and `path=`, globs, lists and
  [ranges](#networks), and none is kept unless its rule makes exactly the
  cables the lines did. A range is written only where it is much the
  shorter, since a viewer before 1.62.0 reads it as matching nothing. A pair
  written twice is two cables, which no one rule makes, and stays twice.
  Lines of one net fold only with lines of the same `count=`, `gbps=` and
  `weight=`.
- **A merged element line's own comment** is kept above it with the id it
  was on, or left out with `--drop-comments`. A folded link line's becomes
  its cables' details (above); with `--no-details` it is kept above the
  rules, `# leaf1 spine1: Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2`,
  and `--drop-comments` leaves it out. Comments that differ inside the lines
  being merged keep them apart.

Compacting a compacted file changes nothing. The report, on standard error
(`-q` for none), gives the lines before and after (and how many of them are
details), says the elements and cables are the same, what moved to the
details part, and lists what was left as written and why — for lines alike
but for a value, which value and why it stays: `line 12: left as written --
the next node line differs from it in name= (web-test-21, web-prod-22),
which results files find elements by`. The exit
status is 0 when the layout is written, compacted or not; 1 when the file
cannot be read or holds no floor plan; 2 for a mistake on the command line.

`dccompact` is Node rather than Python like the other tools, because the
viewer's parser is what "draws the same" is measured by, and a second parser
would be a second answer. Installed with `pip`, the `dccompact` command runs
the viewer's own copy with the `node` on `PATH` (Node 18 or later), and says
so if there is none; the editor's **Compact** needs nothing at all.

**Time:** it parses the layout twice, so it takes about as long as loading
it twice. `examples/mega.dc` — 518,000 elements and 1,148,000 cables, with
nothing to compact — takes about 13 seconds; `examples/small.dc` written out a
line per element and per cable (4,992 lines) compacts back to 28 lines in
about a second. 1,600 servers in 40 racks, each with its own serial, MAC and
asset tag, and a port comment on each of their 1,600 link lines (3,284 lines,
233 KB), compact to 7 lines of floor plan and cables and 3,200 of details in
about a third of a second, and the result parses no slower than the long
file (26 ms against 31 ms); 8,000 such servers take about a second, and
parse in 141 ms against 146.

**One thing that does change:** a run's files carry the sha256 of the layout
they were made on ([the run carries its layout](#the-run-carries-its-layout)),
and a compacted layout is a different file, so a run made on the long one
says it was made on another layout. Every path is the same, so its readings
still land on the elements they were measured on.

### `dcplan` — the floor plan as a drawing

The viewer's **Export plan**, from the command line: a layout's tile rooms
as a DXF for a CAD program, or a PDF or SVG sheets to print, to scale in
millimetres ([on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)
says what is drawn and how).

```sh
dcplan hall.dc -o hall.dxf                    # the format from the name
dcplan hall.dc -o hall.pdf                    # every sheet, a page each
dcplan hall.dc -o hall.svg --paper A1         # a bigger sheet, a larger scale
dcplan -f svg --room HC42 < hall.dc > hc42.svg
dcplan hall.dc -o hall.dxf --scale 1:100 --date 2026-12-01
tools/dcplan hall.dc -o hall.dxf              # ... or straight from a clone
```

- **`-f dxf`, `-f pdf` or `-f svg`**, or `-o` with a name ending `.dxf`,
  `.pdf` or `.svg`; with neither it says which to give.
- **`--room`** draws one tile room, by its id, name or path; without it,
  every tile room, on as many sheets as it takes.
- **`--paper`** is A3 (the default), A2, A1 or A0, landscape; **`--scale`**
  (`1:100` or `100`) draws every room at that scale instead of the largest
  of 1:50, 1:100, 1:200 and 1:500 each fits at, and the notes say which do
  not fit.
- **`--date`** is the date in the title block, over the file's
  `drawing_date=`, which is over today; with it, the same file always gives
  the same bytes, which a build can compare.
- **Several sheets**: a DXF is one file holding them all, and so is a PDF,
  a page each, which can go to standard output. An SVG holds one sheet, so `-o hall.svg` writes `hall-1.svg`, `hall-2.svg` ...; to standard
  output, which can hold one, it is a mistake (exit 2) unless `--room`
  makes it one.
- It writes the same file the viewer saves, byte for byte, given the same
  date: it is the viewer's own module, [`js/floorplan.js`](js/floorplan.js).

The report, on standard error (`-q` for none), names the room or rooms, the
scale and the sheet, or for several sheets each sheet's rooms and scale,
and then the notes: the tile size assumed, what was
not drawn for want of a tile. The exit status is 0 when the drawing is
written; 1 when the file cannot be read, or has no tile room with anything
on its floor (it says which rooms there are when `--room` names none of
them); 2 for a mistake on the command line, SVG sheets to standard output
among them.

Like `dccompact` it is Node, since the viewer's parser is the only `.dc`
parser: installed with `pip`, `dcplan` runs the viewer's own copy with the
`node` on `PATH` (Node 18 or later), and says so if there is none. The
viewer's **Export plan** needs nothing at all.

## A table you already have

Most monitoring already writes a wide table: a timestamp, a host, and a column
per thing measured. The viewer reads that directly — no conversion step. Load
your `.dc` file beside it as usual, or, if the layout is not written yet, ask
for one to be [built from the names in the data](#building-a-floor-plan-from-the-data).

```
Timestamp             host          rtt (us)   loss %   cpu %
2026-09-16T12:00:00   wr01r01u05    184.2      0.01     37
2026-09-16T12:00:00   wr01r01u06    191.0      0.00     41
2026-09-16T12:00:10   wr01r01u05    186.9      0.00     39
```

Columns are separated by **tabs** where the row has them — that is what lets a
heading be `rtt (us)` rather than three columns — and by **runs of spaces**
where it has none, so a table typed by hand or written by `awk` reads too. Try
it, with a floor plan read out of the hostnames:

```
http://localhost:8000/?build=1&results=examples/live/room-wr01.tsv
```

- **The first column is the stamp, and it is only the stamp.** A date, a time,
  an epoch, or a plain number counting the passes — `1`, `2`, `3` is as much a
  first column as an ISO date is. It is kept on every sample and it never
  names anything: a file like

  ```
  1   host_1   5
  2   host_1   6
  3   host_1   3
  ```

  is **one** metric, on one host, with three samples — not three metrics
  called 1, 2 and 3.
- **The name does not matter.** Which reader a file gets is worked out from
  what is inside it, so a table written to `today.log`, `metrics.dat` or a
  file with no extension at all is the same table it would be in `run.tsv`.
  The Files panel lists the usual data extensions by default and everything
  else behind **all files** — but it will open anything that could be text,
  and only refuses what cannot be (`.png`, `.gz`, `.so`). Going the other way,
  a floor plan called `floor` that opens with `dc DC1` is read as a layout.
- **The header is optional.** Without one the columns are called `A`, `B`,
  `C`… — so give the file a header line, or a `!test` line per column, when
  the metric deserves a name. A header may be commented out
  (`# Timestamp<TAB>host<TAB>…`), so the file stays a table to `awk`, and a
  second header part-way down the file is read as a new one — concatenated
  days each bring their own.
- **A heading carries its unit** when it is bracketed (`rtt (us)`, `loss [%]`)
  or ends in `%`. The metric keeps the whole heading as its label.
- **A blank cell is "not measured"**, never zero. Averaging a gap as zero is
  the one mistake that makes every number on a floor look better than it is.
- **A value may be a word** (`PASS`/`FAIL`), exactly as in the results format.
- **A host may be a flow**: `wr01r01u05 -> wr01r02u09` measures the path
  between two machines rather than a property of one. The sample belongs to
  the host it started at, with the far end as its `peer=`, which is what the
  viewer already draws as a [measured flow](#the-viewer) and filters with
  `peer=`. `->`, `=>` and `→` all work, and `a -> b -> c` keeps its hops.
- **Or the peer has a column of its own.** A header whose third heading is
  `peer` (or `dst`, `dest`, `destination`, `remote`, `to`) makes that column
  each row's far end, and the metrics start at the fourth:

  ```
  timestamp             host          peer          uplink/s   downlink/s   rtt (us)
  2026-11-06T12:00:00   wr01r01u05    wr01r02u09    20         3            11.7
  ```

  Every metric of the row is then a flow from the host to its peer, ready to
  [load the cables](#cable-load-where-a-flow-metric-lands); a column of what
  the host **received** — `downlink/s`, `rx_gbps` — runs from the peer to
  the host. A blank peer cell is a reading of the host alone. Only a header
  can name the column, so a table with none reads its third column as a
  metric, as it always has.
- **A column can still be given display metadata.** A table may carry the
  results format's own `!test` lines, checked exactly as they are there, so a
  column gets a unit, a palette, a range or a short name without a second
  syntax for it — and without stopping the file being read as a table:

  ```
  !test  rtt   unit=us  higher=bad  min=0 max=500  short=RTT
  !test  loss  unit=%   higher=bad  slug=loss_pct
  Timestamp             host          rtt   loss
  2026-09-16T12:00:00   wr01r01u05    184   0.01
  ```

- **Several files combine.** Tables in the *same folder* are one dashboard:
  one file per host, or per metric, or per hour — a column of the same name in
  two of them is one metric carrying the samples of both. (Every other format
  keeps a file's metrics to itself, deliberately; this is the format where the
  opposite is what you meant. Two folders stay two dashboards.)

## Building a floor plan from the data

The `.dc` file is what says where the machines are, and normally that is the
file you load. But the names in a results file often carry their position
anyway, and sometimes the layout is not written yet — so **Build from data**,
in the Structure panel, reads a floor plan out of them. It is a button and
never anything else: nothing here invents a floor plan because a file arrived.

It works on **any** loaded results, not only a table: a results target is
already a path through a floor plan somebody wrote, rows and all.

```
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

- It is an **ordinary layout**: `dc DATA … +generated`, which **Edit layout**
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
- `&build=1` in the URL does the same thing on load, which is what makes a
  link to a folder of tables a dashboard somebody else can open.

### `dcprobe` — how every host is doing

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

**Save probe-hosts.tar** puts it all in one archive, as **Run it for real**
does for a load: `hosts.txt`, the layout as `model.dc`, and
`probe-hosts.sh`, executable, in a folder of their own. **The layout goes
with the results**: every command passes `--model model.dc`, which writes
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

`hosts.txt` is the grammar mx and netmesh read — `name[=addr]` a line —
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
| `scan` | one pass: everything below, for every host |
| `watch` | a pass every `--every` seconds; the file is rewritten each pass, so it always says how things are **now** and Live follows it; `--history` keeps every pass |
| `preflight` | can every host run the load? ssh, python3 (mx and netmesh copy their agents over), the tools the hosts need (`iperf`), `--bind` matching an interface, the run's UDP ports free, the clock against this machine's, open files allowed |
| `--model FILE` | (scan, watch, preflight) the layout, written whole into the results, named by `hosts.txt`'s `# layout:` line |
| `diff` | what changed between two scans — kernel, OS, CPU, memory, NIC driver and firmware, NIC speed, MTU and link — host by host, and `-o` as `probe_changed` |

**Hosts are probed in parallel, 256 at once** (`--jobs`): a scan of 1,000
hosts is four waves of about two seconds each — the ssh connection and the
one-second sample. Each host at once is an ssh child holding a few open
files here, so `dcprobe` raises its own open-file limit to fit, as far as
the system lets it; where `ulimit -n` will not stretch that far it probes
as many at once as fit, says so, and still probes every host.

What a scan measures, over a one-second sample (`--sample`):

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
| `host_kernel_errors`, `host_kernel_last` | kernel errors logged in the last hour (`--dmesg-since`; watch: since the last pass), and the last of them |
| `host_top` | the busiest processes |
| `inv_kernel`, `inv_os`, `inv_cpu`, `inv_cores`, `inv_mem_gb`, `inv_nic_driver`, `inv_nic_fw` | what the host is |
| `whyslow_verdict`, `whyslow_top` | with `--why-slow`: [binnacle's why-slow](https://github.com/MartinGallagher-code/binnacle), piped to each host over the same ssh, its worst finding as PASS, WARN or FAIL and its first serious one |

**Pass `--nic` the run's `--bind`** (Host status does): only the NICs it
matches are judged, so the run's NIC is held to the layout's speed and the
run's MTU, and a port nobody cabled is not a WARN. Without it, a NIC that
is down is listed but not held against the host.

**Drops, errors and verdicts go to [Findings](#findings-what-went-wrong-and-whether-the-load-explains-it)**
on their own (`finding=` on their `!test` lines). **Host status** lists, from
a loaded scan, who did not answer, who is not ready to run, whose NIC is not
as the layout says, what why-slow found, kernel errors, and who is busy
(CPU 90%+, load a core 1.5+, iowait 20%+), nearly out of memory (90%+),
swapping (25%+ of swap) or nearly full (a disk at 90%+) — each host a chip
with what it said, a click away. Folded, its title says how many answered
and how many need a look.

### Live: reload on a timer

The **Live** panel (left, under Files) turns loaded files into a dashboard:

- **reload every N s** — re-reads every loaded results file on a timer. The
  same reader and the same rules as opening one by hand, so a file being
  appended to replaces what it brought last time instead of counting its rows
  twice. A pass still running when the next is due is simply the pass that is
  running: they never overlap.
- **last N records per file** — reads only the end of each file, the way
  `tail -n` does, so a log that grows all day stays the size of what is on
  screen. Headers, comments and `!test` lines are kept whatever their age —
  losing them would take the column names and units with them. Empty means the
  whole file.
- **replace what it brought** / **add the rows since last time** — what a pass
  *does* with what it reads.

  *Replace* reads each file again from scratch: the file is the truth, which
  is what a file rewritten in place needs, and what stops a growing log from
  counting its rows twice.

  *Append* takes only the records that were not in the last read and adds them
  to what is loaded — so the view accumulates past the tail, which is the
  point: read the last 500 rows every ten seconds, keep the whole hour. Where
  the new read starts is found by looking for the **end of the last read
  inside it** (the last few records, matched as a block, since one row is not
  an identity — a table on a timer writes the same line twice the moment two
  passes measure the same values). A file that cannot be lined up — rewritten
  from the top, or grown by more than the tail being read — is *replaced*
  instead and the report says so, because taking rows that cannot be lined up
  would count some of them twice. Past 400,000 accumulated samples on a metric
  the oldest are dropped as new ones arrive, making it a rolling window.
- **Reload now** — one pass, on demand.
- **Load all**, in the Files panel, loads every results file in the open
  folder matching the name filter (`*.tsv` by default) and then **follows that
  folder**: on each pass it is listed again, so a file written while the
  dashboard is up joins it, and one that disappears takes its samples with it.
  The × beside the watched folder in Live stops that; nothing already loaded
  is unloaded.

Files opened through the folder browser reload best — the browser hands over a
handle that reads the file as it is now. Files chosen through the plain file
input are re-read by path, which works until the file is replaced rather than
appended to; a file that cannot be re-read is named in the panel rather than
quietly left stale.

## The viewer

- **Every titled part of the side panels folds**: a section (Files,
  Structure, Colour by, Overlays, Networks, Load generator, Cable load, Findings,
  Measured against the model, Inspector), a list inside one (Busiest
  cables, Run it for real, Where to look …) and each part of the
  inspector (Readings, Cable load, Findings, Measured flows). A click on a
  title folds it to that title, and what is folded stays folded across
  redraws and reloads. A folded section still says in a few words how
  things stand — the cables' total, how many servers have findings, how
  many flows are off the model — and the buttons in its title (Run/Stop,
  Off, mark on the floor) work without unfolding it. A section with nothing
  to show is not shown, and a section's title stays at the top of the panel
  while its contents scroll under it. **Alt+click** a title to open that one
  alone, every other beside it folded; Alt+click it again to open them all.
  **Collapse all**, at the top of each side panel, folds every section of
  that panel to its title; once they all are, it reads **Open all** and
  opens them again. The parts inside a section keep what they were.
  The **Inspector** is the right panel's first section — what was clicked
  is what is being looked at — and its own parts sit a step below the
  panel's sections.
- **The look** is the project site's drawing sheet. Dark is a blueprint
  marked up in yellow, and light is drafting vellum marked up in red pencil.
  The floor plan is drawn on the sheet, over a faint drafting grid, and the
  panels are its margin. Lettering is in the system's own fonts, so nothing
  is fetched. A rack, or a device standing on the floor, that is at least
  24 pixels across on the screen is drawn with depth: rounded corners, a
  shadow and a lit top edge. Anything smaller is a flat box, as before, so a
  whole site at a glance draws as fast as it did. A reading is always drawn
  in exactly the colour its ramp or verdict gives.
- **Light or dark**: the **Light** button in the top bar turns the panels
  and the floor plan light, for a bright room or a printout, and **Dark**
  turns them back. Dark is the default, whatever the system's own setting.
  The choice is kept for next time.
- **The top bar**, left to right after the filter:
  - **Front | Plan** (P): the tile rooms from above, or from the front. It
    is there only when the layout has a `layout=tiles` room, with the tiles
    on, or has a room and the tiles are set to every room.
  - **Fit** (F).
  - **View**: a menu of what is drawn. It holds **hide non-matching**,
    **values**, **tiles** (as the file says; every room, as if each said
    `layout=tiles`; or off, every tile room in rows: see
    [the tiles switch](#without-the-tiles-the-tiles-switch), shown with any
    layout), **pack** (the racks with no tile stood on free tiles in their
    room: see
    [pack](#every-room-on-its-tiles-and-the-racks-with-none-packed-in), shown
    while a room is tiled), and **Export plan…**, the tile rooms saved as a floor
    plan drawing in DXF, PDF or SVG
    ([on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)).
    A dot on the button says something in it is changed from how the
    viewer starts. Esc, or a click anywhere else, closes it.
  - **Edit layout**, **Load files…**, **Light**/**Dark** and **Restart**.
  - The notices chip, when there are any.
- **The empty viewer** shows a title block: what the viewer is, its
  version, **Write one** (Edit layout) and **Load files…**, and **Open an
  example**, a list of the repository's examples with what each one is and
  how big. Each opens by its address, as the project site's links do, with
  its results where it has them. The sheet goes as soon as a layout is
  loaded, however it came, and is back after **Restart**.
- **What connects these?** Shift-click (or Ctrl/⌘-click) elements on the
  floor plan or in the tree to pick them; each pick gets a numbered tag.
  With two or more picked, only the cables between them are drawn: for each
  pair, every network that joins the two on its own, by its shortest routes
  — and every equally short alternative, so two servers in different rows
  show all the spines they could cross. The inspector lists the picks and,
  per pair, each network and how many hops it takes (`u05 ↔ u07 · data: 4
  hops`). A route crosses from one network to another only when no single
  network joins the two, as in a layout that gives each tier its own net; it
  never borrows a server's mgmt cable to reach the data fabric. A pick can be
  a container — two racks show the uplinks between them. Untick a network to
  route without it; Shift-click a pick again, or its chip, to drop it; **Clear**
  or Esc forgets them all. With cable load on, the picks box can also count
  only the flows between the picks, and send a test flow from the first to
  the second — see [Between picks](#between-picks-only-their-flows-and-a-test-flow).
- **Hover a cable** to see it: its ends, what it can carry, what it carries
  and the flows over it — see [Hovering a cable](#hovering-a-cable). With
  nothing to load, the [load generator](#the-load-generator-a-load-with-no-file)
  makes a load up.
- **Files** — the panel's **Open folder…** keeps a directory open beside the
  canvas, instead of a dialog that shows one and forgets it. Layouts and
  results are listed with their sizes (worth seeing before clicking a 300 MB
  file); a click loads one — a `.dc` as the floor plan, anything else as
  overlays added to what is already there — and a ✓ marks what is in. The
  extension only decides what is *listed*, never what can be opened: tick
  **all files** and a `today.log`, a `metrics.dat` or a file with no extension
  opens exactly the same way, because the format is read from the file. Subdirectories
  open, the breadcrumb goes back up, `⟳` re-reads a folder that has gained a
  file, and the name filter takes globs (`mx*.tsv`). Dropping a folder on the
  window opens it here. In Chromium the folder and the path inside it come
  back after a reload, behind one click for the permission the browser will
  not keep; elsewhere it falls back to a directory input, which lists the same
  tree but has to be chosen again each session. Nothing is read until it is
  clicked, and clicking a results file that is already loaded re-reads it —
  replacing its overlays rather than counting every sample twice, since the
  format is append-only. A file is known by its path below the open folder, so
  `monday/results.tsv` and `tuesday/results.tsv` are two files and stay two
  sets of overlays; where a load genuinely cannot tell two files apart (two
  named the same, dropped together, with no path between them) they are
  numbered and the report says so.
- **Restart** — empties the viewer: no floor plan, no overlays, no filter, no
  selection, and a blank canvas. **Remove all** in the Overlays panel only ever
  cleared the overlays and left the floor plan drawn; this clears the lot. What
  survives is the workspace rather than its contents — panel widths and folds,
  and the folder held open in Files, so the next thing to load is one click
  away.
- **The load report** — every load says what each file did, in a chip at the
  right of the top bar (`✓ 3`, or `⚠ 1` when something did not go as asked).
  Click it for the report; a load with a problem opens it by itself. It sits
  in the top bar rather than a panel because a panel collapses, and the one
  thing saying a file did not arrive must not be collapsible. It names the
  quiet outcomes in particular: a file with no data lines in it, a file whose
  lines are not in `test target value` form, **two layouts at once** (a viewer
  holds one floor plan — it says which won and which were ignored), and a file
  re-read over itself (it replaces what it brought before, rather than
  counting its samples twice). Warnings inside a file name that file, so
  `line 5:` is never ambiguous between two.
- **Panels** — either side panel collapses to a slim rail (the `‹` / `›` in
  its heading, and the rail brings it back) and resizes by dragging the edge
  beside the canvas; double-click that edge to reset a width. Every section
  inside a panel — Files, Structure, About, Overlays, Networks, Inspector —
  folds to its heading when the heading is clicked. Widths, collapsed panels
  and folded sections are all remembered between visits. Sections are wired
  from the markup, keyed by their heading, so one added later folds with no
  extra code.
- **Zoom / pan** — wheel and drag (level-of-detail keeps hundreds of
  thousands of elements smooth). `f` fits selection, `0` fits all. Fit,
  `f`, `0`, a double-click on a row of the tree, and a click on an element
  named in a panel (a finding, a busy cable's end) glide to their view in
  about a quarter of a second. With the system set to reduce motion, or in
  a tab that is not showing, they jump instead. A turn of the wheel or a
  drag while one glides stops it where it is. Nothing is redrawn while
  nothing moves. Labels grow
  with the zoom — each is sized from its element's on-screen height — so
  zooming in to read something makes it bigger, up to a ceiling.
- **Front | Plan** (`p`) — draws the `layout=tiles` rooms from above, each rack
  the square of its floor tile, and back again: see
  [the plan view](#from-above-the-plan-view). In a layout with no tile room,
  or with the **tiles** switch off, the switch is not shown and `p` does
  nothing. From above, a name too long for its tile drops the parts it
  shares with the other names in its room (`AI_HC_42_P150_56` is written
  `P150_56`), and on a tile too small even for that, it is the shortest end
  of its name that no other there ends with (`56`). No two come out the
  same.
- **Reloading cannot empty it by accident.** A reload loses everything
  loaded, built, edited or set, so once you have done anything since the
  page opened, Ctrl+R (⌘R, F5) does nothing and a note says so, and the
  browser's reload button or closing the tab asks first. A page just as its
  URL loaded it, untouched, reloads as ever: the reload brings it all back.
  **Restart** empties the viewer too, so it asks first while there is a
  floor plan or a metric to lose, and says which.
- **Expand / collapse** — double-click any container, use the tree, or the
  Collapse racks/rows/rooms buttons. Collapsed containers show their
  aggregate results computed from all raw samples inside them.
- **Filter** — the top bar matches anything: bare words search ids, names,
  tags and attributes, and a bare glob (`*serv*`, `r76?`) searches exactly the
  same fields, plus the full path so `DH1/A/*` is a query; `+gpu` tags (globs
  too: `+stor*`, `+gp?`);
  `kind:rack`; `model=r76*` (`?` matches exactly one character);
  `net:storage`; result queries like `temp_c>70`, `burnin=FAIL`,
  `has:iperf_gbps` (a test name can be loaded from more than one file, and the
  element matches when any of them reads over the threshold); `!` negates, `|` ors, space ands. Matches keep their
  ancestors visible; "hide non-matching" prunes everything else, otherwise
  non-matches are dimmed.
  **Sections, and boolean logic.** `in:A01` is everything inside A01 (and A01
  itself) — by id or name, or by path, `in:H1/A01` for the A01 in hall H1.
  Values take ranges the way a layout writes them: `in:A[01..04]`,
  `in:R[01..08,12]`, `name=u[01..10]` — and so does a bare name:
  `ht11r01u[7..11]`, `ht11r[01,05,07]u[7,9]`, each bracket a range (`7..11`),
  a list (`1,5,9`) or both (`1..4,7`), spaced as you like (`[07, 09]`). A number in a range matches however
  it is padded, so `u[7..11]` finds `u07` to `u11`; a range matches whole
  names, so `u[5..6]` is not `u50`. Terms combine with `and`, `or` and
  `not` (any case) and parentheses: `not` binds tightest, then `and` (or a
  plain space), then `or`, so

  ```text
  role=server (in:A[01..04] or in:B07) not +gpu
  role=server in:H1/A01 or role=server in:H2/A[05..08]
  ```

  each pick out servers in several sections at once. A `|` still joins only
  the two terms beside it (`+gpu a | b` is `+gpu` and either), and a quoted
  `"or"` is a word to search for, not an operator. The load generator's
  **hosts** box reads the same language, and says how many hosts it takes as
  you type.
  **A metric with a space or a slash in its name has a second name** that the
  box can read: `iperf Mb/s (out)` answers to `iperf_mb_s_out`, and every
  overlay card prints its own under **filter as** — click it to filter by that
  metric, or type it into a comparison (`iperf_mb_s_out>18000`). The original
  name still works where it can be typed at all; `slug=` on a `!test` line
  sets a different one.
- **Overlays** — check any number of tests. With N enabled, every element is
  split into N side-by-side slices, each colored by its test with the test's
  short name and value printed on it (2, 3, 4, 5… all work). Per overlay you
  pick the aggregation, palette, and value range live.
  **Hide all** unticks every overlay without unloading it, and **Remove all**
  drops them and their samples — both at the top of the panel, since a
  results file can carry twenty-odd overlays. **standardize all** there
  standardizes every metric at once, overriding each card's own setting
  without overwriting it (see
  [Standardizing a metric](#standardizing-a-metric)). Overlays are **grouped by the
  file they came from**, and each group's header collapses it, so an mx export
  and an iperf export loaded together stay tellable apart; the header counts
  the group's overlays and how many are shown, and its **×** removes that
  file's overlays alone. **sort A–Z** orders the metrics alphabetically within
  each file; unticked they keep the order the file wrote them in, which the
  exports choose deliberately (mx and iperf write theirs in reading order).
  **Files never combine**: every overlay belongs to exactly one file, so two
  files that both carry a test called `temp_c` are two overlays with two sets
  of samples, two domains and two cards — one under each file's group. To
  accumulate a metric over time, concatenate the runs into *one* file, which
  is what the append-only format is for. Loading the same file again re-reads
  it, replacing what it brought before rather than counting its samples twice.
- **Colour by** — every device coloured by its kind, its name, its tags or
  one attribute, with a key of the groups: see
  [Colour by](#colour-by-each-device-by-its-group).
- **Networks** — toggle each named fabric, or **Show all** / **Hide all** them
  at once; opacity slider for dense views.
- **Measured flows** — `mx export --peers` and `iperf_orchestrator` write one
  sample per *flow*, tagged `peer=`. Those overlays offer **draw measured
  flows**, which paints each measured pair as a dashed curve coloured by its
  own value, and the inspector lists a host's flows per peer (worst first)
  rather than only the aggregate that hides them — `→ peer` for what it
  sent, `← peer` for a metric of what it received. `peer=wr01r01u02` in the
  filter bar selects the hosts that measured a flow to that host, globs
  included. **A flow is not a cable**: mx and iperf measure end to end, so a
  flow between two servers in one rack really crossed server → ToR → server,
  and neither tool can say how the traffic divided across the hops. **load
  the cables** models it — routes every flow over the fabric and draws each
  cable by what lands on it (see [Cable load](#cable-load-where-a-flow-metric-lands));
  measured per-cable numbers still need switch interface counters.
- **Cable load and capacity** — with a metric loaded onto the cables, the
  Networks panel holds what the cables show (model, counters, the two
  compared, or the change since taking something out), the colour key, the
  routing (hashed per connection with **Re-roll** and the connections a
  flow, polarized, adaptive, by capacity, or packet spraying), the spread for an
  estimate, the what-if, and the busiest cables or biggest changes; **width
  by capacity** draws each cable by its `gbps=` instead. See
  [Capacity](#capacity-what-a-cable-carries) and
  [Cable load](#cable-load-where-a-flow-metric-lands).
- **Inspector** — click an element for its tags (click a tag to filter by
  it), attributes, U-slot, link counts, and all its readings. Cables hang off
  the leaf devices, so a rack, row or room reports **links below** instead:
  every cable in its subtree per fabric, split into the ones that stay inside
  it and the ones that leave. **Show only this element's cables** then hides
  every cable that neither starts nor ends inside the selection, at any level
  — one server's two cables, or everything entering and leaving a room.
  The elements at either end of the surviving cables are marked with a faint
  wash and outline (a dot where they are too small to outline), so the far
  end of a hairline is visible without tracing it.

### Colour by: each device by its group

A hall of 2,000 devices drawn in one grey says where they are, not what they
are. **Colour by**, the section under the Inspector, colours every device by
a group, picked in its heading:

- **kind** — `node`, `pdu`, `crah`: the word each device's line starts with.
- **name** — the name with its numbers taken out, so `leaf1` to `leaf8` are
  one group, `leaf#`, and `u01` to `u42` another, `u#`; the key gives the
  first and the last of each (`u# u01 … u42`). A name with no number is a
  group of its own.
- **tag** — the device's tags, its own and its containers', together: the
  servers tagged `+gpu` one group, those tagged `+gpu +nvme` another. A tag
  every device carries (a `+prod` on the whole hall) says nothing about any
  of them, so it is left out, and the key says so.
- **an attribute** — `role=`, `model=`, then every other attribute some
  device has, A to Z: `role=server`, `role=tor` and `role=spine` are three
  groups. An attribute is read as the inspector shows it, inherited from a
  container, from a [device model](#device-models-a-datasheet-written-once) or from the
  [details part](#the-details-part); its case does not matter (`Server` and
  `server` are one group). Layout keys (`at=`, `u=`, `cell=`, `facing=` …)
  are not offered.

Only devices are coloured — every line with nothing under it, other than an
empty rack, row or room, or a [cable tray](#cable-trays-round-the-walls-perimeter) round a room's walls; a rack, a row,
a room and a tray keep their own look. **A row takes a faint tinge** of the group
most of its devices are in, over its empty floor and the band with its name,
so a row of storage is told from a row of compute from far out. A rack closed
to one block (and every rack in [the plan view](#from-above-the-plan-view))
is drawn in the colour of the group most of its devices are in; when two
groups have as many, the bigger group overall. The Structure tree shows each
device's colour beside its name, and a container's as a ring.

**The key** lists every group, the biggest first, with how many devices are
in it, and those with none (`no role`) last, drawn plain. The first eight
groups get eight colours, chosen to be told apart on both the dark and the
light floor and by colour-blind eyes; past the eighth, groups share a grey,
and the key says so. **Colours stay with their groups**: the same layout
always gets the same colours, whatever order its lines are in, since the
groups are ranked by their size and then by name.

- **Click a colour in the key to choose another.** It is drawn at once and
  kept, for that group of that colour-by choice (`role=server`), for next
  time and in every layout, and the automatic colours move up to fill the
  gap: a group given a colour by hand frees its slot, so one past the eighth
  gets it. The **×** beside a group gives it back its automatic colour, and
  **Reset colours** all of them.
- **A device's own `color=` wins.** `color=` on a device's own line, its
  model's or its `#~detail` line (any CSS colour, as on a `net` line) is
  that device's colour, and colour by leaves it alone. A `color=` it only
  inherits from a row or a rack gives way to its group's.
- **Overlays draw over both.** While any overlay is ticked, its readings are
  what the floor shows, and the groups are not drawn: devices with no
  reading are drawn plain, so the readings stand out. The section says so,
  and untick the overlays (**Hide all**) to see the groups again.
- **The inspector says where a device's colour comes from**: `role=server
  (colour by role)`, `#abcdef — its own color=, which colour by does not
  change`, or for a rack, `most devices in it: role=server (colour by
  role)`. A device name's label is written in black or white, whichever
  reads on its colour.
- **Off** draws exactly what was drawn before. The choice is not kept
  between visits — a link keeps it instead: `?colorby=role` (or
  `?colourby=`, `?colorby=tag`, `?colorby=name`) opens the layout coloured.
  A `?colorby=` that no device has is reported, and everything is drawn
  plain. **Restart** turns it off.
- **Light or dark**, each colour is the same group in the other theme, a
  step lighter or darker to read on its floor.

## Tests

```sh
node tests/run.mjs        # the modules, the tools and the version, no browser
node tests/browser.mjs    # the page, driven in Chromium
```

`tests/run.mjs` imports the viewer's modules and tests them directly, runs
`dcadd`, `dcimport` and `dcfabric` against the fixtures in `tests/fixtures/`,
`examples/fabric/` and `examples/fabric-links/`, `dccompact` against every example and every plan Build
from data makes from `examples/live/`, `dcplan` against the drawing the
viewer's module makes, and `dcprobe`
against the machine it is on, and checks that the version agrees everywhere it
is written. It also parses
every `js/*.js` as an ES module, `app.js` included (it is the page itself, so
nothing in the suite imports it): a syntax error fails the suite with the file
and line, instead of only stopping the page from loading.

`tests/browser.mjs` serves the repository on loopback and drives the page:
each test there is a bug that once shipped in the wiring between the modules
and the page. It loads the page once before any test, and if the page does
not come up it stops at once with the page's own error and where it was
thrown, rather than running every test into a timeout. Anything the page
throws during a test is printed as it happens, and any error the page reports
fails the run.

Both skip what they cannot run — `tests/run.mjs` needs python3 for the
`dcadd`/`dcimport`/`dcfabric` sections, `tests/browser.mjs` needs Playwright — so either
runs anywhere. **`--strict` turns every skip into a failure**, which is what CI
passes: a green run that quietly tested nothing is indistinguishable from a
green run that tested everything, and that is the one result a test suite must
never give.

GitHub Actions runs both on every push and pull request, plus a job that
builds the Python package, installs the wheel into a clean environment and
fetches a page from the server it provides — the wheel's layout is not the
checkout's, so nothing else here would notice a package that installs and then
serves nothing — and one that checks the version moved: past the base
branch's on a pull request, past what `main` had before on a push to `main`.
Separate jobs, so a red mark says which layer broke, and each with a time limit
of its own, so a hang ends in minutes rather than hours.

The project site is tested the same way. `tests/run.mjs` builds it with blank
pictures and checks what it can without a browser: every example it links to
exists, every picture is named, every link and anchor inside it resolves, its
version is the project's, and it loads nothing from anywhere else.
`tests/browser.mjs` builds it again, serves it from a folder as Pages does,
and opens the landing page and every example it links to, failing on any
error logged or request refused. The Pages workflow builds it on every pull
request too, with the real pictures, so a site that cannot be built fails
before it merges; only a push to `main` publishes it. To build it yourself:

```sh
node site/shots.mjs /tmp/shots                     # the pictures (Playwright, about a minute)
node site/build.mjs /tmp/site --shots /tmp/shots   # the site, in /tmp/site
```

`node site/build.mjs /tmp/site --stub-shots` builds it with blank pictures in
a few seconds. Any static server will show it (`python3 -m http.server -d
/tmp/site`); only its 404 page names the folder it has on Pages.

## Repository layout

```
index.html, css/, js/     the viewer (ES modules, no dependencies)
examples/gallery/         seven realistic samples, from a hyperscale hall down to a
                          single rack, each with a README (see its own README):
  hyperscale/             a cloud provider's hall: six pods, a three-tier fabric,
                          fan walls, A and B power, with results
  ai-cluster/             1,024 GPUs, liquid-cooled, on a rail-optimised fabric,
                          with results
  hpc/                    a research cluster on an InfiniBand fat tree, with results
  colocation/             customers' cages and the meet-me room, with results
  enterprise/             a head office's server room, 2N power, with results
  edge/                   a regional office's three-rack comms room
  single-rack/            a small office's whole IT in one 42U rack
                          (each make-results.py writes its results.tsv)
examples/small.dc         starter layout   (~1,200 elements)
examples/small-results.tsv  two nightly runs of four tests
examples/mega.dc          scale test (~518k elements on one page, 16 tile halls)
examples/hostnames.dc     flat hostname naming (wr12r06u15 style)
examples/splice.dc        four servers spliced into each cable to the ToR
examples/tiles.dc         a hall drawn by its floor tiles (layout=tiles), gaps and all, its
                          tiles 600 mm (tile=) and its spine racks two deep (footprint=)
examples/cells.dc         rooms and a rack placed at numbered cells of their parent's grid (cell=)
examples/dual-plane.dc    dual-homed servers, spliced to TOR a and TOR b,
                          spines per pod and two planes of superspines, with
                          every net's capacity
examples/dual-plane-flows.tsv  flows for it: one rack across the planes at 80%,
                          and an incast at 160% -- tick "load the cables"
examples/dual-plane-counters.tsv  switch port counters for the same run, as
                          hashing placed it: compare them with the model
examples/dual-plane-hosts.tsv  per-server totals, for the estimated load
examples/dual-plane-health.tsv  drops, soft lockups, an EDAC error and verdicts,
                          for the findings beside the flows
examples/dual-plane-peers.tsv  a table of timestamp, host, peer and metrics:
                          an uplink and a downlink that add up, and a round
                          trip averaged on the cables
examples/fabric/         a leaf-spine fabric read out of an LLDP neighbour
                          table by dcfabric, with its per-port rates as
                          switch counters (neighbors.tsv and rates.tsv in,
                          fabric.dc and counters.tsv out)
examples/fabric-links/   a hall of racks, wired from its switches' LLDP table
                          by dcfabric links (floor.dc and neighbors.tsv in,
                          wired.dc out)
examples/iperf/          a floor plan using every layout feature, with a real
                         export-overlay run painted over it (see its README)
examples/hostnames-results.tsv  results addressed by flat name
examples/mx/              every layout construct, painted by a real mx run
examples/live/            three wide TSV tables in one folder: the format that
                          needs no layout file, and what "Load all" loads
js/traffic.js             cable load: flows routed over the fabric (shortest
                          routes, through +switch elements, hashed per
                          connection, adaptively, by capacity or evenly),
                          per-host totals estimated by
                          the gravity model, switch counters onto their
                          cables, comparisons, and what-if
js/loadgen.js             the load generator's areas, run files and the
                          comparison with the model: what app.js calls with
                          its state, so run.mjs tests it without a page
js/keep.js                what the viewer keeps, forgets and calls things:
                          a fetched file's name, a removed overlay, a net's
                          tick across a re-parse
js/tsv.js                 the wide-table reader: detection, the arrow that
                          makes a host a flow, tail -n, and the floor plan
                          read out of hostnames
js/compact.js             the same layout written shorter, and the check that
                          it draws the same: Compact in the editor, and
                          dccompact (js/dccompact.mjs is its command line);
                          what keeps lines apart moved to the details part
js/floorplan.js           the tile rooms as a drawing to scale: Export plan
                          in the top bar, and dcplan (js/dcplan.mjs is its
                          command line); DXF and an SVG sheet, no DOM
js/dclinks.mjs            the .dc half of dcfabric links: each table name
                          found with the viewer's parser, and the check that
                          the file written is the old one plus its cables
js/groups.js              Colour by: devices put in groups by kind, name,
                          tag or an attribute, the groups' colours, and where
                          each device's colour comes from; no DOM
js/version.js             the project's version; python/dcviz/__init__.py
                          carries the other half and tests/run.mjs pins them
python/dcviz/             the Python side: dcadd, dcimport, dcfabric, dcprobe
                          and `dcviz serve`, which is what `pip install`
                          ships. Stdlib only. Its dccompact and dcplan run
                          js/dccompact.mjs and js/dcplan.mjs with Node, and
                          dcfabric links js/dclinks.mjs.
tools/dcadd, tools/dcimport, tools/dcfabric, tools/dcprobe, tools/dccompact,
tools/dcplan              two-line shims that run those from a clone with
                          nothing installed, so the copy that ships and the
                          copy that runs are one file (dccompact's and
                          dcplan's are Node)
pyproject.toml            packaging (hatchling; no runtime dependencies)
CHANGELOG.md              what changed, per version
docs/releasing.md         how a release is cut, and the one manual PyPI step
docs/feature-survey.md    26 comparable tools set beside this one, feature by
                          feature, and ten features worth adding, ranked
docs/                     the results-format guide for converting data in
tests/fixtures/           real tool output, as the contract the suite checks
tests/run.mjs             headless test suite (node tests/run.mjs)
tests/wired.mjs           a floor wired one link line per cable, of any size
                          and in every way an end can be written, for the
                          suites' timing tests (node tests/wired.mjs --help)
tests/browser.mjs         the same for the page itself (node tests/browser.mjs) —
                          drives Chromium through the interactions that module
                          tests cannot reach. Skips with a message where
                          Playwright is not installed; the viewer still has no
                          dependencies.
.github/workflows/        both suites plus a package build on every push and
                          pull request; release.yml on a v* tag; pages.yml
                          builds the project site and publishes it from main;
                          book.yml builds the book and keeps it as an artifact
book/                     the book (book/README.md): book.json, the chapters
                          and parts, the Pandoc filter and LaTeX templates,
                          figures.mjs (its pictures), coverage.mjs (the book
                          against the code), check.mjs (Lulu's rules) and
                          build.mjs (all of it); nothing it makes is committed
site/                     the project site: index.html and 404.html (each
                          field in double braces is filled in at build),
                          site.css, site.js (the copy buttons and the
                          sequence), shots.mjs (takes the pictures from the
                          examples, with Playwright) and build.mjs (puts it
                          together with a copy of the viewer, and checks every
                          link); nothing it makes is committed
.github/release_notes.py  the release notes: every changelog section since
                          the last release
LICENSE                   GNU General Public License v3
LICENSES/                 the licence texts REUSE.toml names: GPL-3.0-or-later
                          for the code, CC-BY-SA-4.0 for the book's text
```

## License

Copyright (C) 2026 Martin J. Gallagher

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY
WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A
PARTICULAR PURPOSE. See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License along with
this program. If not, see <https://www.gnu.org/licenses/>.

Full text: the `LICENSE` file at the repository root, or
<https://www.gnu.org/licenses/gpl-3.0.html> — SPDX identifier
`GPL-3.0-or-later`. This repository follows the
[REUSE Specification](https://reuse.software/): source files carry SPDX
copyright and licence headers, and the licence text lives in `LICENSES/`.
