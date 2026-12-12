# The floor itself

## The floor itself: `extent=`, `outline=`, `columns=`, `doors=` and `nogo=` {ix="floor!of a tile room; walls; doors; columns (building); no-go tiles"}

A tile room is as big as its outermost racks, has no walls, and knows
nothing of the building it is in. Its line can say more:

```dc
  room HC42 name="Hall HC" layout=tiles extent=A1..Z40 columns=C5,C12,M5..M6 doors=A20 nogo=K10..L12
  room HD43 name="Hall HD" layout=tiles outline=A1..Z20,A21..M40 doors=Z1
```

- []{.ix t="tile ranges"}**Each takes tiles as `grid=` writes one** — `C5`, letters then a number —
  **and a range of them as its two corners**: `A1..Z40` (or `A1:Z40`,
  either corner first) is every tile in rows A to Z, tiles 1 to 40. Several
  are written with commas between: `columns=C5,C12,M5..M6`.
- **`extent=`{.ix} is how big the room is**, one rectangle of tiles. The grid
  runs that far — its letters and numbers, from the front and from above —
  even where no rack stands at its edges, and it reaches further only for a
  rack or device that stands outside it (which is reported). A hall with
  nothing in it yet is drawn as that empty floor.
- **`outline=`{.ix} is the floor's shape where that is not a rectangle**: the
  rectangles of tiles it is made of, which may touch or overlap.
  `outline=A1..Z20,A21..M40` is an L: rows A to Z for tiles 1 to 20, and
  rows A to M on to tile 40. Without `extent=` the room is as big as its
  outline; with both, the outline should lie inside the extent (where it
  reaches past it, that is reported, and the room is as big as both).
- **`columns=`{.ix} are the building's columns, `doors=`{.ix} its doors, and `nogo=`{.ix}
  tiles kept clear** — a ramp, a fire route, a CRAH's service space — each
  on the tiles it names.
- []{.ix t="plan view!floor in"}**From above** ([the plan view](#from-above-the-plan-view)) the floor is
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
- []{.ix t="warnings!rack on a column, door or no-go tile"}**What stands where it should not is reported**, once, naming the first
  such tile, and drawn there all the same — the file says it is there: a
  rack or [device](#equipment-on-the-floor-a-device-at-its-tile) on a column,
  on a tile kept clear or on a door, or covering a tile outside the outline
  (or the extent). So is a column, door or tile kept clear outside the
  outline. Every tile of a footprint counts.
- Each value that cannot be read is [reported on its line]{.ix t="warnings!floor keys"} and left out: a
  tile or range that is not one, or is outside A1 to ZZZZZZZZZZ10000 (more
  than ten letters, or a number outside 1 to 10000), and an `extent=` of
  more than one rectangle (write that as `outline=`). On a room that is not
  a tile room, on any line below a tile room's own, or on a line above the
  rooms that says `layout=tiles`, each of the five is reported and ignored;
  anywhere else it is a note, as an unknown key always is.
- None of them inherits, a `#~detail` line may not set them, and
  `dccompact` keeps them on their lines. Cold aisles are found from the
  racks alone: a device standing in one does not undo it, and a wall or
  column does not make one. [Hot floor](#which-way-racks-face-facing-and-hot-and-cold-aisles)
  stops at a device on the floor, a column or a wall, and goes over a door
  or a tile kept clear.

## Equipment on the floor: a device at its tile {ix="devices!on the floor; equipment on the floor; CRAH and CRAC units"}

What stands on a hall's floor is not all racks: CRAH and CRAC units, PDUs
and RPPs, UPS cabinets. Write one as a device outside any rack — in the
room, or in a row — and give it a tile as a rack is given one. A device is
a `node`, or a line of any kind of its own (`crah`, `pdu`, `ups`) with
[nothing under it]{.ix t="devices!what counts as one"}:

```dc
  room HC42 name="Hall HC" layout=tiles
    node CRAH1 role=crah grid=A5 footprint=2x1
    ups UPS1 u=40 grid=A9
    row R
      rack AI_HC_42_R154_73 u=48 grid=R154
      node RPP-R role=rpp grid=R160
```

- []{.ix t="`grid=`!on a device"}**`grid=` (or `front_grid=`) stands it on its tile**, and
  [`footprint=`](#how-big-tile-and-footprint) says how much floor it
  covers, as on a rack, `model` lines included: a `model` that gives
  `footprint=` gives it to every device of that model.
- **From above it is a block covering its footprint**, as a rack is: its
  name, and the readings of what is loaded onto it, painted across it.
- []{.ix t="front view!devices on the floor in"}**From the front it is a cabinet standing on its tile**, as wide as its
  footprint along its line (a rack's width when it covers one tile) and as
  tall as its `u=` (42 U when it gives none), on the floor of its line of
  racks.
- **It takes its place as a rack does.** It may share a tile with a rack or
  another device where they fit, standing at the corner of its tiles
  nearest tile A1 as far as it fits; one that fits nowhere is reported,
  naming what stands there, and drawn beside the grid. It is reported on a column, a door or a tile
  kept clear, or outside the outline, as a rack is.
- **A device that gives no tile is drawn beside the grid**, and nothing is
  said about it. []{.ix t="warnings!tile keys on a device in a rack"}A device in a rack still has no tile
  of its own — its rack stands on the floor for it — so `grid=`,
  `front_grid=`, `footprint=`, `flush=` or `anchor=` on one is reported and
  ignored, as on a row. A device on the floor has no face, so `flush=` and
  `anchor=` on its own line are reported too, and its tile is the corner of
  its footprint nearest tile A1, as ever.
- **A line with lines under it holds what stands on the floor**, and never
  stands on it itself — a `row`, a `room`, or a `cage` of racks — so a tile
  on its line is reported and ignored: it goes on the line of each rack or
  device in it. A `node` is the one exception: one outside a
  rack stands on its tile whatever is under it.

## Cable trays round the walls: `perimeter=` {ix="cable trays; `perimeter=`; ladder racks"}

The cables come into a hall along a tray, or a ladder rack, that runs round
its walls, and drop off it into the rows. Write one as a line of its own,
of any kind (`tray`, `ladder` ...), directly under the room's line, with
nothing under it, and say which line of tiles in from the walls it runs
along:

```{.dc .fragment}
  room HC42 name="Hall HC" layout=tiles tile=600mm extent=A1..Z40 doors=A20
    tray PT1 name="Data tray" perimeter=1 width=300mm
    tray PT2 name="Power tray" perimeter=2 width=450mm level=underfloor
    row R
      rack AI_HC_42_R154_73 u=48 grid=R154
```

- []{.ix t="`perimeter=`!values of"}**`perimeter=1` is the line of tiles against the walls**, `perimeter=2`
  the line in from it, and so on: a whole number from 1. The tray runs
  along the middle of that line of tiles, all the way round, turning at
  every corner the floor has — an L-shaped [`outline=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)
  turns at its inside corner too — and it is not broken at a door. It
  follows the outline, or the extent, or, in a room that gives neither, the
  edge of the grid its racks and devices make. Two trays are two lines.
- **`width=`{.ix t="`width=`!of a cable tray"} is how wide it is**, with its unit as `tile=` takes one:
  `width=300mm`, `45cm`, `0.6m`, `12in` — 300 mm where it says nothing,
  25 mm to 3 m. **`level=`{.ix} is where it runs**: `overhead`, where it says
  nothing, or `underfloor`.
- **From above** ([the plan view](#from-above-the-plan-view)) each tray is a
  band as wide as it is on tiles of the room's
  [`tile=`](#how-big-tile-and-footprint) (600 mm where it gives none),
  tinted in a colour of its own, or its `color=`: outlined dashed when it is
  overhead and solid when it is under the floor, and named, with its width,
  along its longest straight run. It is drawn over the floor and under the
  racks, and is picked like anything else: click it for its depth, its
  width, its level and [its run]{.ix t="cable trays!run of"} — how far it goes round the room, in metres
  (in feet in a room whose `tile=` is in inches or feet).
- **From the front it is not drawn**: a tray stands on no tile and takes
  no room beside the grid.
- **On paper** ([Drawings on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg))
  it is drawn the same way at its real size, on the layers `TRAYS` and
  `TRAY-NAMES`, named with its width and its run in millimetres, as every
  dimension on the sheet is (feet and inches in a room whose `tile=` is in
  inches or feet): the hall above gives `DATA TRAY (PT1) 300 L=76800` and
  `POWER TRAY (PT2) 450 L=72000`.
- []{.ix t="warnings!cable trays"}**What is wrong with one is reported** and the rest drawn: a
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

## Labels: words of your own on the drawing {ix="labels"}

The drawing names what it draws, and nothing more. A label puts your own
words on it — whose cage this is, which aisle, what not to switch off. There
are two kinds:

```dc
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

![`examples/labels.dc` from above: labels after the names of the hall, a row and a rack, and words of their own over the aisles, the cable route and a spare tile.](figures/labels)

- **`label=`{.ix} is an element's own label**, on its line or on its
  [`#~detail` line](#the-details-part), on any element: the dc, a room, a
  row, a rack, a device. It is drawn after the element's name, in the
  dimmer ink, wherever the name is drawn — in a container's band, on a
  device, on a rack from above, under the name when there is room for a
  second line — from the front and from above, and in Export plan (on a
  rack, a device on the floor, or a room). It is hidden, filtered and
  closed with its element, found by a search, and shown in the inspector
  under the element's name. It is that element's alone: a row's label is not
  every rack's in it. `label=""` is [reported]{.ix t="warnings!`label=`!empty"}, and draws nothing.
- **A `#~label`{.ix} line is a label on the floor** of a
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
  front, its lines of tiles across its columns. []{.ix t="aisles!named by a label"}A label over the middle of
  a [hot or cold aisle](#which-way-racks-face-facing-and-hot-and-cold-aisles)
  names it: the aisle keeps its tint and leaves out its own "cold aisle".
- **It takes no tile**, so a rack or device can stand where it is. The grid
  reaches it as it reaches an `extent=`: in a room with no `extent=` or
  `outline=`, a label past the racks stretches the grid to it.
- []{.ix t="`#~label`!as a comment"}**To any reader before it, a `#~label` line is a comment**, so no file
  changes meaning: it closes no block, and the lines under it belong where
  they did. Old viewers skip it.
- []{.ix t="warnings!`#~label`"}**What cannot be drawn is reported once on its line, and left out**: no
  tiles or no text, tiles that cannot be read, several places with commas
  (give each its own line), a range off the room's `extent=` or `outline=`,
  and a `#~label` that is in no `layout=tiles` room — at the top of the
  file, under a `net` or `link` line, or in a room without one.
- **In Export plan** both kinds are on a `LABELS`{.ix t="Export plan!LABELS layer"} layer of their own, which
  a drawing has only when something is on it. A row's or the dc's label is
  not drawn there, since rows and sites are not.
- `dccompact` keeps both, and its check — like `dcfabric links`', behind
  `arista-tools layout --onto` — fails if a label on the floor is lost or
  changed. A `#~label` line inside a block stops it merging, as a comment
  does.
