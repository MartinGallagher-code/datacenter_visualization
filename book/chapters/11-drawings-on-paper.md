# Drawings on paper

## On paper: the floor plan as a drawing (DXF, PDF and SVG) {ix="Export plan; drawings to scale; DXF; PDF; SVG"}

The plan view is a picture of the screen: the viewer's colours, what is in
view, in the canvas's own units. **[Export plan]{.ix t="View menu!Export plan"}**, in the top bar's **View**
menu (and [`dcplan`](#dcplan--the-floor-plan-as-a-drawing) from the command
line), saves the tile rooms as a drawing instead, the way a facilities or CAD
team draws a hall:

- **Floor plan as DXF (for CAD)** — [AutoCAD R12 DXF]{.ix t="DXF!AutoCAD R12"}, the oldest and most
  widely read version of the format (AutoCAD, BricsCAD, DraftSight,
  LibreCAD, QCAD and Visio all import it), in millimetres, every shape on a
  named layer (below), so it can be measured, turned layer by layer on and
  off, or dropped into a building plan.
- []{.ix t="PDF!printing at actual size"}**Floor plan as a PDF (to print)** — the same drawing as one PDF, a page
  for each sheet, each page A3: printed at 100% ("Actual size", not "Fit"),
  every sheet is at the scale its title block states. Each layer is a PDF
  layer, which a PDF reader can turn on and off. It uses [Helvetica]{.ix}, which
  every PDF reader has, so nothing is embedded; Helvetica holds the letters
  of Western European languages, and a letter it lacks is printed without
  its mark (ő as o), or as `?`, where the DXF and the SVG keep it.
- []{.ix t="SVG!sheet"}**Floor plan as an SVG sheet (to print)** — the same drawing on an A3
  sheet sized in millimetres: printed at 100%, or to PDF, it is at the scale
  its title block states. Each layer is a group, which Inkscape shows as a
  layer. An SVG is one page, so a drawing of several sheets is several
  files.

![`examples/tiles.dc` as Export plan draws it: the hall to scale on a sheet, in black and grey line work, with its scale bar, north arrow and title block.](figures/drawing)

What is on it, room by room:

- []{.ix t="Export plan!racks at their real size"}**Every rack at its real size, from its tile.** A tile is as big as the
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
  with its name. A [long name]{.ix t="Export plan!long names"} is printed in two lines on the sheet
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
  tiles are too small on paper for every one); the [overall dimensions]{.ix t="dimensions"}, in
  millimetres, or in feet and inches for a room whose `tile=` is in inches
  or feet; and the room's name above it.
- **The sheet**: a frame; a [north arrow]{.ix}; a scale bar, in metres (in feet
  where every room on the sheet has its tile in inches or feet), with the
  scale written under it; notes; and a [title block]{.ix} — company and project;
  the site; the room or rooms; the drawing's title (FLOOR PLAN unless the
  file gives one); drawing number, revision, scale, paper and SHEET 1 OF 3;
  drawn, checked, approved and the date; the file it was drawn from and the
  viewer's version. A box the file gives nothing for is left empty, to be
  written in.
- []{.ix t="title block!fields of"}**The title block's fields come from the `.dc`**, as attributes like any
  other, so they can go on the `dc` line for the whole site, on a zone, or
  on the room itself, the nearest one winning:

  ```dc
  dc B42 name="Building 42" company="Acme Data Ltd" project="Hall C fit-out" drawn_by="M. Gallagher" checked_by="J. Doe" approved_by="A. Lee"
    room HC42 layout=tiles drawing_no=FP-042 drawing_rev=C drawing_title="HALL C, GROUND FLOOR" drawing_date=2026-12-01
  ```

  Each element is one line, however long: a `.dc` line does not run on to
  the next, and an indented line under it is an element of its own.

  `company=`{.ix}, `project=`{.ix}, `drawing_title=`{.ix}, `drawing_no=`{.ix}, `drawing_rev=`{.ix},
  `drawing_date=`{.ix}, `drawn_by=`{.ix}, `checked_by=`{.ix} and `approved_by=`{.ix} are all
  there are. `drawing_date=` stands instead of today's date; `dcplan
  --date` stands over both.
- []{.ix t="scale!of a drawing"}**Each room is drawn at the largest of 1:50, 1:100, 1:200 and 1:500 at
  which it fits the sheet** (1:1000, 1:2000 ... for a hall that fits none of
  them). A3 landscape is the sheet; `dcplan` can choose A2, A1 or A0 and a
  scale for every room.
- []{.ix t="sheets!several"}**As many sheets as it takes, from one export.** Rooms share a sheet when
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
- []{.ix t="Export plan!what is not drawn"}**What has no tile is never drawn at a false place.** The plan view puts
  a rack with no tile, or a second rack on a taken tile, beside the grid;
  a drawing to scale has no true place for it, so the notes name it instead:
  `Not drawn in Hall HC (HC42), having no tile: r3, r4.` A rack the
  [**pack** switch](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)
  stands on a tile is named there too: pack's tile is the viewer's guess,
  not the file's.
- []{.ix t="Export plan!drawn from the file"}**It is drawn from the file alone.** Results loaded on top, the filter,
  closed rows, hidden racks and picks change nothing, so the same layout
  gives the same file, but for the date in the title block.
- []{.ix t="DXF!layers"}**The DXF's layers**: `SHEET`, `GRID`, `AISLES-COLD`, `AISLES-HOT`, `NOGO`,
  `TRAYS`, `TRAY-NAMES`, `COLUMNS`, `RACKS`, `RACK-FRONTS`, `EQUIPMENT`, `WALLS`, `DOORS`,
  `RACK-NAMES`, `EQUIPMENT-NAMES`, `LABELS` (only in a drawing with
  [labels](#labels-words-of-your-own-on-the-drawing)), `GRID-LABELS`,
  `DIMENSIONS`, `ROOM-NAMES`, `SCALE`, `NOTES` and `TITLE`, each with a
  colour of its own.
  The frame and title block are drawn in model space at the scale, so
  plotting the file at 1:N gives the sheet, and its text is sized for that.
  The file says so itself: its paper limits are the first sheet's paper
  and its print scale that sheet's, so [LibreCAD]{.ix} prints it on A3 at 1:50
  with nothing to set (`librecad dxf2pdf hall.dxf` gives that PDF); in a
  file of several sheets, the others are printed by window, each at its
  scale. A dashed line is dashed per sheet scale (`DASHED`, `DASHED-100`
  ...), so the dashes are the same length on paper on every sheet.
  A letter beyond ASCII is written as `\U+00FC`, as R12 writes one.
- []{.ix t="Export plan!when it is offered"}**Export plan is turned off**, greyed out and saying why, in a layout
  with no `layout=tiles` room, where Plan view is not shown at all. A 2,000-rack hall is drawn in about 20 ms, and the
  files are about 750 KB (DXF), 300 KB (PDF) and 430 KB (SVG).

## `dcplan` — the floor plan as a drawing {ix="`dcplan`"}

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

- []{.ix t="`dcplan`!`-f`; `dcplan`!`-o`"}**`-f dxf`, `-f pdf` or `-f svg`**, or `-o` with a name ending `.dxf`,
  `.pdf` or `.svg`; with neither it says which to give.
- []{.ix t="`dcplan`!`--room`"}**`--room`** draws one tile room, by its id, name or path; without it,
  every tile room, on as many sheets as it takes.
- []{.ix t="`dcplan`!`--paper`; `dcplan`!`--scale`"}**`--paper`** is A3 (the default), A2, A1 or A0, landscape; **`--scale`**
  (`1:100` or `100`) draws every room at that scale instead of the largest
  of 1:50, 1:100, 1:200 and 1:500 each fits at, and the notes say which do
  not fit.
- []{.ix t="`dcplan`!`--date`"}**`--date`** is the date in the title block, over the file's
  `drawing_date=`, which is over today; with it, the same file always gives
  the same bytes, which a build can compare.
- []{.ix t="`dcplan`!several sheets"}**Several sheets**: a DXF is one file holding them all, and so is a PDF,
  a page each, which can go to standard output. An SVG holds one sheet, so `-o hall.svg` writes `hall-1.svg`, `hall-2.svg` ...; to standard
  output, which can hold one, it is a mistake (exit 2) unless `--room`
  makes it one.
- It writes the same file the viewer saves, byte for byte, given the same
  date: it is the viewer's own module, `js/floorplan.js`{.ix}.

The report, on standard error (`-q`{.ix t="`dcplan`!`-q`"} for none), names the room or rooms, the
scale and the sheet, or for several sheets each sheet's rooms and scale,
and then the notes: the tile size assumed, what was
not drawn for want of a tile. []{.ix t="`dcplan`!exit status"}The exit status is 0 when the drawing is
written; 1 when the file cannot be read, or has no tile room with anything
on its floor (it says which rooms there are when `--room` names none of
them); 2 for a mistake on the command line, SVG sheets to standard output
among them.

Like `dccompact` it is [Node]{.ix t="Node.js!`dcplan`"}, since the viewer's parser is the only `.dc`
parser: installed with `pip`, `dcplan` runs the viewer's own copy with the
`node` on `PATH` (Node 18 or later), and says so if there is none. The
viewer's **Export plan** needs nothing at all.
