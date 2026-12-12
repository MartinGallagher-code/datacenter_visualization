# Keys, A to Z

Every key the editor completes is here, in alphabetical order, a section
each. A section says which lines take the key, the values it takes, what it
is when it is not written, what it does, and where the guide tells it at
length. The line kinds come first, since every key goes on one of them.

What holds for every key is said once, here, and not again under each:

- A setting is `key=value`, with no space round the `=`. A value with a
  space in it is quoted: `name="Hall 1"`. Keys are read in any case, so
  `U=42` is `u=42`.
- A value may hold [placeholders](#placeholders) — `{rack}`, `{id}`, `{i}`,
  `{seq}` — filled in for each element the line makes.
- What a line says, every line indented under it sees too, unless it says
  its own: a key is inherited unless its section says it is not.
- An element's settings come from its own line first, then its `#~detail`
  line, then the `apply` rules that pick it, then its model, then the lines
  above it.
- A value that cannot be read is reported on its line, once however many
  elements the line makes, and the section says what is done instead. A
  number that must be whole and is written with a fraction is reported, and
  the fraction dropped.
- A key this chapter does not name is an attribute of your own —
  `serial=`, `region=`, `cpu=` — kept, inherited, shown in the inspector and
  matched by selectors. Four keys the viewer or other tools read without
  the editor completing them have sections of their own, each saying so.

## Line kinds {ix="line kinds"}

A line starts with its kind. The editor completes nine. The first five make
elements; the other four are read once, as the file is, and make none.

- `dc`{.ix} — the root: the site, the top of the tree everything else is
  in. A file with several lines at the top gets a root made round them,
  called `datacenter`, or what a `title` line names it (`title Campus`). Its
  line is where the whole site's settings go: the title block keys, and
  `layout=tiles` for every room.
- `room`{.ix} — a hall. Its rows stack down the page, one under the next,
  unless `cols=` says otherwise. `layout=tiles` on it, or on a line above
  it, stands its racks at their floor tiles, and the floor's own keys —
  `tile=`, `extent=`, `outline=`, `columns=`, `doors=`, `nogo=` — go on its
  line.
- `row`{.ix} — lines its racks up in one line on a shared floor, standing
  on the same level, until `cols=` or `dir=y` makes it a grid like any
  other container. `facing=` and `footprint=` on a row are every rack's in
  it that does not give its own.
- `rack`{.ix} — stacks its children into U slots, numbered from 1 at the
  bottom. Its `u=` is how many slots it has: 42 without one, or as many as
  its contents reach if that is more. A child goes where its `at=` says, or
  into the lowest free run of slots it fits.
- `node`{.ix} — a device: a server, a switch, a PDU. In a rack it fills its
  `u=` slots, one unless it says. A node with lines indented under it is
  reported, since that is what a line indented one level too shallow makes;
  a container meant as one is any other word, such as `chassis`.

Any other word in the kind's place is a kind of your own — `pod`, `hall`,
`cage`, `crah` — drawn as a generic container. See [Kinds](#kinds).

- `net`{.ix} — declares a fabric: `net NAME`, then how its cables are drawn
  and what they carry, with `label=`, `color=`, `style=`, `width=`, `show=`,
  `gbps=`, `traffic=`, `bond=` and `balance=`. Any other key on it is
  reported, with the one it was most likely meant to be. A net that a
  `link` line names and no `net` line declares is still drawn, in the next
  of the default colours, labelled with its name. See
  [Networks](#networks).
- `link`{.ix} — wires a net by rule: `link NET SELECTOR [SELECTOR]`, then
  `scope=`, `mode=`, `cap=`, `splice=`, `gbps=`, `weight=` and `count=`.
  Anything else is part of a selector, so a third selector is reported: it
  is how a mistyped option shows. A rule that wires nothing says so.
- `model`{.ix} — defines a device once: `model NAME`, then settings and
  tags. Every element whose `model=` names it takes them where it does not
  give its own. `*` and `?` in the name make it the model of every `model=`
  the name matches. A model line with no name is reported, and so is a name
  defined twice: the later line is used. See [Device
  models](#device-models-a-datasheet-written-once).
- `apply`{.ix} — gives settings to every element a selector picks: `apply
  SELECTOR`, then settings and tags. Where two rules say one setting, the
  later line wins; tags add up. A rule may not give `id=`, `if=` or `seq=`.
  One with no selector or no settings is reported, and lines indented under
  it are read as if they were not. See [Settings by
  selector](#settings-by-selector-apply).

These four go at the top level of the file, not indented under an element:
indented under one, such a line makes an element of that kind instead. A
`title NAME` line goes there too, and names the root made round several
lines at the top; the editor does not complete it. The `#~detail`,
`#~cable` and `#~label` lines are the next chapter's.

## `addr=`

[]{.ix t="`addr=`"}The address the load tools reach a host at, where its
name will not do.

- **Lines:** any element; it is read on the hosts the Load generator writes
  into its run files. Not inherited: an address is one device's own, so a
  rack's `addr=` is not its servers'.
- **Values:** letters, digits, `.`, `_` and `-` — a name or an IPv4
  address. Placeholders make one per host: `addr=10.1.{rack}.{id}`.
- **Default:** none; the tools are given the host's name.

mx and netmesh take it as `name=address`; iperf tests the address, and
`hosts.map` turns it back into the name for the export. A host whose name or
address has any other character in it (an IPv6 address's `:`, say) keeps
the run files from being written, and the panel says so.

`node s7 role=server addr=10.1.7.15`

See [Run it for real](#run-it-for-real-the-files-and-the-commands).

## `align=`

[]{.ix t="`align=`"}Where each line of a container's children sits across
the room it has.

- **Lines:** any container. Not inherited.
- **Values:** `left`, `center` (or `centre`) and `right`.
- **Default:** `left`.

A narrow network layer centred over the racks below it is `align=center`.
In a container where a child names its cell (`cell=`), it moves the whole
grid as one block, so the columns stay lined up. A row that lays its racks
out in one line — no `cols=`, no `dir=y` — does not read it. Anything else
is reported, and the children are laid out from the left. A `#~detail` line
cannot give it.

`row [1..4] name="Row {row}" cols=1 align=center`

See [Attributes and tags](#attributes-and-tags), and [As wide as the
parent](#as-wide-as-the-parent-spread) for how it works with `spread=`.

## `anchor=`

[]{.ix t="`anchor=`"}Which corner of a facing rack its `grid=` tile is,
seen from its face.

- **Lines:** a rack; on a row, a room or the dc, every rack beneath it that
  does not give its own. Inherited.
- **Values:** `front-left`, `front-right`, `back-left` and `back-right`.
  The two halves may be joined by `-`, `/` or `,`, and case does not
  matter.
- **Default:** `front-left`, the corner NetBox gives.

It matters to a rack that covers more than one tile (`footprint=`) and says
which way it faces (`facing=`, its own or one it inherits): the rest of its
footprint runs back and across from that corner. Without `facing=` it is
reported and ignored, and the `grid=` tile is the corner of the rack's tiles
nearest tile A1. On a cable tray it is reported. A `#~detail` line cannot
give it.

`rack R154 u=48 grid=R154 facing=south footprint=1x2 anchor=back-left`

See [Which corner its tile is](#which-corner-its-tile-is-anchor).

## `approved_by=`

[]{.ix t="`approved_by=`"}Who approved the drawing, in the title block of a
floor plan drawing.

- **Lines:** the dc line, for the whole site; a line above a tile room; or
  the room's own line. The nearest one to the room wins.
- **Values:** any text, quoted if it has a space.
- **Default:** none: the box is left empty, to be written in.

One of the nine title block keys; what holds for all of them is under
`company=`.

`dc B42 drawn_by="M. Gallagher" checked_by="J. Doe" approved_by="A. Lee"`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `at=`

[]{.ix t="`at=`"}The U slot a rack's child starts at: its lowest.

- **Lines:** a child of a rack. Not inherited.
- **Values:** a whole number from 1 to 1000.
- **Default:** the lowest free run of slots the child fits.

A child with `u=2` and `at=41` fills U41 and U42. One that reaches above its
rack's `u=` is reported, with the rack's height and the slot it reached:
`at=42` fits only a rack at least 42 U tall. Children with no `at=` fill the
slots that are left, from the bottom. A `#~detail` line cannot give it.

`node tor at=42 role=tor +switch`

See [Attributes and tags](#attributes-and-tags).

## `balance=`

[]{.ix t="`balance=`"}How a bond shares a flow over its cables.

- **Lines:** a `net` line, beside `bond=`.
- **Values:** `hash` or `even`; case does not matter.
- **Default:** `hash`.

`hash` is each connection on one cable, picked by its own hash in
proportion to the cables' capacity, as LACP with the layer3+4 hash does.
`even` shares every flow over the whole bond by capacity, under every
routing — for a bond whose NICs carry the same whatever the connections, as
round-robin bonding and some NIC drivers do. Anything else is reported and
hashing used. A `balance=` on a net with no `bond=` is reported: there is
no bond for it to share.

`net nica gbps=100 bond=nic balance=even`

See [Cable load](#cable-load-where-a-flow-metric-lands).

## `bond=`

[]{.ix t="`bond=`"}Makes a host's cables on several nets one bond.

- **Lines:** a `net` line.
- **Values:** a name of your own.
- **Default:** none: each cable stands alone.

A host's cables on nets with the same `bond=` are one bond, run as LACP:
each connection keeps to one cable, picked by its own hash in proportion to
the cables' capacity, whatever routing the switches use. A connection
arrives on the side it left, NIC a to NIC a. Only hosts bond: a switch's
cables on the same nets are what the hosts hang off. A host with cables in
two bonds uses the bigger. Take one of a bond's cables out and the rest
carry everything.

```{.dc .fragment}
net nica gbps=100 bond=nic
net nicb gbps=100 bond=nic
```

See [Cable load](#cable-load-where-a-flow-metric-lands).

## `breakout=`

[]{.ix t="`breakout=`"}The most ports of each speed a device breaks out to,
from its datasheet.

- **Lines:** a device, or its `model` line. Not inherited.
- **Values:** speed and count pairs, the speed in Gb/s, joined by commas:
  `breakout=200:64,100:128,50:144`.
- **Default:** none: only `ports=` limits the device's cables.

A fast port breaks out into several slower cables — a 400G port is four
100G cables, or eight 50G — but how many a device can make of each speed is
a limit of its chip as much as of its cages: a 7050DX4-32S breaks out to 128
× 100G but 144 × 50G, not 256. The device's cables are checked against it,
and more of a speed than it allows is a warning on the device's line, once
however many devices the line made. A value that is not such a list is
reported and ignored.

`model 7050DX4-32S u=1 +switch ports=32x400,2x10,1x1 breakout=400:32,100:128,50:144`

See [Device models](#device-models-a-datasheet-written-once).

## `buffer=`

[]{.ix t="`buffer=`"}A switch's shared packet buffer: what a burst can queue
in before it drops.

- **Lines:** a switch, or its `model` line. Not inherited.
- **Values:** a size: a number with `b`, `k` or `kb`, `m` or `mb`, `g` or
  `gb` (powers of 1000), or `kib`, `mib` or `gib` (powers of 1024), in any
  case. A bare number is bytes.
- **Default:** none.

Every port overflowing at a switch shares its buffer, as a switch's dynamic
threshold shares it: with one port congested it may fill half, with n of
them 1/(n+1) each. The **bursts** setting beside contention counts the
cables a burst would overflow, and says whether each burst is absorbed by
its switch's buffer or drops. Between picks, a full cable holds a packet as long
as its port's share takes to drain. A switch with no `buffer=` is counted
apart, as having no ceiling known. A value that is not a size is reported
and ignored.

`node tor[1..2] role=tor +switch buffer=2MB`

See [Contention](#contention-a-full-cable-shares-itself-out).

## `busy=`

[]{.ix t="`busy=`"}The share of a server's CPU that other work takes.

- **Lines:** a server, or its `model` line. Not inherited.
- **Values:** a share from 0 up to, not including, 100: `busy=20%`, or a
  bare `busy=20` read as per cent.
- **Default:** none: the CPU is all the network's.

It comes off what the server's CPU can move — its `cpugbps=`, or its
`cores=` times `stream=` — so `cpugbps=310 busy=20%` leaves 248 Gb/s for
the network. Write the idle figure once on the model and `busy=` on the
servers that are loaded. With no `cpugbps=`, and no `cores=` with a
`stream=`, it has nothing to take from, and the tooltip says so. A measured
CPU metric chosen in the routing box as *CPU busy elsewhere* stands in its
place. A value outside 0 to 100 is reported and ignored.

`node s[01..16] role=server model=P2100G busy=20%`

See [Device models](#device-models-a-datasheet-written-once).

## `cables=`

[]{.ix t="`cables=`"}Where cables meet an element: at its sides, or along
its length.

- **Lines:** any element; it is meant for a long, thin one. Not inherited.
- **Values:** `sides` or `bus`.
- **Default:** `sides`.

`cables=bus` makes every cable arrive at the element's top or bottom edge,
whichever faces the device at the other end, square to it and at the point
nearest that device: the racks under an overhead busway drop straight onto
it where they stand, instead of all meeting it at one end. The device end
still leaves by its side and its lane. Two buses join edge to edge where
they overlap. Anything else is reported, and the cables meet it at its
sides. A `#~detail` line cannot give it.

`node BUSWAY w=200 cables=bus +switch`

See [How cables are drawn](#how-cables-are-drawn).

## `cap=`

[]{.ix t="`cap=`"}The most cables one link rule makes.

- **Lines:** a `link` line.
- **Values:** a whole number from 1 to 100,000,000.
- **Default:** 2,000,000.

A rule stops when it has made that many cables, and says that it hit its
cap. It is how a selector that turns out to match half the floor is kept
from wiring all of it. A value outside the range is reported and ignored.

`link data role=server role=tor scope=rack cap=5000`

See [Networks](#networks).

## `cell=`

[]{.ix t="`cell=`"}The cell an element takes in its parent's grid.

- **Lines:** any element whose parent lays its children out in a grid; not
  a rack's child, and not the top of the floor plan. Not inherited.
- **Values:** a whole number from 1 to 100,000.
- **Default:** none: children are drawn in the order the file lists them.

Cells count from 1 at the top left, along the first line and then down,
in the columns the parent has (`cols=`). The children that name no cell
fill the others in order, and an empty cell is a gap as big as its column
and line. Two elements naming one cell are reported, and the second fills
the next free one; a line that makes several elements gives them all the
same cell, so `cell={i}` numbers them. In a rack it is reported and ignored
— a rack places what is in it by U slot — and in a `layout=tiles` room the
tiles place the racks, so a rack's cell there is not used. A `#~detail` line
cannot give it.

```{.dc .fragment}
room H1 cols=3
  row A cell=1
  row B cell=3
  row C
```

See [An element at a numbered cell](#an-element-at-a-numbered-cell-cell).

## `checked_by=`

[]{.ix t="`checked_by=`"}Who checked the drawing, in the title block of a
floor plan drawing.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text, quoted if it has a space.
- **Default:** none: the box is left empty.

One of the nine title block keys; what holds for all of them is under
`company=`.

`checked_by="J. Doe"`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `color=`

[]{.ix t="`color=`"}A colour: an element's fill, or a net's cables.

- **Lines:** any element, its `model` line or its `#~detail` line; and a
  `net` line. Inherited on elements.
- **Values:** any colour a browser reads: hex (`#4fa3ff`, `#fff`, four or
  eight digits with an alpha), a name (`teal`), or a function
  (`rgb(1,2,3)`, quoted if it has a space).
- **Default:** a device has the plain fill of the light or dark theme, and
  a container no fill; a net takes the next of six in turn — `#4fa3ff`, `#ff9f43`, `#4dd4ac`, `#c986ff`,
  `#ff6b8b`, `#f5d442`.

On an element it inherits, so a rack's `color=` colours what is in it.
Colour by leaves a device's own `color=` alone — on its line, its model's
or its `#~detail` line — while one it only inherits gives way to its
group's. On a cable tray it tints the tray from above. On a `net` line it is
the colour of every cable in the net. A colour the browser cannot read is
reported and dropped: the canvas would otherwise keep the last colour it
had, and paint the element in its neighbour's.

```{.dc .fragment}
rack R07 u=42 color=#c986ff
net data label="Data" color=#4fa3ff
```

See [Colour by](#colour-by-each-device-by-its-group) and
[Networks](#networks).

## `cols=`

[]{.ix t="`cols=`"}How many columns a container lays its children out in.

- **Lines:** any container but a rack. Not inherited.
- **Values:** a whole number from 1 to 1000.
- **Default:** by kind: a room is one column, a row one line, a container
  with `dir=y` one column and with `dir=x` one line; anything else is as
  near square as its count of children makes it.

Children fill the columns along a line and then start the next one down. On
a row, `cols=` makes it a grid like any other container: `cols=1` stacks a
network layer over its racks. A rack places its children by U slot and does
not read it. A `#~detail` line cannot give it.

`servers cols=4`

See [Attributes and tags](#attributes-and-tags).

## `columns=`

[]{.ix t="`columns=`"}The building's columns, on their tiles.

- **Lines:** a `layout=tiles` room's own line. Not inherited.
- **Values:** tiles and ranges of tiles, joined by commas: a tile as `C5`, a
  range as its two corners, `M5..M6` or `M5:M6`.
- **Default:** none.

Each column is drawn on its tile from above, a solid square with a cross
through it, and on paper; the front view does not draw it. A rack or a
device standing on one is reported, and drawn there all the same. What
holds for all five floor keys is under `extent=`.

`room HC42 layout=tiles extent=A1..Z40 columns=C5,C12,M5..M6`

See [The floor itself](#the-floor-itself-extent-outline-columns-doors-and-nogo).

## `company=`

[]{.ix t="`company=`"}The company in the title block of a floor plan
drawing.

- **Lines:** the dc line, for the whole site; a line above a tile room; or
  the room's own line. The nearest one to the room wins.
- **Values:** any text, quoted if it has a space.
- **Default:** none: the box is left empty, to be written in.

The title block of a drawing from Export plan or `dcplan` takes nine fields
from the file: `company=`, `project=`, `drawing_title=`, `drawing_no=`,
`drawing_rev=`, `drawing_date=`, `drawn_by=`, `checked_by=` and
`approved_by=`. They are attributes like any other, inherited, so one on the
dc line is on every sheet and one on a room is that room's. Rooms share a
sheet only where their title blocks agree in every field, along with their
scale and their site. The viewer draws none of them; they show in the
inspector.

`dc B42 name="Building 42" company="Acme Data Ltd" project="Hall C fit-out"`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `cores=`

[]{.ix t="`cores=`"}How many cores a server gives the network.

- **Lines:** a server, or its `model` line. Not inherited.
- **Values:** a whole number from 1 to 100,000.
- **Default:** none: no ceiling of its own.

Each core carries one connection at the server's `stream=`, so a server
sends and receives at most cores times `stream=` together, receiving at its
`rxcost=` — whichever of that and its `cpugbps=` is less. `stream=8.5
cores=16` is 136 Gb/s in all: 68 each way, or all of it one way. With no
`stream=` there is nothing for a core to carry, and it sets no ceiling. A
value outside the range is reported and ignored.

`model R760 stream=8.5 cores=16`

See [Device models](#device-models-a-datasheet-written-once).

## `count=`

[]{.ix t="`count=`"}How many cables a link rule makes between each pair: a
bundle's members.

- **Lines:** a `link` line.
- **Values:** a whole number from 1 to 1000.
- **Default:** 1.

`count=6 gbps=400` is six 400G members between each pair, drawn as one
heavier line. Hashed, a flow lands on one member, so one member can be full
while the bundle reads 60% — which one cable as big as the six together
cannot show. With `splice=` it is reported and ignored: a splice shares one
cable between several, where `count=` makes several between two. A value
outside the range is reported and ignored.

`link plane1 role=spine role=superspine count=6 gbps=400`

See [Cable load](#cable-load-where-a-flow-metric-lands).

## `cpugbps=`

[]{.ix t="`cpugbps=`"}What a server's CPU can send and receive together, in
Gb/s.

- **Lines:** a server, or its `model` line. Not inherited.
- **Values:** a number from 0.001 to 1,000,000; fractions are fine.
- **Default:** none: the CPU sets no ceiling.

One budget for both directions, since the same cores do both. A server with
`cpugbps=310` sends its 200 alone, but sending and receiving at once it
manages 155 each way; with `rxcost=1.3`, about 135. `busy=` takes its share
off it. Not `cpu=`, which stays free to name the part. A value outside the
range is reported and ignored.

`model R760 cpugbps=310 rxcost=1.3`

See [Device models](#device-models-a-datasheet-written-once).

## `dir=`

[]{.ix t="`dir=`"}Which way a container lays its children out: along a
line, or down a column.

- **Lines:** any container but a rack. Not inherited.
- **Values:** `x` or `y`, in lower case.
- **Default:** by kind, as under `cols=`: a row in one line, a room in one
  column, anything else as near square as it comes.

`dir=x` keeps a container's children in one line however many there are,
and `dir=y` stacks them in one column. On a row, `dir=y` makes it a grid like
any other container. `cols=` wins where both are written. Anything else is
reported, and the children are laid out along x. A `#~detail` line cannot
give it.

```{.dc .fragment}
row [1..4] cols=1
  network dir=x
    spine [1..4] role=spine
```

See [Attributes and tags](#attributes-and-tags).

## `doors=`

[]{.ix t="`doors=`"}The doors of a tile room, on their tiles in its walls.

- **Lines:** a `layout=tiles` room's own line. Not inherited.
- **Values:** tiles and ranges of tiles, joined by commas, as `extent=`
  takes them: `doors=A20`, `doors=Z1,A19..A20`.
- **Default:** none.

From above, each door is a tinted tile named "door", and its stretch of
wall is drawn in its colour as the opening; it is drawn on paper too, and
not from the front. A rack or a device standing on a door is reported, and
drawn there all the same. What holds for all five floor keys is under
`extent=`.

`room HD43 layout=tiles outline=A1..Z20,A21..M40 doors=Z1`

See [The floor itself](#the-floor-itself-extent-outline-columns-doors-and-nogo).

## `drawing_date=`

[]{.ix t="`drawing_date=`"}The date in the title block of a floor plan
drawing.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text, written as it is to appear: `drawing_date=2026-12-01`.
- **Default:** the day the drawing is exported.

It stands in place of today's date, so the same file gives the same drawing
on any day. `dcplan --date` stands over it. One of the nine title block
keys; what holds for all of them is under `company=`.

`room HC42 layout=tiles drawing_date=2026-12-01`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `drawing_no=`

[]{.ix t="`drawing_no=`"}The drawing's number, in its title block.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text: `drawing_no=FP-042`.
- **Default:** none: the box is left empty.

Usually one per room, on the room's line. Rooms with different numbers
never share a sheet, since their title blocks differ. One of the nine title
block keys; what holds for all of them is under `company=`.

`room HC42 layout=tiles drawing_no=FP-042 drawing_rev=C`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `drawing_rev=`

[]{.ix t="`drawing_rev=`"}The drawing's revision, in its title block.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text: `drawing_rev=C`.
- **Default:** none: the box is left empty.

One of the nine title block keys; what holds for all of them is under
`company=`.

`room HC42 layout=tiles drawing_no=FP-042 drawing_rev=C`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `drawing_title=`

[]{.ix t="`drawing_title=`"}The drawing's title, in its title block.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text, quoted if it has a space.
- **Default:** FLOOR PLAN.

One of the nine title block keys; what holds for all of them is under
`company=`.

`room HC42 layout=tiles drawing_title="HALL C, GROUND FLOOR"`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `drawn_by=`

[]{.ix t="`drawn_by=`"}Who drew the drawing, in its title block.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text, quoted if it has a space.
- **Default:** none: the box is left empty.

One of the nine title block keys; what holds for all of them is under
`company=`.

`drawn_by="M. Gallagher"`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `extent=`

[]{.ix t="`extent=`"}How big a tile room is, as one rectangle of tiles.

- **Lines:** a `layout=tiles` room's own line. Not inherited.
- **Values:** a range of tiles as its two corners, either corner first:
  `A1..Z40`, or `A1:Z40`. A tile is written as `grid=` writes one.
- **Default:** none: the room is as big as what stands in it.

The grid runs that far, its letters and numbers drawn from the front and
from above, even where no rack stands at its edges, and without an
`outline=` the walls are drawn round it from above. A hall with nothing in it yet is drawn as that empty
floor. The grid reaches further only for a rack or device outside the
extent, which is reported and drawn where it is. A floor that is not one
rectangle is `outline=`; an `extent=` of more than one is reported.

What holds for all five floor keys — `extent=`, `outline=`, `columns=`,
`doors=` and `nogo=`: each takes tiles from A1 to ten letters and tile
10000, and a tile or range that cannot be read is reported and left out.
None is inherited, and a `#~detail` line may not set one. On a room that is
not a tile room, on a line below a tile room's own, or on a line above the
rooms that says `layout=tiles`, each is reported and ignored; anywhere else
it is an attribute of your own.

`room HC42 layout=tiles extent=A1..Z40`

See [The floor itself](#the-floor-itself-extent-outline-columns-doors-and-nogo).

## `facing=`

[]{.ix t="`facing=`"}Which way a rack's front is, seen from above.

- **Lines:** a rack; on a row, a room or any line above a rack, every rack
  beneath it that does not give its own. Inherited.
- **Values:** `north`, `south`, `east` or `west`, or `up`, `down`, `right`
  and `left`, which are the same four. Case does not matter.
- **Default:** none: the rack says nothing about its front.

North is the top of the page as the plan is drawn, whatever corner
`tile_start=` puts tile A1 in. From above, a facing rack has a bar along
its front edge, a run of empty lines of tiles between two lines of
racks is a cold aisle where every rack along both sides has its front
towards it, and the floor behind it is hot, as far as the next rack or
obstruction (or in front of it, with `hot=front`). It turns what is seen from the
rack's face: its `footprint=` is wide across its face and deep along it,
and its `grid=` tile is its front-left corner, or the one `anchor=` names.
`flush=`, `anchor=` and `hot=` need it. A value that is not one of the eight is
reported and ignored, as if it were not written. A `#~detail` line cannot
give it.

```{.dc .fragment}
room HC42 layout=tiles
  row R facing=south
    rack R154 u=48 grid=R154
  row T facing=north
    rack T154 u=48 grid=T154
```

See [Which way racks face](#which-way-racks-face-facing-and-hot-and-cold-aisles).

## `flush=`

[]{.ix t="`flush=`"}Which side and end of its tiles a facing rack smaller
than them stands against.

- **Lines:** a rack; on a row, a room, the dc or any line above a rack,
  every rack beneath it, each half on its own. Inherited.
- **Values:** `left`, `right` or `magnetic` for its side; `front` or `back`
  for its end; or one of each, joined by `-` or `,` either way round:
  `flush=front-right`. Case does not matter.
- **Default:** `left` and `back`: a rack stands on its back and its left
  side, leaving the floor in front of it and on its right.

Left and right are the rack's own, looking at its face. It stands as far
towards that side and end as it fits: against the edge of its tiles, or
against a rack listed before it that shares one of them, whichever it meets
first. Its end is settled before its side. `magnetic`, for the side, moves
it towards the racks beside it — against the one rack beside it, centred
between two, or centred in its tiles with none. A rack takes its side from
the nearest line that names one, its own first, and its end from the
nearest that names one, so a row's `flush=right` keeps the room's
`front`. The tiles a rack covers and
the aisles do not change: only where it stands in them. It needs
`facing=`: without one it is reported, and the rack stands at the corner
of its tiles nearest A1. A value naming two sides or two ends, or anything
else, is reported and ignored. On a line inside a rack, or on a device on
the floor, it is reported. A `#~detail` line cannot give it.

`row R facing=south footprint=800x1000mm flush=right`

See [Where in its tiles a rack stands](#where-in-its-tiles-a-rack-stands-flush)
and [Racks that share a tile](#racks-that-share-a-tile-and-flushmagnetic).

## `footprint=`

[]{.ix t="`footprint=`"}How much floor a rack, or a device outside any rack,
covers in a tile room: wide, then deep, seen from its face.

- **Lines:** a rack or a device on the floor, or its `model` line; on a
  row, a room or any line above a rack, every rack beneath it that gives
  none. A device on the floor takes only its own.
- **Values:** in tiles, `footprint=1x2`, and a count may be part of a tile,
  `2.25x1`; or in real units, `footprint=600x1200mm`, `60x120cm`,
  `0.6x1.2m`, `24x48in` or `2x4ft`, a unit on one side counting for both.
  `x`, `×` and `*` all read.
- **Default:** one tile.

For a rack facing north or south the width runs along the tile numbers and
the depth along the row letters; for one facing east or west the other way
round. One that does not say which way it faces, and a device, read it
along the numbers and then the letters. A real size is rounded up to whole
tiles of its room's `tile=` (600 mm without one), letting off the last 5%
of a tile, so a 24-inch rack stands on one 600 mm tile and an 800 mm rack
covers two; a part of a tile is drawn as it is. More than 50 tiles one way,
less than 100 mm one way, a value that cannot be read, and a footprint that
runs off the floor are each reported, and the rack covers one tile. Inside
a rack it is reported. Outside a tile room it is an attribute of your own.
A `#~detail` line cannot give it.

```{.dc .fragment}
room HC42 layout=tiles tile=600mm
  row Q
    rack Q157 u=48 grid=Q157 footprint=1x2
    rack Q158 u=48 grid=Q158 footprint=800x1200mm
```

See [How big](#how-big-tile-and-footprint).

## `front_grid=`

[]{.ix t="`front_grid=`"}Another name for `grid=`: the same setting.

- **Lines:** as `grid=`.
- **Values:** as `grid=`: `front_grid=R154`.
- **Default:** as `grid=`.

It is read exactly as `grid=` is, wherever `grid=` is, `anchor=` and
`shift=` included, and a warning about the tile names the key the line
wrote. A line that gives both, naming different tiles, is reported, and
`grid=` is used; naming the same tile (`grid=R154 front_grid=r-154`),
nothing is said. A `#~detail` line cannot give it.

`rack R154 u=48 front_grid=R154`

See [Racks at their floor tiles](#racks-at-their-floor-tiles-layouttiles).

## `gap=`

[]{.ix t="`gap=`"}The space a container leaves between its children.

- **Lines:** any container but a rack. Not inherited.
- **Values:** a whole number from 0 to 1000, in the units the front view is
  drawn in, where one U is 5.
- **Default:** the kind's own: 7 in a row, 1 in a node, 18 in anything
  else.

`gap=0` packs the children with no gutter at all. Leaving it out keeps the
kind's default. A rack's children sit in their U slots, with no gap between
them to set. A value outside the range is reported and ignored. A
`#~detail` line cannot give it.

`servers dir=x gap=0`

See [Attributes and tags](#attributes-and-tags).

## `gbps=`

[]{.ix t="`gbps=`"}A capacity in Gb/s: what a cable carries, what a switch
forwards, or what a server's NICs move.

- **Lines:** a `net` line, for every cable in the net; a `link` line, for
  that rule's cables, over the net's; and any element or its `model` line.
  Not inherited on elements: a rack's says nothing of its servers.
- **Values:** a number from 0.001 to 1,000,000; fractions are fine, so a
  100 Mb/s console port is `gbps=0.1`.
- **Default:** none. A cable with no `gbps=` from its rule or its net has no
  capacity, which is not zero: the views say so rather than paint it full.
  A switch with none passes what its ports carry.

On a cable, the load each way is set against it. Parallel cables, from
rules written twice or from `count=`, each carry their own, and they add
up; a splice is a
breakout, so four 25G cables into one marker are a 100G trunk. On a switch
it is its own forwarding capacity, one way, as switches are rated: 64 ports
of 800G is `gbps=51200`, and where that is less than its ports add up to
the switch is oversubscribed, and contention shares it out like a cable. On
a server it is what its NICs move each way. The Networks panel puts each
net's speed beside its name. A value outside the range is reported and
ignored.

```{.dc .fragment}
net fabric gbps=100
link fabric role=tor role=spine
link fabric role=tor role=spine,model=new* gbps=400
node spine1 role=spine +switch gbps=12800
```

See [Capacity](#capacity-what-a-cable-carries) and [How full a switch
is](#how-full-a-switch-is).

## `grid=`

[]{.ix t="`grid=`"}The floor tile a rack, or a device outside any rack,
stands on in a tile room.

- **Lines:** a rack, or a device outside any rack. Not inherited.
- **Values:** the letters of the row of tiles, then the tile's number
  along the row: `grid=R154`. Rows run A to Z, then AA, BB … ZZ, then AAA …,
  up to ten letters; the number is from 1 to 10000. A `-` or `_` between
  the two is allowed (`grid=R-154`), and case does not matter.
- **Default:** none: in a tile room, a rack with no `grid=` is reported and
  drawn beside the grid.

Where a rack is listed in the file, and what its name says, make no
difference: the viewer reads only `grid=`. For a rack that says which way it
faces it is its front-left tile, seen from its face, or the corner
`anchor=` names; for one that does not, the corner of its tiles nearest A1.
A value that cannot be read, a row that is not one letter or one letter
repeated, and a number out of range are reported, and the rack is drawn
beside the grid. Racks may share a tile where they fit, but never overlap:
the first listed keeps its place. On a line that is neither a rack nor a
device outside any rack it is reported. In a room drawn as rows it is an
attribute of your own. `tile_row=`{.ix} and `tile_col=`{.ix}, which wrote
the row and the number apart, are no longer read: in a tile room a line
that gives them is reported, with the `grid=` to write. A `#~detail` line
cannot give it.

`rack AI_HC_42_R154_73 u=48 grid=R154`

See [Racks at their floor tiles](#racks-at-their-floor-tiles-layouttiles).

## `hot=`

[]{.ix t="`hot=`"}Which side of a facing rack its hot air leaves by, seen
from its face.

- **Lines:** a rack; on a row, a room, the dc, any line above a rack or a
  `model` line, every rack beneath it, or of that model, that does not give
  its own. Inherited.
- **Values:** `back`, `front` or `none`. Case does not matter.
- **Default:** `back`: every rack that faces heats the floor behind it.

The floor that side of the rack is hot: straight out, as wide as the rack,
until it meets the next rack, a device standing on the floor, a building
column or a wall (`extent=` or `outline=`, or with neither the edge of what
stands on the floor). Doors, `nogo=` tiles, cable trays and labels stop
nothing. Hot floor that touches is one hot aisle, tinted and named once
from above, from the front and on paper; where it reaches into a cold
aisle, hot wins on the tiles it reaches. `none` heats no floor; a rack with
`hot=front` fronts no cold aisle. It needs `facing=`: a rack with none has
no hot side, and a `hot=` it takes is reported once, on the line that wrote
it. A value that is not one of the three is reported and ignored, as if it
were not written. On a device on the floor, a line inside a rack or a
cable tray it is reported and ignored. A `#~detail` line cannot give it.
Before 4.0.0 a hot aisle was only an empty line between two lines of
racks' backs.

`row R facing=south hot=back`

See [Which way racks face](#which-way-racks-face-facing-and-hot-and-cold-aisles).

## `id=`

[]{.ix t="`id=`"}Gives each element a line makes an id of its own, in place
of the one its id position gives it.

- **Lines:** any element line. Not inherited.
- **Values:** text, usually with placeholders: `id=u{id}`, `id=R{seq:2}`.
- **Default:** the id written after the kind, as its range expands.

The range after the kind says how many elements there are, and `id=` what
each is called, so racks numbered straight through a floor are one line:
`rack [1..5] id=R{seq:2}` under `row [1..4]` is R01 to R20. `{seq}`
belongs here, not in the id position, which is expanded before anything is
counted. An element's path is made of ids, so `#~detail` lines and
selectors name what `id=` made. An `apply` rule may not give it, nor may a
`#~detail` line: it decides what the elements are called, which they need
to be picked by.

`rack [1..5] id=R{seq:2} u=42`

See [Numbering through the floor](#numbering-through-the-floor-seq) and
[Ranges](#ranges).

## `if=`

[]{.ix t="`if=`"}Makes a line's elements only where a condition holds.

- **Lines:** any element line. Not inherited, and not kept among the
  element's attributes.
- **Values:** `{placeholder}=value` or `{placeholder}!=value`; several
  joined by commas must all hold. A value may list alternatives with `|`
  and use `*` and `?`, and matching ignores case.
- **Default:** none: the line makes every element its range says.

One block for four rows can still give the first row something the others
do not have: `if={row}=1` on one rack line and `if={row}!=1` on another.
`if={room}=1,{row}=1` is only the first row of room 1, and `if={row}=1|3`
the first and the third. An element not made gives its `{seq}` number back,
so the numbers stay in order, and nothing indented under it is made either.
A condition that cannot be read is reported and ignored, and the element is
made. An `apply` rule may not give it, nor may a `#~detail` line.

`rack 12 id=R{seq:2} seq=room u=42 if={row}=1`

See [Lines that apply only in some
places](#lines-that-apply-only-in-some-places-if).

## `label=`

[]{.ix t="`label=`"}Words of your own: after an element's name, or a net's
name in the panel.

- **Lines:** any element, or its `#~detail` line; and a `net` line. Not
  inherited: a room's label is not every rack's.
- **Values:** any text, quoted if it has a space.
- **Default:** none on an element; on a net, the net's own name.

On an element it is drawn after its name wherever the name is drawn: from
the front, from above, and on paper in Export plan. It is searched, and
shown in the inspector. An empty `label=""` is reported, and no label is
drawn. On a `net` line it is the name the Networks panel shows for the net.
Words standing on the floor, over tiles rather than after a name, are a
`#~label` line, the next chapter's.

```{.dc .fragment}
rack R03 u=42 label="Customer X"
net data label="Data / east-west" color=#4fa3ff
```

See [Labels](#labels-words-of-your-own-on-the-drawing) and
[Networks](#networks).

## `latency=`

[]{.ix t="`latency=`"}A device's own time per packet: a switch's, or a
host's NIC and stack.

- **Lines:** a switch or a host, or its `model` line. Not inherited.
- **Values:** a time: a number with `ns`, `us` (or `µs`), `ms` or `s`. A
  bare number is nanoseconds.
- **Default:** none: counted as no time, and said so.

Between two picks, the picks box gives the latency floor of one packet's
trip, at 64 and 1500 bytes, over every shortest route: each switch's
`latency=`, and each cable's time to send the packet. A `latency=` on
either host is added too. Measured round trips are set against the same
figures, there and back, and that panel says what `latency=` to put on the
servers for the part every pair has in common. A value that is not a time
is reported and ignored.

`model 7050DX4-32S u=1 +switch latency=900ns`

See [Between picks](#between-picks-only-their-flows-and-a-test-flow) and
[Measured against the model](#measured-against-the-model).

## `layout=`

[]{.ix t="`layout=`"}Whether a room is drawn as its floor, each rack at its
tile, or as its file lists it.

- **Lines:** a room, or a line with room lines beneath it — the dc's, for
  the whole site.
- **Values:** `tiles` or `rows`; case does not matter.
- **Default:** `rows`: rows stacked, racks side by side in each.

`layout=tiles` stands each rack at its floor tile, from its `grid=`, and
makes the room a tile room: `tile=`, `tile_start=` and the floor's own keys
mean something there. On a line above the rooms it reaches every room
beneath it, with `tile_start=` and `tile=` beside it, and `layout=rows` on
one room turns it off for that room. It is not otherwise inherited: it
makes those rooms tile rooms, not an attribute of what is in them. Any
other value, and a `layout=` on a line with no room beneath it, is reported
and ignored. The **tiles** switch in the View menu can draw every room on
its tiles, or none, without changing the file. A `#~detail` line cannot
give it.

```{.dc .fragment}
dc B42 layout=tiles tile=600mm
  room HC42
    rack R154 u=48 grid=R154
  room OFFICE layout=rows
```

See [Racks at their floor tiles](#racks-at-their-floor-tiles-layouttiles),
[Once for the whole site](#once-for-the-whole-site-layouttiles-above-the-rooms)
and [Without the tiles](#without-the-tiles-the-tiles-switch).

## `level=`

[]{.ix t="`level=`"}Where a cable tray runs: overhead, or under the floor.

- **Lines:** a cable tray: a line with `perimeter=` directly under a tile
  room's line. Read from the tray's own line, never from a line above it.
- **Values:** `overhead` or `underfloor`; case does not matter.
- **Default:** `overhead`.

From above, an overhead tray is outlined dashed and one under the floor
solid. Clicking the tray gives its level, with its depth, its width and its
run. Anything else is reported, and the tray is read as overhead.

`tray T1 perimeter=1 width=300mm level=underfloor`

See [Cable trays round the walls](#cable-trays-round-the-walls-perimeter).

## `mode=`

[]{.ix t="`mode=`"}How a link rule wires what its selectors match.

- **Lines:** a `link` line.
- **Values:** `star`, `mesh`, `chain`, `ring` or `pair`, in lower case.
- **Default:** `star` with two selectors, `mesh` with one.

`star` wires every match of the first selector to every match of the
second. `mesh` wires every match to every other; `chain` each to the next,
in order; `ring` the same, and the last back to the first — these three
wire one selector's matches among themselves. `pair` wires the first match
of each selector together, then the second, and so on; with one selector,
its matches pair off, first with second, third with fourth. `pair` between
two selectors of different lengths stops at the shorter and reports how
many were left unwired: two spines paired with eight ToRs is two cables, and
`star` is almost always what was meant. With `scope=`, each mode wires
within each group. Any other mode is reported, and the rule wires nothing.

`link storage +storage,role=server scope=row mode=mesh`

See [Networks](#networks).

## `model=`

[]{.ix t="`model=`"}A device defined by a `model` line: its settings and
tags are this one's too.

- **Lines:** any element, or an `apply` rule. A `#~detail` line cannot give
  it.
- **Values:** a model's name, matched in any case.
- **Default:** none.

An element takes its model's settings and tags wherever its own line, its
`#~detail` line and its rules do not say otherwise, and over what it
inherits: a model's `footprint=` is the rack's own, over its row's. A model
defined by exactly that name wins; then a model whose name is a pattern
that matches, the one with more of the name written out first, and of two
as long the later line. An element takes one model line, never two. A
`model=` is inherited as an attribute, so selectors see it on what is
beneath, but only the element whose own line or rule names the model takes
its settings. A `model=` no `model` line defines is kept as a note, and
reported only where it is a letter off a name that is defined.

```{.dc .fragment}
model 7050DX4-32S u=1 +switch gbps=12800 ports=32x400,2x10,1x1
node leaf[1..8] model=7050DX4-32S
```

See [Device models](#device-models-a-datasheet-written-once).

## `name=`

[]{.ix t="`name=`"}The name an element is shown by, and the host name the
tools know it by.

- **Lines:** any element, its `#~detail` line, or an `apply` rule. Not
  inherited.
- **Values:** any text, quoted if it has a space; placeholders build names
  from the lines above, as in `name={rack}{id}`.
- **Default:** its id.

It is what the drawing, the inspector and search show. A results file's
target finds an element by its full path, by a unique end of one, or by
its name, so `name={room}-{row}-{rack}-{id}` gives every server a second
spelling that is unique where the bare `u05` is not. For the Load
generator's run files the names of the hosts must tell them apart, and be
letters, digits, `.`, `_` and `-`; the panel asks for names first where
they do not. Selectors match
on it with `name=`.

```{.dc .fragment}
row [1..4] name="Row {row}"
  rack [1..5] id=R{seq:2} u=42
    node u[01..40] role=server name={rack}{id}
```

See [Placeholders](#placeholders), [The
target](#the-target-get-it-right-first) and [Run it for
real](#run-it-for-real-the-files-and-the-commands).

## `nic_gbps=` {.other-tools}

[]{.ix t="`nic_gbps=`"}A server's NIC speed in Gb/s, read by binnacle's
`reckon`; the editor does not complete it.

- **Lines:** a server, or any line above servers. Inherited, as an
  attribute of your own is.
- **Values:** a number of Gb/s: `nic_gbps=25`.
- **Default:** none.

`reckon` works out what every flow of an mx or iperf run could have had —
its fair share of the NICs and rack uplinks it crosses — from this and a
rack's `uplinks=` and `uplink_gbps=`, and writes an overlay grading each
host against it. One `nic_gbps=25` on a row covers every server in it. The
viewer itself draws none of it: what it reads as capacity is `gbps=` on a
net or a link rule. `dccompact` never moves it off its line onto a
`#~detail` line.

`row A +compute nic_gbps=25`

See [reckon](#reckon--binnacle-grades-a-run-against-the-hardware).

## `nogo=`

[]{.ix t="`nogo=`"}Tiles of a tile room kept clear, where no rack may stand.

- **Lines:** a `layout=tiles` room's own line. Not inherited.
- **Values:** tiles and ranges of tiles, joined by commas, as `extent=`
  takes them: `nogo=K10..L12`.
- **Default:** none.

A ramp, a fire route, a CRAH's service space. From above, each area kept
clear is hatched and named "no-go", and it is drawn on paper too; the front
view does not draw it. A rack or a device standing on one is reported, and
drawn there all the same. What holds for all five floor keys is under
`extent=`.

`room HC42 layout=tiles extent=A1..Z40 nogo=K10..L12`

See [The floor itself](#the-floor-itself-extent-outline-columns-doors-and-nogo).

## `note=`

[]{.ix t="`note=`"}Anything else about one cable, shown when it is hovered.

- **Lines:** a `#~cable` line. On an element it is an attribute of your
  own.
- **Values:** any text, quoted if it has a space.
- **Default:** none.

A cable's tooltip lists what its `#~cable` line gives, `note` and its text
among them. The editor offers `note=` and `ports=` after a `#~cable` line's
two paths.

`#~cable data hall/a/r01/u05 hall/a/r01/leaf1 note="patched 2026-11-30"`

See [The details part](#the-details-part).

## `outline=`

[]{.ix t="`outline=`"}The shape of a tile room's floor, as the rectangles
of tiles it is made of.

- **Lines:** a `layout=tiles` room's own line. Not inherited.
- **Values:** ranges of tiles, joined by commas: `outline=A1..Z20,A21..M40`.
  The rectangles may touch or overlap.
- **Default:** none: the floor is the `extent=`, or as big as what stands on
  it.

`outline=A1..Z20,A21..M40` is an L: rows A to Z for tiles 1 to 20, and rows
A to M on to tile 40. From above, the walls are drawn round the outline,
and a cable tray follows it. Without `extent=` the room is as big as its
outline; with both, the outline should lie inside the extent, and where it
reaches past it that is reported and the room is as big as both. A rack or
device covering a tile outside the outline is reported, and drawn there all
the same. What holds for all five floor keys is under `extent=`.

`room HD43 layout=tiles outline=A1..Z20,A21..M40 doors=Z1`

See [The floor itself](#the-floor-itself-extent-outline-columns-doors-and-nogo).

## `perimeter=`

[]{.ix t="`perimeter=`"}Makes a line a cable tray round the walls of a tile
room.

- **Lines:** a line of its own, of any kind but a rack, a row or a room,
  directly under a tile room's line, with nothing under it. Not inherited.
- **Values:** a whole number from 1: the line of tiles in from the walls it
  runs along, 1 against them, 2 the line in from that.
- **Default:** none: the line is no tray.

The tray runs along the middle of that line of tiles, all the way round,
turning at every corner the floor has, and is not broken at a door. It
follows the room's `outline=`, or its `extent=`, or the edge of the grid
its racks and devices make. `width=` says how wide it is and `level=`
where it runs. From above it is a band as wide as it is, in a colour of its
own or its `color=`, named with its width along its longest straight run;
on paper it is drawn the same way. It stands on no tile and is not drawn
from the front. A value that is not a whole number from 1 is reported and
read as 1; a tray deeper than the floor has lines of tiles, or in a room
with nothing to go round, is reported and not drawn. On a rack, a row, a
line with lines under it, or one not directly under the room's line, it is
reported and ignored; `grid=`, `front_grid=`, `footprint=`, `anchor=` and
`shift=` on a tray are reported. Outside a tile room it is an attribute of
your own. A `#~detail` line cannot give it.

```{.dc .fragment}
room HC42 layout=tiles extent=A1..Z40
  tray T1 perimeter=1 width=300mm
  tray T2 perimeter=2 width=600mm level=underfloor
```

See [Cable trays round the walls](#cable-trays-round-the-walls-perimeter).

## `ports=`

[]{.ix t="`ports=`"}A device's ports, so many of so many Gb/s; or, on a
`#~cable` line, the two ports a cable joins.

- **Lines:** a device, or its `model` line; not inherited. And a `#~cable`
  line.
- **Values:** on a device, counts and speeds joined by commas,
  `ports=32x400,2x10,1x1`: a count from 1 to 100,000, `x`, `×` or `*`, and
  a speed in Gb/s, a trailing `g` allowed. On a `#~cable` line, any text,
  quoted, with the first end's port first: `ports="eth0 <-> Ethernet5"`.
- **Default:** none: a device's cables are not checked.

On a device it is what the device has, and its cables are checked against
it: each takes a port at least as fast, and a fast port breaks out into
several slower cables, as far as `breakout=` allows. Too many cables, or
one faster than any port, is a warning on the device's line, once however
many devices the line made. A value that is not such a list is reported and
ignored. On a `#~cable` line, two ports joined by `<->` are shown when the
cable is hovered, each beside its own end, `r01/u05 eth0 ↔ r01/leaf1
Ethernet5`; written any other way, the value is shown as it is.

```{.dc .fragment}
model P2100G ports=2x100 gbps=200 pps=106000000
#~cable data hall/a/r01/u05 hall/a/r01/leaf1 ports="eth0 <-> Ethernet5"
```

See [Device models](#device-models-a-datasheet-written-once) and [The
details part](#the-details-part).

## `pps=`

[]{.ix t="`pps=`"}A packet rate, in packets a second: what a switch
forwards, or what a host sends and takes in.

- **Lines:** a switch or a host, or its `model` line. Not inherited.
- **Values:** a number from 1 to 10,000,000,000,000.
- **Default:** none: packets set no limit.

On a switch it is the forwarding rate. Small packets fill a switch long
before its bandwidth, and with a load that knows its packets — a packet
rate with a size, mx's own or the generator's — contention holds flows back
there too; the gauge fills by whichever of bandwidth and packets is fuller.
On a host it is the packets a second it can send, and separately take in,
which is often the real limit on a test of small packets. A value outside
the range is reported and ignored.

`node superspine role=superspine +switch gbps=51200 pps=8000000000`

See [How full a switch is](#how-full-a-switch-is).

## `project=`

[]{.ix t="`project=`"}The project in the title block of a floor plan
drawing.

- **Lines:** the dc line, a line above a tile room, or the room's own line;
  the nearest one to the room wins.
- **Values:** any text, quoted if it has a space.
- **Default:** none: the box is left empty.

One of the nine title block keys; what holds for all of them is under
`company=`.

`project="Hall C fit-out"`

See [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

## `role=` {.other-tools}

[]{.ix t="`role=`"}What a device is for — `server`, `tor`, `spine` — as an
attribute of your own; the editor does not complete it as a key.

- **Lines:** any element, or a line above. Inherited, as an attribute of
  your own is.
- **Values:** a word of your own.
- **Default:** none.

Nothing requires it, and it means what the layout says it means, but the
viewer reads it in places: Colour by offers `role=` first; on paper a device
on the floor is named with its role in capitals; and the inspector's
*Expected* counts elements of one class as those of the same kind and
`role=` (or the same `model=`, where roles are named per room). Link rules
and `apply` rules select on it more than on anything else:
`link data role=server role=tor scope=rack`.

`node u[01..20] role=server model=hgx-h100`

See [Colour by](#colour-by-each-device-by-its-group) and
[Networks](#networks).

## `rxcost=`

[]{.ix t="`rxcost=`"}How many times more receiving costs a server's CPU than
sending.

- **Lines:** a server, or its `model` line. Not inherited.
- **Values:** a number from 0.1 to 10.
- **Default:** 1.

It weighs what the server receives against its `cpugbps=` and its cores:
a server with `cpugbps=310` manages 155 each way sending and receiving at
once, and about 135 each way at `rxcost=1.3`. A value outside the range is
reported and ignored.

`model R760 cpugbps=310 rxcost=1.3`

See [Device models](#device-models-a-datasheet-written-once).

## `scope=`

[]{.ix t="`scope=`"}Groups a link rule's matches by the container they are
in before wiring.

- **Lines:** a `link` line.
- **Values:** a kind in the layout — `rack`, `row`, `room`, or a kind of
  your own — or `dc` or `*` for the whole floor. Written in lower case, as
  the kind is.
- **Default:** none: the whole floor is one group.

`scope=rack` wires each rack's servers to that rack's own ToR, rather than
every server to every ToR. A scope that names no kind in the layout is
reported with the kinds there are and the one it was most likely meant to
be (`scope=rw` — did you mean `scope=row`?), and the rule wires nothing. A
scope that keeps the two sides apart — ToRs in the rack rows, spines in a
row of their own, `scope=row` — is reported, naming the scope that holds
both, or none.

`link data role=server role=tor scope=rack`

See [Networks](#networks).

## `seq=`

[]{.ix t="`seq=`"}Which count a line's `{seq}` numbers its elements from.

- **Lines:** any element line that uses `{seq}`. Not inherited.
- **Values:** a kind of a line above it, for one count in each such
  container; or any other word, for a count of that name. Placeholders
  work: `seq=row{row}`.
- **Default:** lines of one kind side by side in one block share one count.

`{seq}` carries on where `{i}` starts again, counting every element the
line has made across all the copies of it. `seq=room` gives a line one count
per room, starting again in each, however many buildings or systems repeat
the rooms; any enclosing kind works, and what is counted is kept per kind,
so racks and servers numbered per room keep two counts. Lines sharing a
`seq=room` share the count within the room. Any other word names a count:
`seq=net` keeps network racks numbered apart from the racks beside them,
and lines anywhere with the same name share it. Only lines that use
`{seq}` take a number. An `apply` rule may not give it, nor may a
`#~detail` line.

`rack [1..8] id=R{seq:2} seq=room u=42`

See [Numbering through the floor](#numbering-through-the-floor-seq).

## `shift=`

[]{.ix t="`shift=`"}Moves every rack and device beneath it in a tile room
by whole tiles.

- **Lines:** a room, a row, a rack, a device on the floor, or any line
  between them. The shifts on the way from an element up to its room add
  up.
- **Values:** a direction — `north`, `south`, `east` or `west`, or `up`,
  `down`, `right` or `left` on the page — with `:N` for more than one tile
  (N from 1 to 10000), and commas between several: `shift=north`,
  `shift=west:2,north`. Case does not matter.
- **Default:** none.

It is for an inventory whose tiles are a whole tile or more off: the file
keeps the tiles as the inventory gives them, and the drawing moves them.
North is the top of the page. A row's `shift=north` and its rack's
`shift=west:2` put the rack a tile up and two to the left. Inside a rack it
is reported — it goes on the rack's line, or its row's — and on a cable
tray. A value that cannot be read is reported and ignored, as if it were
not written. A `#~detail` line cannot give it.

`row R shift=north,west:2`

See [Moving what is on the floor](#moving-what-is-on-the-floor-shift).

## `show=`

[]{.ix t="`show=`"}Whether a net starts visible or unticked.

- **Lines:** a `net` line.
- **Values:** yes — `yes`, `y`, `on`, `1`, `true` — or no — `no`, `n`,
  `off`, `0`, `false`; case does not matter.
- **Default:** decided by size: every net starts visible where the layout
  has 20,000 cables or fewer in all, and unticked past that.

On a modest floor wiring something draws something; on a hyperscale one,
the first thing drawn is the floor. `show=` settles it either way for its
net. Anything else is reported, and the size decides. `on=`{.ix} is the
older spelling, and still read. The Networks panel ticks and unticks a net
whatever its line says.

`net mgmt label="Out-of-band mgmt" style=dashed show=no`

See [Networks](#networks).

## `splice=`

[]{.ix t="`splice=`"}Gathers every N consecutive matches of a link rule's
first selector into one cable to each element of the second: a breakout
harness.

- **Lines:** a `link` line, with two selectors and `mode=star`.
- **Values:** a whole number from 2 to 1000.
- **Default:** none: every match has a cable of its own.

Runs are consecutive in the rack, from the bottom — U1 to 4, U5 to 8 — in U
order whatever order the lines were written in, and never cross from one
rack into the next, even with a wider `scope=`. Eighteen servers in fours
make four runs of four and one of two. Each run has a slim marker beside it
in the net's colour, and one heavier cable runs on from it. Every server is
still wired to its ToR: the links are the ones the rule makes without
`splice=`, each carrying the splice it runs through. With one selector or
another mode it is reported and ignored, and with it `count=` is reported
and ignored.

`link data role=server role=tor scope=rack splice=4`

See [Splices](#splices).

## `spread=`

[]{.ix t="`spread=`"}Makes a container as wide as its parent, its children
spaced evenly across it.

- **Lines:** any container. Inherited: `spread=no` on a line turns it off
  there and beneath.
- **Values:** `yes` or `no`; case does not matter.
- **Default:** `no`.

It is the one layout key that inherits, so written once on a room it
spreads every row in it, and `spread=yes` further down turns it on again
under a `spread=no`. An element alone on its line of its parent's children
is drawn as wide as the room inside its parent, and each line of its own
children runs from its left edge to its right, the same gap between each
pair. Only widths move: no height, line or order changes. A rack and what
is in it, a device, a closed container and a `layout=tiles` room keep their
size, and in a grid with a named cell the columns stay lined up. A line of
one child that cannot widen stays where `align=` puts it. Anything else is
reported and read as no, there and beneath. A `#~detail` line cannot give
it.

`room DH1 spread=yes`

See [As wide as the parent](#as-wide-as-the-parent-spread).

## `stream=`

[]{.ix t="`stream=`"}The most one connection carries on a server, in Gb/s:
one core's worth.

- **Lines:** a server, or its `model` line. Not inherited.
- **Values:** a number from 0.001 to 1,000,000; fractions are fine.
- **Default:** none: a connection has no ceiling of its own.

On a kernel stack a TCP stream is mostly one core's work, and tops out
around 30 to 50 Gb/s however empty the cables. It holds at either end, and
a flow carries at most its connections times it: `stream=40` and four
connections is 160. With `cores=` it also sets what the server's cores
carry together. When it holds generated flows below what they were asked,
the Load generator says how many, and offers the connections that would
carry them whole. A value outside the range is reported and ignored.

`model R760 stream=40 cores=32`

See [Device models](#device-models-a-datasheet-written-once).

## `style=`

[]{.ix t="`style=`"}How a net's cables are drawn: solid or dashed.

- **Lines:** a `net` line.
- **Values:** `solid` or `dashed`, in lower case.
- **Default:** `solid`.

A dashed net reads apart from a solid one where they run side by side, as
out-of-band management beside a data fabric. Anything else is reported,
and the net is drawn solid.

`net mgmt label="Out-of-band mgmt" color=#8b93a7 style=dashed`

See [Networks](#networks).

## `tile=`

[]{.ix t="`tile=`"}How big a floor tile is, in a tile room.

- **Lines:** a `layout=tiles` room's own line, or beside `layout=tiles` on a
  line above the rooms, for every room beneath it; the nearest line wins.
- **Values:** a number and its unit: `tile=600mm`, `60cm`, `0.6m`, `24in` or
  `2ft`, from 100 mm to 3 m.
- **Default:** none: the room has no scale bar, and a real size in it is
  counted against a 600 mm tile.

With it, the room from above is drawn to scale, with a scale bar under it
— a round length in metres, or in feet for a tile written in inches or
feet — and the tile's size beside it. Real sizes in `footprint=`, and a
cable tray's `width=`, are counted against it, and so is the length of a
tray's run. A value with no unit, or outside the range, is reported and
ignored. On a room that is not a tile room, and on a line below a tile
room's own, it is reported and ignored; on a line above the rooms it
reaches them only beside `layout=tiles`. It is not inherited otherwise,
and a `#~detail` line cannot give it.

`room HD43 layout=tiles tile=24in`

See [How big](#how-big-tile-and-footprint).

## `tile_start=`

[]{.ix t="`tile_start=`"}Where tile A1 is in a tile room.

- **Lines:** a `layout=tiles` room's own line, or beside `layout=tiles` on a
  line above the rooms, for every room beneath it; the nearest line wins.
- **Values:** `top-left`, `top-right`, `bottom-left` or `bottom-right`;
  case does not matter.
- **Default:** `top-left`.

The row letters run down or up the page from that corner, and the tile
numbers across from it; the letters and numbers drawn on the room's edges
show which way. North stays the top of the page whatever the corner, so a
rack facing south faces the later letters from a top corner and the earlier
ones from a bottom corner. A value that is not a corner is reported, and
tile A1 is at the top left. On a line that is not a tile room and does not
say `layout=tiles` it is reported and ignored. It is not inherited
otherwise, and a `#~detail` line cannot give it.

`dc B42 layout=tiles tile_start=bottom-right tile=600mm`

See [Racks at their floor tiles](#racks-at-their-floor-tiles-layouttiles)
and [Once for the whole site](#once-for-the-whole-site-layouttiles-above-the-rooms).

## `traffic=`

[]{.ix t="`traffic=`"}Whether a net carries the traffic the cable-load view
routes.

- **Lines:** a `net` line.
- **Values:** yes or no, in any of the spellings `show=` takes.
- **Default:** yes.

`traffic=no` keeps a net out of the routing: it is drawn, but carries no
load. Out-of-band management beside a data fabric would otherwise take an
equal share of every flow it ties with. The Networks panel marks a
`traffic=no` net. Anything else is reported, and the net carries traffic.

`net mgmt gbps=1 traffic=no`

See [Cable load](#cable-load-where-a-flow-metric-lands).

## `u=`

[]{.ix t="`u=`"}An element's height, in U, everywhere.

- **Lines:** any element, or its `model` line. Not inherited.
- **Values:** a whole number from 1 to 1000.
- **Default:** a rack has 42 slots, or as many as its contents reach if
  that is more; a rack's child fills 1.

One U is the height of a 1U server, and the scale the front view is drawn
to. On a rack it is how many slots the rack has, and on a rack's child how
many it fills. Outside a rack, a device is exactly that tall (`node pdu
u=4` in a cage) and a container at least that tall: what its children need
always fits. A row made taller than its racks keeps them standing on its
floor, with the room above. A collapsed container keeps its compact size
whatever its `u=`. A rack's child that reaches above the rack's `u=` is
reported. `size=`{.ix} is an older spelling of a rack child's height, still
read where there is no `u=`. A `#~detail` line cannot give it.

```{.dc .fragment}
rack R01 u=48
  node tor at=48 role=tor +switch
  node gpu[1..4] u=8 role=server
```

See [Attributes and tags](#attributes-and-tags).

## `uplink_gbps=` {.other-tools}

[]{.ix t="`uplink_gbps=`"}How fast each of a rack's uplinks is, in Gb/s,
read by binnacle's `reckon`; the editor does not complete it.

- **Lines:** a rack, or a line above racks. Inherited, as an attribute of
  your own is.
- **Values:** a number of Gb/s: `uplink_gbps=100`.
- **Default:** none.

With `uplinks=`, it is the capacity out of the rack that `reckon` shares
among the flows that leave it, beside each server's `nic_gbps=`. The
viewer draws none of it: it reads the uplinks' capacity from the `gbps=` of
the cables that are there.

`rack r[01..04] u=42 uplinks=4 uplink_gbps=100`

See [reckon](#reckon--binnacle-grades-a-run-against-the-hardware).

## `uplinks=` {.other-tools}

[]{.ix t="`uplinks=`"}How many uplinks a rack has, read by binnacle's
`reckon`; the editor does not complete it.

- **Lines:** a rack, or a line above racks. Inherited, as an attribute of
  your own is.
- **Values:** a whole number: `uplinks=4`.
- **Default:** none.

Times `uplink_gbps=`, it is what `reckon` takes the rack's way out to be
when it works out what every flow of a run could have had. A host above
100% in its grading is a finding too: the layout's hardware is wrong.

`rack r[01..04] u=42 uplinks=4 uplink_gbps=100`

See [reckon](#reckon--binnacle-grades-a-run-against-the-hardware).

## `w=`

[]{.ix t="`w=`"}An element's width, in U, as `u=` is its height.

- **Lines:** a device or a container outside a rack, or its `model` line.
  Not inherited.
- **Values:** a whole number from 1 to 1000.
- **Default:** its kind's own width; a container as wide as its children
  need.

A device outside a rack is exactly that wide — `node PANEL w=96 u=8`, a
patch panel as wide as the racks it serves — and a container at least that
wide. A rack and what is in it keep the rack's width, and a collapsed
container its compact size. A long, thin device drawn across the devices it
serves, with `cables=bus`, is a busway. A value outside the range is
reported and ignored. A `#~detail` line cannot give it.

`node BUSWAY w=200 cables=bus +switch`

See [Attributes and tags](#attributes-and-tags).

## `weight=`

[]{.ix t="`weight=`"}A link rule's cables' share of a flow at a fork, against
the other cables there.

- **Lines:** a `link` line.
- **Values:** a number from 0.01 to 1000.
- **Default:** 1.

It scales the share in every routing mode: `weight=3` takes three times
what a weight-1 cable beside it does. A value outside the range is reported
and ignored.

`link fabric role=tor role=spine,+new weight=3`

See [Cable load](#cable-load-where-a-flow-metric-lands).

## `width=`

[]{.ix t="`width=`"}How wide a net's lines are drawn, or how wide a cable
tray is.

- **Lines:** a `net` line; and a cable tray, a line with `perimeter=`,
  read from the tray's own line, never from a line above it.
- **Values:** on a net, a number from 0.1 to 100. On a tray, a length with
  its unit, as `tile=` takes one: `width=300mm`, `45cm`, `0.6m` or `12in`,
  from 25 mm to 3 m.
- **Default:** 1 on a net; 300 mm on a tray.

On a net it is the width its cables are drawn at, fractions allowed. On a
tray it is drawn to scale from above and on paper, on tiles of the room's
`tile=`, and named with the tray. A value outside the range, or a tray
width with no unit, is reported and ignored: the net keeps its 1, the tray
its 300 mm.

```{.dc .fragment}
net uplink label="Uplinks" width=2
tray T1 perimeter=1 width=12in
```

See [Networks](#networks) and [Cable trays round the
walls](#cable-trays-round-the-walls-perimeter).
