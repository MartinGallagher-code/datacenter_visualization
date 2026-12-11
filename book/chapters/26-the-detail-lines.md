# The detail lines

Three kinds of line start `#~`. To every reader that predates them — an
older viewer, `dcfabric`, a script of your own that skips comments — they
are comments, so a file that does not use them means what it always meant,
and an older viewer draws a file that does as this one does, without them.
This viewer reads them:

| Line | What it is for | Where it stands | Since |
|---|---|---|---|
| `#~detail` | what is unique to one element, by its path | anywhere | 1.62.0 |
| `#~cable` | what is unique to one cable, by its net and its two ends | anywhere | 1.62.0 |
| `#~label` | words on the floor of a `layout=tiles` room | indented under the room, or under anything in it | 1.79.0 |

The first two are the details part: what would keep a line from being a
range — a serial number on every server, the ports at each end of every
cable — written apart, at the end of the file, a line each. The guide's
[The details part](#the-details-part) says why, and
[Labels](#labels-words-of-your-own-on-the-drawing) the third.

## What the three have in common {#detail-lines-in-common}

- **The word follows `#~` directly**, then a space, a tab or the end of the
  line: `#~detail`, `#~cable`, `#~label`, in any case. `#~ detail` (with a
  space) and `#~details` are comments. Spaces or tabs before the `#~` are
  allowed.
- **The rest of the line is read as any line is**: words split at spaces,
  a value in quotes keeps its spaces (`note="patched 2026-11"`), and a word
  that starts with `#` begins a comment to the end of the line. A quote left
  open is reported, since it takes the rest of the line into one value.
- **They take no place in the tree.** A `#~detail` or `#~cable` line may
  stand anywhere, at any indent; it belongs to no element, as a comment
  belongs to none. A `#~label` line belongs to the line it is indented
  under, but it closes no block: the lines after it belong where they would
  without it.
- **A word that is neither `key=value` nor `+tag`**, after the path of a
  `#~detail` line or the two paths of a `#~cable` line, is read as a tag, as
  it is on any line.
- **The editor completes them.** `#` at the start of a line offers the
  three. After `#~cable` it offers the layout's nets, and after the two
  paths `ports=` and `note=`; after `#~detail` and a path, the keys and tags
  the layout already uses, never one a details line may not give.
- **`dccompact` writes the details part at the end of the file**, and keeps
  every `#~label` line ([Writing a layout
  shorter](#dccompact--the-same-floor-plan-written-shorter)).

## `#~detail` {#the-detail-line}

[]{.ix t="`#~detail`; details part!element"}Values of one element's own,
by its path:

```text
#~detail PATH [key=value ...] [+tag ...]
```

- **PATH** is the element's full path, as the inspector shows it: the ids
  from the root down, joined by `/` — `hall/a/r01/u05`. A path is matched
  as written, case and all; one that differs from a real path only in its
  case is reported with the path meant.
- **The values are any an element's own line takes**, but those that say
  where it is, how big, how many or whether it is made at all: `id=`,
  `u=`, `w=`, `at=`, `size=`, `cols=`, `dir=`, `gap=`, `align=`, `seq=`,
  `if=`, `cables=`, `model=`, `spread=`, `cell=`, and the floor's keys
  `layout=`, `tile_start=`, `tile=`, `grid=`, `front_grid=`, `footprint=`,
  `facing=`, `flush=`, `anchor=`, `shift=`, `extent=`, `outline=`,
  `columns=`, `doors=`, `nogo=` and `perimeter=`. Each of those is reported
  and left out, and so are `tile_row=` and `tile_col=`, which nothing reads
  since 3.0.0. A details line says what an element is, never where, so the
  floor plan is the same with or without them.
- **What it may give**, then: `name=`, `label=`, `color=`, `role=`, any
  attribute of your own (`serial=`, `mac=`, `asset=`), the figures a model
  line gives (`gbps=`, `pps=`, `buffer=`, `latency=`, `ports=`,
  `breakout=`, `stream=`, `cpugbps=`, `rxcost=`, `cores=`, `busy=`),
  `addr=`, a cable tray's `width=` and `level=`, and tags.

```dc
dc hall
  row a
    rack r01 u=42
      node leaf at=42 role=leaf +switch
      node u[01..04] role=server

#~detail hall/a/r01/u01 serial=SN112648 mac=b8:ce:f6:10:82:01 +asset9100
#~detail hall/a/r01/u02 serial=SN217377 name=db-primary label="Do not power off"
#~detail hall/a/r01 color=#ff9f43
```

**How it is applied.** As the file is read, each element takes its details
line **exactly as if the values were written at the end of its own line**:

- What it holds inherits them, as it inherits anything on the line. The
  rack `r01` above is orange, and so is everything in it that has no colour
  of its own.
- The filter, link rules and `apply` selectors pick on them, and a results
  file finds the element by a `name=` given there: a reading for
  `db-primary` lands on `u02`.
- **The element's own line wins.** A key both give is reported on the
  details line, and the line's value is kept: two values for one key is a
  mistake, and which was meant cannot be known.
- **It wins over what `apply` rules and the element's model give**, as the
  line does. Tags add to the line's.
- **Values are taken as written.** A `{placeholder}` in one is not filled
  in; a details line names one element, so it has nothing to vary over.
- **One line an element.** A second `#~detail` line for a path already given
  details is reported, and ignored: put all of an element's values on one.

**What the viewer does with it.**

- **The inspector** lists the values among the element's attributes, the
  names of those from its details line in italics; hovering one says
  `from its details line, line 9`.
- **Edit layout** highlights the element at PATH when the cursor is on a
  `#~detail` line, as it highlights what any line makes.
- **Colour by** counts a `color=` from the details line as the device's own,
  which its group does not change, and says so: `color= from its details
  line (line 9)`.
- **A `label=`** on it is drawn after the element's name, as one on its line
  is.

**What is reported**, each on the details line, which is left out where it
cannot be used: a line with no path; a key it may not give; a path no
element has; a second line for one path; a key the element's own line gives
too; and a number, size, time, list of ports, share of the CPU or colour
that cannot be read, checked as on any line.

## `#~cable` {#the-cable-line}

[]{.ix t="`#~cable`; details part!cable"}Values of one cable's own, by its
net and its two ends:

```text
#~cable NET PATH PATH [key=value ...] [+tag ...]
```

- **NET** is the net's name, as its `net` and `link` lines write it.
- **The two PATHs** are the full paths of the cable's ends, in either order.
  Each is matched as written, as a `#~detail` path is.
- **The keys the editor offers are two:**
  - **`ports=`** names the cable's two ports, the first end's first, with
    `<->` between them: `ports="eth0 <-> Ethernet5"`. It is quoted because
    of its spaces.
  - **`note=`** is anything else about the cable: `note="patched 2026-11"`.

  Any other `key=value`, and any tag, is kept and shown too. What a link
  rule's options say makes the cables, so a `#~cable` line may not give
  `scope=`, `mode=`, `cap=`, `splice=`, `gbps=`, `weight=` or `count=`:
  each is reported and left out.
- **Which cable it is for**: the cables of that net between those two
  elements, in the order the rules made them, the first `#~cable` line for
  the pair to the first cable. A `count=2` bundle makes two cables between
  each pair, so its pairs take two lines each.

```dc
dc hall
  rack r01 u=42
    node leaf at=42 role=leaf +switch
    node spine at=41 role=spine +switch
    node u[01..02] role=server

net data gbps=25
net uplink gbps=100
link data role=server role=leaf
link uplink role=leaf role=spine count=2

#~cable data hall/r01/u01 hall/r01/leaf ports="eth0 <-> Ethernet1"
#~cable data hall/r01/leaf hall/r01/u02 ports="Ethernet2 <-> eth0" note="patched 2026-11"
#~cable uplink hall/r01/leaf hall/r01/spine ports="Ethernet49 <-> Ethernet1"
#~cable uplink hall/r01/leaf hall/r01/spine ports="Ethernet50 <-> Ethernet2"
```

**What the viewer does with it.** Hovering a cable shows its details line
under its net and capacity: each port at its end, the ends named by the last
two parts of their paths, in the order the line names them —
`r01/u01 eth0 ↔ r01/leaf Ethernet1` — then anything else the line gives as
`key value`, and its tags, with ` · ` between them. Where several cables
are drawn as one line, the tooltip lists the details of the first four and
then `… and 2 more with details`.

`dcfabric` writes `#~cable` lines with the ports it reads from a neighbour
table ([Bringing data in](#dcfabric--switches-and-cables-from-a-neighbour-table)),
and `dccompact` turns the port comment on a `link` line it folds into one
line for each of its cables.

**What is reported**, each on its line, which is ignored: a line without a
net and two paths; a key it may not give; a path no element has; a net
there is none of; two ends no cable of that net joins; and more lines for
one pair than there are cables between them.

## `#~label` {#the-label-line}

[]{.ix t="`#~label`; labels!on the floor"}Words of your own on the floor
of a `layout=tiles` room:

```text
#~label TILES TEXT
```

- **TILES** is the tile it stands over, written as `grid=` writes one
  (`C5`), or a rectangle of tiles as its two corners, as `doors=` and
  `nogo=` write them: `C1..C40`, or `C1:C40`, either corner first. One
  place a line: a list with commas is reported, and each place takes a line
  of its own.
- **TEXT** is the words after the tiles, quoted or not. Unquoted, the words
  are joined with one space between each.
- **It is indented under the tile room, or under anything in it** — a row,
  a rack — and belongs to the line it is indented under: it is made once
  for each element that line makes, so under `room H[1..8]` each of the
  eight rooms has it. The placeholders of that line work in its tiles and
  its text: the kinds of that line and the lines above it (`{room}`,
  `{row}`, `{dc}`), and its `{id}`, `{kind}` and `{path}`.
- **It is not an element.** It takes no tile, so a rack or device can stand
  where it is; it has no path, and is not in the Structure tree.

```dc
dc B7 name="Building 7"
  room H[1..2] name="Hall {room}" layout=tiles tile=600mm extent=A1..F12
    #~label C1..C10 "Cold aisle {room}-C"
    #~label A12..F12 "Cable route"
    row B facing=south
      rack B[1..10] u=42 grid=B{i}
    row D facing=north
      rack D[1..9] u=42 grid=D{i}
      #~label D10 Spare
```

Each hall has its own three labels: `Cold aisle H1-C` in the first,
`Cold aisle H2-C` in the second.

**What the viewer does with it.**

- **It is drawn over the tiles it names**, over whatever stands on them,
  its text along the longer side of the tiles (down the page for a column of
  them), no larger than any other label, with a halo so that it reads over
  racks and their readings. From above that is the tiles' squares; from the
  front, its lines of tiles across its columns.
- **Over the middle of a hot or cold aisle it names the aisle**: the aisle
  keeps its tint and leaves out its own "cold aisle".
- **The grid reaches it**, as it reaches an `extent=`: in a room with no
  `extent=` or `outline=`, a label beyond the racks stretches the grid to
  it.
- **Export plan** draws it on the `LABELS` layer, over its tiles
  ([On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)).
- **With the tiles switch off** it is not drawn, as nothing that only tiles
  draw is ([the tiles switch](#without-the-tiles-the-tiles-switch)).

**What is reported**, once on its line, which is left out: a line with no
tiles, or no text; tiles that cannot be read, or that are outside A1 to
ZZZZZZZZZZ10000; several places; tiles off the room's `extent=` or
`outline=`; a label in no tile room; and one under no line, or under a
`net`, `link`, `title` or `model` line, none of which is on the floor.
