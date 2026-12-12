# Racks on the floor {ix="racks!on the floor"}

## How big: `tile=` and `footprint=` {ix="`tile=`; `footprint=`; floor tiles!size of"}

Every rack covers one tile unless it says otherwise, and the tiles have no
size of their own: a 600 x 1200 mm rack, which really stands on two tiles,
and an 800 mm network rack both come out as one 600 mm square. Two values
put the real sizes in:

```dc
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
  is then drawn to scale, with a **[scale bar]{.ix}** under it: a round length in
  metres (in feet, for a tile written in inches or feet), about half as long
  as the grid is wide, cut into segments, with the tile's size written
  beside it. A room without `tile=` has no scale bar, and a real size in it
  is counted against a 600 mm tile, the standard [raised-floor tile]{.ix t="floor tiles!600 mm"}.
- []{.ix t="`footprint=`!wide and then deep"}**`footprint=` on a rack is how much floor it covers, wide and then
  deep, seen from its face**: its width across its front, then its depth
  from its front to its back. For a rack facing north or south the width
  runs along the tile numbers and the depth along the row letters; for one
  facing east or west the other way round, so `footprint=1x2` is one tile
  wide and two deep whichever way a rack faces. A rack that does not say
  which way it faces, and a [device on the
  floor](#equipment-on-the-floor-a-device-at-its-tile), read it along the
  numbers and then along the letters. In tiles, `footprint=1x2` is one tile
  wide and two deep, and **[a count of tiles may be part of a tile]{.ix t="`footprint=`!part of a tile"}**:
  `footprint=2.25x1` covers three tiles and is drawn 2.25 tiles wide. In
  real units, `footprint=600x1200mm`, `60x120cm`, `0.6x1.2m`, `24x48in` or
  `2x4ft` (a unit written on one side only counts for both) is rounded up
  to whole tiles. Both let off the last 5% of a tile: a 24-inch rack
  (609.6 mm) stands on one 600 mm tile, an 800 mm rack covers two, and
  `footprint=2.04x1` covers two. `x`, `×` and `*` all read. In the example
  W160 faces east: 2.25 tiles wide along the letters, so it covers U160 to
  W160, one tile deep, and is drawn from its left side on the bottom edge of
  W160 to a quarter of the way into U160.
- []{.ix t="`footprint=`!on a row or a room"}**On a row, a room or any line above a rack, `footprint=` is every rack's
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
- []{.ix t="front-left tile"}**Which tile a rack names depends on whether it says which way it faces.**
  - **With [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles)**
    (its own or its row's), the tile is its **front-left tile, seen looking
    at its face** — the tile [NetBox gives]{.ix t="NetBox!front-left tile"} — and the footprint runs back from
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
- []{.ix t="plan view!rack size in"}**From above, a rack is drawn as big as it is.** A footprint in tiles
  covers its tiles exactly, as that many racks' squares side by side would.
  One in real units is drawn at its real size on the tiles it covers: the
  800 mm rack is a third wider than its 600 mm neighbours, and the rest of
  the second tile it covers is floor. []{.ix t="`flush=`!default"}**A rack that faces is flush at its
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
- []{.ix t="warnings!racks overlapping"}**What may not happen is two racks overlapping.** A footprint in whole
  tiles fills them, so nothing else fits there; one in real units, or part
  of a tile, leaves floor another rack may stand on (see
  [Racks that share a tile](#racks-that-share-a-tile-and-flushmagnetic)). A
  rack that fits nowhere in its tiles beside what was listed before it is
  reported once, naming it, its tiles and what stands there, and is drawn
  beside the grid; the first listed keeps its place.
- []{.ix t="front view!rack width in"}**From the front a rack is as wide as it really stands along its line**.
  It stands in the line of its own tile (its front-left tile,
  where it faces), at its real place along it: a rack one tile across is
  drawn one rack wide, a rack 800 mm across on 600 mm tiles a
  third wider, one two tiles across two tiles wide, and two 300 mm racks
  sharing a tile each half as wide, side by side. Its devices are laid out
  to that width. Along the line means across the page: for a rack facing
  north or south that is its width, and for one facing east or west its
  depth. The grid from the front reaches every tile a footprint covers
  along its line, and no further down the page than the racks' own tiles.
  Two racks that share a tile one behind the other, front and back, stand
  at the same place along the line, so from the front one is drawn over the
  other; from above and on paper they stand apart.
- A rack with no `footprint=`, its own or from above, covers one tile. Each
  problem is [one warning on its line]{.ix t="warnings!`tile=`; warnings!`footprint=`"}, and the value is ignored (the room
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
  room's line). Anywhere else `tile=` is a note —
  `tile=R154` on a rack included — and `footprint=` outside a tile room is
  a note too.
- Neither is inherited as an attribute is (a row's `footprint=` is not
  among its racks' own), a `#~detail` line may not set either, `dccompact`
  keeps both on their lines, and a
  [`model`](#device-models-a-datasheet-written-once) line may give a rack
  model its `footprint=`[]{.ix t="`footprint=`!from a model or a rule"}: one whose name is a pattern, `model A_HC_*
  footprint=600x1200mm`, a whole family of them. So may an
  [`apply`](#settings-by-selector-apply) rule, to the racks its selector
  picks by name: `apply kind=rack,id=A_HC_* footprint=600x1200mm`.

## Which way racks face: `facing=`, and hot and cold aisles {ix="`facing=`; aisles!hot and cold"}

Nothing else in a `.dc` file says which side of a rack its front is on, so
nothing could show which aisle the racks breathe in from and which floor
they blow their hot air onto. `facing=` says it, on a rack or once on its
row, and `hot=` says which side the hot air leaves by where it is not the
back:

```dc
  room HC42 name="Hall HC" layout=tiles
    row R facing=south
      rack AI_HC_42_R154_73 u=48 grid=R154
      rack AI_HC_42_R156_74 u=48 grid=R156
    row T facing=north
      rack AI_HC_42_T154_77 u=48 grid=T154
```

- []{.ix t="`facing=`!values of"}**`facing=` is the side of the rack its front is on, seen from above:**
  `north`, `south`, `east` or `west`, or `up`, `down`, `right` and `left`,
  which are the same four. **[North]{.ix t="north"} is the top of the page as the plan is
  drawn**, whatever corner `tile_start=` puts tile A1 in: from the top-left
  corner, a rack facing south faces the rows with later letters; from a
  bottom corner, where row A is at the bottom, it faces the earlier ones.
- []{.ix t="`facing=`!on a row"}**On a row (or the room, or anything above a rack) it is every rack's
  beneath it** that does not say otherwise: it inherits, as an ordinary
  attribute does, and a rack's own `facing=` wins. Case does not matter.
- **It turns what is seen from the rack's face:** its
  [`footprint=`](#how-big-tile-and-footprint) is its width and then its
  depth across and along its face, so an east- or west-facing rack's width
  runs along the row letters; and its front-left tile, and the corner
  [`anchor=`](#which-corner-its-tile-is-anchor) names, are its own corners,
  wherever they fall on the page.
- []{.ix t="front bar"}**From above, each rack's front is a bar along that edge of its square**
  (or of its [footprint](#how-big-tile-and-footprint)), light on the dark
  theme and dark on the light one, over its readings as well as its plain
  fill, so which way a row faces reads at a glance. A rack that does not say
  has no bar.
- []{.ix t="aisles!what counts as one"}**A [cold aisle]{.ix t="cold aisle; aisles!cold"} is a run of whole lines of tiles with no rack on them,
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
- []{.ix t="hot floor; aisles!hot"}**The floor behind a rack is hot.** A rack that faces blows its hot air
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
- **Hot floor that touches is one [hot aisle]{.ix t="hot aisle; aisles!hot"}**, tinted a faint red, edged
  round where it reaches, and named once, in the biggest rectangle in it:
  two rows back to back across an empty row heat it from both sides, and it
  is one aisle; a row with its back to the next row's front heats the floor
  between them; a row with its back to the wall heats the floor up to it.
  Every rack counts, shown or not, and a [packed](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)
  rack heats the floor where packing stood it.
- []{.ix t="cold aisle!hot floor in"}**Where hot floor reaches into a cold aisle, hot wins on the tiles it
  reaches** — through a gap in a row, say: the cold aisle is drawn round
  them, tinted and named on the rest of it, and is no longer marked cold
  only where the hot floor reaches all of it.
- []{.ix t="`hot=`"}**`hot=` says which side a rack's hot air leaves by**, seen from its face:
  `back` (the default), `front`, or `none` for a rack that heats no floor.
  Like `facing=` it is every rack's beneath the line that says it — a row,
  the room, the dc — and a rack's own wins; a
  [`model`](#device-models-a-datasheet-written-once) line may give it, since
  airflow is the kit's; case does not matter. A rack with no `facing=` has
  no hot side: a `hot=` it takes is [reported once]{.ix t="warnings!`hot=`"}, on the line that wrote
  it. On a device standing on the floor, a line inside a rack or a cable
  tray it is reported and ignored: a device on the floor stops hot air and
  heats no floor itself.

  ```dc
    room HC42 name="Hall HC" layout=tiles extent=O149..U159
      row R facing=south
        rack AI_HC_42_R154_73 u=48 grid=R154
        rack AI_HC_42_R156_74 u=48 grid=R156 hot=none
      row T facing=north hot=front
        rack AI_HC_42_T154_77 u=48 grid=T154
  ```

- []{.ix t="aisles!from the front"}**From the front the same aisles are marked**, as from above, in the gaps
  where their tiles are drawn: an empty row of tiles is a band as tall as a
  line of racks between the rows' frames either side, and an empty column a
  band one rack wide, as tall as the lines of racks along it. From the front
  a rack stands in the line of its own tile, as wide as it really is along
  it, so a cold aisle across the page reaches as far along as the racks
  either side reach, and one down the page as far as the lines their own
  tiles are in; hot floor is drawn on the gaps of the tiles it covers at
  least half of. Which floor is hot and which cold is still the floor's,
  footprints and all.
- []{.ix t="Inspector!a rack's front"}**The inspector shows a rack's front and its hot side**: `front  south:
  its bottom edge from above · from row R`, naming the line it takes it from
  when that is not its own, and `hot  back (north): the floor that side of
  it is hot`, with `· hot=front from row R` when a line above it says so.
- **From the front no rack has a front bar**: it is seen from its front.
  A file without `facing=` has no front bars and no aisles marked, from either side.
  Outside a tile room `facing=` is read and shown in the inspector, and
  draws nothing.
- A value that is not one of the eight (for `hot=`, the three) is [reported on its line]{.ix t="warnings!`facing=`"} and ignored,
  as if it were not written: the rack takes its row's instead. A `#~detail`
  line may not set either, since they change the plan; `dccompact` keeps
  them on their lines; a [`model`](#device-models-a-datasheet-written-once)
  line may give them.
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

## Where in its tiles a rack stands: `flush=` {ix="`flush=`"}

A rack smaller than the tiles it covers leaves some of them as floor. A rack
that [faces](#which-way-racks-face-facing-and-hot-and-cold-aisles) stands
with its back on the far edge of its tiles and its left side on their left
edge, so the floor it leaves is in front of it and on its right.
`flush=` stands it against the other side, or the other end, instead:

```dc
  room HC42 name="Hall HC" layout=tiles tile=600mm flush=front
    row R facing=south footprint=800x1000mm flush=right
      rack AI_HC_42_R154_73 u=48 grid=R154
      rack AI_HC_42_R156_74 u=48 grid=R156 flush=left
```

- []{.ix t="`flush=`!values of"}**`flush=` names the side and the end of a rack that stand on the edges of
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
- []{.ix t="`flush=`!on a row"}**On a row, a room, the dc or any line above a rack, it is every rack's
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
  moves along its line as it does from above. A rack with no `flush=`, or with `flush=left`, `back` or
  `back-left`, stands on its back and its left side. [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)
  a rack stands where the plan view draws it.
- []{.ix t="warnings!`flush=`!without a facing"}**It needs `facing=`.** Left and front mean nothing with no face to see
  them from, so a rack that does not say which way it faces stands at the
  corner of its tiles nearest A1, whatever `flush=` says. That is reported
  once, on the line that wrote the `flush=`, naming the first rack that takes
  it there.
- []{.ix t="Inspector!where a rack stands"}**The inspector shows it**, for a rack with a footprint: `flush  its front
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

## Racks that share a tile, and `flush=magnetic` {ix="floor tiles!shared by racks; `flush=`!`magnetic`"}

Racks on a real floor do not always line up with its tiles. Two racks may
stand on one tile where they fit, and a row of racks a little wider than a
tile closes up end to end, whatever the tile lines:

```dc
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
- []{.ix t="racks!order listed in"}**The order racks are listed in decides who yields**, as it decides who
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
- []{.ix t="magnetic racks"}**`flush=magnetic` moves a rack along its sides towards the racks beside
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
- **A tile any rack covers is not empty**, however little of it the rack
  stands on: from above, [on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)
  and in the hot and cold aisles.

## Which corner its tile is: `anchor=` {ix="`anchor=`"}

The tile a facing rack's `grid=` names is its front-left tile, seen looking
at its face — NetBox's tile. An inventory that records another corner of
each rack goes in as written with `anchor=`, which says which corner of the
rack's footprint the tile is:

```dc
  room H layout=tiles tile=600mm
    row R facing=south footprint=2x2 anchor=back-right
      rack a grid=Q155
```

Rack `a` faces south: its back is in row Q, and its right side, seen from
its face, is to the east. So Q155 is its back-right tile, and it covers
Q154 to R155, exactly as `rack a grid=R154` does with no `anchor=`.

- []{.ix t="`anchor=`!values of"}**`anchor=` is `front-left`, `front-right`, `back-left` or
  `back-right`**, seen looking at the rack's face, so `facing=` turns it:
  facing south, the back is up the page and the right is to the east;
  facing north, down the page and to the west; facing east, to the west and
  to the north; facing west, to the east and to the south. `front/left` and
  `front,left` read too, either word first, in any case. `front-left` is
  the default.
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
  `anchor=` says. That is [reported once]{.ix t="warnings!`anchor=`!without a facing"}, on the line that wrote the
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

## Moving what is on the floor: `shift=` {ix="`shift=`; inventories!tiles off by whole tiles"}

An inventory's tiles may be off by a whole tile or more: counted from
another corner of the hall, or from a building grid that starts a tile in.
`shift=` moves everything beneath it by whole tiles, so the inventory's
tiles go in as they are given. (NetBox's front-left tiles need no `shift=`:
a rack that says which way it faces
[stands its footprint there](#how-big-tile-and-footprint) itself.)

```dc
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

- []{.ix t="`shift=`!values of"}**The value is a direction**, for one tile, or a direction, a colon and
  a number of tiles: `shift=north`, `shift=west:2`. Several, with commas
  between, add up: `shift=north,west:2`. The directions are `facing=`'s:
  `north`, `south`, `east` and `west`, or `up`, `down`, `right` and `left`,
  **on the page as the plan is drawn**, so under every `tile_start=` north
  is up the page.
- **It goes on a tile room's line, on any container in it** (a row, or any
  other kind), **or on the line of a rack or a device on the floor**, and
  moves everything beneath it that stands on a tile.
- []{.ix t="`shift=`!adding up"}**Shifts add up**: a rack moves by its own `shift=` and that of every line
  above it, up to its room's. `shift=` is not inherited as other attributes
  are, so a row's does not appear among its racks' own.
- **Everything that uses the tile follows**: which racks share a tile and the tiles a
  footprint covers, the floor's columns, doors and no-go tiles, the plan view,
  the front view, hot and cold aisles, and the drawing
  [Export plan](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) and
  [`dcplan`](#dcplan--the-floor-plan-as-a-drawing) write. A message about a
  tile names the one it was moved to, and the one its line gives.
- []{.ix t="Inspector!a shifted tile"}**The inspector shows both tiles**: `tile  D2 · D3 on its line, moved 1 tile
  west by row S`, so the inventory's stays in view.
- **A rack moved off the floor** (before row A or tile 1, or past the last
  tile) is [reported on its line]{.ix t="warnings!rack moved off the floor"} and drawn beside the grid.
- **A footprint stands at the tile it was moved to**: for a rack that faces,
  that tile is its front left, as it would be unmoved.
- A value it cannot read, and `shift=` on a line inside a rack (the rack
  stands on the floor for what is in it), are reported on their line and
  ignored. Outside a tile room `shift=` is a note, as `footprint=` is.
  A `#~detail` line may not set it, since it changes the plan; `dccompact`
  keeps it on its line; a [`model`](#device-models-a-datasheet-written-once)
  line may give it.
