# Syntax at a glance

Every row of the editor's **Syntax** panel, in the panel's own groups and
order, written exactly as the panel writes it. A click on a row in the panel
inserts it at the cursor: a whole line on a line of its own, a piece of one
(a range, a key, a selector) where the cursor is. Each row here says what it
does in a phrase and where the guide explains it. The next chapter gives
every key in full, A to Z, and the one after it the `#~` lines.

Four rows hold a `|`, which a table cannot show as written; each of those
is set apart under its group's table, in a block of its own.

## Elements {#syntax-elements}

Every line is a kind, an id, then settings and tags:
`<kind> <id> [key=value …] [+tag …]`. Indentation nests one line under
another, and any word is a container kind.

| Written | What it does | See |
|---|---|---|
| `dc DC1 name="My Datacenter"` | the root of the site, with a name to show | [Kinds](#kinds) |
| `room R1 name="Room 1" cols=2` | a room, its children laid out two to a line | [Attributes and tags](#attributes-and-tags) |
| `row A..D` | four rows, A to D: a range of letters | [Ranges](#ranges) |
| `rack R[01..12] u=42` | twelve racks, R01 to R12, padding kept; `u=` is each rack's slots | [Ranges](#ranges) |
| `rack R[1..4,7..10] u=42` | racks 1 to 4 and 7 to 10: segments skip a gap in the numbers | [Ranges](#ranges) |
| `node tor at=42 role=tor +switch` | a device pinned to U42, tagged as a switch | [Attributes and tags](#attributes-and-tags) |
| `node u[01..20] role=server +x86` | twenty devices, filling the lowest free slots | [Attributes and tags](#attributes-and-tags) |
| `node [7..15x2] id=u{id} at={id} role=server` | every other slot from U7 to U15, each pinned at its number and named u7, u9 … | [Ranges](#ranges) |
| `node u[01..40] name={room}{rack}{id}` | flat hostnames, such as `wr12r06u15` | [Placeholders](#placeholders) |
| `dcm [1..2] name=dcm-{dcm}` | any word is a kind, with a placeholder of its own: `dcm-1`, `dcm-2` | [Placeholders](#placeholders) |

## Layout {#syntax-layout}

How a container is shaped. None of these is inherited but `spread=`.

| Written | What it does | See |
|---|---|---|
| `cols=1` | one column: the children stacked | [Attributes and tags](#attributes-and-tags) |
| `room 1 cell=6` | at cell 6 of its parent's grid, counted from 1 at the top left; the others fill the free cells in order | [Numbered cells](#an-element-at-a-numbered-cell-cell) |
| `dir=x` | the children in one line, left to right | [Attributes and tags](#attributes-and-tags) |
| `align=center` | each line of children centred (or `right`) | [Attributes and tags](#attributes-and-tags) |
| `gap=0` | no space between the children | [Attributes and tags](#attributes-and-tags) |
| `node pdu u=4` | 4 U tall: `u=` is a height in U, in a rack or out of one | [Attributes and tags](#attributes-and-tags) |
| `node PANEL w=96 u=8` | 96 U wide and 8 U tall, on the scale racks are drawn to | [Attributes and tags](#attributes-and-tags) |
| `node BUSWAY w=200 cables=bus +switch` | a busway along a row: each rack's cable drops straight onto it | [How cables are drawn](#how-cables-are-drawn) |
| `cage C u=60` | a container at least 60 U tall | [Attributes and tags](#attributes-and-tags) |
| `row [1..4] cols=1 align=center` | a row stacked in one column, each line centred: a network layer over its racks | [Attributes and tags](#attributes-and-tags) |
| `room DH1 spread=yes` | each row as wide as the room, its racks spaced evenly from end to end; inherited | [`spread=`](#as-wide-as-the-parent-spread) |
| `spread=no` | not this element or anything beneath it, until a `spread=yes` lower down | [`spread=`](#as-wide-as-the-parent-spread) |

## Floor tiles {#syntax-floor-tiles}

A room with `layout=tiles` stands each rack, and each device outside a
rack, at its floor tile; empty tiles and empty rows of tiles are gaps.
Racks may share a tile where they fit, but never overlap: the first listed
keeps its place. None of these is inherited but `facing=`, `flush=` and
`anchor=`; a row's `footprint=` is its racks', `shift=` adds up from the
room down, and `layout=tiles`, `tile_start=` and `tile=` on a line above
the rooms reach every room beneath it.

| Written | What it does | See |
|---|---|---|
| `room HC42 layout=tiles` | racks at their floor tiles: the room as big as its outermost racks | [Floor tiles](#racks-at-their-floor-tiles-layouttiles) |
| `dc B42 layout=tiles tile_start=bottom-right tile=600mm` | every room in the site a tile room, A1 at the bottom right, 600 mm tiles; a room's own wins | [Above the rooms](#once-for-the-whole-site-layouttiles-above-the-rooms) |
| `room OFFICE layout=rows` | this room drawn as its file lists it, though a line above says `layout=tiles` | [Above the rooms](#once-for-the-whole-site-layouttiles-above-the-rooms) |
| `rack AI_HC_42_R154_73 u=48 grid=R154` | on tile R154: row R down the side, tile 154 along the top | [Floor tiles](#racks-at-their-floor-tiles-layouttiles) |
| `front_grid=R154` | another name for `grid=`, read exactly as it is | [Floor tiles](#racks-at-their-floor-tiles-layouttiles) |
| `room HC42 layout=tiles tile_start=bottom-right` | tile A1 in the bottom right corner | [Floor tiles](#racks-at-their-floor-tiles-layouttiles) |
| `tile_start=top-right` | or `top-left` (the default), `bottom-left`, `bottom-right` | [Floor tiles](#racks-at-their-floor-tiles-layouttiles) |
| `grid=AA7` | the rows after Z: AA, BB … ZZ, then AAA | [Floor tiles](#racks-at-their-floor-tiles-layouttiles) |
| `room HC42 layout=tiles tile=600mm` | tiles 600 mm across: the plan view to scale, with a scale bar | [`tile=`](#how-big-tile-and-footprint) |
| `tile=24in` | or in mm, cm, m or ft | [`tile=`](#how-big-tile-and-footprint) |
| `rack AI_HC_42_Q157_68 u=48 grid=Q157 footprint=1x2` | one tile wide and two deep: it covers Q157 and R157 | [`footprint=`](#how-big-tile-and-footprint) |
| `footprint=800x1200mm` | a real size, rounded up to whole tiles and drawn as big as it is | [`footprint=`](#how-big-tile-and-footprint) |
| `footprint=2.25x1` | part of a tile: three tiles covered, drawn 2.25 wide | [`footprint=`](#how-big-tile-and-footprint) |
| `row R facing=south footprint=600x1070mm` | every rack in row R 600 x 1070 mm, standing at its front-left tile and running back from it | [`footprint=`](#how-big-tile-and-footprint) |
| `row R facing=south` | every rack in row R with its front to the south, the bottom edge from above | [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles) |
| `facing=north` | or `south`, `east`, `west`; `up`, `down`, `right` and `left` are the same four | [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles) |
| `row R facing=south footprint=2x2 anchor=back-right` | each `grid=` names the rack's back-right tile: `grid=Q155` covers Q154 to R155 | [`anchor=`](#which-corner-its-tile-is-anchor) |
| `anchor=front-right` | or `front-left` (the default), `back-left`, `back-right` | [`anchor=`](#which-corner-its-tile-is-anchor) |
| `row R facing=south footprint=800x1000mm flush=right` | each rack against the right edge of its tiles, seen from its face | [`flush=`](#where-in-its-tiles-a-rack-stands-flush) |
| `flush=front-right` | its front on the near edge and its right side on the right; each half inherits on its own | [`flush=`](#where-in-its-tiles-a-rack-stands-flush) |
| `row R facing=south footprint=800x1070mm flush=left` | on 600 mm tiles, racks close up end to end, each against the one before it | [Sharing a tile](#racks-that-share-a-tile-and-flushmagnetic) |
| `flush=magnetic` | its sides towards the racks beside it: against one, centred between two, centred in its tiles with none | [Sharing a tile](#racks-that-share-a-tile-and-flushmagnetic) |
| `row T facing=north` | facing row R across an empty row of tiles: a cold aisle | [`facing=`](#which-way-racks-face-facing-and-hot-and-cold-aisles) |
| `row R facing=south hot=back` | the default, written out: the floor behind every rack in row R is hot, to the next rack, device, column or wall | [`hot=`](#which-way-racks-face-facing-and-hot-and-cold-aisles) |
| `hot=front` | or `back` (the default), `none`: the side its hot air leaves by, seen from its face | [`hot=`](#which-way-racks-face-facing-and-hot-and-cold-aisles) |
| `row S facing=north shift=west` | every rack in row S drawn one tile west of the tile its line gives | [`shift=`](#moving-what-is-on-the-floor-shift) |
| `shift=north:2,west` | two tiles north and one west; a rack's own adds to its row's and its room's | [`shift=`](#moving-what-is-on-the-floor-shift) |
| `room HC42 layout=tiles extent=A1..Z40` | rows A to Z and tiles 1 to 40, walls round them, whatever stands there | [The floor](#the-floor-itself-extent-outline-columns-doors-and-nogo) |
| `outline=A1..Z20,A21..M40` | a floor that is not a rectangle, as the rectangles it is made of | [The floor](#the-floor-itself-extent-outline-columns-doors-and-nogo) |
| `columns=C5,C12,M5..M6` | the building's columns; a rack on one is reported | [The floor](#the-floor-itself-extent-outline-columns-doors-and-nogo) |
| `doors=A20` | a door: an opening in the wall from above | [The floor](#the-floor-itself-extent-outline-columns-doors-and-nogo) |
| `nogo=K10..L12` | tiles kept clear, hatched from above; a rack on one is reported | [The floor](#the-floor-itself-extent-outline-columns-doors-and-nogo) |
| `tray PT1 name="Data tray" perimeter=1 width=300mm` | a cable tray round the walls, over the line of tiles against them | [Cable trays](#cable-trays-round-the-walls-perimeter) |
| `tray PT2 name="Power tray" perimeter=2 width=450mm level=underfloor` | one line of tiles further in, under the floor: drawn solid | [Cable trays](#cable-trays-round-the-walls-perimeter) |
| `level=overhead` | or `underfloor`; `perimeter=3` is the third line of tiles in from the walls | [Cable trays](#cable-trays-round-the-walls-perimeter) |
| `node CRAH1 role=crah grid=A5 footprint=2x1` | equipment that is not a rack, standing on its tile | [Equipment on the floor](#equipment-on-the-floor-a-device-at-its-tile) |
| `ups UPS1 u=40 grid=C1` | so does a line of any kind with nothing under it | [Equipment on the floor](#equipment-on-the-floor-a-device-at-its-tile) |

## Labels {#syntax-labels}

Words of your own on the drawing. `label=` is an element's own, drawn after
its name; a `#~label` line stands on the floor of a `layout=tiles` room,
over the tiles it names. Older readers skip `#~label` lines as comments.

| Written | What it does | See |
|---|---|---|
| `rack R03 u=42 label="Customer X"` | after its name, from the front, from above and in Export plan; searched, and in the inspector | [Labels](#labels-words-of-your-own-on-the-drawing) |
| `label="Do not power off"` | on any element, or on its `#~detail` line; never passed down | [Labels](#labels-words-of-your-own-on-the-drawing) |
| `#~label C1..C40 "Cold aisle 3"` | indented under the tile room: over tiles C1 to C40, taking none | [Labels](#labels-words-of-your-own-on-the-drawing) |
| `#~label F12 Spare` | one tile; the words after it are the text, quoted or not | [Labels](#labels-words-of-your-own-on-the-drawing) |

## Title block {#syntax-title-block}

What the title block of a floor plan drawing says (Export plan, `dcplan`).
They are attributes like any other: on the `dc` line for the whole site, or
on a line above a tile room, or on the room's own line, the nearest one
winning.

| Written | What it does | See |
|---|---|---|
| `dc B42 name="Building 42" company="Acme Data Ltd" project="Hall C fit-out"` | the company and the project, on every sheet | [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) |
| `drawn_by="M. Gallagher" checked_by="J. Doe" approved_by="A. Lee"` | who drew it, checked it and approved it | [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) |
| `room HC42 layout=tiles drawing_no=FP-042 drawing_rev=C` | this room's drawing number and revision | [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) |
| `drawing_title="HALL C, GROUND FLOOR"` | the drawing's title: FLOOR PLAN unless it says | [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) |
| `drawing_date=2026-12-01` | the date it gives, in place of the day it is exported | [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg) |

## Ranges {#syntax-ranges}

A range expands in the id position, and the lines under it are made once
for each id it makes.

| Written | What it does | See |
|---|---|---|
| `[01..20]` | 01 to 20: the padding is kept | [Ranges](#ranges) |
| `[1..40x2]` | a step: 1, 3 … 39 | [Ranges](#ranges) |
| `A..H` | letters, bare or in brackets | [Ranges](#ranges) |
| `[1..4,7..10]` | segments, with commas between them | [Ranges](#ranges) |

```text
[web|db|cache]
r[1..2]-[a|b]
```

The first is a list of alternatives: three ids, `web`, `db` and `cache`. The
second is two bracketed parts in one id, which multiply: `r1-a`, `r1-b`,
`r2-a` and `r2-b`. See [Ranges](#ranges).

## Placeholders {#syntax-placeholders}

Placeholders go in the values of attributes, and are filled in for each
element a line makes.

| Written | What it does | See |
|---|---|---|
| `{id}` | this element's id | [Placeholders](#placeholders) |
| `{i}` | its place in the line's range, from 1 | [Placeholders](#placeholders) |
| `{parent}` | the id of the element it is in | [Placeholders](#placeholders) |
| `{room} {row} {rack}` | the nearest of that kind: one it is in, or this line's own | [Placeholders](#placeholders) |
| `{seq}` | counts on across every copy of the line, and the lines beside it: racks 1–5, 6–10 … | [`{seq}`](#numbering-through-the-floor-seq) |
| `{seq:2}` | the number padded with zeros to two digits, as R01; any width will do | [`{seq}`](#numbering-through-the-floor-seq) |

## Numbering {#syntax-numbering}

`{seq}` counts on through every copy of a line, and through the lines of
one kind beside it.

| Written | What it does | See |
|---|---|---|
| `rack [1..20] id=R{seq:2} u=42` | under `row [1..4]`: R01 to R20, then R21 to R40 … | [`{seq}`](#numbering-through-the-floor-seq) |
| `seq=room` | the count starts again in every room (or any kind it is in) | [`{seq}`](#numbering-through-the-floor-seq) |
| `seq=net` | a count of its own, by name, shared by every line that names it | [`{seq}`](#numbering-through-the-floor-seq) |

## Conditions {#syntax-conditions}

`if=` makes a line's elements only where it holds; an element not made
gives its `{seq}` number back.

| Written | What it does | See |
|---|---|---|
| `if={row}=1` | only in the first row | [`if=`](#lines-that-apply-only-in-some-places-if) |
| `if={row}!=1` | everywhere but the first row | [`if=`](#lines-that-apply-only-in-some-places-if) |
| `if={room}=1,{row}=1` | commas: every condition must hold | [`if=`](#lines-that-apply-only-in-some-places-if) |
| `rack 12 id=R{seq:2} seq=room u=42 if={row}=1` | rack 12, made in row 1 only | [`if=`](#lines-that-apply-only-in-some-places-if) |

```text
if={row}=1|3
```

Rows 1 and 3: a bar lists values, any one of which will do. See
[`if=`](#lines-that-apply-only-in-some-places-if).

## Attributes and tags {#syntax-attributes-and-tags}

`key=value` is inherited by everything beneath (the layout keys, such as
`u=`, `at=` and `name=`, are not); `+tag` adds tags, which what is beneath
carries too.

| Written | What it does | See |
|---|---|---|
| `model=r760 region=us-east` | values of your own, inherited (`model=` names a `model` line where there is one) | [Attributes and tags](#attributes-and-tags) |
| `color=#ff9f43` | an element's own fill colour | [Colour by](#colour-by-each-device-by-its-group) |
| `+prod,gpu` | two tags at once | [Attributes and tags](#attributes-and-tags) |

## Networks {#syntax-networks}

Declare a fabric with `net`, then wire it by rule with `link`: cables are
never listed one by one.

| Written | What it does | See |
|---|---|---|
| `net data label="Data / east-west" color=#4fa3ff` | a fabric, with its name in the Networks panel and its colour | [Networks](#networks) |
| `net mgmt style=dashed width=2` | drawn dashed, twice as thick | [Networks](#networks) |
| `net nica show=yes` | ticked when the file opens, however many cables it has | [Networks](#networks) |
| `link data role=server role=tor scope=rack` | a star in each rack: every server to its ToR | [Networks](#networks) |
| `link storage +storage,role=server scope=row mode=mesh` | a mesh within each row | [Networks](#networks) |
| `link uplink role=tor role=spine` | every ToR to every spine | [Networks](#networks) |
| `link data role=server role=tor scope=rack splice=4` | four servers to each cable to the ToR | [Splices](#splices) |
| `link data role=tor role=spine cap=1000` | stops after 1000 cables | [Networks](#networks) |
| `mode=star mode=mesh mode=chain mode=ring mode=pair` | the five modes | [Networks](#networks) |

## Capacity and traffic {#syntax-capacity-and-traffic}

What each cable carries, in Gb/s, what each device can move, and how a flow
loaded onto the cables is shared out.

| Written | What it does | See |
|---|---|---|
| `net fabric gbps=100` | every cable of the net carries 100 Gb/s | [Capacity](#capacity-what-a-cable-carries) |
| `link nica role=server role=tor scope=rack gbps=25` | this rule's cables, over the net's figure | [Capacity](#capacity-what-a-cable-carries) |
| `net mgmt gbps=1 traffic=no` | drawn, but carrying none of the routed traffic | [Cable load](#cable-load-where-a-flow-metric-lands) |
| `net nica gbps=100 bond=nic` | bonded with every net of `bond=nic`, as LACP: each connection keeps to one NIC | [Cable load](#cable-load-where-a-flow-metric-lands) |
| `net nica gbps=100 bond=nic balance=even` | a bond that shares every flow evenly over its NICs | [Cable load](#cable-load-where-a-flow-metric-lands) |
| `link fabric role=tor role=spine weight=2` | twice the share of a flow where routes fork | [Cable load](#cable-load-where-a-flow-metric-lands) |
| `link plane1 role=spine role=superspine count=6 gbps=400` | a bundle: six 400G members between each pair | [Cable load](#cable-load-where-a-flow-metric-lands) |
| `+switch` | only elements tagged `switch` forward traffic | [Cable load](#cable-load-where-a-flow-metric-lands) |
| `node spine role=spine +switch gbps=12800` | a switch that forwards 12.8 Tb/s in all, whatever its ports add up to | [How full a switch is](#how-full-a-switch-is) |
| `node spine role=spine +switch pps=8000000000` | and 8 billion packets a second | [How full a switch is](#how-full-a-switch-is) |
| `node s[1..16] role=server pps=20000000` | a server that sends, and takes in, 20 million packets a second each way | [How full a switch is](#how-full-a-switch-is) |
| `node leaf +switch buffer=132MB` | a shared packet buffer, which bursts queue in before they drop | [Contention](#contention-a-full-cable-shares-itself-out) |
| `node leaf +switch latency=900ns` | its own latency per packet | [Between picks](#between-picks-only-their-flows-and-a-test-flow) |
| `node s[1..16] role=server gbps=200` | NICs that move 200 Gb/s each way, whatever its cables add up to | [How full a switch is](#how-full-a-switch-is) |
| `node s[1..16] role=server stream=40` | one connection carries at most 40 Gb/s | [Device models](#device-models-a-datasheet-written-once) |
| `node s[1..16] role=server cpugbps=310` | its CPU sends and receives 310 Gb/s together | [Device models](#device-models-a-datasheet-written-once) |
| `node s[1..16] role=server cpugbps=310 rxcost=1.3` | receiving costs it 1.3 times what sending does | [Device models](#device-models-a-datasheet-written-once) |
| `node s[1..16] role=server stream=8.5 cores=16` | sixteen cores at 8.5 Gb/s a connection: 136 Gb/s sent and received together | [Device models](#device-models-a-datasheet-written-once) |
| `node s7 role=server busy=20%` | a fifth of its CPU taken by other work | [Device models](#device-models-a-datasheet-written-once) |
| `node s7 role=server addr=10.1.7.15` | the address the load tools reach it at | [Run it for real](#run-it-for-real-the-files-and-the-commands) |
| `node leaf +switch ports=32x400,2x10` | its ports, which its cables are checked against, breakout included | [Device models](#device-models-a-datasheet-written-once) |
| `node leaf +switch breakout=200:64,100:128,50:144` | the datasheet's most ports of each speed | [Device models](#device-models-a-datasheet-written-once) |
| `gbps=1 gbps=10 gbps=25 gbps=40 gbps=100 gbps=200 gbps=400 gbps=800` | the common port speeds | [Capacity](#capacity-what-a-cable-carries) |

## Device models {#syntax-device-models}

A datasheet written once: every element whose `model=` names it takes its
settings and tags, where it does not set its own. A name with `*` or `?` in
it is a pattern, the model of every `model=` it matches.

| Written | What it does | See |
|---|---|---|
| `model 7050DX4-32S u=1 +switch gbps=12800 pps=5300000000 buffer=132MB latency=900ns ports=32x400,2x10,1x1 breakout=400:32,200:64,100:128,50:144,40:64,25:128,10:130` | an Arista 7050DX4-32S, from its datasheet | [Device models](#device-models-a-datasheet-written-once) |
| `model 7060DX5-64S u=2 +switch gbps=25600 pps=10600000000 buffer=114MB latency=825ns ports=64x400,2x10,1x1 breakout=400:64,200:128,100:256,50:256,25:256,10:258` | an Arista 7060DX5-64S, from its datasheet | [Device models](#device-models-a-datasheet-written-once) |
| `model P2100G ports=2x100 gbps=200 pps=106000000` | a Broadcom BCM57508 card, 2 x 100G: its line rate and its packet rate | [Device models](#device-models-a-datasheet-written-once) |
| `node leaf[1..8] model=7050DX4-32S` | eight of them, each with all the model says | [Device models](#device-models-a-datasheet-written-once) |
| `node s[1..16] role=server model=P2100G` | servers with one such card each | [Device models](#device-models-a-datasheet-written-once) |
| `node leaf9 model=7050DX4-32S buffer=64MB` | its own setting wins over the model's | [Device models](#device-models-a-datasheet-written-once) |
| `model A_HC_* footprint=600x1200mm` | a pattern: the model of every `model=` it matches; `*` any run of characters, `?` one | [Device models](#device-models-a-datasheet-written-once) |
| `model A_HC_8? footprint=800x1200mm` | the nearest name wins: an exact name, then the pattern with more of the name written | [Device models](#device-models-a-datasheet-written-once) |

## Rules: apply {#syntax-rules-apply}

Settings for every element a selector picks, the selector written as a link
rule's is. Each element takes them where its own line does not say, over
its model's and its row's; where two rules say one setting, the later wins.

| Written | What it does | See |
|---|---|---|
| `apply kind=rack,id=A_HC_* footprint=600x1200mm` | every rack whose id starts `A_HC_` is 600 x 1200 mm | [`apply`](#settings-by-selector-apply) |
| `apply kind=rack,id=AI_HC_42_R[154..160]_* facing=south` | a range picks too: the racks R154 to R160 | [`apply`](#settings-by-selector-apply) |
| `apply kind=rack,id=*_NET_*,!+legacy model=NET800` | a rule may give a `model=`, and that model applies; `!` leaves some out | [`apply`](#settings-by-selector-apply) |
| `apply kind=node,role=server +gpu` | tags add up, rule after rule | [`apply`](#settings-by-selector-apply) |

## Details {#syntax-details}

What is unique to one element or one cable, kept apart from the lines that
make the floor plan so they can stay ranges, and applied as the file is
read, as if written on the element's line. Older readers skip these lines
as comments.

| Written | What it does | See |
|---|---|---|
| `#~detail hall/a/r01/u05 serial=SN123 mac=b8:ce:f6:20:82:3c +asset9117` | one element, by its path: any attribute or tag but those that place it | [The details part](#the-details-part) |
| `#~cable data hall/a/r01/u05 hall/a/r01/leaf1 ports="eth0 <-> Ethernet5"` | one cable, by its net and its two ends: its ports, shown when it is hovered | [The details part](#the-details-part) |
| `#~cable data hall/a/r01/leaf1 hall/net/n1/spine1 note="patched 2026-11"` | a `count=2` pair takes two such lines, the first for the first cable | [The details part](#the-details-part) |

## Selectors {#syntax-selectors}

What link rules, `apply` rules and the filter bar pick elements by.

| Written | What it does | See |
|---|---|---|
| `+tag` | a tag, its own or inherited | [Networks](#networks) |
| `^tag` | a tag on the element itself | [Networks](#networks) |
| `kind=rack` | by kind | [Networks](#networks) |
| `model=r76*` | by attribute; `*` is any run of characters | [Networks](#networks) |
| `model=r762?` | `?` is exactly one character | [Networks](#networks) |
| `+stor*` | globs work on tags too | [Networks](#networks) |
| `!+decom` | not | [Networks](#networks) |
| `+gpu,role=server` | a comma is and | [Networks](#networks) |
| `id=u[01..12]` | a range: exactly the ids it makes, u01 to u12 | [Networks](#networks) |
| `path=hall/a/r[01..04]/u[01..20]` | ranges in a path; commas and bars inside them belong to the range | [Networks](#networks) |

```text
a|b
```

A bar is or: what matches either side. See [Networks](#networks).

## Filter bar and generator hosts {#syntax-filter-bar}

The filter bar, and the load generator's **hosts** box, take more:
sections, and and, or and not.

| Written | What it does | See |
|---|---|---|
| `in:A01` | inside A01, by id, name or path (`in:H1/A01`) | [The filter](#the-viewer) |
| `in:A[01..04]` | ranges, the way a layout writes them | [The filter](#the-viewer) |
| `ht11r[01,05,07]u[7..11]` | names by range or list, in a bare word too: `u[7..11]` finds u07 to u11 | [The filter](#the-viewer) |
| `role=server (in:A01 or in:B[03..05])` | `and`, `or`, `not`, and parentheses | [The filter](#the-viewer) |
| `role=server not +gpu` | `not` binds tightest, then `and` (or a space), then `or` | [The filter](#the-viewer) |

## A small layout, whole {#syntax-a-small-layout}

The commonest of it in one file: a site, a hall on its floor tiles, two
rows of racks facing each other across a cold aisle and a network rack,
servers named from where they stand, two device models, two nets wired by
rule, and one element's details.

```dc
dc DC1 name="Small site" +prod region=eu-west

  room H1 name="Hall 1" layout=tiles tile=600mm extent=A1..F8
    #~label B1..B4 "Cold aisle"
    row A facing=south
      rack R[01..04] u=42 grid=A{i}
        node tor at=42 role=tor model=leaf48
        node s[01..16] role=server name={rack}{id}
    row C facing=north
      rack R[05..08] u=42 grid=C{i}
        node tor at=42 role=tor model=leaf48
        node s[01..16] role=server name={rack}{id}
    row E
      rack NET u=42 grid=E1
        node spine[1..2] role=spine model=spine32

model leaf48 u=1 +switch ports=48x25,8x100
model spine32 u=1 +switch ports=32x400

net data label="Data" color=#4fa3ff gbps=25
net uplink label="Uplinks" gbps=100
link data role=server role=tor scope=rack
link uplink role=tor role=spine

#~detail DC1/H1/A/R01/tor serial=SN0001
```

It makes 152 elements and 144 cables: sixteen servers in each of eight racks
to their ToR at 25 Gb/s, and every ToR to both spines at 100 Gb/s. Racks
R01 to R04 stand on tiles A1 to A4 and R05 to R08 on C1 to C4, the servers
are named `R01s01` to `R08s16`, and the ToRs and spines take their height,
their `+switch` tag and their ports from their models.
