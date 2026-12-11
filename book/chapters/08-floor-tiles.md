# Floor tiles and the plan view {#racks-at-their-floor-tiles-layouttiles ix="floor tiles; tile rooms"}

A room is normally drawn the way its file lists it: rows stacked, racks side
by side in each. A room whose line says `layout=tiles`{.ix t="`layout=`!`tiles`"} is drawn as its floor
is instead: each rack stands at its floor tile, from `grid=`{.ix} on the rack's
own line — the letters of its row of tiles, down the side of the hall, and
then its tile number along the top: `grid=R154`. Where the rack is listed
in the file makes no difference, and nothing is read out of its name: the
viewer reads only `grid=`. ([NetBox's]{.ix t="NetBox!tiles"} tile is a rack's front left, seen from
its face. For a rack bigger than one tile that says which way it faces,
that is the tile the viewer [counts its footprint from](#how-big-tile-and-footprint)
too, so NetBox's tiles go in as given; [`anchor=`](#which-corner-its-tile-is-anchor)
names another corner where an inventory gives one.)

```dc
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
`examples/tiles.dc`{.ix} is a small hall drawn this way, cabled.

[]{.ix t="`grid=`!how it is read"}**How `grid=` is read:** the letters at the front are the row of tiles, the
number after them the tile along the row. `grid=r154`, `grid=AA12`,
`grid=R-154` and `grid=R_154` all read (a `-` or `_` between the two is
allowed). **`front_grid=`{.ix} is another name for it**, the same setting, read
exactly as `grid=` is, wherever `grid=` is: `front_grid=R154` stands a rack
where `grid=R154` does, `anchor=` and `shift=` included. A line with both
that name different tiles is [reported once]{.ix t="warnings!`front_grid=`"}, and `grid=` is used; naming the
same tile (`grid=R154 front_grid=r-154`), nothing is said. A warning about
the tile names the key the line wrote.

```dc
      rack AI_HC_42_R154_73 u=48 front_grid=R154
```

**`tile_row=`{.ix} and `tile_col=`{.ix} are not read**: the row and
the number written apart, as `tile_row=R tile_col=154`, are written
`grid=R154`. In a tile room a line that still gives either is reported once,
and they place nothing: where the line gives both and no `grid=`, the
warning names the `grid=` to write (`tile_row=R and tile_col=154 are no
longer read (3.0.0): write grid=R154 in their place -- ignored, so it is
drawn beside the grid`), and the rack is drawn beside the grid until it is
written; where the line has a `grid=` too, it stands at its `grid=`. A row,
a cable tray, a line inside a rack and a `#~detail` line that give them are
reported once too. In a room drawn as rows nothing is said, as there tile
values are notes. []{.ix t="`tile_row=`!converting a file"}One `sed` line converts a file that writes them in that order:
`sed -E 's/tile_row=([A-Za-z]+) tile_col=([^ ]+)/grid=\1\2/g'`. It
matches only `tile_row=` directly followed by `tile_col=`; any other
order is left for the warning to point at.

- []{.ix t="front view!of a tile room"}**The view is from the front, as everywhere else** (until you turn to
  [the plan view](#from-above-the-plan-view)): one row of tiles is a
  line of rack faces, and the next row of tiles the next line down the page.
  An empty tile is a gap one rack wide, and an empty row of tiles a gap as
  tall as a line of racks, so the drawing is true to the floor. Where racks
  say which way they face, an aisle between them is
  [marked hot or cold](#which-way-racks-face-facing-and-hot-and-cold-aisles)
  in its gap, as from above.
- []{.ix t="floor tiles!row letters; floor tiles!numbers"}**Rows of tiles are letters, repeated past Z:** A to Z, then AA, BB … ZZ,
  then AAA … — rows 1 to 26, 27 to 52, 53 to 78. Case does not matter. No
  letter is skipped in the count: a letter no rack names, I and O included,
  is an empty row. The tile number is a whole number from 1.
- []{.ix t="tile rooms!size of"}**The room is as big as its outermost racks** — its lowest and highest
  rows of tiles and tile numbers — unless its line says how big it is
  ([`extent=` or `outline=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)), and shows its row letters down its
  side and its tile numbers along its top.
- **`tile_start=`{.ix} names the corner where tile A1 is**: `top-left` (the
  default), `top-right`, `bottom-left` or `bottom-right`. Letters then run
  down or up the page from that corner, and numbers across from it; the
  letters and numbers drawn on the room's edges show which way.
- []{.ix t="`row`!in a tile room"}**Rows may stay in the room**, as above, as a level between the room and
  its racks (so may any other container). The tiles say where every rack
  stands, and each row is drawn as the smallest box around its racks. It is
  still picked, searched, filtered and closed, and keeps its path, its
  `{row}` placeholder, its `scope=row` link rules and the values its racks
  inherit from it. Rows are drawn first and the racks over them, so where
  two rows' racks interleave, no rack is painted over.
- []{.ix t="filter!in a tile room"}**Nothing moves when something is hidden.** A closed row covers the tiles
  its racks stand on, and opens again where it was; a rack the filter hides
  leaves its tile empty. Cables, overlays and search work as anywhere else,
  and a cable joins a rack where it stands.
- **Racks may share a tile where they fit, but never overlap.** A rack
  with no [`footprint=`](#how-big-tile-and-footprint) fills its tile, so a
  second rack on it is [reported]{.ix t="warnings!second rack on a tile"}, naming both racks and the tile: the first
  listed keeps it. Two smaller than a tile may stand on one side by side,
  and a row of 800 mm racks closes up end to end on 600 mm tiles (see
  [Racks that share a tile](#racks-that-share-a-tile-and-flushmagnetic)).
  A [device standing on the floor](#equipment-on-the-floor-a-device-at-its-tile)
  takes its place the same way.
- []{.ix t="beside the grid; no tile"}**What cannot stand on a tile is drawn beside the grid**, to its right,
  and reported: a rack with no `grid=` or one that cannot be read, a rack
  that fits nowhere in its tiles beside what stands there, and anything else in the room that holds no rack
  on a tile (a row whose racks have no values is drawn there whole, as a
  row, and a device that gives no tile is drawn there without a word).
  The **pack** switch in the **View** menu stands those racks on free tiles
  inside the room instead, each with a dashed edge, without changing the
  file ([pack](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).
- Each problem is [one warning on its line]{.ix t="warnings!floor tiles"}: a `grid=` that is not letters and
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
- **A file without `layout=tiles` is drawn in rows**, tile values or
  not — they are notes in the inspector until the room, or a line above it,
  asks for them — and an older viewer ignores the keys and draws the racks
  in file order.
- **To see a tile room in rows without editing the file**, set the
  **tiles** switch in the top bar's **View** menu to **off**: every tile room is then drawn as if no
  line said `layout=tiles` ([the tiles switch](#without-the-tiles-the-tiles-switch)).
  **Every room** does the opposite: every room is drawn on its tiles, as if
  every room said `layout=tiles`
  ([every room on its tiles](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).

## Once for the whole site: `layout=tiles` above the rooms {ix="`layout=`!above the rooms; tile rooms!for a whole site"}

`layout=tiles` need not be repeated on every room line. Written on the `dc`
line — or on any line with room lines beneath it, such as a `building` or a
`floor` — it makes **every room beneath that line a tile room**, exactly as
if each room line said it: the same tiles, the same plan view, the same
Export plan and the same warnings. `tile_start=` and `tile=` written beside
it reach those rooms too, so one line says where tile A1 is and how big a
tile is for a whole site, as an inventory such as NetBox exports it.

```dc
dc B42 name="Building 42" layout=tiles tile_start=bottom-right tile=600mm
  room HC42 name="Hall HC" extent=A1..Z160
    rack AI_HC_42_R154_73 u=48 grid=R154
  room HD43 name="Hall HD" tile=24in
    rack AI_HD_43_C12_01 u=48 grid=C12
  room MMR name="Meet-me room" layout=rows
    rack MMR01 u=42
```

- []{.ix t="`tile_start=`!above the rooms; `tile=`!above the rooms"}**The nearest says.** A room's own `layout=` wins over any line above it,
  and the nearest line above a room wins over one further up; the same for
  `tile_start=` and `tile=`, each on its own. Above, Hall HD has 24-inch
  tiles and Hall HC the dc's 600 mm, and both have tile A1 at the bottom
  right. A room inside a tile room is a tile room of its own, as it would be
  under any line that says `layout=tiles`.
- **`layout=rows`{.ix t="`layout=`!`rows`"} turns it off for one room** (or for every room beneath a
  line that says it): the room is drawn as its file lists it, rows stacked,
  as a room is with no `layout=` at all. Above, the meet-me room's racks have
  no tiles, and are drawn in rows rather than beside an empty grid.
- **Only a `room` is a tile room.** A `hall`, `cage` or any other container
  beneath the line is not made one; a line that says `layout=` with no room
  line beneath it — a row, a rack, a device, or a dc whose containers are
  all halls — is [reported once]{.ix t="warnings!`layout=`!with no room beneath"}, and changes nothing.
- **The floor itself stays on its room's line.** [`extent=`, `outline=`,
  `columns=`, `doors=` and `nogo=`](#the-floor-itself-extent-outline-columns-doors-and-nogo)
  describe one room's floor, so on a line above the rooms that says
  `layout=tiles` each is reported and ignored. On a room that takes
  `layout=tiles` from above they are read as on one that says it itself.
- **It stays on its line.** None of the three becomes an attribute of what
  is beneath it — a row or rack under the dc line does not show
  `layout=tiles` — a `#~detail` line may not set them, and `dccompact` keeps
  them where they are written. []{.ix t="Inspector!floor line"}The [inspector](#the-viewer) on a room that
  is a tile room because of a line above it says so, naming that line, as
  `floor: tiles · from dc Building 42`, with the line its `tile_start=` or
  `tile=` came from, where that is not its own.

## From above: the plan view {ix="plan view; floor plan"}

Drawn from the front, a line of tiles is a line of rack faces, each as tall
as its 42 U, so a hall comes out several times deeper on the page than it is
on the floor. The **Plan** half of the **Front | Plan** switch in the top
bar (or the **P** key, or `?view=plan`{.ix t="`?view=`"} in the address) draws every `layout=tiles` room from above
instead, as a floor plan.

![`examples/tiles.dc` in the plan view: each rack the square of its tile, the hot and cold aisles between its rows, the cable tray round the walls, the door and the no-go strip.](figures/plan)

- []{.ix t="plan view!tiles in"}**The tiles are square and touch**, and each rack is the square of the
  tile it stands on (or as much of the floor as its
  [`footprint=`](#how-big-tile-and-footprint) says), so the hall is as deep
  on the page as it is wide on the floor. Empty tiles are gaps a tile big, an empty row of tiles is an aisle a
  tile deep, the floor's tiles are outlined under the racks, and the row
  letters and tile numbers run from the `tile_start=` corner as from the front.
- []{.ix t="plan view!racks in"}**A rack is one block**, as a closed rack is: its name, and the readings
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
- []{.ix t="front view!from the plan view"}**The elevations are a switch away.** The same button, which reads
  **Front view** while the plan is shown, or **P** again, goes back to the
  front view and keeps the same place on the screen: the selection, if it is
  in view, otherwise whatever was under the middle of the canvas. A
  **[double-click on a rack]{.ix t="double-click!on a rack in the plan view"}** in the plan goes to the front view fitted to
  that rack, its devices in their slots; a double-click on anything else
  opens or closes it, as ever.
- Only tile rooms change: any other room, in the same file or not, is drawn
  from the front either way. []{.ix t="plan view!when it is offered"}**A layout with no `layout=tiles` room has no
  Plan view button at all**, nor has the empty viewer: it shows as soon as a
  layout with a tile room loads, or one is written in Edit layout, and goes
  again when the last one does. Nor is it shown while the
  [**tiles** switch](#without-the-tiles-the-tiles-switch) is off, when there
  is no tile room to draw from above. Set to **every room**, every room is a
  tile room, and the button is there for any layout with a room. There, **P** and `?view=plan` do
  nothing, and the front view is drawn. A `?view=` that is neither `plan`
  nor `front` is [reported]{.ix t="warnings!`?view=`"}, and the front view is drawn.
- **Coloured by a group** ([colour by](#colour-by-each-device-by-its-group)),
  a rack is drawn in the colour of the group most of its devices are in:
  by `role=`, a rack of servers with a switch at the top is a server's
  colour. The key and the inspector say which.
- **To print it, or open it in a CAD program**, use **Export plan** beside
  the button: the same rooms as a drawing to scale, in DXF, or as a PDF or
  SVG sheets ([on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)).

## Without the tiles: the tiles switch {ix="tiles switch; View menu!tiles"}

A tile room is drawn true to its floor, with a gap for every empty tile and
every empty row, so a sparse hall comes out large, its racks far apart. The
**tiles** switch in the top bar's **View** menu chooses which rooms are drawn
on their tiles. It has three settings:

- []{.ix t="tiles switch!as the file says"}**as the file says**, the default: the rooms the file says `layout=tiles`
  of, on their own line or a line above them, and no others.
- **every room**: every room in the file, as if every one said
  `layout=tiles` ([below](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).
- []{.ix t="tiles switch!off"}**off**: none. Every `layout=tiles` room in the file — in every building,
  whether its own line says `layout=tiles` or a line above it does — is drawn
  in rows, exactly as the same file would be with `layout=tiles` taken out:
  rows stacked, and racks side by side in the order the file lists them.
  Set back to **as the file says**, the tiles come back as they were.

![`examples/tiles.dc` with the tiles switched off: the same racks drawn in rows, side by side in the order the file lists them.](figures/tiles-off)

With tiling off:

- **Only the drawing changes.** The file, Edit layout, the Structure tree,
  the warnings and the inspector stay as they are: a tile room is still a
  tile room, with its tiles in the inspector. The filter, overlays and
  cables work as ever, the cables joining the racks where they are now
  drawn. Rooms that are not tile rooms are drawn the same either way.
- []{.ix t="tiles switch!what goes while off"}**What only tiles draw goes while it is off:** the gaps for empty tiles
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
  `?tiles=off`{.ix t="`?tiles=`"} in the address opens with tiling off, as
  `?layout=examples/tiles.dc&tiles=off`, and `?tiles=all` with every room
  tiled. `?tiles=off` wins over `?view=plan`, which is then reported, and a
  `?tiles=` that is not `on`, `off` or `all` is reported and the layout is
  drawn as the file says.

## Every room on its tiles, and the racks with none packed in {ix="tiles switch!every room; pack"}

A file can give its racks `grid=` values without saying `layout=tiles`: one
written for an older viewer, say, or one whose tiles are not checked yet.
The **tiles** switch set to **[every room]{.ix t="every room (tiles switch)"}** draws it on its tiles anyway,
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
- []{.ix t="Inspector!why a room is tiled"}**The inspector says why a room is tiled**: the room's **floor** line reads
  `tiles · every room, from the View menu: its file does not tile it`.
- **The View menu's dot lights** while it is set to anything but
  **as the file says**.
- **Export plan draws what the screen does:** every room, from above, and
  never a rack that only **pack** put on a tile (below), since the file
  gives it none. `dcplan`, which reads only the file, is unchanged.

**[pack]{.ix t="pack; View menu!pack"}**, under **tiles** in the **View** menu, stands the racks that have
no tile — no `grid=`, or one they cannot stand at — on free tiles inside
their room, in place of beside the grid. It is off until ticked, and there
only while a room is drawn on its tiles. Ticked:

- []{.ix t="pack!where a rack goes"}**A rack goes where its row says.** A rack listed in a row whose other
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
- []{.ix t="pack!dashed edge"}**Each packed rack has a dashed edge**, and the inspector says where it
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
  stays on the screen. `?pack=on`{.ix t="`?pack=`"} in the address opens with it ticked, as
  `?layout=examples/small.dc&tiles=all&pack=on`; a `?pack=` that is not
  `on` or `off` is reported. It is not kept for next time.
